const replaceFile = require('../store/write');
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { keyFor, encrypt, decrypt } = require('../store/secure');

// ➕ 1. IMPORT DU STORE GLOBAL POUR LES NOTIFICATIONS
const { users, saveStore } = require('../data/store');

const historyPath = path.join(__dirname, '../data/question_history.json');
const questionsDir = path.join(__dirname, '../data/questions');

const categories = ['je_nai_jamais', 'drole', 'connaissance', 'general', 'coquin', 'hot', 'tres_hot'];

// ==========================================
// 📁 LECTURE / ÉCRITURE CLASSIQUE (Pour les pools de questions en clair)
// ==========================================
const readJSON = (filePath) => {
    const raw = fs.readFileSync(filePath, 'utf8');
    return raw.trim() ? JSON.parse(raw) : [];
};


// ==========================================
// 🔐 CHIFFREMENT AES-256-GCM (Pour l'historique des réponses)
// ==========================================
const keyPath = path.join(__dirname, '../data/.question_key');

const encryptData = value => encrypt(value, keyFor(keyPath, process.env.MESSAGE_SECRET, true));
const decryptData = value => decrypt(value, keyFor(keyPath, process.env.MESSAGE_SECRET));

function readSecureJSON(filePath) {
    if (!fs.existsSync(filePath)) return [];
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const history = raw?.encrypted ? decryptData(raw) : raw;
    if (!Array.isArray(history)) throw new Error('Historique invalide');
    return history;
}

function writeSecureJSON(filePath, data) {
    const encryptedPayload = encryptData(data);
    replaceFile(filePath, JSON.stringify(encryptedPayload, null, 2));
}

// ==========================================
// UTILITAIRES
// ==========================================
const day = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris' });
const isToday = date => day.format(new Date(date)) === day.format(new Date());

// ==========================================
// ROUTES
// ==========================================
router.get('/', (req, res) => {
    try {
        let history = fs.existsSync(historyPath) ? readSecureJSON(historyPath) : [];
        let currentQuestion = null;
        let comeBackTomorrow = false;
        let completedHistory = [];

        if (history.length > 0) {
            const last = history[history.length - 1];
            const marcAns = last.marc_answer || last.Marc_answer;
            const blandineAns = last.blandine_answer || last.Blandine_answer;

            if (isToday(last.date)) {
                if (marcAns && blandineAns) {
                    comeBackTomorrow = true;
                    currentQuestion = { ...last, marc_answer: marcAns, blandine_answer: blandineAns };
                    completedHistory = history.slice(0, -1);
                } else {
                    currentQuestion = { ...last, marc_answer: marcAns, blandine_answer: blandineAns };
                    completedHistory = history.slice(0, -1);
                }
            } else {
                completedHistory = history;
            }
        }

        if (!currentQuestion && !comeBackTomorrow) {
            const shuffledCats = [...categories].sort(() => 0.5 - Math.random());
            let pickedCategory = null;
            let questionText = null;
            const used = new Set(history.map(entry => entry.text));

            for (const cat of shuffledCats) {
                const filePath = path.join(questionsDir, `${cat}.json`);
                if (fs.existsSync(filePath)) {
                    const pool = readJSON(filePath).filter(text => !used.has(text));
                    if (pool.length > 0) {
                        pickedCategory = cat;
                        const randomIndex = Math.floor(Math.random() * pool.length);
                        questionText = pool[randomIndex];
                        break;
                    }
                }
            }

            if (pickedCategory && questionText) {
                currentQuestion = {
                    id: Date.now(),
           category: pickedCategory,
           text: questionText,
           date: new Date().toISOString(),
           marc_answer: null,
           blandine_answer: null
                };
                history.push(currentQuestion);
                writeSecureJSON(historyPath, history);
                completedHistory = history.slice(0, -1);
            }
        }

        res.json({
            current: currentQuestion,
            comeBackTomorrow: comeBackTomorrow,
            history: completedHistory.reverse()
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

router.post('/answer', (req, res) => {
    try {
        const { questionId, answer } = req.body || {};
        if (typeof answer !== 'string' || !answer.trim() || answer.length > 5000) {
            return res.status(400).json({ error: 'Réponse vide ou trop longue' });
        }
        const currentUser = req.session.user.username.toLowerCase();
        const otherUser = currentUser === 'marc' ? 'blandine' : 'marc';
        const currentDisplayName = currentUser === 'marc' ? 'Marc' : 'Blandine';

        const answerKey = `${currentUser}_answer`;
        const otherAnswerKey = `${otherUser}_answer`;

        let history = readSecureJSON(historyPath);
        const questionIndex = history.findIndex(q => q.id === questionId);

        if (questionIndex !== -1) {
            if (questionIndex !== history.length - 1 || !isToday(history[questionIndex].date)) {
                return res.status(409).json({ error: 'La question a changé. Recharge la page.' });
            }
            history[questionIndex][answerKey] = answer.trim();

            if (currentUser === 'marc') delete history[questionIndex].Marc_answer;
            if (currentUser === 'blandine') delete history[questionIndex].Blandine_answer;

            writeSecureJSON(historyPath, history);

            // ➕ 2. NOUVEAU : Si l'autre personne a DÉJÀ répondu, on la notifie que je viens de répondre
            if (history[questionIndex][otherAnswerKey]) {
                if (!users[otherUser].pendingNotifications) {
                    users[otherUser].pendingNotifications = [];
                }
                users[otherUser].pendingNotifications.push({
                    id: Date.now().toString(),
                                                           type: 'question',
                                                           text: `${currentDisplayName} a répondu à la question : « ${history[questionIndex].text} »`,
                                                           link: '/',
                                                           createdAt: Date.now()
                });
                saveStore(users);
            }

            res.json({ success: true });
        } else {
            res.status(404).json({ error: 'Question introuvable' });
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Erreur lors de la sauvegarde' });
    }
});

module.exports = router;
