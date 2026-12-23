# config-check

サーバーの設定ファイルを調べ、問題を一度にすべて表示するコマンドです。

```bash
shiki run --policy policy.json -- data/broken.ini
```

```text
server.host: 必須の項目です
server.port: 99999 は範囲の外です
server.workers: many は整数ではありません
log.level: loud は quiet・normal・verbose のどれでもありません
tls.key: certificate を書くなら必要です
```

問題があれば終了コード 1 で終わります。正しい例は `data/good.ini` です。

## 見どころ

- `?` は最初の失敗で戻ります。ここでは `both` で検査をつなぎ、両方の問題を残します。
- `Config` は、`Port` や `Workers` のように検査を通った値だけを持ちます。使う側で確かめ直す必要はありません。
- 証明書と鍵は `Option[Tls]` にまとめ、片方だけの設定を表せないようにしています。
