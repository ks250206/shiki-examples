#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist .cache

# Shiki resolves library sources. Fetch the matching browser modules and CLI
# from exactly the same revisions, including when the default branch advances.
extract() {
  local pkg=$1 repo=$2 dest=$3 rev cache=".cache/$2.git"
  shift 3
  rev=$(node -p "JSON.parse(require('fs').readFileSync('$pkg/shiki.lock')).packages.find(p=>p.name==='$repo').rev")
  if [[ ! -d $cache ]]; then git init --bare -q "$cache"; fi
  if ! git -C "$cache" cat-file -e "$rev^{commit}" 2>/dev/null; then
    git -C "$cache" fetch --quiet --depth=1 "https://github.com/ks250206/$repo.git" "$rev"
  fi
  mkdir -p "$dest"
  for file in "$@"; do git -C "$cache" show "$rev:$file" > "$dest/$(basename "$file")"; done
}

extract ui miyabi dist host/app.mjs host/dom.mjs host/state.mjs
extract ui iroha dist host/iroha.mjs styles/iroha.css
extract api keiyaku .cache/sdk scripts/generate.mjs scripts/sdk.mjs
extract e2e keiko .cache/driver driver/cli.mjs driver/chromium.mjs driver/fixture.mjs
node .cache/sdk/generate.mjs api/src/spec.shiki .cache/generated --commands
cp .cache/generated/src/commands.shiki ui/src/api.shiki
cp .cache/generated/openapi.json dist/
node_modules/.bin/tsc --target es2022 --module esnext --strict --outDir dist .cache/generated/client.ts
shiki build ui/src/lib.shiki --target js -o dist/ui.mjs
cp web/* dist/
