#!/bin/bash
# Run under systemd as the owd user. Supply the reviewed Git commit.
set -euo pipefail
umask 077
base=/srv/owd
export HOME=$base/build PATH=$base/runtime/bin:/usr/bin:/bin
export NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=680
export SITE_URL=https://outletwholesaledistrubutors.com
[[ $(id -un) == owd && $1 =~ ^[a-f0-9]{40}$ ]]
cd "$HOME"
git clone --depth=1 --single-branch --branch main --quiet https://github.com/mrnguchi/owd.git "$1"
cd "$1"
[[ $(git rev-parse HEAD) == "$1" ]]
npm ci --no-audit --no-fund
npm run build
test -s .next/BUILD_ID
echo "Ready $1"
