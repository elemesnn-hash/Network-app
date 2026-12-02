#!/usr/bin/env bash
# Builds the web app for GitHub Pages into dist/.
# Needs EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY for the live version (without them it builds the demo).
set -euo pipefail
: "${EXPO_BASE_URL:=/Network-app}"
: "${EXPO_PUBLIC_SITE_URL:=https://elemesnn-hash.github.io${EXPO_BASE_URL}/}"
export EXPO_BASE_URL EXPO_PUBLIC_SITE_URL
rm -rf dist
npx expo export -p web
cp dist/index.html dist/404.html   # lets links like /event/123 open the app
touch dist/.nojekyll               # serve the _expo folder as-is
