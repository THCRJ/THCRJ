#!/usr/bin/env bash
set -euo pipefail
mkdir -p .neon-deploy/public
git archive FETCH_HEAD index.html sueca.html domino.html neon-city.html neon-damas-google.css neon-guest-board.js neon-guest-view.js neon-damas-guest.js | tar -x -C .neon-deploy/public
cat > .neon-deploy/wrangler.json <<'JSON'
{"name":"neon-play","compatibility_date":"2026-11-29","assets":{"directory":"./public"}}
JSON
test -s .neon-deploy/public/index.html
test -s .neon-deploy/public/sueca.html
test -s .neon-deploy/public/neon-city.html

test -s .neon-deploy/public/domino.html
