#!/bin/sh
# Prépare l'application en ligne : adresse du serveur mise dans l'application, données de départ retirées (elles viennent du serveur).
# Usage : tools/online.sh <dossier des fichiers> <adresse du serveur>
set -e
D=$1; URL=$2
case "$URL" in https://*|http://127.0.0.1:*) ;; *) echo "Adresse du serveur manquante ou sans https"; exit 1;; esac
printf 'window.CONFIG={server:"%s"};\n' "$URL" > "$D/config.js"
printf 'self.Seed={docs:function(){return []},admin:{pw:{}}};\n' > "$D/seed.js"
# L'application ne peut parler qu'à ce serveur.
HOST=$(printf '%s' "$URL" | cut -d/ -f1-3)
sed "s#connect-src \*#connect-src 'self' data: blob: $HOST#" "$D/index.html" > "$D/index.tmp"
grep -q "blob: $HOST;" "$D/index.tmp"
mv "$D/index.tmp" "$D/index.html"
