# Pannes

Application Android et page Web de suivi des pannes, avec un serveur gratuit (Supabase). Dépôt privé.

| Dossier | Contenu |
|---|---|
| `app/src/main/assets/core.js` | règles métier et droits, partagés par le téléphone et le serveur |
| `app/src/main/assets/seed.js` | machines, pièces et listes de départ, envoyées au serveur à la première mise en route |
| `supabase/migrations` | base : tables privées, sécurité par ligne sans aucune ouverture publique |
| `supabase/functions/api` | serveur : connexion, droits, synchronisation, photos |
| `tools/online.sh` | met l'adresse du serveur dans l'application et en retire les données |
| `tools/sauvegarde.mjs` | sauvegarde chiffrée, restaurable dans l'application |
| `tests/` | tests automatiques |

La mise en ligne est décrite dans `MISE-EN-LIGNE.md`.

## Tester

Il faut Node 22 et un PostgreSQL local jetable :

    npm ci
    PG_URL=postgres://postgres:test@127.0.0.1:5432/postgres npm test
    npm i --no-save playwright && npx playwright install chromium
    node tests/ui-5-en-ligne.js

Le code doit rester compatible avec Chrome 69 (Android 9) : pas de `?.`, `??`, ni `gap` en flex.
