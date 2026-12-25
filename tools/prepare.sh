#!/bin/sh
# Copie les règles et les données de départ à côté de la fonction : une seule source, app/src/main/assets.
set -e
cd "$(dirname "$0")/.."
cp app/src/main/assets/core.js app/src/main/assets/seed.js supabase/functions/api/
