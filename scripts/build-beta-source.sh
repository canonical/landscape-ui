#!/usr/bin/env bash
set -euo pipefail

# The version comes from the prepared release metadata (debian/changelog).
version=$1
upstream=${version%-*}
output=$2
marker=$3
package=landscape-dashboard
source="${package}-${upstream}"
orig="${package}_${upstream}.orig.tar.gz"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$output" "$work/$source"
output=$(realpath "$output")
cp -r dist/{assets,icons,index.html,favicon.svg} "$work/$source/"
# Build the orig once for the Jammy source upload.
tar -C "$work" -czf "$work/$orig" "$source"
cp -r debian "$work/$source/"
(cd "$work/$source" && dpkg-buildpackage -S -sa --no-sign)
changes="$work/${package}_${version}_source.changes"
grep -Fx "Version: $version" "$changes"
grep -Fx "Source: $package" "$changes"

mkdir "$output/jammy"
cp "$work/$orig" "$work"/*.dsc "$work"/*.debian.tar.* "$work"/*.buildinfo "$output/jammy/"
# Launchpad routes by the signed .changes Distribution.
sed -e 's/^Distribution: .*/Distribution: jammy/' \
    -e "/^Changes:$/a\   * ${marker}:jammy" \
    "$changes" > "$output/jammy/${changes##*/}"
