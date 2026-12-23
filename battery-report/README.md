# battery-report

充放電の測定データから、容量・エネルギー・効率を求め、グラフを描くコマンドです。

```bash
shiki run --policy policy.json -- data/cycle.csv --svg cycle.svg
```

```text
充電            200.0 mAh  721.5 mWh
放電            199.2 mAh  702.9 mWh
クーロン効率    99.6 %
エネルギー効率  97.4 %
```

![電圧と電流の時間変化](cycle.svg)

`data/cycle.csv` は計算で作った見本です。実際の電池の測定値ではありません。

## 見どころ

- CSV の `I/mA` と `time/s` は、`src/trace.shiki` で一度だけ `Quantity` に変えます。以降は「電流 × 時間 = 電気量」を型検査が確かめ、mA と A の取り違えは起きません。
- mAh や mWh への換算は、表示の直前に `format_unit` で行います。
- 充電と放電の積分は、電流の向きをそろえる関数を渡して 1 つの `integrate` で済ませています。
