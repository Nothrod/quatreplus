const express = require('express');
const fs = require('fs');
const replaceFile = require('../store/write');
const path = require('path');
const router = express.Router();

const MUSIC_FILE = path.join(__dirname, '..', 'data', 'music.json');

function ensureMusicFileExists() {
    try {
        fs.accessSync(MUSIC_FILE);
    } catch {
        const defaultData = {
            marc: { title: '', artist: '', url: '', updatedAt: null },
            blandine: { title: '', artist: '', url: '', updatedAt: null }
        };
        fs.mkdirSync(path.dirname(MUSIC_FILE), { recursive: true });
        replaceFile(MUSIC_FILE, JSON.stringify(defaultData, null, 2));
    }
}

// Middleware de vérification robuste de la session
function checkSession(req, res, next) {
    if (!req.session || !req.session.user) {
        return res.status(401).json({ error: 'Non connecté' });
    }

    const username = req.session.user.username;
    if (!username) {
        console.error("⚠️ ERREUR SESSION : L'objet user existe, mais 'username' est manquant !");
        return res.status(400).json({ error: 'Session invalide : nom d utilisateur manquant' });
    }

    req.currentUser = username.toLowerCase();
    next();
}

// GET /api/music - Récupérer la musique de L'AUTRE
router.get('/', checkSession, async (req, res) => {
    try {
        ensureMusicFileExists();
        const data = fs.readFileSync(MUSIC_FILE, 'utf8');
        const musicData = JSON.parse(data);

        const otherUser = req.currentUser === 'marc' ? 'blandine' : 'marc';
        const otherMusic = musicData[otherUser] || {};

        res.json({
            title: otherMusic.title || '',
            artist: otherMusic.artist || '',
            url: otherMusic.url || '',
            updatedBy: otherUser,
            updatedAt: otherMusic.updatedAt
        });
    } catch (err) {
        console.error('Erreur lecture musique:', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// GET /api/music/mine - Récupérer SA propre musique
router.get('/mine', checkSession, async (req, res) => {
    try {
        ensureMusicFileExists();
        const data = fs.readFileSync(MUSIC_FILE, 'utf8');
        const musicData = JSON.parse(data);

        const myMusic = musicData[req.currentUser] || {};

        res.json({
            title: myMusic.title || '',
            artist: myMusic.artist || '',
            url: myMusic.url || '',
            updatedAt: myMusic.updatedAt
        });
    } catch (err) {
        console.error('Erreur lecture ma musique:', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// POST /api/music - Sauvegarder SA propre musique
router.post('/', checkSession, async (req, res) => {
    try {
        const { title, artist, url } = req.body;
        if (typeof title !== 'string' || !title.trim() || typeof artist !== 'string' || !artist.trim() ||
            (url && (typeof url !== 'string' || !/^https?:\/\//i.test(url.trim())))) {
            return res.status(400).json({ error: 'Titre et artiste requis' });
        }

        ensureMusicFileExists();
        const data = fs.readFileSync(MUSIC_FILE, 'utf8');
        const musicData = JSON.parse(data);


        musicData[req.currentUser] = {
            title: title.trim(),
            artist: artist.trim(),
            url: url ? url.trim() : '',
            updatedAt: new Date().toISOString()
        };

        replaceFile(MUSIC_FILE, JSON.stringify(musicData, null, 2));

        res.json({ success: true, message: 'Musique sauvegardée' });
    } catch (err) {
        console.error('Erreur sauvegarde musique:', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

module.exports = router;
