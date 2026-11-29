import { afterEach, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { MenuElement } from "../src/menu";

const menuMarkup = `
  <pe-menu>
    <button id="actions-trigger" type="button" popovertarget="actions-menu">Actions</button>
    <div id="actions-menu" popover="auto">
      <a href="#menu-link-target" data-menu-item><span>Edit</span></a>
      <button type="button" data-menu-item>Duplicate</button>
    </div>
  </pe-menu>
`;

const activationActions = [
  { label: "click", key: null },
  { label: "Enter", key: "{Enter}" },
  { label: "Space", key: " " }
];

function setup() {
  document.body.innerHTML = `
    <button id="before" type="button" tabindex="0">Before</button>
    ${menuMarkup}
    <button id="after" type="button" tabindex="0">After</button>
    <input id="outside" aria-label="Outside">
    <div id="menu-link-target"></div>
  `;

  return {
    host: document.querySelector<MenuElement>("pe-menu")!,
    trigger: document.querySelector<HTMLButtonElement>("#actions-trigger")!,
    content: document.querySelector<HTMLDivElement>("#actions-menu")!,
    first: document.querySelector<HTMLAnchorElement>("a[data-menu-item]")!,
    last: document.querySelector<HTMLButtonElement>("button[data-menu-item]")!,
    after: document.querySelector<HTMLButtonElement>("#after")!,
    outside: document.querySelector<HTMLInputElement>("#outside")!
  };
}

type MenuFixture = {
  host: HTMLElement;
  trigger: HTMLButtonElement;
  content: HTMLElement;
};

async function expectMenuState(
  { host, trigger, content }: MenuFixture,
  open: boolean
): Promise<void> {
  await vi.waitFor(() => {
    const state = open ? "open" : "closed";
    expect(content.matches(":popover-open")).toBe(open);
    expect(host.dataset.state).toBe(state);
    expect(trigger.dataset.state).toBe(state);
    expect(content.dataset.state).toBe(state);
    expect(trigger.getAttribute("aria-expanded")).toBe(String(open));
  });
}

afterEach(() => {
  document.body.replaceChildren();
});

test("opens natively before registration and preserves focus when upgraded", async () => {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  const frameDocument = frame.contentDocument!;
  frameDocument.body.innerHTML = menuMarkup;

  const trigger = frameDocument.querySelector<HTMLButtonElement>("#actions-trigger")!;
  const content = frameDocument.querySelector<HTMLElement>("#actions-menu")!;
  const last = frameDocument.querySelector<HTMLButtonElement>("button[data-menu-item]")!;

  expect(frame.contentWindow?.customElements.get("pe-menu")).toBeUndefined();
  expect(trigger.hasAttribute("aria-haspopup")).toBe(false);
  expect(content.hasAttribute("role")).toBe(false);
  trigger.click();
  expect(content.matches(":popover-open")).toBe(true);
  trigger.click();
  expect(content.matches(":popover-open")).toBe(false);
  trigger.click();
  last.focus();
  expect(frameDocument.activeElement).toBe(last);

  const script = frameDocument.createElement("script");
  script.type = "module";
  script.src = new URL("../src/menu.ts", import.meta.url).href;
  const loaded = new Promise<void>((resolve, reject) => {
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => reject(new Error("Could not load menu module")), {
      once: true
    });
  });
  frameDocument.head.append(script);
  await loaded;

  await vi.waitFor(() => {
    expect(content.matches(":popover-open")).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(content.getAttribute("role")).toBe("menu");
    expect(frameDocument.activeElement).toBe(last);
  });
});

test("adds menu semantics to the authored elements", async () => {
  const menu = setup();
  const { host, trigger, content, first, last } = menu;
  await expectMenuState(menu, false);

  expect(host).toBeInstanceOf(MenuElement);
  expect(Array.from(host.children)).toEqual([trigger, content]);
  expect(Array.from(content.children)).toEqual([first, last]);
  expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
  expect(trigger.getAttribute("aria-controls")).toBe(content.id);
  expect(trigger.getAttribute("popovertarget")).toBe(content.id);
  expect(content.getAttribute("popover")).toBe("auto");
  expect(content.getAttribute("role")).toBe("menu");
  expect(content.getAttribute("aria-labelledby")).toBe(trigger.id);
  expect(first.getAttribute("role")).toBe("menuitem");
  expect(first.getAttribute("tabindex")).toBe("-1");
  expect(last.getAttribute("role")).toBe("menuitem");
  expect(last.getAttribute("tabindex")).toBe("-1");
});

