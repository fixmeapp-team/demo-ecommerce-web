#!/usr/bin/env bash
# Scaffold a project into its folder. Run it inside the matching container, through the Makefile:
#   make new-php | new-rust | new-go | new-web
#
# The project is created in a temporary folder and then moved into place,
# because the target folder already exists in the repository.
set -euo pipefail

kind="${1:?usage: new-app.sh <php|rust|go|web>}"

case "$kind" in
  php)  target=backend-php ;;
  rust) target=backend-rust ;;
  go)   target=backend-go ;;
  web)  target=web ;;
  *) echo "unknown project kind: $kind" >&2; exit 1 ;;
esac

cd /workspace
tmp=".scaffold-$kind"

if [ -n "$(ls -A "$target" 2>/dev/null | grep -v '^\.gitkeep$' || true)" ]; then
  echo "$target already has files. Empty it first if you want to scaffold again." >&2
  exit 1
fi

rm -rf "$tmp"

case "$kind" in
  php)  laravel new "$tmp" ;;
  rust) laravel new "$tmp" --rust ;;
  go)   laravel new "$tmp" --go ;;
  web)  npm create vite@latest "$tmp" -- --template react-ts ;;
esac

mkdir -p "$target"
cp -a "$tmp"/. "$target"/
rm -rf "$tmp" "$target/.gitkeep"

echo "Created $target. Start it with: make up"
