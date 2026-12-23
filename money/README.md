# money

円建ての金額 `Yen` と、1 円も失わない按分を提供するライブラリです。`ledger` と `order-desk` がパス依存で使います。

```bash
shiki test
```

```bash
shiki prove src/split.shiki
```

## 見どころ

- `newtype Yen = Int` で、個数や税率との取り違えを型エラーにします。`Yen * Int` は書けますが、`Yen * Yen` は書けません。
- 計算の核は `src/split.shiki` の整数関数です。`split_evenly` の契約は「分けた金額の合計は元の金額に等しい」で、`shiki prove` がすべての入力について証明します。
- ループの不変条件と補題 `sum_push` で、証明器に帰納の 1 歩を示しています。
