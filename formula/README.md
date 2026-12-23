# formula

変数 `x` を持つ整数式を読み、簡約し、微分するコマンドです。

```bash
shiki run -- "x * x + 3 * x" 5
```

```text
f(x)  = x * x + 3 * x    x = 5 のとき 40
f'(x) = x + x + 3    x = 5 のとき 13
```

構文エラーは位置と、必要だったものを示します。

```text
$ shiki run -- "x * (" 5
6 文字目: 数か x か開き括弧が必要ですが、式の終わりがありました
```

## 見どころ

- `src/expr.shiki` は再帰する列挙型と、網羅的な `match` です。式の種類を増やすと、直すべき場所を型検査が教えます。
- `src/simplify.shiki` の契約は「どんな `x` でも、簡約の前後で値が等しい」です。次のコマンドで証明できます。桁あふれする定数の畳み込みは証明が通らないので、`is_foldable` で範囲を限っています。
- `src/parser.shiki` の `Parser` は不変で、各メソッドが読んだ式と次の位置を返します。
- `tests/formula.shiki` は表の形のテストと、乱数で調べる性質テストを使い分けています。

```bash
shiki prove src/simplify.shiki
```
