#!/usr/bin/env bash
# Install all dependencies using the nvm-managed Node inside WSL.
set -e
export PATH="$HOME/.nvm/versions/node/v20.20.2/bin:$PATH"
cd "$(dirname "$0")/.."
node --version
npm --version
rm -rf node_modules client/node_modules server/node_modules
npm install --no-audit --no-fund
npm install --prefix server --no-audit --no-fund
npm install --prefix client --no-audit --no-fund
echo INSTALL_OK
