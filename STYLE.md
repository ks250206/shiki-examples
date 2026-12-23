# Shiki らしい書き方

このリポジトリのコードが従っている指針です。それぞれ、実際に使っている場所を挙げます。

## 1. 間違った値を作れなくする

検査を呼び出し側に任せず、型に持たせます。

- 意味の違う数は `newtype` で分けます。範囲があれば `where` に書き、`try_from` で一度だけ検査します（[`Count`](order-desk/src/purchase.shiki)、[`Title`](task-api/src/board.shiki)）。
- 複数のフィールドの関係は `invariant` に書きます（[`Entry`](ledger/src/journal.shiki)）。
- 手順の順番は、affine な構造体と段階の型で表します（[`Release[Stage]`](release-gate/src/release.shiki)）。
- 物理量は、入口で `Quantity` に変え、表示の直前に数へ戻します（[`trace`](battery-report/src/trace.shiki)）。

## 2. 計算は純粋に、作用は端に

`main` は「読む・計算する・書く」を並べるだけにします。

- 状態を変える処理は、次の状態を返す関数にします（[`handle`](task-api/src/api.shiki)、[`Summary.add_line`](log-lens/src/summary.shiki)）。
- `effects` には、本当に必要なものだけを書きます。何も書かない関数は純粋です。
- 外の世界への頼みごとは独自の `effect` にして、実装は後から渡します（[`place_order`](order-desk/src/purchase.shiki)）。
- コールバックを受け取る関数は行変数 `e` で効果を伝え、`Console` などに固定しません（[`probe`](uptime/src/probe.shiki)）。

## 3. 場合分けは列挙型と網羅的な `match`

- 自分で定義した列挙型の `match` では、列挙子をすべて書きます。`_` でまとめると、列挙子を増やしたときに直し忘れます（[`Account.category`](ledger/src/chart.shiki)）。
- 一致しなければ先へ進めない場合は `let ... else`、1 つの形だけに関心があれば `if let` を使います。
- 文字列を分けた結果も、配列のパターンで直接調べます（[`route`](task-api/src/api.shiki)）。
- すべての列挙子に値がある表は、`Map` ではなく `EnumMap` にします。

## 4. 失敗は値で返す

- 「ない」だけなら `Option`、理由が要るなら `Result` を返し、`?` でつなぎます。
- ライブラリの失敗は列挙型で表し、文章は `Display` に集めます（[`ParseError`](formula/src/parser.shiki)）。文字列にするのは `main` の近くだけです。
- `?` は最初の失敗で戻ります。入力の誤りを一度に全部知らせたいときは、失敗を配列に集めます（[`both`](config-check/src/checked.shiki)）。
- 途中まで進めた作業の取り消しは `errdefer` に書きます。成功と失敗の両方で要る後始末は `defer` です。
- `unwrap` はテストの中だけで使います。

## 5. 式と不変の値で書く

- `if`、`match`、ブロックは値になります。`let mut` に後から入れず、結果を直接束縛します。
- 構造体の変更は `{ 変えるフィールド, ..元 }` で書きます。
- 変換は `map`・`filter`・`fold` で、途中で抜ける処理や複数の状態を進める処理は、素直にループで書きます（[`find_path`](pathfinder/src/search.shiki)）。
- メソッドのつなぎが 3 段を超えて読みにくければ、途中の値に名前を付けます。

## 6. 約束は契約に書き、証明できる核を分ける

- 呼び出し側が守ることは `requires`、関数が保証することは `ensures` に書きます。
- 証明したい計算は、整数や単純な列挙型だけを使う小さなモジュールに分けます（[`split`](money/src/split.shiki)、[`simplify`](formula/src/simplify.shiki)）。
- 証明が通らないときは、まず本当に正しいかを疑います。`formula` の定数の畳み込みは、証明器が桁あふれを見つけたので範囲を限りました。

## 7. テストは振る舞いを名前にする

- `returns_the_stock_when_payment_fails` のように、関数名を読めば仕様が分かるようにします。
- 入力と結果の組が並ぶなら `@test(cases = [...])`、常に成り立つ性質なら `std.test` の `for_all_ints`、形を確かめるなら `@test(snapshot)` を使います。
- 時刻と通信は、ハンドラーか引数で差し替えます。テストで本当に待つことはしません。
- 公開する API のテストは `tests/` に、モジュールの内側のテストはソースの隣に置きます。

## 8. 名前とコメント

- 型と列挙子は `UpperCamelCase`、関数とフィールドは `snake_case`、定数は `UPPER_SNAKE_CASE` です。
- 公開する項目には `///` で、何を返すか、いつ失敗するかを書きます。
- `//` には、コードから読み取れない理由を書きます。
- 書式は `shiki fmt` に任せます。1 行は 100 文字を目安に、人が改行します。

## 版による違い

文字列の補間 `f"{x}"`、名前付き引数、引数の既定値は、配布版の Stage 2 フロントエンドだけで使えます。このリポジトリは、ソースからビルドした CLI（Stage 0）でも動くように、`format("{x}")` を使っています。
