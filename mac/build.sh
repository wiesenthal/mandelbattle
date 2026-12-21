#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 build.py
out="../output/Mandelbattle"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
version=$(plutil -extract CFBundleShortVersionString raw mac/Info.plist)
name="Mandelbattle $version.app"
bundle="$work/$name"
contents="$bundle/Contents"
icons="$work/Mandelbattle.iconset"
mkdir -p "$contents/MacOS" "$contents/Resources" "$icons"
cp mac/Info.plist "$contents/"
cp "$out/Mandelbattle.html" "$contents/Resources/"
for n in 16 32 128 256 512; do
  sips -z "$n" "$n" mac/Mandelbattle.png --out "$icons/icon_${n}x${n}.png" >/dev/null
  sips -z "$((n*2))" "$((n*2))" mac/Mandelbattle.png --out "$icons/icon_${n}x${n}@2x.png" >/dev/null
done
iconutil -c icns "$icons" -o "$contents/Resources/Mandelbattle.icns"
xcrun clang -fobjc-arc -O2 -arch arm64 -arch x86_64 -mmacosx-version-min=14.0 \
  -framework Cocoa -framework WebKit mac/Mandelbattle.m -o "$contents/MacOS/Mandelbattle"
codesign --force --sign - "$bundle"
codesign --verify --strict "$bundle"
ditto -c -k --keepParent "$bundle" "$out/Mandelbattle-Mac.zip"
ditto "$bundle" "$out/$name"
codesign --verify "$out/$name"
