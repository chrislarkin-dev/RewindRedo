#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
D="${1:?Provide a private render directory}"
mkdir -p "$D"
clang++ -O3 -std=c++17 -fobjc-arc -framework Metal -framework Foundation -framework ImageIO -framework CoreGraphics render.mm -o "$D/render"
