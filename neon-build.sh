#!/usr/bin/env bash
set -euo pipefail
mkdir -p .neon-deploy/public
git archive FETCH_HEAD neon-imobiliario.html jogos.html index.html sueca.html domino.html neon-city.html neon-farm.html neon-damas-google.css neon-guest-board.js neon-guest-view.js neon-damas-guest.js | tar -x -C .neon-deploy/public
cat > .neon-deploy/wrangler.json <<'JSON'
{"name":"neon-play","compatibility_date":"2026-11-29","assets":{"directory":"./public"}}
JSON
test -s .neon-deploy/public/neon-imobiliario.html
test -s .neon-deploy/public/jogos.html
test -s .neon-deploy/public/index.html
test -s .neon-deploy/public/sueca.html
test -s .neon-deploy/public/neon-city.html
test -s .neon-deploy/public/neon-farm.html

test -s .neon-deploy/public/domino.html

git rev-parse FETCH_HEAD > .neon-deploy/public/neon-version.txt
cat > .neon-deploy/public/_headers <<'HEADERS'
/domino.html
  Cache-Control: no-store, max-age=0, must-revalidate
/domino
  Cache-Control: no-store, max-age=0, must-revalidate
/index.html
  Cache-Control: no-store, max-age=0, must-revalidate
/
  Cache-Control: no-store, max-age=0, must-revalidate
/sueca.html
  Cache-Control: no-store, max-age=0, must-revalidate
/neon-farm.html
  Cache-Control: no-store, max-age=0, must-revalidate
/neon-farm
  Cache-Control: no-store, max-age=0, must-revalidate
/neon-imobiliario.html
  Cache-Control: no-store, max-age=0, must-revalidate
/neon-imobiliario
  Cache-Control: no-store, max-age=0, must-revalidate
/jogos.html
  Cache-Control: no-store, max-age=0, must-revalidate
/neon-version.txt
  Cache-Control: no-store
HEADERS
