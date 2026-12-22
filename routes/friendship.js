// routes/friendship.js
const express = require('express');
const router = express.Router();

const { users, saveStore } = require('../data/store');

const checkAuth = (req, res, next) => {
    if (!req.session.user || !req.session.user.username) {
        return res.status(401).json({ error: 'Non connecté' });
    }
    req.currentUser = req.session.user.username.toLowerCase();
    next();
};

router.get('/', checkAuth, (req, res) => {
    try {
        const currentUserData = users[req.currentUser];
        const otherUsername = req.currentUser === 'marc' ? 'blandine' : 'marc';
        const otherUserData = users[otherUsername];

        if (!currentUserData || !otherUserData) return res.status(500).json({ error: 'Utilisateur introuvable' });

        const level = currentUserData.friendshipLevel || 3.5;
        const hasPending = otherUserData.pendingFriendshipProposal;
        const amIWaiting = Boolean(hasPending) && hasPending.proposedBy?.toLowerCase() === req.currentUser;

        res.json({
            currentLevel: level,
            isMaxLevel: level >= 4.0,
            reached4PlusAt: currentUserData.reached4PlusAt || null,
            updatedBy: currentUserData.updatedBy || null,
            amIWaiting: amIWaiting,
            myPendingProposal: amIWaiting ? { level: hasPending.level, date: hasPending.date } : null,
            waitingForUser: amIWaiting ? otherUsername : null
        });
    } catch (err) {
        console.error('❌ Erreur dans GET /api/friendship:', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

router.get('/pending', checkAuth, (req, res) => {
    try {
        const currentUserData = users[req.currentUser];
        if (!currentUserData) return res.status(500).json({ error: 'Utilisateur introuvable' });

        res.json({
            hasPending: !!currentUserData.pendingFriendshipProposal,
            proposedLevel: currentUserData.pendingFriendshipProposal?.level || null,
            proposedBy: currentUserData.pendingFriendshipProposal?.proposedBy || null
        });
    } catch (err) {
        console.error('❌ Erreur dans GET /api/friendship/pending:', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

router.post('/propose', checkAuth, (req, res) => {
    try {
        const level = Number(req.body?.level);
        if (![3.5, 3.6, 3.7, 3.8, 3.9, 4].includes(level)) {
            return res.status(400).json({ error: 'Niveau invalide' });
        }
        const currentUserData = users[req.currentUser];
        const otherUsername = req.currentUser === 'marc' ? 'blandine' : 'marc';
        const otherUserData = users[otherUsername];

        if (!currentUserData || !otherUserData) return res.status(500).json({ error: 'Utilisateur introuvable' });

        otherUserData.pendingFriendshipProposal = {
            level: parseFloat(level),
            proposedBy: req.currentUser,
            date: new Date().toISOString()
        };

        saveStore(users);

        res.json({ success: true, message: 'Proposition envoyée !' });
    } catch (err) {
        console.error('❌ Erreur dans POST /api/friendship/propose:', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

router.post('/accept', checkAuth, (req, res) => {
    try {
        const currentUserData = users[req.currentUser];
        if (!currentUserData) return res.status(500).json({ error: 'Utilisateur introuvable' });

        if (currentUserData.pendingFriendshipProposal) {
            const newLevel = currentUserData.pendingFriendshipProposal.level;
            const proposer = currentUserData.pendingFriendshipProposal.proposedBy;
            const otherUsername = req.currentUser === 'marc' ? 'blandine' : 'marc';
            const otherUserData = users[otherUsername];

            [currentUserData, otherUserData].forEach(user => {
                if (user) {
                    user.friendshipLevel = newLevel;
                    user.updatedBy = proposer;
                    if (newLevel < 4) user.reached4PlusAt = null;
                    if (newLevel >= 4.0 && !user.reached4PlusAt) {
                        user.reached4PlusAt = new Date().toISOString();
                    }
                    user.pendingFriendshipProposal = null;
                }
            });

            saveStore(users);

            res.json({ success: true, newLevel });
        } else {
            res.status(400).json({ error: 'Aucune proposition en attente' });
        }
    } catch (err) {
        console.error('❌ Erreur dans POST /api/friendship/accept:', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

router.post('/reject', checkAuth, (req, res) => {
    users[req.currentUser].pendingFriendshipProposal = null;
    saveStore(users);
    res.json({ success: true });
});

module.exports = router;
