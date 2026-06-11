#!/usr/bin/env bash
# Start the production server (API + built client) inside WSL on :4000.
set -e
export PATH="$HOME/.nvm/versions/node/v20.20.2/bin:$PATH"
cd "$(dirname "$0")/.."
exec node server/index.js