test("uses the trigger only while the popup has no explicit accessible name", async () => {
  const authored = document.createElement("template");
  authored.innerHTML = `${menuMarkup}<p id="menu-name">Document actions</p>`;

  const host = authored.content.querySelector<MenuElement>("pe-menu")!;
  const trigger = authored.content.querySelector<HTMLButtonElement>("#actions-trigger")!;
  const content = authored.content.querySelector<HTMLDivElement>("#actions-menu")!;
  content.setAttribute("aria-label", "Actions for this document");
  document.body.append(authored.content);

  await expectMenuState({ host, trigger, content }, false);
  expect(content.getAttribute("aria-label")).toBe("Actions for this document");
  expect(content.hasAttribute("aria-labelledby")).toBe(false);

  content.removeAttribute("aria-label");
  await vi.waitFor(() => expect(content.getAttribute("aria-labelledby")).toBe(trigger.id));

  content.setAttribute("aria-labelledby", "menu-name");
  trigger.id = "renamed-trigger";
  const added = document.createElement("button");
  added.setAttribute("data-menu-item", "");
  content.append(added);

  await vi.waitFor(() => expect(added.getAttribute("role")).toBe("menuitem"));
  expect(content.getAttribute("aria-labelledby")).toBe("menu-name");

  host.remove();
  expect(content.getAttribute("aria-labelledby")).toBe("menu-name");
});

test.each(activationActions)("opens with native trigger $label and focuses the first item", async ({ key }) => {
  const menu = setup();
  if (key === null) {
    await userEvent.click(menu.trigger);
  } else {
    menu.trigger.focus();
    await userEvent.keyboard(key);
  }

  await expectMenuState(menu, true);
  expect(document.activeElement).toBe(menu.first);

  await userEvent.click(menu.trigger);
  await expectMenuState(menu, false);
});

test("opens with arrow keys and navigates items with wrapping, Home and End", async () => {
  const menu = setup();
  menu.trigger.focus();

  await userEvent.keyboard("{ArrowUp}");
  await expectMenuState(menu, true);
  expect(document.activeElement).toBe(menu.last);

  await userEvent.keyboard("{ArrowDown}");
  expect(document.activeElement).toBe(menu.first);
  await userEvent.keyboard("{ArrowUp}");
  expect(document.activeElement).toBe(menu.last);
  await userEvent.keyboard("{Home}");
  expect(document.activeElement).toBe(menu.first);
  await userEvent.keyboard("{End}");
  expect(document.activeElement).toBe(menu.last);

  await userEvent.keyboard("{Escape}");
  await expectMenuState(menu, false);
  expect(document.activeElement).toBe(menu.trigger);

  await userEvent.keyboard("{ArrowDown}");
  await expectMenuState(menu, true);
  expect(document.activeElement).toBe(menu.first);
});

test.each([
  { label: "Tab", shift: false, destination: "after" },
  { label: "Shift+Tab", shift: true, destination: "trigger" }
] as const)("$label closes the menu and follows the tab order", async ({ shift, destination }) => {
  const menu = setup();
  menu.trigger.focus();
  await userEvent.keyboard("{ArrowDown}");
  await expectMenuState(menu, true);
  await userEvent.keyboard("{End}");
  expect(document.activeElement).toBe(menu.last);

  await userEvent.tab({ shift });
  await expectMenuState(menu, false);
  expect(document.activeElement).toBe(menu[destination]);
});

