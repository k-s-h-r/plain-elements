# Popover の仕様

`<pe-popover>` は、フォームやリンクを含む非モーダルのポップアップです。ブラウザの Popover API で最前面の表示領域に出し、ライブラリが閉じ方、フォーカス、位置を管理します。[実装](../src/popover.ts)・[ブラウザテスト](../tests/popover.browser.test.ts)・[例](../examples/popover.html)

## マークアップ

```html
<pe-popover>
  <button type="button" data-popover-trigger>アカウント</button>
  <div data-popover-content hidden>
    <h2 data-popover-title>アカウント</h2>
    <p data-popover-description>現在のセッションを管理します。</p>
    <a href="/account">プロフィール</a>
    <button type="button" data-popover-close>閉じる</button>
  </div>
</pe-popover>
```

- 管理対象の `[data-popover-content]` は host に一つ置きます。複数あると最初の要素を使い、警告します。content には `role="dialog"`、`tabindex="-1"` と、必要に応じて生成 ID を設定します。
- 内部トリガーの値は空文字列または `"true"` を使います。他の場所に置くトリガーの値には host の ID を指定できます。閉じるボタンは content 内に置きます。
- 明示されたラベルと説明を尊重し、指定がなければ `[data-popover-title]` と `[data-popover-description]` を関連付けます。
- 例のように `hidden` を書くと読み込み前のちらつきを防げます。初期化で `popover="manual"` を設定した後に `hidden` を外し、以後はブラウザの popover 状態が表示を決めます。

## 開閉とフォーカス

現在の実装は `popover="manual"` を使い、`showPopover()` と `hidePopover()` で開閉します。`isOpen` は `:popover-open` から読み取ります。Popover API を使えるブラウザが必要です。

ライブラリは外側での主ボタンの pointer down と Escape を処理します。content と管理対象トリガーの外が「外側」です。一回の操作で閉じるのは、最前面の管理対象 Popover だけです。外側の操作で閉じたときは、操作先のフォーカスを尊重します。Escape や閉じるボタンなどで閉じたときは、フォーカスがまだ content 内にあれば、接続中の起点トリガーへ戻します。[外側操作とフォーカスのテスト](../tests/popover.browser.test.ts)

開いたときのフォーカス先は次の順で決めます。

1. `[data-popover-initial-focus]` を付けた要素
2. `[autofocus]` を付けた要素
3. 最初の表示中かつフォーカス可能な要素
4. content 自身

タッチから開く場合は、ソフトウェアキーボードがすぐ表示されないよう content 自身を優先します。Popover を開いたまま、ページの他の要素にもフォーカスを移動できます。

## CSS から読む状態と位置

host、content、トリガーに `data-state="open"` または `"closed"` を設定します。トリガーには `aria-haspopup="dialog"` と `aria-controls` を付けます。複数トリガーで共有するときは、起点のトリガーだけを `"open"` と `aria-expanded="true"` にします。

| 設定属性 | 値と既定値 |
| --- | --- |
| `data-popover-side` | `top`、`right`、`bottom`、`left`。既定値は `bottom` |
| `data-popover-align` | `start`、`center`、`end`。既定値は `center` |
| `data-popover-offset` | トリガーとの距離。既定値は `0` px |
| `data-popover-align-offset` | 交差軸方向への移動量。既定値は `0` px |
| `data-popover-collision-padding` | ビューポートの端との余白。既定値は `5` px |
| `data-popover-arrow-padding` | 矢印と content の端との最小距離。既定値は `5` px |

属性は host または content に指定できます。content の値が優先されます。位置は `position: fixed` で計算し、必要に応じて反対側に配置し、ビューポート内に収めます。開いている間はスクロール、ウィンドウのサイズ変更、`ResizeObserver` が使える場合はトリガー・content・矢印のサイズ変更に追従します。

実際の配置は `data-side` と `data-align` を参照します。content は `--anchor-width`、`--anchor-height`、`--available-width`、`--available-height`、`--positioner-width`、`--positioner-height`、`--transform-origin` を公開します。矢印を表示する場合は、作者が content の直下に `[data-popover-arrow]` を置きます。中央に置けないときは矢印に `data-uncentered` が付きます。

開閉のアニメーションは content の `data-starting-style` と `data-ending-style` を使って CSS で指定できます。ライブラリは終了時の CSS アニメーションやトランジションを待ってから `hidePopover()` を呼びます。[アニメーションのテスト](../tests/popover.browser.test.ts)

## メソッドとイベント

`isOpen` は読み取り専用です。`open(trigger?: HTMLElement)`、`close()`、`toggle(trigger?: HTMLElement)` を公開します。開くにはフォーカスと配置の基準になるトリガーを渡すか、マークアップで登録します。

`pe-popover:open` と `pe-popover:close` はバブルし、`composed: true` です。`PopoverEventDetail` は `content`、`trigger?`、`reason` を持ちます。理由は `"trigger"`、`"close-control"`、`"dismiss"`、`"escape"`、`"programmatic"`、`"native"` のいずれかです。標準の `beforetoggle` と `toggle` も利用できます。

動的なトリガーや設定の変更に追従します。管理対象から外れたときと切断時に、トリガー、content、矢印の管理属性とスタイルを復元します。content、ラベル、説明のために補った ID も元に戻します。[復元のテスト](../tests/popover.browser.test.ts)

## 検討事項

`popover="auto"` では、入れ子の外側での操作で親子とも閉じることがあります。切り替えを検討する場合は、どのポップアップを閉じるか、終了理由、フォーカスの移動を確認します。ライブラリの管理外にある popover との組み合わせでも確認します。[HTML Standard の light dismiss](https://html.spec.whatwg.org/multipage/popover.html#popover-light-dismiss)
