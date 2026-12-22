// ==========================================
// ROUTE D'AUTHENTIFICATION
// ==========================================
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { users } = require('../data/store');

// Fonction utilitaire pour trouver l'utilisateur peu importe la casse
const findUser = (username) => {
    const lowerUser = username.toLowerCase();
    return Object.values(users).find(u => u.username && u.username.toLowerCase() === lowerUser) || null;
};

// POST /api/auth/login
const attempts = new Map();
router.post('/login', async (req, res, next) => {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
        return res.status(400).json({ error: 'Pseudo et mot de passe requis' });
    }
    const now = Date.now();
    for (const [ip, record] of attempts) if (record.until <= now) attempts.delete(ip);
    const record = attempts.get(req.ip) || { count: 0, until: now + 60000 };
    attempts.set(req.ip, record);
    if (++record.count > 10) return res.status(429).json({ error: 'Réessaie dans une minute.' });

    const user = findUser(username.trim());
    const valid = await bcrypt.compare(password, user?.password || users.marc.password);
    if (!user || !valid) return res.status(401).json({ error: 'Identifiants incorrects' });
    attempts.delete(req.ip);
    req.session.regenerate(err => {
        if (err) return next(err);
        const username = user.username.toLowerCase();
        req.session.user = { username };
        req.session.save(error => error ? next(error) : res.json({ success: true, user: username }));
    });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Erreur destruction session:', err);
            return res.status(500).json({ error: 'Erreur lors de la déconnexion' });
        }
        res.clearCookie('connect.sid', { path: '/' });
        res.json({ success: true });
    });
});

// GET /api/auth/me
router.get('/me', (req, res) => {

    if (req.session.user && req.session.user.username) {
        const currentUserLower = req.session.user.username.toLowerCase();
        const userObj = findUser(currentUserLower);

        if (!userObj) {
            req.session.destroy();
            return res.json({ loggedIn: false });
        }

        const otherUserLower = currentUserLower === 'marc' ? 'blandine' : 'marc';
        const otherUserObj = findUser(otherUserLower);

        res.json({
            loggedIn: true,
            user: currentUserLower,
            myProfile: userObj.profile || {},
            otherProfile: otherUserObj ? otherUserObj.profile : {}
        });
    } else {
        res.json({ loggedIn: false });
    }
});

module.exports = router;
