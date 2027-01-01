#!/usr/bin/env bash
# すべてのプロジェクトの書式・型・リント・テストと、証明を検査する。
#
#   scripts/check.sh            全プロジェクト
#   scripts/check.sh money life 指定したプロジェクトだけ
#
# shiki を PATH に置いて実行する。証明には Z3 が必要で、なければその旨を表示して飛ばす。
set -euo pipefail
cd "$(dirname "$0")/.."

# 契約がすべて証明できるモジュール。
declare -A proofs=(
  [money]=src/split.shiki
  [formula]=src/simplify.shiki
  [verified-search]=src/lib.shiki
)

if (($# > 0)); then
  projects=("$@")
else
  projects=(*/shiki.toml)
  projects=("${projects[@]%/shiki.toml}")
fi

for project in "${projects[@]}"; do
  echo "== $project"
  (
    cd "$project"
    shiki fmt --check .
    shiki check
    shiki lint
    shiki test
    if [[ -n "${proofs[$project]:-}" ]]; then
      if command -v z3 >/dev/null; then
        shiki prove "${proofs[$project]}" | tail -n 1
      else
        echo "z3 がないため ${proofs[$project]} の証明を飛ばしました"
      fi
    fi
  )
done
echo "すべて成功しました"
