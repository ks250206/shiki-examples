# life

端のない盤面のライフゲームです。Shiki のコマンドとしても、JavaScript のモジュールとしても使えます。

```bash
shiki run
```

JavaScript と TypeScript の型定義を作ります。

```bash
shiki build src/lib.shiki --target js --bindings typescript -o dist
```

```js
import { advance } from './dist/index.js'

console.log(advance('...\n###\n...', 1, 3, 3))
```

## 見どころ

- 盤面は生きたセルの集合です。大きさを決めないので、端の特別扱いがありません。
- 次の世代は「すべてのセルの隣を並べて数える」という 1 つの流れで書けます。
- `generator fn generations` は終わりのない列です。何世代まで見るかは、`take` や `nth` で使う側が決めます。
- `advance` は文字列と整数だけを受け渡すので、`index.d.ts` の型もそのまま読めます。
- グライダーの形はスナップショットテストで確かめます。変えたときは `shiki test -u` で更新します。