test("returns focus to the trigger on Escape after pointer opening", async () => {
  const menu = setup();
  menu.outside.focus();

  await userEvent.click(menu.trigger);
  await expectMenuState(menu, true);
  expect(document.activeElement).toBe(menu.first);

  await userEvent.keyboard("{Escape}");
  await expectMenuState(menu, false);
  expect(document.activeElement).toBe(menu.trigger);
});

test("lets a real outside click dismiss the menu and focus the clicked control", async () => {
  const menu = setup();
  menu.outside.style.cssText = "position: fixed; bottom: 8px; right: 8px; width: 80px";
  menu.trigger.focus();
  await userEvent.keyboard("{ArrowDown}");
  await expectMenuState(menu, true);

  await userEvent.click(menu.outside);
  await expectMenuState(menu, false);
  expect(document.activeElement).toBe(menu.outside);
});

test("uses standard toggle events and tracks native opening and closing", async () => {
  const menu = setup();
  const beforeToggle = vi.fn<(event: ToggleEvent) => void>();
  const toggle = vi.fn<(event: ToggleEvent) => void>();
  menu.content.addEventListener("beforetoggle", beforeToggle);
  menu.content.addEventListener("toggle", toggle);

  menu.content.showPopover();
  await expectMenuState(menu, true);
  await vi.waitFor(() => expect(toggle).toHaveBeenCalledTimes(1));
  expect(beforeToggle).toHaveBeenCalledTimes(1);
  expect(beforeToggle).toHaveBeenCalledWith(expect.objectContaining({
    oldState: "closed", newState: "open", cancelable: true
  }));
  expect(toggle).toHaveBeenCalledWith(expect.objectContaining({
    oldState: "closed", newState: "open"
  }));

  menu.content.hidePopover();
  await expectMenuState(menu, false);
  await vi.waitFor(() => expect(toggle).toHaveBeenCalledTimes(2));
  expect(beforeToggle).toHaveBeenCalledTimes(2);
  expect(toggle).toHaveBeenLastCalledWith(expect.objectContaining({
    oldState: "open", newState: "closed"
  }));
});

test("does not move focus when beforetoggle cancels opening", async () => {
  const menu = setup();
  await expectMenuState(menu, false);

  const cancelOpening = vi.fn((event: ToggleEvent) => event.preventDefault());
  menu.content.addEventListener("beforetoggle", cancelOpening, { once: true });
  menu.trigger.focus();

  await userEvent.keyboard("{ArrowUp}");
  expect(cancelOpening).toHaveBeenCalledTimes(1);
  await expectMenuState(menu, false);
  expect(document.activeElement).toBe(menu.trigger);

  await userEvent.keyboard("{ArrowDown}");
  await expectMenuState(menu, true);
  expect(document.activeElement).toBe(menu.first);
});

test("synchronizes when another native auto popover closes the menu", async () => {
  const menu = setup();
  const other = document.createElement("div");
  other.popover = "auto";
  document.body.append(other);

  menu.content.showPopover();
  await expectMenuState(menu, true);
  other.showPopover();
  await expectMenuState(menu, false);
  expect(other.matches(":popover-open")).toBe(true);
});

test.each(activationActions)("activates a link once with $label and follows its native fragment navigation", async ({ key }) => {
  const menu = setup();
  const url = location.href;
  const click = vi.fn();
  menu.first.addEventListener("click", click);
  menu.trigger.focus();
  await userEvent.keyboard("{ArrowDown}");
  await expectMenuState(menu, true);

  try {
    if (key === null) {
      await userEvent.click(menu.first.firstElementChild!);
    } else {
      await userEvent.keyboard(key);
    }

    await expectMenuState(menu, false);
    expect(click).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(location.hash).toBe("#menu-link-target"));
  } finally {
    if (location.href !== url) {
      history.replaceState(history.state, "", url);
    }
  }
});

