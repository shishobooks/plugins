#!/bin/bash
# Builds the CBR Converter and writes a test plugin index for QA of Shisho's
# CBR work (shishobooks/shisho#1112). The index is the official one with the
# CBR Converter added, its ZIP served from this branch, so the plugin installs
# the way an admin installs it:
#
#   mise start:qa -- -empty -plugin-index https://raw.githubusercontent.com/shishobooks/plugins/qa-cbr-converter/qa/repository.json
#
# This branch is never merged. Run this from the repository root after
# changing the plugin, then commit qa/ and push the branch.
set -euo pipefail
BRANCH=qa-cbr-converter
RAW="https://raw.githubusercontent.com/shishobooks/plugins/$BRANCH"
ID=cbr-converter
VERSION=$(jq -r .version "plugins/$ID/manifest.json")
ZIP="qa/$ID-$VERSION.zip"

pnpm build >/dev/null
rm -f qa/*.zip
(cd "dist/$ID" && zip -qX "../../$ZIP" manifest.json main.js)
SHA256=$(shasum -a 256 "$ZIP" | awk '{print $1}')
MANIFEST="dist/$ID/manifest.json"

jq --arg id "$ID" --arg version "$VERSION" --arg url "$RAW/$ZIP" --arg sha "$SHA256" \
  --arg image "$RAW/plugins/$ID/logo.svg" --arg date "$(date +%Y-%m-%d)" \
  --slurpfile manifest "$MANIFEST" '
  .plugins = [.plugins[] | if .id == $id then
    .imageUrl = $image
    | .versions = [{
        version: $version,
        manifestVersion: $manifest[0].manifestVersion,
        releaseDate: $date,
        changelog: "## [\($version)] - \($date)\n\nA build for QA, from the qa-cbr-converter branch.\n",
        downloadUrl: $url,
        sha256: $sha
      } + (if $manifest[0].minShishoVersion then {minShishoVersion: $manifest[0].minShishoVersion} else {} end)
        + {capabilities: $manifest[0].capabilities}]
  else . end]' repository.json > qa/repository.json
echo "Wrote qa/repository.json and $ZIP ($SHA256)"
