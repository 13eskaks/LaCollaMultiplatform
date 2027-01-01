#!/bin/bash
# Genera la versió web de l'app a /docs, que és el que servix GitHub Pages.
#   npm run publica-web   i després commit i push de la carpeta docs
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .env.development; set +a
# Es publica a l'arrel del domini propi (DOMINI= buit torna a github.io). El DNS ha d'apuntar abans a GitHub Pages:
# amb el fitxer CNAME, l'adreça github.io redirigix al domini de seguida.
DOMINI="${DOMINI-lacolla.app}"
if [ -n "$DOMINI" ]; then export WEB_BASE_URL=""; else export WEB_BASE_URL="/LaCollaMultiplatform"; fi
DOCS="${DOCS:-../../docs}"
npx expo export --platform web --clear --output-dir dist-web
sed -i "s#%BASE%#$WEB_BASE_URL#g" dist-web/index.html
rm -rf "$DOCS"
mv dist-web "$DOCS"
# Qualsevol adreça interna obri l'app, i Jekyll no ha d'amagar la carpeta _expo
cp "$DOCS/index.html" "$DOCS/404.html"
touch "$DOCS/.nojekyll"
if [ -n "$DOMINI" ]; then echo "$DOMINI" > "$DOCS/CNAME"; fi
