# INSTA Maintenance AI 2027 : guide d'utilisation

Version 2.1.0. Elle marche hors ligne et envoie les changements au retour du réseau.

## 1. Installer sur un téléphone

1. Avant tout, si vous utilisez Pannes 1.2, ouvrez-la et faites une sauvegarde.
2. Copiez `INSTA-Maintenance-2.0.0.apk` sur le téléphone et ouvrez le fichier. Acceptez l'installation depuis cette source.
3. L'installation se fait par-dessus Pannes 1.2. Ne désinstallez pas l'ancienne : ses données seraient perdues. Au premier démarrage, son journal, ses machines, ses codes QR et ses chronos en cours sont repris.

Android 7 ou plus récent.

## 2. Première connexion

Chaque agent reçoit de l'administrateur un identifiant et un mot de passe provisoire, à changer à la première connexion. Administrateur : voir `MISE-EN-LIGNE.md`.

## 3. Une machine s'arrête

- **Avec un code QR** : Accueil > Scanner. Le chrono démarre. Au deuxième scan, l'écran de clôture s'ouvre. Un code inconnu peut être relié à une machine.
- **Sans code** : Accueil > « Machine arrêtée : lancer le chrono ».
- **Rapport complet** : bouton « Déclarer ». Le numéro, la date et l'heure se mettent seuls.

Priorités : A = Urgent, B = Court terme, C = Normal / jour.

## 4. De la déclaration à la clôture

1. Déclaration
2. Attribution à un technicien, ou « Je la prends »
3. Diagnostic et intervention : cause, action, photos avant et après, signature
4. Pièces : « Demander une pièce » réserve la pièce et peut mettre la panne en attente
5. Fin de l'intervention
6. Test de fonctionnement. S'il réussit, l'arrêt se termine à ce moment
7. Validation par un maintenancier, un technicien méthode, un ingénieur ou un chef de service
8. Clôture

Si le test ou la validation échoue, la panne reste ouverte et l'arrêt continue de compter.

Le **temps d'arrêt** compte seulement quand la machine est « Non disponible ».

## 5. Pièces de rechange

Entrée, sortie et inventaire se font sur la fiche de la pièce. Les pièces saisies dans une intervention sortent du stock automatiquement. Une alerte apparaît quand le stock libre (stock moins réservations) passe sous le minimum.

## 6. Statistiques et rapports

- **MTTR** : durée moyenne d'arrêt des pannes réparées.
- **MTBF** : temps de fonctionnement divisé par le nombre de pannes.
- **Disponibilité** : part du temps sans arrêt.

Choisissez la période, l'usine, la machine ou le technicien, puis « Rapport PDF » ou « Rapport Excel ». Les coûts restent à 0 tant que le coût horaire et le prix des pièces ne sont pas saisis.

## 7. Assistant

Il propose des causes, des contrôles, des pièces et des mesures de prévention à partir de l'historique de l'atelier et de règles générales de maintenance. Il fonctionne hors ligne et n'envoie rien. Ce n'est pas une intelligence artificielle en ligne. Chaque proposition indique son origine et doit être retenue ou écartée par un technicien.

## 8. Rôles

Chef d'équipe et chef de ligne déclarent. Maintenancier, technicien méthode, ingénieur et chef de service interviennent et clôturent. Seul l'administrateur gère les comptes. La liste exacte des droits est dans **Plus > Utilisateurs**. Il doit toujours rester au moins un administrateur.

## 9. Sauvegarde

**Plus > Sauvegarde**. Une sauvegarde chiffrée est faite chaque jour en ligne, sans les photos. Le mot de passe du fichier est conseillé. S'il est perdu, le fichier est illisible.

## 10. PC

Ouvrir la page Web de l'application avec le même compte que sur le téléphone.
