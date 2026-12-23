# log-lens

標準入力のログを調べるコマンドです。1 行ずつ処理するので、入力全体をメモリーに置きません。

```bash
shiki run -- report --top 2 < data/app.log
```

```bash
shiki run -- grep --level Error < data/app.log
```

```bash
shiki run -- check --max-errors 3 < data/app.log
```

`check` は、エラーが許容した件数を超えると終了コード 1 で終わります。CI やスクリプトから使えます。

## 見どころ

- サブコマンドは列挙型、オプションは構造体です。ヘルプは文書コメントから作られます。
- `Summary.add_line` は、1 行を加えた新しい集計を返す純粋な関数です。テストでは配列を畳み込み、`main` では標準入力を畳み込みます。
- 読めない行は捨てずに `unreadable` で数えます。
- `parse_entry` は `Option` と `?` で、形が合わない時点で `None` を返します。
- 並び順は `(Reverse(count), target)` というキーで表します。比較関数は書きません。
