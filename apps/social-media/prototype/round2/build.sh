#!/bin/sh
# Make the 15 pages of round 2 from src/. Run it after you change a file in src/.
set -eu
cd "$(dirname "$0")"
node build.mjs
