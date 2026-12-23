# task-api

タスク管理の HTTP API です。要求の処理は純粋な関数で、通信は `main` だけが行います。

```bash
shiki run --policy policy.json
```

別の端末から呼び出します。

```bash
curl -X POST -H 'content-type: application/json' -d '{"title":"牛乳を買う"}' http://127.0.0.1:8080/tasks
```

```bash
curl http://127.0.0.1:8080/tasks
```

| 要求 | 応答 |
| --- | --- |
| `GET /tasks` | 200 と一覧 |
| `POST /tasks` | 201 と追加したタスク。本文が正しくなければ 400 |
| `POST /tasks/{id}/done` | 200 と完了したタスク。なければ 404 |
| `DELETE /tasks/{id}` | 204。なければ 404 |

データはメモリーにだけ置くので、サーバーを止めると消えます。

## 見どころ

- `handle(board, request) -> (Board, Response)` は状態を受け取り、次の状態を返します。テストはソケットを開かず、要求を順に畳み込むだけです。
- ルーティングは、メソッドとパスの断片に対する `match` です。`["", "tasks", id, "done"]` のように、URL の形がそのままパターンになります。
- 失敗は `ApiError` にまとめ、状態コードへの対応は `handle` の 1 か所で決めます。
- `newtype Title` の `where` が、空の題名と長すぎる題名を防ぎます。
