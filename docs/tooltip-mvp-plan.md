# Tooltip の仕様

`<pe-tooltip>` は、ボタンなどのコントロールに短い補足説明を関連付けます。hover またはフォーカスで表示します。リンク、フォーム、ボタンを含むポップアップには [Popover](popover-mvp-plan.md) を使います。[実装](../src/tooltip.ts)・[ブラウザテスト](../tests/tooltip.browser.test.ts)・[例](../examples/tooltip.html)

## マークアップ

```html
<pe-tooltip>
  <button type="button" data-tooltip-trigger>保存</button>
  <span data-tooltip-content hidden>公開せずに下書きを保存します。</span>
</pe-tooltip>
```

- 管理対象の `[data-tooltip-content]` は host に一つ置きます。複数ある場合は最初の要素を使い、警告します。読み込み前の表示を抑えるには `hidden` を指定します。
- 内部トリガーの属性値は空文字列または `"true"` を使います。外部トリガーは `data-tooltip-trigger` に host の ID を指定します。トリガーは複数置けます。
- content に `role="tooltip"` と、必要なら生成 ID を設定します。各トリガーの `aria-describedby` に content の ID を追加し、作者が指定したトークンを保持します。
- host、content、トリガーに `data-state="open"` または `"closed"` を設定します。複数トリガーがある場合は、現在の表示に使うトリガーだけが `"open"` になります。

## 開閉と遅延

トリガーへの hover またはフォーカスで開きます。ポインターとフォーカスの状態に応じて閉じます。Escape と、開いているときのトリガーのクリックでも閉じます。タッチ操作には hover による開閉を適用しません。

マウスでは、トリガーから content へ移動する間も表示を保てるよう、二つの要素を結ぶ矩形と、ポインターが要素を離れた地点から相手の要素へ向かう三角形を使います。相手の要素に達する前にこの範囲を出ると、hover による表示を終了します。content からトリガーへ戻るときも同じように扱います。

| 設定属性 | 振る舞い |
| --- | --- |
| `data-tooltip-delay` | hover で開くまでのミリ秒。既定値は `0`。フォーカスやメソッドからの表示には適用しない |
| `data-tooltip-close-delay` | hover などで閉じるまでのミリ秒。既定値は `0` |
| `data-tooltip-delay-group` | 同じグループ名の Tooltip 間で hover を移すときに、開くまでの待ち時間を短縮する |
| `data-tooltip-skip-delay` | 同じグループで開くまでの待ち時間を省ける期間。単位はミリ秒。既定値は `0` |

連続して表示するときの切り替えと、ポインターが要素間の隙間を横切る動作は、遅延グループのテストにあります。[遅延と hover のテスト](../tests/tooltip.browser.test.ts)

## 位置とアニメーション

| 設定属性 | 値と既定値 |
| --- | --- |
| `data-tooltip-side` | `top`、`right`、`bottom`、`left`。既定値は `top` |
| `data-tooltip-align` | `start`、`center`、`end`。既定値は `center` |
| `data-tooltip-offset` | トリガーとの距離。既定値は `8` px |
| `data-tooltip-align-offset` | 交差軸方向への移動量。既定値は `0` px |
| `data-tooltip-collision-padding` | ビューポートの端との余白。既定値は `4` px |
| `data-tooltip-arrow-padding` | 矢印と content の端との最小距離。既定値は `5` px |

位置と遅延の属性は host または content に指定できます。content の値が優先されます。開いている content を `position: fixed` で配置し、必要なら反対側を試し、ビューポート内に収めます。スクロールやウィンドウのサイズ変更、`ResizeObserver` によるトリガー・content・矢印のサイズ変更に追従します。

content は実際の `data-side` と `data-align`、および `--anchor-width`、`--anchor-height`、`--available-width`、`--available-height`、`--transform-origin` を公開します。矢印は作者が content の直下に `[data-tooltip-arrow]` を置きます。中央に置けないときは矢印に `data-uncentered` が付きます。

content の `data-starting-style` と `data-ending-style` を使って CSS アニメーションを指定できます。ライブラリは終了時の CSS アニメーションやトランジションを待ってから content を `hidden` にします。

## メソッドとイベント

読み取り専用の `isOpen` と、`open(trigger?: HTMLElement)`、`close()`、`toggle(trigger?: HTMLElement)` を公開します。開くには位置の基準になるトリガーを渡すか、マークアップで登録します。

`pe-tooltip:open` と `pe-tooltip:close` はバブルし、`composed: true` です。`TooltipEventDetail` は `content`、`trigger?`、`reason` を持ちます。理由は `"hover"`、`"focus"`、`"trigger"`、`"escape"`、`"programmatic"` のいずれかです。

後から追加した外部トリガーにも対応します。切断時はリスナーと observer を破棄し、管理したトリガー・content・矢印の属性を復元します。[ブラウザテスト](../tests/tooltip.browser.test.ts)

## 検討事項

位置はビューポートを基準に計算します。clipping ancestor、論理方向を使った配置、タッチの長押しを扱う場合は、利用シーンと操作を別途定義します。
