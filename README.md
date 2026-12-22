# Quatre+

Application privée pour deux comptes. Utiliser Node.js 24 et un seul processus Node par dossier. Les données locales sont stockées dans des fichiers JSON. Les messages, leur état de lecture et les réponses aux questions sont chiffrés sur le serveur. Les images et les autres données nécessitent aussi une protection du disque et des sauvegardes.

## Mise à jour sous Windows

**Ne lance pas git pull dans le dossier qui contient les données.** La nouvelle version retire du suivi Git des fichiers qui existaient dans la précédente. Un changement de branche peut les supprimer.

1. Restreins l’accès au dépôt et renouvelle les secrets exposés. Remplace la clé TLS et le certificat sur le proxy. Traite séparément l’historique Git et les anciennes copies.
2. Arrête l’ancien processus Quatre+ et sauvegarde son dossier complet, y compris les fichiers cachés, dans un emplacement privé. Conserve les anciennes clés pour lire la sauvegarde.
3. Depuis PowerShell, installe la nouvelle version dans un dossier **neuf**. Adapte les chemins si nécessaire.

```powershell
Set-Location E:\
git clone --depth 1 --branch maintenance/harmonisation https://github.com/Nothrod/quatreplus.git Quatreplus-v2
Set-Location E:\Quatreplus-v2
npm ci
npm test
node scripts/import.js "E:\Quatreplus"
```

4. L’import lit les profils, les lieux, l’agenda, la musique, la galerie, les messages et les réponses. Il utilise les anciens fichiers de clés ou l’ancien MESSAGE_SECRET fourni dans l’environnement ou le fichier .env. Si l’ancien service utilisait une variable système, vérifie sa valeur et son origine avant de migrer. Une variable système a priorité sur le nouveau fichier .env au démarrage. Retire les anciennes valeurs de l’environnement du nouveau service.
5. Le nouveau fichier .env contient des mots de passe aléatoires pour les deux comptes et des secrets de session et de stockage renouvelés. Conserve-le dans un endroit sûr. Les anciennes sessions et les abonnements push ne sont pas repris. Les catalogues de questions et de « On a fait » proviennent du dépôt. Vérifie les éventuelles personnalisations locales. En cas d’échec, garde la source intacte et repars d’un dossier neuf.
6. Le serveur écoute par défaut sur 127.0.0.1, port 3006. Ton proxy HTTPS local doit **remplacer** X-Forwarded-Proto par https et transmettre l’adresse du client dans X-Forwarded-For. Utilise 127.0.0.1 comme cible. En production le navigateur doit passer par HTTPS.
7. Lance `npm start` depuis le nouveau dossier, vérifie les deux connexions, les photos et l’historique avant de modifier le service de démarrage. Si nécessaire, arrête cette instance et restaure la sauvegarde hors ligne.

## Première installation sans historique

Après `npm ci`, crée un fichier .env privé contenant MARC_PASSWORD et BLANDINE_PASSWORD distincts, SESSION_SECRET et MESSAGE_SECRET aléatoires et indépendants. Active NODE_ENV=production derrière le proxy HTTPS. Pour un essai local en HTTP, utilise NODE_ENV=development. Les paramètres VAPID sont facultatifs. Ne change jamais MESSAGE_SECRET sans migrer les archives.

## Vérification

`npm test` travaille sur des données fictives dans des répertoires temporaires. Vérifie également dans le navigateur les deux profils, l’envoi de photos, les notifications et la carte. Leaflet est fourni par npm. Les fonds de carte et la recherche d’adresses nécessitent une connexion aux services OpenStreetMap.
