#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

for pkg in api ui e2e; do
  shiki fmt --check "$pkg"
  shiki check "$pkg" --locked
  shiki lint "$pkg"
done
shiki test api
npm run build

# Test a fresh database; do not use or modify the developer's reservations.
tmp=$(mktemp -d)
trap 'if [[ -n ${server:-} ]]; then kill "$server" 2>/dev/null || true; wait "$server" || true; fi; rm -rf "$tmp"' EXIT

node --input-type=module - "$tmp" <<'JS'
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const dir = process.argv[2];
const policy = JSON.parse(readFileSync("policy.json"));
policy.files.root = resolve("dist");
policy.databases.rooms.path = resolve(dir, "test.sqlite3");
writeFileSync(resolve(dir, "policy.json"),JSON.stringify(policy));
JS
run_suite() {
  rm -f "$tmp/test.sqlite3" "$tmp/test.sqlite3-wal" "$tmp/test.sqlite3-shm"
  sqlite3 -bail "$tmp/test.sqlite3" <schema.sql
  shiki run api --locked --policy "$tmp/policy.json" -- 127.0.0.1:4173 "$@" > "$tmp/server.log" 2>&1 &
  server=$!
  for i in {1..180}; do
    if ! kill -0 "$server" 2>/dev/null; then cat "$tmp/server.log"; exit 1; fi
    if grep -q "Hare Rooms" "$tmp/server.log"; then break; fi
    sleep 1
  done
  grep -q "Hare Rooms" "$tmp/server.log" || { cat "$tmp/server.log"; exit 1; }
  node .cache/driver/cli.mjs e2e/src/lib.shiki --base-url http://localhost:4173
  test "$(sqlite3 "$tmp/test.sqlite3" "select count(*) from bookings where title='読書会'")" = 0
  node scripts/integration.mjs
  kill "$server"
  wait "$server" || true
  unset server
}
run_suite --legacy
run_suite
