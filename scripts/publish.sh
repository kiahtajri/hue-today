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
cp -R dist/. "$out/"
touch "$out/.nojekyll"
cd "$out"
git init -q -b gh-pages
git add -A
git -c user.name="$name" -c user.email="$email" commit -q -m "Publish site"
# gh-pages only ever holds the latest build, so replacing it is intended.
git -c credential.helper= -c credential.helper='!gh auth git-credential' push -q -f "$remote" gh-pages
echo "Published. The live site updates in a minute or two."
