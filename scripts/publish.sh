#!/bin/sh
# Check and build the app, then put the result on the gh-pages branch, which GitHub Pages serves.
set -e
cd "$(dirname "$0")/.."
npm run check
remote=$(git remote get-url origin)
name=$(git config user.name)
email=$(git config user.email)
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
# Keep the files the live page uses right now, so anyone mid-visit or on a cached copy isn't cut off.
if git -c credential.helper= -c credential.helper='!gh auth git-credential' clone -q --depth 1 -b gh-pages "$remote" "$out/.live"; then
  mkdir -p "$out/assets"
  for f in $(grep -oE 'assets/[A-Za-z0-9._-]+' "$out/.live/index.html" | sort -u); do
    if [ -f "$out/.live/$f" ]; then cp "$out/.live/$f" "$out/$f"; fi
  done
  rm -rf "$out/.live"
fi
cp -R dist/. "$out/"
touch "$out/.nojekyll"
cd "$out"
git init -q -b gh-pages
git add -A
git -c user.name="$name" -c user.email="$email" commit -q -m "Publish site"
# gh-pages only ever holds the latest build, so replacing it is intended.
git -c credential.helper= -c credential.helper='!gh auth git-credential' push -q -f "$remote" gh-pages
echo "Published. The live site updates in a minute or two."
