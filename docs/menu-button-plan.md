# Menu Button

Menu Button は、「その他の操作」などのボタンから単層のアクションメニューを開くコンポーネントです。`import "plain-elements/menu"` で `<pe-menu>` を登録できます。同じモジュールから `MenuElement` クラスをインポートできます。[実装](../src/menu.ts)・[ブラウザテスト](../tests/menu.browser.test.ts)・[例](../examples/menu.html)

## ブラウザが開閉し、ライブラリがメニュー操作を加える

作者はトリガー、ポップアップ、項目を Light DOM に記述します。表示、最前面への配置、外側クリックによる終了には `popovertarget` と `popover="auto"` を使います。Plain Elements はメニューの ARIA とキーボード操作を加えます。項目を実行したときの終了と、トリガーに対する配置も担当します。

既存の `<pe-popover>` は、`role="dialog"` と独自の終了処理を持ちます。Menu Button は標準の Popover API を直接使い、既存の Popover の仕様とは独立して実装します。[Popover の仕様](popover-mvp-plan.md)・[HTML Standard の popover 仕様](https://html.spec.whatwg.org/multipage/popover.html)

## 作者が書く HTML

```html
<pe-menu>
  <button type="button" id="draft-actions" popovertarget="draft-menu">
    下書きの操作
  </button>
  <div id="draft-menu" popover="auto">
    <a href="/drafts/42/edit" data-menu-item>編集</a>
    <button type="submit" form="duplicate-draft" data-menu-item>複製</button>
  </div>
</pe-menu>

<form id="duplicate-draft" action="/drafts/42/duplicate" method="post"></form>
```

- host 直下にトリガーの `<button type="button">` を一つ置き、その直後に `popover="auto"` の要素を置きます。作者は両方に ID を指定し、ボタンの `popovertarget` にポップアップの ID を書きます。
- 項目にはポップアップ直下の `button` または `a[href]` に `data-menu-item` を付けます。初回は有効な項目を一つ以上置きます。利用できない操作はマークアップから外します。
- JavaScript を読み込む前も、Popover API 対応ブラウザではボタンで開閉でき、リンクやフォーム送信が標準の動作で動きます。メニュー固有の ARIA と `tabindex` は初期化で設定します。
- Popover API が使えない場合や、ボタン、ポップアップ、有効な項目が揃わない場合は、作者の HTML をそのままにします。動的変更で構造が揃ったら初期化します。API 非対応ブラウザにも必須の操作は、通常のリンクやフォームなどでも提供します。

## キーボードとフォーカス

| 操作 | 振る舞い |
| --- | --- |
| トリガーでクリック、Enter、Space | 標準のボタン操作で開閉する。開いたら先頭項目へフォーカスを移す |
| 閉じたトリガーで ArrowDown または ArrowUp | 開き、ArrowDown は先頭項目、ArrowUp は末尾項目へフォーカスを移す |
| メニュー内で ArrowDown または ArrowUp | 次または前の項目へフォーカスを移す。端から反対側へ戻る |
| Home または End | 最初または最後の項目へフォーカスを移す |
| 項目でクリック、Enter、Space | 項目を一度実行し、閉じる。リンク遷移やフォーム送信は元の要素の動作を使う。リンクでの Space にはクリックと同じ操作を加える |
| Escape | 標準の close request で閉じ、トリガーにフォーカスを戻す |
| 外側クリック | 標準の動作で閉じる。外側の操作先からトリガーへフォーカスを移し直さない |
| Tab、Shift+Tab | 項目間を Tab で巡回せず、メニューを閉じる。Tab はメニューの次にあるフォーカス可能要素へ、Shift+Tab はトリガーへ移る |
| 項目の実行後 | フォーカスがメニュー内に残っていた場合はトリガーに戻す。項目の操作がフォーカスを別の要素へ移した場合はその要素に留まる |

`beforetoggle` で開く操作が取り消された場合は、閉じた状態を維持し、フォーカスを移しません。別の `auto` popover を開くことで閉じる場合も、表示状態と ARIA を同期します。メニューが開いている間にフォーカス中の項目が外れた場合は、残った先頭項目へ移します。項目がなくなった場合は閉じ、接続中のトリガーへ戻します。

[WAI-ARIA APG の Menu Button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/)・[Menu and Menubar のキー操作](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/)

## 状態、配置、終了処理

- トリガーに `aria-haspopup="menu"`、`aria-expanded`、`aria-controls` を設定します。ポップアップは `role="menu"` とし、明示的な名前がなければ `aria-labelledby` でトリガーを参照します。項目に `role="menuitem"` と `tabindex="-1"` を設定し、項目へのフォーカスはライブラリが移します。
- 開閉は `:popover-open` から読み取ります。host、トリガー、ポップアップの `data-state` とトリガーの `aria-expanded` は標準の `toggle` に合わせて更新します。外部コードからの開閉とイベント購読には標準の Popover API を使います。
- 開いたポップアップはトリガーの下の開始側に配置し、下に収まらないときは上を試します。最終位置はビューポート内に収めます。位置の計算には [Popover と Tooltip の共有処理](../src/internal/floating-position.ts) を使います。見た目の CSS は作者が指定します。
- 動的に追加された項目に対応します。初期化前から開いている場合は実際の状態から同期し、既存のフォーカスを尊重します。
- トリガーや `popovertarget` の参照先が変わった場合、構造が一時的に不正になった場合、host が切断された場合は、以前の管理対象が開いていれば閉じます。その対象のリスナーを外し、管理した属性とインラインスタイルを復元します。host が接続中なら構造の監視を続け、必要な要素が揃った時点で再初期化します。host が切断されたときに監視を止めます。
- サブメニュー、コンテキストメニュー、チェック付き項目、無効項目、文字入力による項目検索、配置オプションは個別の追加機能として扱います。

## 受け入れ条件

1. [使用例](../examples/menu.html)を JavaScript 読み込み前と初期化後に操作し、どちらでもメニューを開閉してリンクやフォームを利用できることを確認します。
2. [ブラウザテスト](../tests/menu.browser.test.ts)で、キー操作、外側クリック、標準イベント、項目の追加と削除、切断と再接続、属性とスタイルの復元を検証します。Tab の移動先はメニューの後のボタン、Shift+Tab の移動先はトリガーです。開いた状態でトリガーや参照先を入れ替えたときは、以前のポップアップが閉じ、管理を終えた要素の属性が元に戻ります。
3. `plain-elements/menu` と一括 ESM は `MenuElement` を公開します。どちらかのモジュール、または一括 IIFE を読み込むと `pe-menu` が登録されます。
4. `npm test`、`npm run typecheck`、`npm run build`、`npm run verify-exports` を実行します。既存の Popover を含むテストを Chromium、Firefox、WebKit で確認します。
5. 公開 API を変更する場合は README、仕様一覧、ドキュメントサイトのコンポーネント一覧と使用例も更新します。
