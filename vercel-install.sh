#!/bin/bash
set -euo pipefail
cat ignis-pack/part*.b64 | base64 -d > /tmp/ignis-source.tar.xz
tar -xJf /tmp/ignis-source.tar.xz -C .
cat > .env.production <<'ENVEOF'
VITE_SUPABASE_URL=https://zqkzzagwviapqfwkruex.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_MkZNE99uVrA3bvKBc9Dd6A_zROr6KQd
VITE_DEMO_AUTH=false
ENVEOF
npm install --no-audit --no-fund
