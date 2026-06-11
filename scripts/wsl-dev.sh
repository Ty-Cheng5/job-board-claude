#!/usr/bin/env bash
# Dev mode inside WSL: Express API on :4000 + Vite dev server on :5173.
set -e
export PATH="$HOME/.nvm/versions/node/v20.20.2/bin:$PATH"
cd "$(dirname "$0")/.."
npm run dev
