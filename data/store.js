const replaceFile = require('../store/write');
// data/store.js
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const dataDir = path.join(__dirname, '../data');
const storePath = path.join(dataDir, 'store.json');

if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const defaultData = {
    marc: {
        username: 'marc',
        password: null,
        profile: {
            name: 'Marc',
            avatar: '/images/marc.jpg',
            mood: null,
            music: 'En attente...',
            startDate: '2023-10-27'
        },
        thinkOfYou: {
            total: 0,
            streak: 0,
            lastSent: null,
            history: []
        },
        pendingNotifications: [],
        completedOnAFait: [],
        placesToVisit: [] // ✅ AJOUTÉ : Tableau pour les lieux à visiter
    },
    blandine: {
        username: 'blandine',
        password: null,
        profile: {
            name: 'Blandine',
            avatar: '/images/blandine.jpg',
            mood: null,
            music: 'En attente...',
            startDate: '2023-10-27'
        },
        thinkOfYou: {
            total: 0,
            streak: 0,
            lastSent: null,
            history: []
        },
        pendingNotifications: [],
        completedOnAFait: [],
        placesToVisit: [] // ✅ AJOUTÉ : Tableau pour les lieux à visiter
    }
};

function loadStore() {
    if (fs.existsSync(storePath)) {
        const saved = JSON.parse(fs.readFileSync(storePath, 'utf8'));
        return {
            marc: {
                ...defaultData.marc,
                ...saved.marc,
                profile: { ...defaultData.marc.profile, ...saved.marc?.profile },
                thinkOfYou: { ...defaultData.marc.thinkOfYou, ...saved.marc?.thinkOfYou }
            },
            blandine: {
                ...defaultData.blandine,
                ...saved.blandine,
                profile: { ...defaultData.blandine.profile, ...saved.blandine?.profile },
                thinkOfYou: { ...defaultData.blandine.thinkOfYou, ...saved.blandine?.thinkOfYou }
            }
        };
    }
    return defaultData;
}

function saveStore(data) {
    replaceFile(storePath, JSON.stringify(data, null, 2));
}

const users = loadStore();

// Les secrets fournis localement remplacent aussi les anciennes valeurs enregistrées.
for (const [name, account] of Object.entries(users)) {
    const variable = name.toUpperCase() + '_PASSWORD';
    const password = process.env[variable];
    if (password) account.password = bcrypt.hashSync(password, 10);
    if (!account.password) throw new Error(variable + ' requis au premier démarrage');
}

module.exports = { users, saveStore };