test.each(activationActions)("activates a submit button once with $label and restores trigger focus", async ({ key }) => {
  const menu = setup();
  const form = document.createElement("form");
  form.id = "duplicate-form";
  document.body.append(form);
  menu.last.type = "submit";
  menu.last.setAttribute("form", form.id);

  const submit = vi.fn((event: SubmitEvent) => event.preventDefault());
  form.addEventListener("submit", submit);

  menu.trigger.focus();
  await userEvent.keyboard("{ArrowUp}");
  await expectMenuState(menu, true);
  expect(document.activeElement).toBe(menu.last);

  if (key === null) {
    await userEvent.click(menu.last);
  } else {
    await userEvent.keyboard(key);
  }

  await expectMenuState(menu, false);
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({ submitter: menu.last }));
  expect(document.activeElement).toBe(menu.trigger);
});

test("leaves focus where the activated item moved it", async () => {
  const menu = setup();
  menu.last.addEventListener("click", () => menu.outside.focus(), { once: true });

  menu.trigger.focus();
  await userEvent.keyboard("{ArrowUp}");
  await expectMenuState(menu, true);
  await userEvent.keyboard("{Enter}");

  await expectMenuState(menu, false);
  expect(document.activeElement).toBe(menu.outside);
});

test("initializes after invalid authored markup is repaired", async () => {
  document.body.innerHTML = `
    <pe-menu data-state="author">
      <button id="trigger" type="button" popovertarget="missing">Actions</button>
      <div id="popup" popover="auto"><button data-menu-item>Edit</button></div>
    </pe-menu>
  `;

  const host = document.querySelector<MenuElement>("pe-menu")!;
  const trigger = document.querySelector<HTMLButtonElement>("#trigger")!;
  const content = document.querySelector<HTMLDivElement>("#popup")!;
  const item = document.querySelector<HTMLButtonElement>("[data-menu-item]")!;

  expect(host.dataset.state).toBe("author");
  expect(trigger.hasAttribute("aria-expanded")).toBe(false);
  expect(content.hasAttribute("role")).toBe(false);
  expect(item.hasAttribute("tabindex")).toBe(false);

  trigger.setAttribute("popovertarget", content.id);
  await expectMenuState({ host, trigger, content }, false);
  await userEvent.click(trigger);
  await expectMenuState({ host, trigger, content }, true);
  expect(document.activeElement).toBe(item);
});

test("updates dynamic items and recovers focus when the focused item is removed", async () => {
  const menu = setup();
  const added = document.createElement("button");
  added.type = "button";
  added.setAttribute("data-menu-item", "");
  added.textContent = "Archive";

  await userEvent.click(menu.trigger);
  await expectMenuState(menu, true);

  menu.content.append(added);
  await vi.waitFor(() => {
    expect(added.getAttribute("role")).toBe("menuitem");
    expect(added.getAttribute("tabindex")).toBe("-1");
  });
  await userEvent.keyboard("{End}");
  expect(document.activeElement).toBe(added);

  added.remove();
  await vi.waitFor(() => expect(document.activeElement).toBe(menu.first));
  expect(added.hasAttribute("role")).toBe(false);
  expect(added.hasAttribute("tabindex")).toBe(false);
  expect(menu.content.matches(":popover-open")).toBe(true);

  menu.content.replaceChildren();
  await vi.waitFor(() => {
    expect(menu.content.matches(":popover-open")).toBe(false);
    expect(document.activeElement).toBe(menu.trigger);
  });

  menu.content.append(added);
  await expectMenuState(menu, false);
  await userEvent.click(menu.trigger);
  await expectMenuState(menu, true);
  expect(document.activeElement).toBe(added);
});

test("closes and restores the previous pair when the trigger is replaced while open", async () => {
  const menu = setup();
  const replacement = document.createElement("button");
  replacement.id = "replacement-trigger";
  replacement.type = "button";
  replacement.setAttribute("popovertarget", menu.content.id);
  replacement.textContent = "New actions";

  await userEvent.click(menu.trigger);
  await expectMenuState(menu, true);
  menu.trigger.replaceWith(replacement);

  const updated = { ...menu, trigger: replacement };
  await expectMenuState(updated, false);
  expect(menu.trigger.hasAttribute("aria-haspopup")).toBe(false);
  expect(menu.trigger.hasAttribute("aria-expanded")).toBe(false);
  expect(menu.trigger.hasAttribute("aria-controls")).toBe(false);
  expect(menu.trigger.hasAttribute("data-state")).toBe(false);
  expect(menu.content.getAttribute("aria-labelledby")).toBe(replacement.id);

  await userEvent.click(replacement);
  await expectMenuState(updated, true);
  expect(document.activeElement).toBe(menu.first);
});

