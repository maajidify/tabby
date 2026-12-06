#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p exports
for slide in 01-welcome 02-about-me 03-closing; do
  npm run remotion -- still index.jsx "$slide" "exports/$slide.png" --frame=0
  npm run remotion -- render index.jsx "$slide" "exports/$slide.mp4" --codec=h264 --pixel-format=yuv420p --muted
done
