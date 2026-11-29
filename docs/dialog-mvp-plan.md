# Dialog の仕様

`<pe-dialog>` は、作者が書いた `<dialog>` を `showModal()` で開きます。モーダル表示、モーダル外への操作の抑止、標準の `cancel`、`close`、`form method="dialog"` はブラウザが扱います。`<pe-dialog>` はトリガー、ラベル、状態、終了時のフォーカスを同期します。[実装](../src/dialog.ts)・[ブラウザテスト](../tests/dialog.browser.test.ts)・[例](../examples/dialog.html)

## マークアップ

```html
<button type="button" data-dialog-trigger="settings">設定</button>
<pe-dialog id="settings">
  <dialog>
    <h2 data-dialog-title>設定</h2>
    <p data-dialog-description>アカウントの設定を変更します。</p>
    <button type="button" data-dialog-close value="cancel">閉じる</button>
  </dialog>
</pe-dialog>
```

- host に管理対象の `<dialog>` を一つ置きます。`<dialog>` を管理するのは、最も近い祖先の `<pe-dialog>` です。同じ host に候補が複数ある場合は、最初の要素を使い、警告します。`aria-controls` のために必要なら `<dialog>` の ID を補います。
- トリガーの値には `<pe-dialog>` の ID を指定します。内部トリガーには空値または文字列 `"true"` を使えます。トリガーは複数置けます。
- `[data-dialog-close]` は同じ host 内に置きます。コントロールに文字列の `value` があれば `dialog.returnValue` に反映します。標準のフォームで閉じる場合は、フォームに `method="dialog"` を指定し、送信ボタンに `data-dialog-close` を付けずに使います。
- 明示された `aria-label` または `aria-labelledby` を尊重します。どちらもなければ `[data-dialog-title]` を `aria-labelledby` で参照します。`[data-dialog-description]` も、作者が `aria-describedby` を指定していない場合に関連付けます。

この例ではライブラリの読み込み後に `data-dialog-trigger` が動作します。JavaScript の読み込み前にも必要な操作は、別のリンクや通常のフォームなどで提供します。

## 開閉とフォーカス

- `<dialog data-dialog-dismiss>` を指定すると、最前面の管理対象 Dialog の外側に対する pointer down で閉じます。終了理由と `returnValue` はともに `"dismiss"` です。ライブラリは作者の `closedby` を変更しません。
- Escape や `requestClose()` による標準の `cancel` を購読できます。標準イベントを `preventDefault()` で取り消すと閉じません。`pe-dialog:cancel` は取り消した場合にも発火します。
- 閉じた後、フォーカスがまだ Dialog 内または文書のルートにある場合は、接続中の起点トリガーに戻します。すでに別の要素にフォーカスがある場合はそのままにします。
- 子 Dialog の開閉は親 Dialog の開閉と独立しています。子を閉じると、親を開いたまま子のトリガーへフォーカスを戻せます。

## CSS から読む状態

host、`<dialog>`、トリガーに `data-state="open"` または `"closed"` を設定します。トリガーでは、開いた起点だけが `"open"` になり、`aria-expanded="true"` が付きます。各トリガーには `aria-haspopup="dialog"` と `aria-controls` も設定します。

`<dialog>` には、入れ子の構造を示す `data-nested` と、開いた子 Dialog の有無を示す `data-nested-dialog-open` があります。`--nested-dialogs` は開いている祖先 Dialog の数です。自身が閉じていれば `0` になります。背景は `dialog::backdrop` で指定できます。[入れ子の例](../examples/dialog.html)・[入れ子のテスト](../tests/dialog.browser.test.ts)

## メソッドとイベント

| API | 振る舞い |
| --- | --- |
| `isOpen` | 管理対象の `dialog.open` を読む |
| `open(trigger?: HTMLElement)` | 閉じている Dialog を `showModal()` で開く。`showModal()` の例外は呼び出し元へ伝わる |
| `close(returnValue?: string)` | 開いている Dialog を閉じる |
| `toggle(trigger?: HTMLElement)` | 開閉を切り替える。開く場合にトリガーを使う |

`pe-dialog:open`、`pe-dialog:close`、`pe-dialog:cancel` はバブルし、`composed: true` です。`DialogEventDetail` は `dialog`、`trigger?`、`reason` を持ちます。cancel イベントでは `defaultPrevented` で標準イベントが取り消されたか確認できます。

`reason` は `"trigger"`、`"close-control"`、`"form"`、`"cancel"`、`"dismiss"`、`"programmatic"`、`"native"` のいずれかです。`open(trigger)` は `"trigger"`、引数なしの `open()` は `"programmatic"` になります。

トリガーの追加・削除や参照先の変更に追従します。管理を外れたトリガーの状態属性と ARIA は復元します。切断時はリスナー、observer、保留中の終了処理を破棄します。個々の属性の扱いはテストで確認できます。[ブラウザテスト](../tests/dialog.browser.test.ts)

## 検討事項

標準 API と共存させる場合は、`commandfor` と既存トリガーの関係、`closedby` と外側クリックの関係を検証します。終了時のアニメーションと Alert Dialog はそれぞれ別の検討事項です。動作を変更するときは、現在の終了理由、`cancel` の取り消し、入れ子のフォーカス復帰をテストで確認します。
