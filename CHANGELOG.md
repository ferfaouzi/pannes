# Journal des changements

## 2.1.0

- Version en ligne : serveur Supabase, publication par GitHub Actions, sauvegarde quotidienne chiffrée.
- Droits : seul l'administrateur gère les comptes et peut maintenant les supprimer. Chef d'équipe et chef de ligne déclarent. Maintenancier, technicien méthode, ingénieur et chef de service interviennent et clôturent.
- Le déclarant peut corriger sa déclaration tant que personne ne l'a prise.
- Nouvel état « Réglage long ».
- Corrigé : en contournant l'écran, on pouvait enregistrer une panne déjà clôturée ou effacer son historique.
- Compte supprimé ou désactivé : l'agent est déconnecté à la synchronisation suivante.
- Le mot de passe de départ et les noms d'agents ne sont plus dans le code de la version en ligne.

## 2.0.0 (23/12/2026)

Corrigé par rapport à Pannes 1.2
- Restaurer une sauvegarde faisait perdre les chronos en cours.
- Un enregistrement échoué laissait un chrono fantôme à l'écran.
- Le rapport des 12 dernières heures oubliait les arrêts longs terminés récemment.
- Les données étaient dans un seul bloc de texte : remplacé par une base SQLite avec écriture complète ou annulée.

Gardé de Pannes 1.2
- Scan QR, chronos, clôture rapide, panne passée, texte allemand, sauvegarde, listes modifiables.

Nouveau
- Tableau de bord, rapport de panne complet, 6 états, 3 disponibilités avec historique.
- 96 équipements et 15 pièces tirés des PDF INSTA.
- Interventions avec diagnostic, pièces, photos, signature, test et validation.
- Stock : entrées, sorties, inventaire, réservations, alerte de minimum.
- MTBF, MTTR, disponibilité, coûts, techniciens, pannes répétitives, rapports PDF et Excel.
- Assistant local.
- 7 rôles, comptes, journal des opérations.
- Version PC, serveur de synchronisation, conflits.
- Sauvegarde protégée par mot de passe, avec photos.
- Thèmes clair et sombre, écrans téléphone, tablette et PC.

Interface en français seulement.
