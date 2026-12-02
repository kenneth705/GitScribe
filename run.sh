#!/usr/bin/env bash
# One-command launcher (macOS / Linux). Installs dependencies on first run, then starts
# GitScribe in development mode (UI hot-reloads). Use `./run.sh --built` to run the
# production build instead.
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required (v20 or newer): https://nodejs.org" >&2
  exit 1
fi
if [ ! -d node_modules ] || [ package.json -nt node_modules/.package-lock.json ]; then
  npm install
fi
if [ "${1:-}" = "--built" ]; then
  npm start
else
  npm run dev
fi
