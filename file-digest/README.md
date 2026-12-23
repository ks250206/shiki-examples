# file-digest

ファイルの CRC-32 を求めるコマンドです。zip や PNG と同じ検査値です。

```bash
shiki run --policy policy.json -- data/hello.txt data/numbers.txt
```

```text
363a3020  data/hello.txt
cbf43926  data/numbers.txt
```

CRC-32 は偶然の破損を見つけるためのもので、改ざんの検知には使えません。

## 見どころ

- 256 通りの表は `comptime { build_table() }` でコンパイル時に計算します。表を作る関数は、普通の純粋な関数です。
- 計算は `U32` で行うので、桁あふれを防ぐマスクは要りません。
- `Crc32` は途中経過を持つ値です。データを分けて渡しても結果は変わりません。
- `Task.all` で最大 4 ファイルを同時に読み、結果は渡した順に受け取ります。