test("closes and restores the old popup after retargeting a connected trigger", async () => {
  const menu = setup();
  const replacement = document.createElement("div");
  replacement.id = "replacement-menu";
  replacement.popover = "auto";
  replacement.setAttribute("aria-label", "New actions");
  replacement.innerHTML = '<button type="button" data-menu-item>Archive</button>';

  await userEvent.click(menu.trigger);
  await expectMenuState(menu, true);

  menu.content.before(replacement);
  menu.trigger.setAttribute("popovertarget", replacement.id);

  const updated = { ...menu, content: replacement };
  await expectMenuState(updated, false);
  expect(menu.content.isConnected).toBe(true);
  expect(menu.content.matches(":popover-open")).toBe(false);
  expect(menu.content.hasAttribute("role")).toBe(false);
  expect(menu.content.hasAttribute("aria-labelledby")).toBe(false);
  expect(menu.content.hasAttribute("data-state")).toBe(false);
  expect(menu.content.style.position).toBe("");
  expect(menu.first.hasAttribute("role")).toBe(false);
  expect(menu.trigger.getAttribute("aria-controls")).toBe(replacement.id);
  expect(replacement.getAttribute("aria-label")).toBe("New actions");
  expect(replacement.hasAttribute("aria-labelledby")).toBe(false);

  await userEvent.click(menu.trigger);
  await expectMenuState(updated, true);
  expect(document.activeElement).toBe(replacement.firstElementChild);
});

test("restores authored attributes and inline styles on disconnect and enhances on reconnect", async () => {
  document.body.innerHTML = `
    <pe-menu data-state="authored-host">
      <button id="trigger" type="button" popovertarget="popup"
        data-state="authored-trigger" aria-haspopup="dialog"
        aria-expanded="false" aria-controls="authored-target">Actions</button>
      <div id="popup" popover="auto" role="group" data-state="authored-popup"
        aria-labelledby="author-label"
        style="position: absolute; top: 3px !important; left: 4px; margin: 1px; color: red">
        <button type="button" role="option" tabindex="0" data-menu-item>Edit</button>
      </div>
    </pe-menu>
    <p id="author-label">Authored name</p>
  `;

  const host = document.querySelector<MenuElement>("pe-menu")!;
  const trigger = document.querySelector<HTMLButtonElement>("#trigger")!;
  const content = document.querySelector<HTMLDivElement>("#popup")!;
  const item = document.querySelector<HTMLButtonElement>("[data-menu-item]")!;
  const menu = { host, trigger, content };

  await userEvent.click(trigger);
  await expectMenuState(menu, true);
  await vi.waitFor(() => {
    expect(content.getBoundingClientRect().top)
      .toBeGreaterThanOrEqual(trigger.getBoundingClientRect().bottom - 0.5);
  });
  expect(content.getAttribute("aria-labelledby")).toBe("author-label");
  content.style.color = "green";

  host.remove();

  expect(content.matches(":popover-open")).toBe(false);
  expect(host.dataset.state).toBe("authored-host");
  expect(trigger.dataset.state).toBe("authored-trigger");
  expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(trigger.getAttribute("aria-controls")).toBe("authored-target");
  expect(content.dataset.state).toBe("authored-popup");
  expect(content.getAttribute("role")).toBe("group");
  expect(content.getAttribute("aria-labelledby")).toBe("author-label");
  expect(content.style.position).toBe("absolute");
  expect(content.style.top).toBe("3px");
  expect(content.style.getPropertyPriority("top")).toBe("important");
  expect(content.style.left).toBe("4px");
  expect(content.style.margin).toBe("1px");
  expect(content.style.color).toBe("green");
  expect(item.getAttribute("role")).toBe("option");
  expect(item.getAttribute("tabindex")).toBe("0");

  document.body.append(host);
  await expectMenuState(menu, false);
  trigger.focus();
  await userEvent.keyboard("{ArrowDown}");
  await expectMenuState(menu, true);
  expect(document.activeElement).toBe(item);
});

