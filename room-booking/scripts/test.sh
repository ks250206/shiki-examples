#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

for pkg in api ui e2e; do
  shiki fmt --check "$pkg"
  shiki check "$pkg" --locked
  shiki lint "$pkg"
done
shiki test api
shiki test ui
committed=$(<ui/src/api.shiki)
npm run build
diff -u <(echo "$committed") ui/src/api.shiki

# Test a fresh database; do not use or modify the developer's reservations.
tmp=$(mktemp -d)
trap 'for pid in ${helpers:-}; do kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; done; if [[ -n ${server:-} ]]; then kill "$server" 2>/dev/null || true; wait "$server" || true; fi; rm -rf "$tmp"' EXIT

node --input-type=module - "$tmp" <<'JS'
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const dir = process.argv[2];
const policy = JSON.parse(readFileSync("policy.json"));
policy.files.root = resolve("dist");
policy.databases.rooms.path = resolve(dir, "test.sqlite3");
policy.network = ["127.0.0.1:14318", "127.0.0.1:14190", "127.0.0.1:14125", "127.0.0.1:19000"];
policy.smtp[0].address = "127.0.0.1:14125";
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
# Start a helper process and wait until its log has the given text.
helpers=
start_helper() {
  local log=$1 text=$2
  shift 2
  "$@" >"$log" 2>"$log.err" &
  helpers+=" $!"
  for i in {1..100}; do if grep -q "$text" "$log" "$log.err"; then return; fi; sleep 0.2; done
  cat "$log" "$log.err"
  exit 1
}
jobs() { sqlite3 -cmd ".timeout 5000" "$tmp/test.sqlite3" "select count(*) from tehai_jobs where queue='$1' and state='$2'"; }
wait_jobs() {
  for i in {1..60}; do if test "$(jobs "$1" ready)$(jobs "$1" running)" = 00; then return; fi; sleep 0.5; done
  sqlite3 "$tmp/test.sqlite3" "select id,queue,state,attempt,last_error from tehai_jobs"
  exit 1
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
start_helper "$tmp/collector.log" ready node scripts/collector.mjs 14318 "$tmp/telemetry.jsonl"

# The notices of the suite are still waiting. The receiver refuses the first ones.
test "$(jobs hikyaku-webhook ready)$(jobs hikyaku-email ready)" = 33
export NOTIFY_SECRET=whsec_$(node -p 'require("crypto").randomBytes(32).toString("base64")')
start_helper "$tmp/notices.log" ready node scripts/receiver.mjs 14190 14125 1
start_server --collector http://127.0.0.1:14318 --notify http://127.0.0.1:14190/ --mail 127.0.0.1:14125
test "$(curl -fsS -H "Cookie: $cookie" "$base/api/me")" = member
test "$(curl -fsS -H "Cookie: $cookie" "$base/api/notices" | node -p 'JSON.parse(require("fs").readFileSync(0)).unread')" = 1
curl -fsS -X POST -H "Origin: $base" -H "Cookie: $cookie" "$base/api/logout"
test "$(curl -sS -o /dev/null -w '%{http_code}' -H "Cookie: $cookie" "$base/api/me")" = 401
trace=00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
for i in 1 2 3; do curl -fsS -o /dev/null -H "traceparent: $trace" "$base/api/bookings"; done
wait_jobs hikyaku-webhook
wait_jobs hikyaku-email
stop_server
node scripts/telemetry.mjs "$tmp/telemetry.jsonl"
echo "再起動後のログイン維持・未読のお知らせ・ログアウト OK"
test "$(jobs hikyaku-webhook "done")$(jobs hikyaku-email "done")" = 33
node scripts/notices.mjs "$tmp/notices.log"

if ! command -v "${MINIO:-minio}" >/dev/null; then
  echo "MinIO がないため、写真の検査は省略しました"
  exit
fi
export S3_ACCESS_KEY=rooms-test S3_SECRET_KEY=disposable-key S3_BUCKET=hare-rooms S3_REGION=us-east-1
start_helper "$tmp/storage.log" "photo storage ready" bash scripts/storage.sh 127.0.0.1:19000 "$tmp/photos"
start_server --photos http://127.0.0.1:19000
node scripts/photos.mjs
objects() {
  curl -fsS --noproxy '*' --aws-sigv4 "aws:amz:$S3_REGION:s3" --user "$S3_ACCESS_KEY:$S3_SECRET_KEY" \
    "http://127.0.0.1:19000/$S3_BUCKET?list-type=2" | grep -o '<Key>[^<]*' | sed 's/<Key>//'
}
test "$(objects | wc -l)" = 4
# Run the cleanup now instead of 20 minutes later. The photo in use must stay.
sqlite3 -cmd ".timeout 5000" "$tmp/test.sqlite3" "update tehai_jobs set due_at=0 where queue='photos' and state='ready'"
wait_jobs photos
test "$(objects)" = "$(sqlite3 "$tmp/test.sqlite3" "select object_key from room_photos")"
test "$(jobs photos failed)" = 0
stop_server
echo "使われていない写真の片付け OK"
