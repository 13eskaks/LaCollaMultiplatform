#!/bin/bash
# Genera la versió web de l'app a /docs, que és el que servix GitHub Pages.
#   npm run publica-web   i després commit i push de la carpeta docs
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .env.development; set +a
export WEB_BASE_URL="${WEB_BASE_URL:-/LaCollaMultiplatform}"
DOCS=../../docs
npx expo export --platform web --clear --output-dir dist-web
sed -i "s#%BASE%#$WEB_BASE_URL#g" dist-web/index.html
rm -rf "$DOCS"
mv dist-web "$DOCS"
# Qualsevol adreça interna obri l'app, i Jekyll no ha d'amagar la carpeta _expo
cp "$DOCS/index.html" "$DOCS/404.html"
touch "$DOCS/.nojekyll"
