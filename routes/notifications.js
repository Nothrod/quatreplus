const replaceFile = require('../store/write');
// routes/notifications.js
const express = require('express');
const router = express.Router();
const webpush = require('web-push');
const fs = require('fs');
const path = require('path');
const { users, saveStore } = require('../data/store');

// Configuration VAPID
const pushEnabled = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
if (pushEnabled) webpush.setVapidDetails(
    process.env.VAPID_EMAIL || 'mailto:test@example.com',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
);

// Fichier pour stocker les subscriptions push
const subscriptionsPath = path.join(__dirname, '../data/push-subscriptions.json');

// Charger les subscriptions
function loadSubscriptions() {
    if (fs.existsSync(subscriptionsPath)) {
        return JSON.parse(fs.readFileSync(subscriptionsPath, 'utf8'));
    }
    return { marc: [], blandine: [] };
}

// Sauvegarder les subscriptions
function saveSubscriptions(subs) {
    replaceFile(subscriptionsPath, JSON.stringify(subs, null, 2));
}

// Renvoyer la clé publique VAPID au frontend
router.get('/vapidPublicKey', (req, res) => {
    res.json({ publicKey: pushEnabled ? process.env.VAPID_PUBLIC_KEY : null });
});

// Enregistrer une subscription push
router.post('/subscribe', (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: 'Non connecté' });
    
    const subscription = req.body;
    const username = req.session.user.username;
    
    const subs = loadSubscriptions();
    
    // Vérifier si cette subscription existe déjà
    const exists = subs[username].some(s => s.endpoint === subscription.endpoint);
    if (!exists) {
        subs[username].push(subscription);
        saveSubscriptions(subs);
    }
    
    res.json({ success: true });
});

// Envoyer une notification à un utilisateur spécifique
router.post('/send', (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: 'Non connecté' });
    
    const { targetUser, title, body, icon, url } = req.body;
    
    const subs = loadSubscriptions();
    const targetSubs = subs[targetUser] || [];
    
    if (targetSubs.length === 0) {
        return res.json({ success: false, message: 'Aucun appareil enregistré' });
    }
    
    const payload = JSON.stringify({
        title,
        body,
        icon: icon || '/images/icon-192.png',
        url: url || '/'
    });
    
    // Envoyer à toutes les subscriptions de l'utilisateur cible
    const promises = targetSubs.map(subscription => {
        return webpush.sendNotification(subscription, payload).catch(err => {
            console.error('Erreur envoi notification:', err);
            // Si la subscription est invalide, on la retire
            if (err.statusCode === 410) {
                const subs = loadSubscriptions();
                subs[targetUser] = subs[targetUser].filter(s => s.endpoint !== subscription.endpoint);
                saveSubscriptions(subs);
            }
        });
    });
    
    Promise.all(promises).then(() => {
        res.json({ success: true });
    });
});

// Fonction utilitaire pour envoyer une notification (utilisable depuis d'autres routes)
async function sendNotification(targetUser, title, body, icon, url) {
    const subs = loadSubscriptions();
    const targetSubs = subs[targetUser] || [];
    
    if (targetSubs.length === 0) return;
    
    const payload = JSON.stringify({
        title,
        body,
        icon: icon || '/images/icon-192.png',
        url: url || '/'
    });
    
    const promises = targetSubs.map(subscription => {
        return webpush.sendNotification(subscription, payload).catch(err => {
            console.error('Erreur envoi notification:', err);
        });
    });
    
    await Promise.all(promises);
}

// routes/notifications.js (à ajouter à la fin du fichier, avant module.exports)

// 1. Récupérer les notifications en attente de l'utilisateur connecté
router.get('/pending', (req, res) => {
    if (!req.session.user || !req.session.user.username) return res.status(401).json({ error: 'Non connecté' });

    // ✅ CORRECTION : Extraire le username de l'objet session
    const currentUser = req.session.user.username;
    const userData = users[currentUser];

    if (!userData) return res.status(500).json({ error: 'Utilisateur introuvable' });

    const notifications = userData.pendingNotifications || [];

    // On vide le tableau car les notifs sont "livrées" au frontend
    if (notifications.length) {
        userData.pendingNotifications = [];
        saveStore(users);
    }

    res.json({ notifications });
});

// 2. (Optionnel) Ajouter une notification manuellement (utile pour tester)
router.post('/test', (req, res) => {
    if (!req.session.user || !req.session.user.username) return res.status(401).json({ error: 'Non connecté' });

    // ✅ CORRECTION : Utiliser .username pour la comparaison
    const { type, text, link } = req.body || {};
    const currentUsername = req.session.user.username;
    const otherUser = currentUsername === 'marc' ? 'blandine' : 'marc';

    if (!users[otherUser].pendingNotifications) {
        users[otherUser].pendingNotifications = [];
    }

    users[otherUser].pendingNotifications.push({
        id: Date.now().toString(),
                                               type: type || 'info',
                                               text: text || 'Notification de test',
                                               link: link || '/',
                                               createdAt: Date.now()
    });

    saveStore(users);
    res.json({ success: true });
});

module.exports = router;
module.exports.sendNotification = sendNotification;
