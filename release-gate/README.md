# release-gate

レビューで承認されたリリースだけを本番に出せる API です。段階を型で表します。

```bash
shiki run
```

```text
差し戻し: ren: 移行手順がありません
差し戻し: 承認があと 1 人必要です
公開: 2.4.0+r2
稼働中: 2.4.0+r2
```

## 見どころ

`Release[Stage]` は affine な構造体です。間違った順序は、テストを書くまでもなく型エラーになります。

```shiki
deploy(submit(draft("1")), publish)
// error[SHK-T001]: expected release.Approved, found release.InReview

let first = draft("1")
let _ = submit(first)
let _ = submit(first)
// error[SHK-T013]: value already moved: release.Release[release.Draft] is affine
```

- 失敗するかもしれない操作は、失敗した場合にも値を返します。`deploy` に失敗すると `Release[Approved]` が戻り、レビューをやり直さずに再び試せます。
- フィールドは公開していないので、`Release[Approved]` を作れるのは `review` だけです。
