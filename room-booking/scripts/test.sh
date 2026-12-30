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
trap 'if [[ -n ${collector:-} ]]; then kill "$collector" 2>/dev/null || true; fi; if [[ -n ${server:-} ]]; then kill "$server" 2>/dev/null || true; wait "$server" || true; fi; rm -rf "$tmp"' EXIT

node --input-type=module - "$tmp" <<'JS'
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const dir = process.argv[2];
const policy = JSON.parse(readFileSync("policy.json"));
policy.files.root = resolve("dist");
policy.databases.rooms.path = resolve(dir, "test.sqlite3");
policy.network = ["127.0.0.1:14318"];
writeFileSync(resolve(dir, "policy.json"),JSON.stringify(policy));
JS
start_server() {
  shiki run api --locked --policy "$tmp/policy.json" -- 127.0.0.1:4173 "$@" > "$tmp/server.log" 2>&1 &
  server=$!
  for i in {1..180}; do
    if ! kill -0 "$server" 2>/dev/null; then cat "$tmp/server.log"; exit 1; fi
    if grep -q "Hare Rooms" "$tmp/server.log"; then break; fi
    sleep 1
  done
  grep -q "Hare Rooms" "$tmp/server.log" || { cat "$tmp/server.log"; exit 1; }
}
stop_server() {
  kill "$server"
  wait "$server" || true
  unset server
}
run_suite() {
  rm -f "$tmp/test.sqlite3" "$tmp/test.sqlite3-wal" "$tmp/test.sqlite3-shm"
  sqlite3 -bail "$tmp/test.sqlite3" <schema.sql
  start_server "$@"
  node .cache/driver/cli.mjs e2e/src/lib.shiki --base-url http://localhost:4173
  test "$(sqlite3 "$tmp/test.sqlite3" "select count(*) from bookings where title='読書会'")" = 0
  node scripts/integration.mjs
}
run_suite --legacy
stop_server
run_suite

# Metrics are grouped by route pattern, not by booking ID.
metrics=$(curl -fsS http://localhost:4173/metrics)
grep -q 'http_route="/api/bookings/:id' <<<"$metrics"
if grep -qE 'http_route="/api/bookings/[0-9]' <<<"$metrics"; then echo "予約番号ごとの系列があります"; exit 1; fi

# A session must outlive the process that issued it.
base=http://localhost:4173
cookie=$(curl -fsS -D - -o /dev/null -X POST -H "Origin: $base" "$base/api/login/member" |
  sed -n 's/^[Ss]et-[Cc]ookie: \(__Host-sekisho=[0-9a-f]*\);.*/\1/p')
stop_server
# Applying the schema again, as start.sh does, must keep the session.
sqlite3 -bail "$tmp/test.sqlite3" <schema.sql
node scripts/collector.mjs 14318 "$tmp/telemetry.jsonl" > "$tmp/collector.log" &
collector=$!
for i in {1..50}; do if grep -q ready "$tmp/collector.log"; then break; fi; sleep 0.1; done
start_server --collector http://127.0.0.1:14318
test "$(curl -fsS -H "Cookie: $cookie" "$base/api/me")" = member
curl -fsS -X POST -H "Origin: $base" -H "Cookie: $cookie" "$base/api/logout"
test "$(curl -sS -o /dev/null -w '%{http_code}' -H "Cookie: $cookie" "$base/api/me")" = 401
trace=00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
for i in 1 2 3; do curl -fsS -o /dev/null -H "traceparent: $trace" "$base/api/bookings"; done
stop_server
node scripts/telemetry.mjs "$tmp/telemetry.jsonl"
echo "再起動後のログイン維持・ログアウト OK"
