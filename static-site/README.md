# static-site

`content/` にある Markdown の記事から、目次と記事のページを `public/` に書き出します。

```bash
shiki run --policy policy.json
```

```text
public/index.html
public/hello.html
public/effects.html
```

記事のファイル名は `2026-04-01-hello.md` のように付けます。日付とアドレスはファイル名から、題名は最初の見出しから取ります。

## 見どころ

- 記事を読む `parse_post` と、サイトを組み立てる `build` は純粋な関数です。ファイルに触れるのは `src/main.shiki` だけです。
- ファイル名は、`splitn` の結果を配列のパターンで調べて分解します。
- 文字を差し込む箇所は `html.tag` が必ずエスケープします。HTML をそのまま入れる箇所は `html.raw_tag` なので、読めば見分けられます。
- `collect()?` で、1 件でも失敗すれば全体を `Err` にします。
