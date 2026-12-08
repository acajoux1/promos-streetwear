#!/bin/sh
# Vérification locale complète : syntaxe JavaScript, syntaxe Python, suite de
# tests et version du cache du service worker. S'arrête au premier échec et
# renvoie son code, pour qu'un vert veuille dire « tout est passé ».
set -e
cd "$(dirname "$0")"

echo "— syntaxe JavaScript"
for fichier in app.js app-accueil.js app-fiche.js veille.js veille-moteur.js sw.js; do
    node --check "$fichier"
done

echo "— syntaxe Python"
python3 -m py_compile promo/*.py agents/*.py tests/*.py

echo "— suite de tests"
python3 -m unittest discover -p 'test*.py'

echo "— version du cache du service worker"
python3 -m promo.version_sw --verifier

echo "Tout est vérifié."
