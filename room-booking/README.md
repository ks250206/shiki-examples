# Hare Rooms — 会議室予約

3 部屋の予定を共有し、1 時間単位で予約を申請する Web アプリです。画面を Shiki から JavaScript にコンパイルし、同じオリジンで Shiki の HTTP API と SQLite を動かします。

![予約一覧](docs/rooms.png)

[スマートフォンの画面](docs/mobile.png)

## 起動

`shiki-examples/room-booking` で実行してください。Docker Compose があれば次のコマンドで起動できます。イメージは Linux amd64 用です。

```sh
docker compose up --build
```

`Hare Rooms` が表示されたら Chromium で [http://localhost:4173](http://localhost:4173) を開きます。ホスト名とポートは固定です。停止は Ctrl+C、データは Compose の `bookings` ボリュームに残ります。

### 手元の Shiki を使う

[Shiki CLI 0.14.1](https://github.com/ks250206/shiki-lang/releases/tag/v0.14.1)（Edition 2026）、Node.js 24、npm、Git、Bash と SQLite 3 の CLI を使います。Linux x86_64 で検証しています。Python は不要です。

```sh
npm ci
npm start
```

`npm start` は SDK と画面を生成し、`data/rooms.sqlite3` を初期化してからサーバーを起動します。初回だけ、日本時間の当日から 9 件のサンプルを登録します。ビルド済みのアプリを再起動する場合は `bash scripts/start.sh` で起動できます。

### 処理時間を調べる

[http://localhost:4173/metrics](http://localhost:4173/metrics) で、API のルートごとの件数と応答時間を Prometheus 形式で確認できます。予約番号ではなく `/api/bookings/:id` のような登録パターンで集計するので、予約が増えても系列は増えません。

リクエストの中でどの処理に時間がかかったかを調べるには、トレースを OpenTelemetry Collector に送ります。ポート 4318 で受け付ける Collector を起動してから実行してください。

```sh
bash scripts/start.sh 127.0.0.1:4173 --collector http://127.0.0.1:4318
```

送信先を変えるときは、[policy.json](policy.json) の `network` も変更してください。サーバーは Ctrl+C を受け取ると、処理中のリクエストに応答し、残りの計測データを送ってから終了します。`/metrics` に認証はありません。公開するアプリでは、外部から読めないようにしてください。

## 試す

1. 「新規予約」から一般利用者の「青木 花」を選び、予約名と日時を入力して申請します。9 時から 18 時開始までの各枠は 1 時間です。時刻は日本時間で扱います。
2. 一覧で「承認待ち」を選び、新しい予約を確認します。同じ部屋、日付、開始時刻で別の予約を申請すると重複のメッセージが出ます。
3. 右上のアカウントからログアウトします。管理者の「佐藤 直人」でログインし、予約の詳細から承認または却下します。却下するとその枠は再び利用できます。
4. 申請者に戻ると「自分の予約」から編集・削除できます。編集した予約は再び承認待ちになります。

**ローカル学習用のデモです。** 一覧はゲストにも公開し、2 人の利用者をパスワードなしで選択できます。個人情報は登録せず、インターネットには公開しないでください。セッションは SQLite に 1 時間保存するので、サーバーを再起動してもログイン状態が残ります。保存するのは Cookie のダイジェストだけです。

## 読みどころ

| 場所 | 役割 |
| --- | --- |
| [api/src/contract.shiki](api/src/contract.shiki) | kensa で入力規則を定義。keiyaku の操作定義から michi のルート、OpenAPI 3.1、型付き SDK を生成 |
| [api/src/main.shiki](api/src/main.shiki) | HTTP の受信と静的ファイルの配信。michi の CSRF 検査と、SQLite に保存する sekisho のセッション・権限判定を適用 |
| [api/src/telemetry.shiki](api/src/telemetry.shiki) | observe_michi でリクエストを計測し、DB を使う処理の時間を子スパンに記録 |
| [api/src/reservations.shiki](api/src/reservations.shiki) | shazo のトランザクションで一覧を取得。更新は所有者や状態を SQL の条件に含めて 1 文で実行 |
| [schema.sql](schema.sql)・[policy.json](policy.json) | 予約とセッションのテーブル、有効な予約だけを対象とする一意インデックスと、実行を許す名前付き SQL |
| [ui/src/lib.shiki](ui/src/lib.shiki) | miyabi でキー付きの行を描画し、iroha でフォームとダイアログを構成 |
| [web/app.mjs](web/app.mjs) | 生成した TypeScript クライアントを使って通信し、表示状態・検索・6 件ごとのページ分割を管理 |
| [e2e/src/lib.shiki](e2e/src/lib.shiki) | keiko で予約申請・再読み込み・承認・削除を検証 |

予約 API の仕様書は起動後に [openapi.json](http://localhost:4173/openapi.json) から読めます。セッション用の `/api/me`、`/api/login/{role}`、`/api/logout` はデモ専用です。

`scripts/build.sh` は各パッケージの `shiki.lock` と同じリビジョンからブラウザー用コード、SDK 生成ツール、テストドライバーを取得します。Shiki が生成する画面モジュールは HTTP の既定の本文上限 64 KiB を超えるため、アプリの `body_limit` は 512 KiB です。小規模な作例のため一覧は全件を取得します。

## テスト

起動中のサーバーを止め、ポート 4173 を空けてください。

```sh
npm ci
npx playwright install --with-deps chromium --only-shell
npm test
```

インストール済みの Chromium を使う場合は `CHROMIUM_PATH=/usr/bin/chromium npm test` でも実行できます。

Shiki の整形・型検査・lint・単体テスト後、一時 DB を使って実際に HTTP サーバーを起動します。標準の Keiko ドライバーに `--base-url http://localhost:4173` を渡します。旧来の `table.select`（比較用の `--legacy`）と既定の `michi.dispatch` に対して、DB を初期化し直して同じテストを実行します。[追加の統合テスト](scripts/integration.mjs) では 2 つのブラウザーコンテキストで競合、編集、権限、承認・却下、削除、ログアウトを確認します。最後にサーバーを再起動し、ログイン状態が残ることと、停止するまでの計測データが[テスト用の受信サーバー](scripts/collector.mjs)に届くことを確認します。
