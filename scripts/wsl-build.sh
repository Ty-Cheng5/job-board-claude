#!/usr/bin/env bash
# Build the production client bundle inside WSL.
set -e
export PATH="$HOME/.nvm/versions/node/v20.20.2/bin:$PATH"
cd "$(dirname "$0")/../client"
npm run build
echo BUILD_OK
