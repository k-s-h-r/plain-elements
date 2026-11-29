# AGENTS.md

このファイルは、リポジトリ全体で作業するコーディングエージェント向けの共通指示です。ユーザーからの明示的な指示がある場合は、そちらを優先してください。

## Project Overview

- Plain Elements は、スタイルを持たないアクセシブルな UI primitive を提供する TypeScript 製 Web Components ライブラリです。
- 実装は framework 非依存で、Light DOM と progressive enhancement を採用します。
- 現在の主要コンポーネントは Dialog、Popover、Menu Button、Tooltip、Tabs、Accordion、Collapsible です。
- ライブラリ本体は `src/`、ブラウザテストは `tests/`、使用例は `examples/` にあります。
- ドキュメントサイトは別リポジトリ(`k-s-h-r/plain-elements-docs`)で管理されています。

## 作業前に読む文書

1. [設計方針](docs/plain-elements-plan.md)で、ブラウザとライブラリが担う動作、Light DOM の制約、対象コンポーネントの仕様を確認してください。
2. 既存コンポーネントを変更するときは、対象の仕様、`src/` の実装、`tests/` のブラウザテスト、`examples/` の順に照合してください。仕様とコードに差があれば、テストや公開デモで現行の公開動作を確かめ、依頼で指定された変更と区別してください。
3. Menu Button の変更には、[Menu Button 仕様](docs/menu-button-plan.md)の受け入れ条件を使ってください。

## Commands

- ルート依存関係を固定バージョンでインストール: `npm ci`
- デモ用開発サーバーを起動: `npm run dev`
- 全ブラウザテストを実行: `npm test`
- 単一テストファイルを実行: `npm test -- tests/dialog.browser.test.ts`
- headed browser でテストを実行: `npm run test:headed`
- 型チェック: `npm run typecheck`
- ESM、IIFE、型定義をビルド: `npm run build`
- Playwright のブラウザをインストール: `npx playwright install chromium firefox webkit`
- Linux でブラウザのシステム依存関係も入れる場合: `npx playwright install chromium firefox webkit --with-deps`
- ビルド後に `package.json` の `exports` を検証: `npm run verify-exports`

利用できる npm スクリプトは `package.json` にあります。

## Architecture and Code Style

- TypeScript の strict mode を維持し、公開 API とイベント detail には明示的な型を付けます。
- 既存コードに合わせ、インデントはスペース2つ、文字列はダブルクォート、文末にはセミコロンを使います。
- 実装量の削減とアクセシビリティの観点から、十分に使える platform API は積極的に使います。
- Shadow DOM は使いません。Custom Element は描画ではなく lifecycle、listener、observer、状態同期の境界として使います。
- 利用者が用意した HTML 構造を変更しません。要素の生成、ラップ、移動、並べ替え、削除、`innerHTML` の書き換え、portal の作成は避けてください。
- DOM に書き込む属性とインラインスタイルは、[設計方針](docs/plain-elements-plan.md#light-dom-と属性)と個別仕様で定めた範囲に限定します。
- public state は安定した `data-*` 属性で公開し、native event を隠さないでください。追加する custom event は原則として bubble かつ composed にします。
- 接続時に登録した event listener と observer は、切断時に必ず破棄します。動的な DOM 変更と再接続も考慮してください。
- コンポーネントの実装は、保守や挙動の検証がしやすいよう、小さく明示的で読みやすく保ちます。

## Testing

- テストは Vitest Browser Mode と Playwright の Chromium、Firefox、WebKit を使い、`tests/*.browser.test.ts` に配置します。CI の環境と手順は [CI 設定](.github/workflows/ci.yml)を参照してください。
- 振る舞いを変更した場合は、正常系だけでなく keyboard、focus、dismiss、動的 DOM、再接続、属性復元を必要に応じて検証します。
- accessibility に関わる `aria-*`、role、focus management、native semantics の後退をテストで防いでください。
- 各テストは DOM と mock を後始末し、実行順序に依存させないでください。
- 実装変更後は最低限 `npm test` と `npm run typecheck` を実行し、配布形式に影響する変更では `npm run build` も実行します。

## Documentation

- public API、属性、イベント、ブラウザ対応を変更するときは、このリポジトリのコンポーネント仕様と例を更新してください。ドキュメントサイトは別リポジトリの `k-s-h-r/plain-elements-docs` にあります。対応するページとデモも同期対象です。別リポジトリを編集できない作業環境では、引き継ぎに同期対象と差分を記録してください。
- 実装計画の変更は、対象コンポーネントと受け入れ条件が分かる形で記載してください。

## Git Workflow

- 変更は依頼範囲に限定し、無関係な差分を変更・削除しません。
- コミットを求められた場合は、既存履歴に合わせて変更内容を表す短い命令形のメッセージを使います。
- テストと型チェックが失敗した状態で完了扱いにせず、解消できない既存失敗は明示します。

## Boundaries

- `node_modules/` と `dist/` は生成物です。手動編集せず、対応するソースまたはビルド処理を変更してください。
- `package-lock.json` は手動編集せず、npm コマンドで更新します。
- 依存関係の追加、公開 API の互換性を壊す変更、browser support の縮小は、明示的な要件なしに行いません。
- accessibility のための native semantics や keyboard interaction を、見た目や実装の簡略化を理由に削除しません。
