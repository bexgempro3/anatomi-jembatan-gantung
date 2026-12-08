#!/usr/bin/env bash
set -euo pipefail

mkdir -p assets/sfx

fetch_if_missing() {
  local out="$1"
  local url="$2"
  local trim="${3:-}"
  if [ -f "$out" ]; then
    echo "Cached: $out"
    return
  fi
  if [ -n "$trim" ]; then
    node scripts/sfx.mjs get --url "$url" --trim "$trim" --out "$out"
  else
    node scripts/sfx.mjs get --url "$url" --out "$out"
  fi
}

fetch_if_missing "assets/sfx/ocean_waves.wav" "https://cdn.freesound.org/previews/194/194047_2937289-hq.mp3" "0:18"
fetch_if_missing "assets/sfx/strong_wind.wav" "https://cdn.freesound.org/previews/567/567887_1866048-hq.mp3" "0:10"
fetch_if_missing "assets/sfx/traffic.wav"     "https://cdn.freesound.org/previews/637/637601_612689-hq.mp3"  "0:12"
fetch_if_missing "assets/sfx/ship_horn.wav"   "https://cdn.freesound.org/previews/541/541608_11213952-hq.mp3" "0:5.5"
fetch_if_missing "assets/sfx/metal_creak.wav" "https://cdn.freesound.org/previews/119/119468_1819253-hq.mp3" "0:3.0"
fetch_if_missing "assets/sfx/underwater.wav"  "https://cdn.freesound.org/previews/448/448460_9094364-hq.mp3" "0:7.0"
