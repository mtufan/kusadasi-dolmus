#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

npm run build

REPO_URL="$(git remote get-url origin)"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

cp -R dist/. "$TMP_DIR/"
touch "$TMP_DIR/.nojekyll"

cd "$TMP_DIR"
git init -q
git checkout -q -b gh-pages
git add -A
git commit -q -m "Deploy kusadasi-dolmus to GitHub Pages"
git push -f "$REPO_URL" gh-pages
echo "Deployed cleanly to gh-pages!"
