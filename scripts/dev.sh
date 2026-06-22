#!/bin/bash
# 競合ベンチマーク（独立アプリ）を dev 起動
#   bash scripts/dev.sh
# 楽天キーは親フォルダ（company/秘書/.env）に集約しているので読み込む（複製なし）。
cd "$(dirname "$0")/.."
if [ -f "../.env" ]; then set -a; . "../.env"; set +a; fi
# LLM はプラン内 Claude（既定モデル＝Opus）。APIキー不要。
export LLM_PROVIDER="${LLM_PROVIDER:-claude-cli}"
echo "📊 競合ベンチマーク → http://localhost:3100"
exec npx next dev --port 3100
