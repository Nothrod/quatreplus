const router = require('express').Router();
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const replaceFile = require('../store/write');
const file = require('node:path').join(__dirname, '../data/rdv.json');

function read() {
    if (!fs.existsSync(file)) return [];
    const items = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(items)) throw new Error('Format de calendrier inconnu');
    return items;
}

function fields(body = {}) {
    const { title, date, location = '' } = body;
    if (typeof title !== 'string' || !title.trim() || title.length > 200 ||
        typeof location !== 'string' || location.length > 500 ||
        typeof date !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(date)) return null;
    const time = new Date(date + 'Z');
    if (!Number.isFinite(+time) || time.toISOString().slice(0, 16) !== date) return null;
    return { title: title.trim(), date, location: location.trim() };
}

router.get('/', (req, res) => {
    res.json(read().sort((a, b) => Date.parse(a.date) - Date.parse(b.date)));
});

router.post('/', (req, res) => {
    const data = fields(req.body);
    if (!data) return res.status(400).json({ error: 'Titre, lieu ou date invalide' });
    const rdv = { id: randomUUID(), ...data };
    replaceFile(file, JSON.stringify([...read(), rdv]));
    res.json({ success: true, rdv });
});

router.route('/:id').put(change).delete(change);
function change(req, res) {
    const items = read();
    const index = items.findIndex(item => item.id === req.params.id);
    if (index < 0) return res.status(404).json({ error: 'Rendez-vous introuvable' });
    let rdv;
    if (req.method === 'DELETE') items.splice(index, 1);
    else {
        const data = fields({ ...items[index], ...req.body });
        if (!data) return res.status(400).json({ error: 'Titre, lieu ou date invalide' });
        rdv = items[index] = { ...items[index], ...data };
    }
    replaceFile(file, JSON.stringify(items));
    res.json({ success: true, rdv });
}

module.exports = router;
