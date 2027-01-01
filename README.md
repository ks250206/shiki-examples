# shiki-examples

[Shiki](https://github.com/ks250206/shiki-lang) で書いた、小さく完結したプロジェクトの集まりです。どれも実際に使える題材を選び、Shiki らしい書き方の見本になるようにしています。

書き方の指針は [STYLE.md](STYLE.md) にまとめました。

## プロジェクト

| プロジェクト | 作るもの | 主に使う機能 |
| --- | --- | --- |
| [money](money/) | 金額と按分のライブラリ | `newtype`、演算子、契約の証明 |
| [formula](formula/) | 数式の簡約と微分 | 再帰する列挙型、構文解析、意味を保つことの証明 |
| [ledger](ledger/) | 仕訳帳から試算表 | 不変条件、`EnumMap`、CSV、パス依存 |
| [battery-report](battery-report/) | 充放電データの解析 | 単位付きの計算、グラフ |
| [log-lens](log-lens/) | ログを調べるコマンド | サブコマンド、逐次読み取り、終了コード |
| [order-desk](order-desk/) | 注文・在庫・決済 | 独自のエフェクト、行多相、`errdefer` |
| [release-gate](release-gate/) | 承認付きのリリース手順 | affine 型と型状態 |
| [pathfinder](pathfinder/) | 迷路とパズルの最短経路 | トレイト、関連型、優先度付きキュー |
| [task-api](task-api/) | HTTP API サーバー | 純粋なハンドラー、JSON、パターンによるルーティング |
| [room-booking](room-booking/) | 会議室予約のフルスタック Web アプリ | SQLite、認可、ジョブキュー、通知、S3 互換ストレージ、計測、OpenAPI、ブラウザー E2E |
| [uptime](uptime/) | サイトの死活監視 | 非同期、再試行、仮想の時計によるテスト |
| [life](life/) | ライフゲーム | ジェネレーター、集合、JavaScript への公開 |
| [verified-search](verified-search/) | 二分探索と挿入ソート | 配列の契約、ループの不変条件の証明 |
| [sensor-link](sensor-link/) | センサーとのバイナリ通信 | `@bitfield`、`@packet`、配列のパターン |
| [static-site](static-site/) | 静的サイトの生成 | Markdown、HTML のエスケープ、ファイルの読み書き |
| [book-loans](book-loans/) | 本の貸し出しの記録 | SQLite、トランザクション、`Db.handle` によるテスト |
| [ball-flight](ball-flight/) | ボールの軌道と最適な角度 | 微分方程式、最適化、単位 |
| [text-diff](text-diff/) | テキストの差分 | ジェネリクス、動的計画法、終了コード |
| [file-digest](file-digest/) | ファイルの検査値 | `comptime`、固定幅整数、`Task.all` |
| [stream-pipeline](stream-pipeline/) | 測定値の監視 | `Channel`、`defer`、`Console.capture` |
| [config-check](config-check/) | 設定ファイルの検査 | 失敗をすべて集める検査、INI |
| [bank-events](bank-events/) | 出来事で表す口座 | イベントソーシング、組の `match` |
| [curve-fit](curve-fit/) | 曲線の当てはめ | 自動微分、関数を受け取る関数 |
| [tic-tac-toe](tic-tac-toe/) | 負けない三目並べ | ゲーム木の探索、`Ord`、対話 |

初めて読むなら、`money`、`log-lens`、`order-desk` の順がおすすめです。

## 動かす

すべての作例を [Shiki 0.14.3](https://github.com/ks250206/shiki-lang/releases/tag/v0.14.3)（Edition 2026）で確認しています。`shiki` を PATH に置き、各プロジェクトのフォルダーで実行します。

```bash
cd log-lens
```

```bash
shiki run -- report --top 2 < data/app.log
```

ファイルや通信を使うプログラムには、許可する範囲を書いた `policy.json` を渡します。コマンドは各プロジェクトの README にあります。

## 検査する

[room-booking の検査](room-booking/#テスト) は専用の手順で実行します。ほかの作例の書式、型、リント、テスト、証明をまとめて検査します。証明には [Z3](https://github.com/Z3Prover/z3) が必要です（5.5.0 で確認）。

```bash
scripts/check.sh
```
