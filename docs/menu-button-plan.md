# Menu Button 実装計画

Menu Button は、「その他の操作」などのボタンから単層のアクションメニューを開くコンポーネントです。ここでは `<pe-menu>` と `plain-elements/menu` を公開名として提案します。Menu Button の実装を依頼されたときに、この計画を使います。公開済みのコンポーネントは [実装済みの仕様一覧](plain-elements-plan.md#実装済みのコンポーネント) にあります。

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

| 操作 | 初回実装で確認する振る舞い |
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
- 開いたポップアップはトリガーの下の開始側に配置し、下に収まらないときは上を試します。最終位置はビューポート内に収めます。位置計算には [共有の計算処理](../src/internal/floating-position.ts) を確認し、必要な範囲を再利用します。見た目の CSS は作者が指定します。
- 動的に追加された項目に対応します。初期化前から開いている場合は実際の状態から同期し、既存のフォーカスを尊重します。
- トリガーや `popovertarget` の参照先が変わった場合、構造が一時的に不正になった場合、host が切断された場合は、以前の管理対象が開いていれば閉じます。その対象のリスナーを外し、管理した属性とインラインスタイルを復元します。host が接続中なら構造の監視を続け、必要な要素が揃った時点で再初期化します。host が切断されたときに監視を止めます。
- サブメニュー、コンテキストメニュー、チェック付き項目、無効項目、文字入力による項目検索、配置オプションは個別の追加機能として扱います。

## 実装と受け入れ条件

1. `src/menu.ts` にコンポーネントを実装し、`examples/menu.html` と `index.html` のデモ一覧を更新します。作者の HTML を保持し、上記の開閉とフォーカスを実際のブラウザで確認します。
2. `tests/menu.browser.test.ts` で、JavaScript による初期化前後の開閉、キー操作、操作後のフォーカス、標準イベント、動的な項目、切断と再接続、管理属性の復元を検証します。外側クリックと Tab 順は実際のブラウザ操作で確認します。テスト用のボタンを host の前後に置き、Tab は後ろのボタンへ、Shift+Tab はトリガーへ移ることを確認します。開いたままトリガーや参照先を入れ替えた場合も、以前のポップアップが閉じて管理属性が復元されることを検証します。
3. `src/index.ts` に一括登録と公開する型、`vite.config.ts` に ESM エントリー、`package.json` に `exports` と `sideEffects` を追加します。パッケージから `import "plain-elements/menu"` した場合と、一括 ESM または IIFE を読み込んだ場合に `pe-menu` が登録されることを確認します。[配布の構成](plain-elements-plan.md#ソースと配布)
4. `npm test`、`npm run typecheck`、`npm run build`、`npm run verify-exports` を実行します。既存の Popover を含む回帰テストと、Chromium、Firefox、WebKit の結果を確認します。環境上の理由で実行できなかった場合は、ブラウザ名と理由を報告します。
5. 公開 API が決まったら README、仕様一覧、ドキュメントサイトのコンポーネント一覧、使用例を同期します。サイト側を同じ環境で編集できない場合は、更新箇所と確定した API を引き継ぎに記載します。
