# Collapsible の仕様

## 位置づけ

Collapsible は、同じ host 内に作者が配置したボタンとパネルを関連付け、独立したパネルを開閉します。[実装](../src/collapsible.ts)・[ブラウザテスト](../tests/collapsible.browser.test.ts)・[例](../examples/collapsible.html)

## Accordion との使い分け

単独の開閉に標準の操作で足りる場合は `<details>` と `<summary>` を使えます。トリガーとパネルを別々に配置する場合や、ボタンとパネルの関係を API で扱う場合は Collapsible を使います。関連する複数の項目をグループとして制御する場合は [Accordion](accordion-mvp-plan.md) を選びます。

## 推奨マークアップ

```html
<pe-collapsible>
  <button type="button" data-collapsible-trigger>
    Project details
  </button>

  <section data-collapsible-panel aria-label="Project details">
    ...
  </section>
</pe-collapsible>
```

`<button>` は native interactive element として keyboard、focus、accessible name を持つ。panel は通常の flow content であり、内容に合う `<div>` / `<section>` などを作者が選ぶ。

この例では、ライブラリを読み込む前もパネルの内容を読めます。初期化すると `data-collapsible-open` の有無に合わせて表示を切り替えます。

## Parts

- `<pe-collapsible>`: lifecycle と open state の境界
- `[data-collapsible-trigger]`: 1 つ以上の trigger
- `[data-collapsible-panel]`: 1 つの panel。複数ある場合は最初を使う

parts は host 内に置く。nested `<pe-collapsible>` の parts は外側 host が管理しない。

## Open state

初期 open:

```html
<pe-collapsible data-collapsible-open>...</pe-collapsible>
```

state は以下へ同期する。

- host: `data-collapsible-open`、`data-state="open | closed"`
- trigger: `data-state="open | closed"`、`aria-expanded`
- panel: `data-state="open | closed"`、`hidden`

panel に ID がなければ生成し、trigger の `aria-controls` から参照する。

## Disabled

root disabled:

```html
<pe-collapsible data-collapsible-disabled>...</pe-collapsible>
```

trigger disabled:

```html
<button data-collapsible-trigger data-collapsible-disabled>...</button>
```

disabled 判定:

- root / trigger の `data-collapsible-disabled`
- native `<button disabled>`
- authored `aria-disabled="true"`

user click を無視し、`data-disabled` と `aria-disabled` を同期する。programmatic API と beforematch open は disabled によって禁止しない。

## Find in page

```html
<pe-collapsible data-collapsible-hidden-until-found>
  ...
</pe-collapsible>
```

または panel に `data-collapsible-hidden-until-found` を付ける。

閉じたパネルに `hidden="until-found"` を設定し、対応ブラウザで検索に一致して `beforematch` が発火するとパネルを開きます。トリガーによる開閉はこの機能に依存しません。

## Programmatic API

`isOpen` で状態を読み取ります。`open(trigger?: HTMLElement)`、`close(trigger?: HTMLElement)`、`toggle(trigger?: HTMLElement)` で開閉できます。`disabled` は `data-collapsible-disabled` を反映します。

開閉に応じて `data-collapsible-open` を更新します。この属性を外部から変更した場合も状態を同期します。

## Events

```txt
pe-collapsible:open
pe-collapsible:close
```

event は bubble / composed で、detail は以下を持つ。

```ts
{
  open: boolean;
  panel: HTMLElement;
  trigger?: HTMLElement;
  reason: "trigger" | "programmatic" | "attribute" | "beforematch";
}
```

## Panel size CSS variables

open panel の expanded size を測定し、inline CSS variables として公開する。

- `--collapsible-panel-height`
- `--collapsible-panel-width`

作者はこれらを transition / animation に使える。panel は `data-starting-style` / `data-ending-style` と animation lifecycle を管理し、finite CSS transitions / animations の完了後に `hidden` を適用する。

```css
[data-collapsible-panel] {
  height: var(--collapsible-panel-height);
  overflow: hidden;
  transition: height 150ms ease-out;
}

[data-collapsible-panel][data-starting-style],
[data-collapsible-panel][data-ending-style] {
  height: 0;
}
```

開くときは `data-starting-style` 適用中だけ `transition-duration: 0s` を一時的に上書きする。閉じた `hidden="until-found"` panel は `data-starting-style` を保持する。

## Dynamic DOM と cleanup

- childList と関連 data 属性、native disabled の変更を監視する
- trigger / panel の追加、削除、置換を再解決する
- listener と MutationObserver を disconnect 時に破棄する
- trigger / panel の ID、ARIA、hidden、style、state 属性を authored value へ戻す
- host の open state は public state として維持する

## 対象とする構造

一つの host に一つのパネルを置きます。パネルは作者の HTML に残り、ライブラリが表示を切り替えます。開閉は `pe-collapsible:open` と `pe-collapsible:close` で購読します。

## Test coverage

`tests/collapsible.browser.test.ts` で以下を検証する。

- custom element registration
- trigger / panel ARIA と生成 ID
- trigger interaction と custom events
- property / methods / attribute control
- disabled interaction
- hidden-until-found / beforematch
- dynamic DOM、nested host、disconnect restoration