test("positions the open menu below the start of its trigger", async () => {
  const menu = setup();
  menu.trigger.style.cssText = "position: fixed; top: 40px; left: 45px; width: 90px; height: 30px";
  menu.content.style.cssText = "width: 160px; height: 120px; box-sizing: border-box";

  await userEvent.click(menu.trigger);
  await expectMenuState(menu, true);
  await vi.waitFor(() => {
    const anchor = menu.trigger.getBoundingClientRect();
    const popup = menu.content.getBoundingClientRect();
    expect(popup.left).toBeCloseTo(anchor.left, 0);
    expect(popup.top).toBeGreaterThanOrEqual(anchor.bottom - 0.5);
  });
});

test("flips and clamps the open menu by the viewport edges", async () => {
  const menu = setup();
  menu.trigger.style.cssText = "position: fixed; bottom: 3px; right: 3px; width: 90px; height: 30px";
  menu.content.style.cssText = "width: 160px; height: 120px; box-sizing: border-box";

  await userEvent.click(menu.trigger);
  await expectMenuState(menu, true);
  await vi.waitFor(() => {
    const anchor = menu.trigger.getBoundingClientRect();
    const popup = menu.content.getBoundingClientRect();
    expect(popup.bottom).toBeLessThanOrEqual(anchor.top + 0.5);
    expect(popup.left).toBeLessThan(anchor.left);
    expect(popup.left).toBeGreaterThanOrEqual(-0.5);
    expect(popup.top).toBeGreaterThanOrEqual(-0.5);
    expect(popup.right).toBeLessThanOrEqual(document.documentElement.clientWidth + 0.5);
  });
});

test("keeps a moved item enhanced under its new menu and restores its authored attributes", async () => {
  const destination = setup();
  const source = document.createElement("pe-menu");
  source.innerHTML = `
    <button id="more-actions" type="button" popovertarget="more-menu">More</button>
    <div id="more-menu" popover="auto">
      <button type="button" data-menu-item>Save</button>
      <button type="button" role="option" tabindex="0" data-menu-item>Share</button>
    </div>
  `;
  document.body.append(source);
  const moved = source.querySelector<HTMLButtonElement>("button:last-child")!;
  await expectMenuState(destination, false);
  expect(moved.getAttribute("role")).toBe("menuitem");

  destination.content.append(moved);
  await userEvent.click(destination.trigger);
  await expectMenuState(destination, true);
  await userEvent.keyboard("{End}");
  expect(document.activeElement).toBe(moved);
  expect(moved.getAttribute("role")).toBe("menuitem");
  expect(moved.getAttribute("tabindex")).toBe("-1");

  destination.host.remove();
  expect(moved.getAttribute("role")).toBe("option");
  expect(moved.getAttribute("tabindex")).toBe("0");
});

test("closes and rebinds an open trigger and popup transferred to another host", async () => {
  const receivingHost = document.createElement("pe-menu");
  document.body.append(receivingHost);
  document.body.insertAdjacentHTML("beforeend", menuMarkup);
  const previous = document.querySelectorAll<MenuElement>("pe-menu")[1];
  const trigger = previous.querySelector("button")!;
  const content = previous.querySelector<HTMLElement>("[popover]")!;
  const source = { host: previous, trigger, content };
  await userEvent.click(trigger);
  await expectMenuState(source, true);

  receivingHost.append(trigger, content);
  await expectMenuState({ host: receivingHost, trigger, content }, false);
  expect(previous.hasAttribute("data-state")).toBe(false);
  expect(content.getAttribute("role")).toBe("menu");
  await userEvent.click(trigger);
  await expectMenuState({ host: receivingHost, trigger, content }, true);

  receivingHost.remove();
  expect(content.hasAttribute("role")).toBe(false);
  expect(trigger.hasAttribute("aria-expanded")).toBe(false);
});
