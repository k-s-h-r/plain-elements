import {
  captureAttributes,
  captureStyleProperty,
  restoreAttribute,
  restoreSnapshot,
  restoreStyleProperty,
  setAttributeIfNeeded,
  type AttributeSnapshot,
  type StylePropertySnapshot
} from "./internal/dom";
import {
  clampPlacement,
  getPlacement,
  hasMainAxisCollision
} from "./internal/floating-position";

type MenuItem = HTMLButtonElement | HTMLAnchorElement;

type MenuParts = {
  trigger: HTMLButtonElement;
  popover: HTMLElement;
};

type InlinePosition = {
  hadStyleAttribute: boolean;
  properties: Map<string, StylePropertySnapshot>;
};

type MenuBinding = MenuParts & {
  listeners: AbortController;
  resizeObserver: ResizeObserver;
  hostAttributes: AttributeSnapshot;
  triggerAttributes: AttributeSnapshot;
  popoverAttributes: AttributeSnapshot;
  labelFallback: { value: string; authored: string | null } | null;
  position: InlinePosition | null;
  items: Map<MenuItem, AttributeSnapshot>;
  focusedItem: MenuItem | null;
  openingFocus: "first" | "last" | null;
  activationTimer: number | null;
  escape: { event: KeyboardEvent; timer: number } | null;
};

const releaseByNode = new WeakMap<HTMLElement, () => void>();

const POSITION_PROPERTIES = [
  "position", "top", "right", "bottom", "left",
  "margin-top", "margin-right", "margin-bottom", "margin-left"
];

function findParts(host: HTMLElement): MenuParts | null {
  let parts: MenuParts | null = null;
  for (const trigger of host.children) {
    if (!(trigger instanceof HTMLButtonElement) ||
        trigger.type !== "button" ||
        !trigger.id ||
        trigger.popoverTargetAction === "show" ||
        trigger.popoverTargetAction === "hide") {
      continue;
    }

    const popover = trigger.nextElementSibling;
    if (!(popover instanceof HTMLElement) ||
        popover.popover !== "auto" ||
        !popover.id ||
        trigger.getAttribute("popovertarget") !== popover.id ||
        trigger.popoverTargetElement !== popover) {
      continue;
    }

    if (parts) {
      return null;
    }
    parts = { trigger, popover };
  }
  return parts;
}

function isMenuItem(element: Element): element is MenuItem {
  const isAction = element instanceof HTMLButtonElement ||
    (element instanceof HTMLAnchorElement && element.hasAttribute("href"));

  return isAction && element.hasAttribute("data-menu-item") &&
    !element.matches(':disabled, [hidden], [inert], [aria-disabled="true" i]');
}

function isOpen(popover: HTMLElement): boolean {
  return popover.matches(":popover-open");
}

function findItem(binding: MenuBinding, target: EventTarget | null): MenuItem | null {
  if (target instanceof Node) {
    for (const item of binding.items.keys()) {
      if (item.contains(target)) {
        return item;
      }
    }
  }
  return null;
}

export class MenuElement extends HTMLElement {
  #observer: MutationObserver | null = null;
  #binding: MenuBinding | null = null;

