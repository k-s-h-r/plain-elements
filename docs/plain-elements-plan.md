# Plain Elements の設計方針

Plain Elements は、作者が書いた HTML にアクセシブルな振る舞いを加える Web Components ライブラリです。作者が HTML と CSS を決め、ライブラリが操作や状態の同期を補います。CMS や静的サイトでの利用と、アプリケーションからのイベント購読や動的更新の両方を想定しています。

## ブラウザとライブラリが担う動作

コンポーネントを設計するときは、対象ブラウザで必要な振る舞いを一つずつ確認してください。

1. 表示、開閉、フォーカス、キー操作、支援技術に伝える意味について、利用者に見える振る舞いを決めます。JavaScript の読み込み前にどの内容や操作を利用できるかも明記します。
2. 標準 HTML や API が要件を満たす部分はブラウザに任せます。HTML だけで用途を満たせる場合は、その例を案内します。
3. 不足する操作や状態の同期を Custom Element で補います。ブラウザが開閉を管理する場合は、その状態から公開属性を同期します。

たとえば、Dialog のモーダル表示には `showModal()` を使います。Tabs は作者が書いたボタンに、タブ固有の選択状態、ARIA、矢印キー操作を加えます。Popover は表示をブラウザに任せ、入れ子の閉じ方をライブラリで制御します。標準動作への切り替えを検討するときも、既存の公開動作をブラウザテストと照合してください。[Dialog](dialog-mvp-plan.md)・[Tabs](tabs-mvp-plan.md)・[Popover](popover-mvp-plan.md)

## Light DOM と属性

- 作者が書いた host と子要素をそのまま使います。既存の要素を作成・削除・移動したり、ラップしたりする操作はコンポーネントの範囲外です。Shadow DOM、portal、`innerHTML` による描画も同様です。
- 変更する DOM 属性は各仕様で明記します。状態用の `data-*`、`aria-*`、`role`、`id`、`tabindex` と、動作に必要な `open`、`hidden`、`inert`、`popover` などが該当します。インラインスタイルは位置、寸法、開閉アニメーションの制御に必要な宣言に絞ります。
- コンポーネントは利用者向けの見た目を同梱しません。作者は公開された `data-*`、CSS カスタムプロパティ、標準セレクタでスタイルを指定します。host のレイアウトが不要なら作者の CSS で `display: contents` を指定できます。
- 接続時に要素を解決し、DOM や設定の変更に追従します。切断時にリスナー、observer、保留中の処理を破棄します。管理対象から外れた要素の属性の扱いは個別仕様と既存テストを確認します。新規実装では管理した属性や style 宣言の元の値を保持し、管理を終えるときに復元します。

属性名、イベント、命令的 API の共通方針は [公開 API の設計判断](api-consistency-decision.md) にあります。

## 実装済みのコンポーネント

| 用途 | コンポーネント | 主な動作 |
| --- | --- | --- |
| モーダルで確認や入力を行う | [Dialog](dialog-mvp-plan.md) | `<dialog>` のモーダル表示に、トリガー、ラベル、終了時の状態同期を加える |
| フォームなどの操作を含む非モーダルのポップアップを表示する | [Popover](popover-mvp-plan.md) | Popover API で表示し、閉じ方、フォーカス、位置を制御する |
| コントロールの補足説明を表示する | [Tooltip](tooltip-mvp-plan.md) | hover とフォーカスで説明を表示し、`aria-describedby` を設定する |
| 関連するパネルのうち一つを選ぶ | [Tabs](tabs-mvp-plan.md) | 選択状態、ARIA、キー操作を管理する |
| 関連する複数の開閉項目を管理する | [Accordion](accordion-mvp-plan.md) | `<details>` の動作にグループの状態とイベントを加える。button と panel を使う構造も利用できる |
| 独立したパネルをボタンで開閉する | [Collapsible](collapsible-mvp-plan.md) | 作者が別々に配置したボタンとパネルを関連付ける |

単独の開閉に標準の操作で足りるなら `<details>` と `<summary>` を使えます。FAQ などを排他的に開くには、対応ブラウザで複数の `<details>` に同じ `name` を付けます。状態の購読や追加の操作が必要になったら、Accordion または Collapsible の仕様を参照してください。[HTML Standard の details 仕様](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-details-element)

## ソースと配布

| ファイル | 役割 |
| --- | --- |
| [`src/index.ts`](../src/index.ts) | 全コンポーネントの登録と、公開クラス・型の再エクスポート |
| [`src/`](../src/) | 各コンポーネントの登録と実装。共有する処理は `src/internal/` に置く |
| [`vite.config.ts`](../vite.config.ts) | ESM の一括エントリーとコンポーネント別エントリー |
| [`vite.iife.config.ts`](../vite.iife.config.ts) | `src/index.ts` から全コンポーネントを含む IIFE を生成 |
| [`tsconfig.build.json`](../tsconfig.build.json) | TypeScript の宣言ファイルの出力 |
| [`package.json`](../package.json) | npm の `exports` と `sideEffects` |
| [`examples/`](../examples/) | 作者が記述する HTML と CSS の実例 |
| [`tests/`](../tests/) | 公開 API、属性、イベント、ブラウザ操作の回帰テスト |

CI は Node.js 22 と Playwright の Chromium、Firefox、WebKit を使います。採用する標準機能に個別の要件がある場合は、コンポーネントの仕様に記載してください。検証コマンドは [AGENTS.md](../AGENTS.md) にあります。

## 新規コンポーネントの計画

[Menu Button 実装計画](menu-button-plan.md) は、単層のアクションメニューを追加する場合の要件です。実装の着手範囲は個別の依頼で決めます。
