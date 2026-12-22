const replaceFile = require('../store/write');
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { keyFor, encrypt, decrypt } = require('../store/secure');

// ➕ 1. IMPORT DU STORE GLOBAL POUR LES NOTIFICATIONS
const { users, saveStore } = require('../data/store');

const dataDir = path.join(__dirname, '../data');
const messagesPath = path.join(dataDir, 'messages.json');
const metaPath = path.join(dataDir, 'messaging-meta.json');
const keyPath = path.join(dataDir, '.encryption-key');

if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

// ==========================================
// 🔐 CHIFFREMENT AES-256-GCM
// ==========================================
const encryptData = value => encrypt(value, keyFor(keyPath, process.env.MESSAGE_SECRET, true));
const decryptData = value => decrypt(value, keyFor(keyPath, process.env.MESSAGE_SECRET));

function readData(file, fallback) {
    if (!fs.existsSync(file)) return fallback;
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const data = raw?.encrypted ? decryptData(raw) : raw;
    if (!data || typeof data !== 'object' || Array.isArray(data) !== Array.isArray(fallback)) {
        throw new Error('Format de messagerie inconnu');
    }
    return data;
}

function getMessages() {
    return readData(messagesPath, []);
}

function saveMessages(messages) {
    replaceFile(messagesPath, JSON.stringify(encryptData(messages), null, 2));
}

function getMeta() {
    return readData(metaPath, {});
}

function saveMeta(meta) {
    replaceFile(metaPath, JSON.stringify(encryptData(meta), null, 2));
}

// ==========================================
// UTILS
// ==========================================
function getUserName(user) {
    if (!user) return 'Anonyme';
    if (typeof user === 'string') return user;
    if (typeof user === 'object') {
        return (user.username || user.name || user.pseudo || user.user || user.login || 'Anonyme');
    }
    return 'Anonyme';
}

// ==========================================
// ROUTES API
// ==========================================
router.get('/', (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: 'Non connecté' });
    const userName = getUserName(req.session.user);
    const enrichedMessages = getMessages().map(m => {
        const authorName = getUserName(m.author);
        return { ...m, author: authorName, isMe: authorName.toLowerCase() === userName.toLowerCase() };
    });
    res.json({ messages: enrichedMessages, currentUser: userName });
});

router.get('/unread', (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: 'Non connecté' });
    const userName = getUserName(req.session.user);
    const lastRead = getMeta()[userName] || 0;

    const count = getMessages().filter(m => {
        const authorName = getUserName(m.author);
        return authorName.toLowerCase() !== userName.toLowerCase() && new Date(m.timestamp).getTime() > lastRead;
    }).length;

    res.json({ count });
});

router.post('/read', (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: 'Non connecté' });
    const meta = getMeta();
    meta[getUserName(req.session.user)] = Date.now();
    saveMeta(meta);
    res.json({ success: true });
});

// 🆕 ROUTE POST MODIFIÉE POUR ACCEPTER LES PHOTOS
router.post('/', (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: 'Non connecté' });

    const userNameRaw = getUserName(req.session.user);
    const userName = userNameRaw.toLowerCase(); // 'marc' ou 'blandine'
    const { text = '', photo } = req.body || {};
    if (typeof text !== 'string' || (photo != null && typeof photo !== 'string')) {
        return res.status(400).json({ error: 'Message invalide' });
    } // 🆕 Récupération de la photo

    // 🆕 Validation : il faut au moins du texte OU une photo
    if ((!text || !text.trim()) && !photo) {
        return res.status(400).json({ error: 'Message vide' });
    }

    let cleanText = '';
    if (text) {
        if (text.length > 1000) return res.status(400).json({ error: 'Message trop long (max 1000 caractères)' });
        cleanText = text.trim();
    }

    let photoData = null;
    if (photo) {
        // 🆕 Vérification basique du format base64 image
        if (!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo)) {
            return res.status(400).json({ error: 'Format de photo invalide' });
        }
        // 🆕 Limite de taille approx 5MB en base64 (7MB pour être large)
        if (photo.length > 7 * 1024 * 1024) {
            return res.status(400).json({ error: 'Photo trop lourde (max 5MB)' });
        }
        photoData = photo;
    }

    const messages = getMessages();
    const messageObj = {
        id: Date.now().toString(),
            author: userNameRaw,
            timestamp: new Date().toISOString()
    };

    if (cleanText) {
        messageObj.text = cleanText;
    }
    if (photoData) {
        messageObj.photo = photoData; // 🆕 Ajout de la photo au message
    }

    messages.push(messageObj);

    if (messages.length > 500) messages.splice(0, messages.length - 500);
    saveMessages(messages);

    // ➕ 2. NOUVEAU : Ajouter une notification en attente pour l'autre personne
    const otherUser = userName === 'marc' ? 'blandine' : 'marc';
    const displayName = userName === 'marc' ? 'Marc' : 'Blandine';

    if (!users[otherUser]) users[otherUser] = {}; // Sécurité
    if (!users[otherUser].pendingNotifications) {
        users[otherUser].pendingNotifications = [];
    }

    // 🆕 Texte de notification adapté selon le contenu
    let notificationText = '';
    if (cleanText && photoData) {
        notificationText = `${displayName} t'a envoyé un message avec une photo 📷`;
    } else if (photoData) {
        notificationText = `${displayName} t'a envoyé une photo 📷`;
    } else {
        notificationText = displayName + " t'a envoyé un message";
    }

    users[otherUser].pendingNotifications.push({
        id: Date.now().toString(),
                                               type: 'chat',
                                               text: notificationText,
                                               link: '/',
                                               createdAt: Date.now()
    });

    saveStore(users);

    res.json({ success: true });
});

router.delete('/', (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: 'Non connecté' });
    saveMessages([]);
    for (const user of Object.values(users)) {
        user.pendingNotifications = user.pendingNotifications.filter(n => n.type !== 'chat');
    }
    saveStore(users);

    // Optionnel : vider aussi les notifications de chat si tu le souhaites
    res.json({ success: true });
});

module.exports = router;
