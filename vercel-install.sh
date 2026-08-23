#!/bin/bash
set -euo pipefail

cat runtime-pack-fixed/part*.b64 > /tmp/ignis-runtime.b64
echo "9f7d3aa31e1692af6fc61664a9511a4bb3bedeb39af9dfda590559380556f8ea  /tmp/ignis-runtime.b64" | sha256sum -c -

base64 -d /tmp/ignis-runtime.b64 > /tmp/ignis-runtime.tar.xz
echo "d3a78c55a95ac36e790d2416ba047bd82f5accc8e28c48deb13b02076e0f7240  /tmp/ignis-runtime.tar.xz" | sha256sum -c -

tar -xJf /tmp/ignis-runtime.tar.xz -C .

cat > .env.production <<'ENVEOF'
VITE_SUPABASE_URL=https://zqkzzagwviapqfwkruex.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_MkZNE99uVrA3bvKBc9Dd6A_zROr6KQd
VITE_DEMO_AUTH=false
VITE_GOOGLE_AUTH_ENABLED=false
ENVEOF

npm install --no-audit --no-fund
