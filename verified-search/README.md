# verified-search

二分探索と挿入ソートのライブラリです。どんな配列を渡しても正しく動くことを `shiki prove` で証明しています。

```bash
shiki prove
```

| 関数 | 証明していること |
| --- | --- |
| `binary_search` | `Some` ならその位置に値がある。`None` なら配列のどこにもない |
| `insert_sorted` | 結果は昇順で、元の要素に 1 つ加えたものと過不足なく一致する |
| `insertion_sort` | 結果は昇順で、元の要素と過不足なく一致する |

実際のプログラムでは、標準の `sorted()` と `binary_search()` を使ってください。

## 見どころ

- `binary_search` の不変条件は「`low` より前はすべて小さく、`high` から後ろはすべて大きい」です。範囲が空になれば、値がないことがそのまま分かります。
- `insertion_sort` は `insert_sorted` の中身を見ず、契約だけを使って証明できます。
- `decreases` でループが必ず終わることも示しています。
- テストでは、乱数で作った配列について標準の `sorted()` と結果を比べます。
