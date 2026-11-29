# 公開 API の設計判断

同じ操作には同じ名前を使います。実際の状態を読む場所、初期状態の指定、イベントの詳細はコンポーネントの意味と標準要素の動作に合わせます。

## 状態と操作

| 対象 | 状態を読む API | 操作 |
| --- | --- | --- |
| Dialog、Popover、Tooltip、Collapsible | 読み取り専用の `isOpen` | `open()`、`close()`、`toggle()` |
| Menu Button | ポップアップの `:popover-open` | `popovertarget` またはポップアップの `showPopover()`、`hidePopover()`、`togglePopover()` |
| Accordion | 開いている項目を表す `value: string[]` | 項目を渡す `open(target)`、`close(target)`、`toggle(target)`。配列全体は `value` に代入できる |
| Tabs | 選択中のタブを表す `value: string \| null` | `select(value, options?)` または `value` への代入 |

引数やイベントの詳細は [コンポーネント仕様](plain-elements-plan.md#実装済みのコンポーネント) にあります。Dialog の `isOpen` は `<dialog>.open`、Popover は `:popover-open` を読みます。Accordion の標準構造の初期状態には `<details open>` を使います。Collapsible と Accordion の button と panel を使う構造では、それぞれの設定属性で初期状態を指定します。

開閉系の状態は `data-state="open"` と `data-state="closed"` で表します。Tabs のトリガーとパネルは選択状態を `data-state="active"` と `data-state="inactive"` で表します。属性を付ける要素や、複数トリガーでの状態は個別仕様を参照してください。

## トリガーとイベント

- Dialog、Popover、Tooltip の内部トリガーでは、各 `data-*-trigger` の空値と文字列 `"true"` が同じ意味です。ホストを ID で指定するトリガーには host の `id` を書きます。React が真偽値を文字列化した場合も同じように解釈します。[属性の解釈](../src/internal/dom.ts)・[変更履歴](../CHANGELOG.md)
- 標準のイベントは利用者から購読できます。追加するカスタムイベントは原則として `bubbles: true`、`composed: true` とし、公開する `detail` の型を明示します。
- イベントには、そのコンポーネントの要素や変更理由を含めます。既存の理由の値やフォーカスの挙動は個別仕様とテストに従います。既存パターンと意味が同じ場合は、既存の名前を使います。

## 過去の API 整理

Collapsible の旧 `show()` と `hide()` は、それぞれ `open()` と `close()` に移行済みです。旧 `open` プロパティから状態を読んでいた箇所は `isOpen` を使います。Dialog、Popover、Tooltip も現在は `isOpen` を公開しています。