  connectedCallback(): void {
    if (typeof this.showPopover !== "function" ||
        typeof this.hidePopover !== "function" ||
        !CSS.supports("selector(:popover-open)")) {
      return;
    }

    this.#observer = new MutationObserver(() => this.#refresh());
    this.#observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "id", "type", "popovertarget", "popovertargetaction", "popover",
        "data-menu-item", "href", "disabled", "hidden", "inert",
        "aria-disabled", "aria-label", "aria-labelledby"
      ]
    });
    this.#refresh();
  }

  disconnectedCallback(): void {
    this.#observer?.disconnect();
    this.#observer = null;
    if (this.#binding) {
      this.#unbind(this.#binding);
    }
  }

  #refresh(): void {
    const parts = findParts(this);
    const items = parts ? Array.from(parts.popover.children).filter(isMenuItem) : [];
    const previous = this.#binding;

    if (previous) {
      const sameParts = previous.trigger === parts?.trigger && previous.popover === parts.popover;
      if (!sameParts || !items.length) {
        if (sameParts && isOpen(previous.popover)) {
          previous.trigger.focus({ preventScroll: true });
        }
        if (this.#binding === previous) {
          this.#unbind(previous);
        }
      }
    }

    if (!this.isConnected || !parts || !items.length) {
      return;
    }

    if (!this.#binding && (releaseByNode.has(parts.trigger) || releaseByNode.has(parts.popover))) {
      // A receiving host's observer can run before the previous host's observer.
      releaseByNode.get(parts.trigger)?.();
      releaseByNode.get(parts.popover)?.();
      this.#refresh();
      return;
    }

    const binding = this.#binding ?? this.#bind(parts);
    const { trigger, popover, focusedItem } = binding;
    setAttributeIfNeeded(trigger, "aria-controls", popover.id);
    this.#syncLabel(binding);

    const nextItems = new Map<MenuItem, AttributeSnapshot>();
    for (const item of items) {
      let snapshot = binding.items.get(item);
      if (!snapshot) {
        releaseByNode.get(item)?.();
        if (this.#binding !== binding) {
          return;
        }
        snapshot = captureAttributes(item, ["role", "tabindex"]);
        binding.items.set(item, snapshot);
        releaseByNode.set(item, () => this.#releaseItem(binding, item));
      }
      nextItems.set(item, snapshot);
      setAttributeIfNeeded(item, "role", "menuitem");
      setAttributeIfNeeded(item, "tabindex", "-1");
    }
    for (const item of binding.items.keys()) {
      if (!nextItems.has(item)) {
        this.#releaseItem(binding, item);
      }
    }
    binding.items = nextItems;
    binding.focusedItem = findItem(binding, this.#activeElement);

    this.#syncState(binding);
    if (isOpen(popover) && focusedItem && !nextItems.has(focusedItem) &&
        (!this.#activeElement || this.#activeElement === this.ownerDocument.body ||
          popover.contains(this.#activeElement))) {
      items[0].focus();
    }
  }

  #bind(parts: MenuParts): MenuBinding {
    const { trigger, popover } = parts;
    const listeners = new AbortController();
    const { signal } = listeners;
    const reposition = (): void => this.#position(binding);
    const resizeObserver = new ResizeObserver(reposition);

    const binding: MenuBinding = {
      ...parts,
      listeners,
      resizeObserver,
      hostAttributes: captureAttributes(this, ["data-state"]),
      triggerAttributes: captureAttributes(
        trigger, ["data-state", "aria-haspopup", "aria-expanded", "aria-controls"]
      ),
      popoverAttributes: captureAttributes(popover, ["data-state", "role"]),
      labelFallback: null,
      position: null,
      items: new Map(),
      focusedItem: null,
      openingFocus: null,
      activationTimer: null,
      escape: null
    };
    this.#binding = binding;
    const release = (): void => this.#unbind(binding);
    releaseByNode.set(trigger, release);
    releaseByNode.set(popover, release);

    trigger.setAttribute("aria-haspopup", "menu");
    popover.setAttribute("role", "menu");

    trigger.addEventListener("keydown", (event) => this.#onTriggerKey(binding, event), { signal });
    popover.addEventListener("keydown", (event) => this.#onMenuKey(binding, event), { signal });
    popover.addEventListener("click", (event) => this.#onItemClick(binding, event), {
      capture: true,
      signal
    });
    popover.addEventListener("focusin", (event) => {
      binding.focusedItem = findItem(binding, event.target);
    }, { signal });
    popover.addEventListener("focusout", (event) => {
      if (event.relatedTarget !== null) {
        binding.focusedItem = findItem(binding, event.relatedTarget);
      }
    }, { signal });
    popover.addEventListener("beforetoggle", (event) => this.#beforeToggle(binding, event), { signal });
    popover.addEventListener("toggle", () => {
      this.#syncState(binding);
      const focus = binding.openingFocus;
      binding.openingFocus = null;
      if (focus && isOpen(popover)) {
        const items = Array.from(binding.items.keys());
        items.at(focus === "first" ? 0 : -1)?.focus();
      }
    }, { signal });

    const view = this.ownerDocument.defaultView;
    view?.addEventListener("resize", reposition, { signal });
    view?.addEventListener("scroll", reposition, { capture: true, passive: true, signal });
    resizeObserver.observe(trigger);
    resizeObserver.observe(popover);

    return binding;
  }

  #releaseItem(binding: MenuBinding, item: MenuItem): void {
    const snapshot = binding.items.get(item);
    if (snapshot) {
      binding.items.delete(item);
      releaseByNode.delete(item);
      restoreSnapshot(item, snapshot);
    }
  }

  #unbind(binding: MenuBinding): void {
    const { trigger, popover } = binding;
    this.#binding = null;
    releaseByNode.delete(trigger);
    releaseByNode.delete(popover);
    binding.listeners.abort();
    binding.resizeObserver.disconnect();
    if (binding.activationTimer !== null) {
      window.clearTimeout(binding.activationTimer);
    }
    if (binding.escape) {
      window.clearTimeout(binding.escape.timer);
    }

    restoreSnapshot(this, binding.hostAttributes);
    restoreSnapshot(trigger, binding.triggerAttributes);
    restoreSnapshot(popover, binding.popoverAttributes);
    const fallback = binding.labelFallback;
    if (fallback && popover.getAttribute("aria-labelledby") === fallback.value) {
      restoreAttribute(popover, "aria-labelledby", fallback.authored);
    }
    for (const item of binding.items.keys()) {
      this.#releaseItem(binding, item);
    }

    if (binding.position) {
      for (const [property, snapshot] of binding.position.properties) {
        restoreStyleProperty(popover, property, snapshot);
      }
      if (!binding.position.hadStyleAttribute && popover.getAttribute("style") === "") {
        popover.removeAttribute("style");
      }
    }

    if (isOpen(popover)) {
      popover.hidePopover();
    }
  }

  #beforeToggle(binding: MenuBinding, event: ToggleEvent): void {
    if (event.newState === "open") {
      binding.openingFocus ??= "first";
      return;
    }

    binding.openingFocus = null;
    if (binding.activationTimer !== null) {
      window.clearTimeout(binding.activationTimer);
      binding.activationTimer = null;
    }

    // The browser handles Escape. Focus the trigger when its close request
    // reaches this popover, including when pointer activation never focused it.
    if (binding.escape && !binding.escape.event.defaultPrevented) {
      binding.trigger.focus({ preventScroll: true });
    }
  }

  #onTriggerKey(binding: MenuBinding, event: KeyboardEvent): void {
    const { trigger, popover } = binding;
    if (event.defaultPrevented || isOpen(popover) ||
        (event.key !== "ArrowDown" && event.key !== "ArrowUp")) {
      return;
    }

    event.preventDefault();
    binding.openingFocus = event.key === "ArrowDown" ? "first" : "last";
    popover.showPopover({ source: trigger });
    if (!isOpen(popover)) {
      binding.openingFocus = null;
    }
  }

  #onMenuKey(binding: MenuBinding, event: KeyboardEvent): void {
    if (event.defaultPrevented || !isOpen(binding.popover)) {
      return;
    }

    if (event.key === "Escape" && event.isTrusted) {
      if (binding.escape) {
        window.clearTimeout(binding.escape.timer);
      }
      binding.escape = {
        event,
        timer: window.setTimeout(() => { binding.escape = null; }, 0)
      };
      return;
    }

    if (event.key === "Tab") {
      if (event.shiftKey) {
        event.preventDefault();
      }
      // Start forward Tab at the trigger and let the browser choose its next stop.
      this.#focusTriggerAndClose(binding);
      return;
    }

    const item = findItem(binding, event.target);
    if (!item) {
      return;
    }
    if (event.key === " " && item instanceof HTMLAnchorElement) {
      event.preventDefault();
      if (!event.repeat) {
        item.click();
      }
      return;
    }

    const items = Array.from(binding.items.keys());
    const index = items.indexOf(item);
    let next: MenuItem;
    switch (event.key) {
      case "ArrowDown":
        next = items[(index + 1) % items.length];
        break;
      case "ArrowUp":
        next = items[(index + items.length - 1) % items.length];
        break;
      case "Home":
        next = items[0];
        break;
      case "End":
        next = items[items.length - 1];
        break;
      default:
        return;
    }
    event.preventDefault();
    next.focus();
  }

  #onItemClick(binding: MenuBinding, event: MouseEvent): void {
    const { popover } = binding;
    if (binding.activationTimer !== null || !isOpen(popover) || !findItem(binding, event.target)) {
      return;
    }

    // Let the original click finish, including its default action and any focus changes.
    binding.activationTimer = window.setTimeout(() => {
      binding.activationTimer = null;
      if (popover.contains(this.#activeElement)) {
        this.#focusTriggerAndClose(binding);
      } else if (isOpen(popover)) {
        popover.hidePopover();
      }
    }, 0);
  }

  #focusTriggerAndClose(binding: MenuBinding): void {
    binding.trigger.focus({ preventScroll: true });
    if (this.#binding === binding && isOpen(binding.popover)) {
      binding.popover.hidePopover();
    }
  }

  #syncLabel(binding: MenuBinding): void {
    const { trigger, popover, labelFallback } = binding;
    const current = popover.getAttribute("aria-labelledby");
    const fallback = labelFallback?.value === current ? labelFallback : null;
    const authored = fallback ? fallback.authored : current;

    if (authored?.trim() || popover.getAttribute("aria-label")?.trim()) {
      if (fallback) {
        restoreAttribute(popover, "aria-labelledby", authored);
      }
      binding.labelFallback = null;
      return;
    }

    setAttributeIfNeeded(popover, "aria-labelledby", trigger.id);
    binding.labelFallback = { value: trigger.id, authored };
  }

  #syncState(binding: MenuBinding): void {
    const { trigger, popover } = binding;
    const open = isOpen(popover);
    const state = open ? "open" : "closed";
    setAttributeIfNeeded(this, "data-state", state);
    setAttributeIfNeeded(trigger, "data-state", state);
    setAttributeIfNeeded(popover, "data-state", state);
    setAttributeIfNeeded(trigger, "aria-expanded", String(open));
    if (open) {
      this.#position(binding);
    }
  }

  #position(binding: MenuBinding): void {
    const { popover, trigger } = binding;
    if (this.#binding !== binding || !isOpen(popover)) {
      return;
    }

    const { style } = popover;
    if (!binding.position) {
      binding.position = {
        hadStyleAttribute: popover.hasAttribute("style"),
        properties: new Map(POSITION_PROPERTIES.map((property) => [
          property, captureStyleProperty(popover, property)
        ]))
      };
      style.position = "fixed";
      style.inset = "0 auto auto 0";
      style.margin = "0";
    }

    const triggerRect = trigger.getBoundingClientRect();
    const popupRect = popover.getBoundingClientRect();
    const align = getComputedStyle(trigger).direction === "rtl" ? "end" : "start";
    const below = getPlacement(triggerRect, popupRect, "bottom", align, 0, 0);
    const placement = hasMainAxisCollision(below, popupRect, 0)
      ? getPlacement(triggerRect, popupRect, "top", align, 0, 0)
      : below;
    const { left, top } = clampPlacement(placement, popupRect, 0);
    style.left = `${left}px`;
    style.top = `${top}px`;
  }

  get #activeElement(): Element | null {
    const root = this.getRootNode();
    return root instanceof ShadowRoot ? root.activeElement : this.ownerDocument.activeElement;
  }
}

if (!customElements.get("pe-menu")) {
  customElements.define("pe-menu", MenuElement);
}
