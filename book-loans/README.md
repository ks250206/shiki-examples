# book-loans

本の貸し出しを SQLite に記録するコマンドです。

最初にデータベースを作ります。

```bash
python3 -c "import sqlite3; sqlite3.connect('library.sqlite3').executescript(open('schema.sql').read())"
```

```bash
shiki run --policy policy.json -- lend 2 Sato
```

```bash
shiki run --policy policy.json -- shelf
```

```text
1 型とプログラミング言語 (貸出可)
2 数学ガール (Sato さんが貸出中)
3 吾輩は猫である (貸出可)
```

返すときは `return 2 Sato` です。

## 見どころ

- 実行できる SQL は `policy.json` に登録した文だけです。プログラムは名前で呼び、値は必ずパラメーターで渡します。
- `shiki check --policy policy.json` は、文の名前、パラメーターの個数、結果の列を実行前に確かめます。
- 貸し出しと履歴は 1 つのトランザクションで書きます。途中で `return Err(...)` すると、確定していない変更は取り消されます。
- 「1 冊は 1 人だけ」は表の制約で守り、違反を `NotAvailable` という業務の言葉に変えます。
- テストでは `Db.handle` がデータベースの代わりに答えるので、ファイルは要りません。
