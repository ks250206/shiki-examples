# order-desk

注文を受け、在庫を取り置き、代金を請求する手順です。独自のエフェクトで、手順と実装を分けています。

```bash
shiki run
```

```text
aoi: beans x3 -> ¥5,400 税 ¥540 (pay-aoi-5940)
ren: beans x4 -> 商品 beans の在庫は残り 2 個です
aoi: grinder x1 -> 決済できませんでした: ¥52,800 は上限 ¥50,000 を超えています
ren: tea x1 -> 商品 tea は扱っていません
在庫 beans 2
在庫 grinder 2
```

## 見どころ

- `place_order` の `effects { FindPrice, Reserve, Release, Charge }` を読めば、この関数が外の世界に何を頼むかが分かります。
- `errdefer { Release(sku, count) }` は、取り置いた後に失敗したときだけ在庫を戻します。
- `run_order` は行変数 `e` を使います。純粋な実装を渡せば全体も純粋になり、状態を持つ実装を渡せば `State` だけが残ります。
- テストは操作の順番を記録する実装を渡します。モックのライブラリは要りません。
- `newtype Count = Int where ...` により、範囲外の数量は `place_order` に届きません。
