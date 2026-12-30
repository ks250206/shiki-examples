#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data
sqlite3 -bail data/rooms.sqlite3 <schema.sql
exec shiki run api --locked --policy policy.json -- "${1:-127.0.0.1:4173}" "${@:2}"
