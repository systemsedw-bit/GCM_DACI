#!/bin/bash
set -euo pipefail
cat ignis-pack/part*.b64 | base64 -d > /tmp/ignis-source.tar.xz
tar -xJf /tmp/ignis-source.tar.xz -C .
npm install --no-audit --no-fund
