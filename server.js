// server.js (en haut du fichier)
require('dotenv').config();
const express = require('express');
const session = require('express-session');
const SimpleJSONStore = require('./store/session-store'); // <-- NOUVEAU
const path = require('path');
const fs = require('fs');
const placesRoutes = require('./routes/places');

const app = express();
const PORT = process.env.PORT || 3006;

// S'assurer que le dossier 'data' existe
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

app.disable('x-powered-by');
app.set('trust proxy', 'loopback');
const production = process.env.NODE_ENV === 'production';
if (production && !process.env.SESSION_SECRET) throw new Error('SESSION_SECRET requis en production');
app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'same-origin');
    next();
});

app.use(session({
    store: new SimpleJSONStore(),
    secret: process.env.SESSION_SECRET || require('node:crypto').randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 30 * 86400000, httpOnly: true, secure: production, sameSite: 'lax' }
}));

function requireLogin(req, res, next) {
    res.set('Cache-Control', 'private, no-store');
    if (!['marc', 'blandine'].includes(req.session.user?.username)) {
        return res.status(401).json({ error: 'Connexion requise' });
    }
    next();
}

// N'exposer publiquement que les ressources de l'interface.
const publicDir = path.join(__dirname, 'public');
app.get('/images/favicon.png', (req, res) => res.sendFile(path.join(publicDir, 'images/favicon.png')));
app.use('/images', requireLogin, express.static(path.join(publicDir, 'images')));
app.use('/leaflet', express.static(path.join(__dirname, 'node_modules/leaflet/dist')));
for (const dir of ['js', 'css']) app.use('/' + dir, express.static(path.join(publicDir, dir)));
app.get('/sw.js', (req, res) => res.sendFile(path.join(publicDir, 'sw.js')));

app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
});
app.use('/api/auth', express.json(), require('./routes/auth'));
app.use('/api', requireLogin);
app.use('/api/messaging', express.json({ limit: '8mb' }));
app.use('/api', express.json());
app.use('/api/shared', require('./routes/shared'));
app.use('/api/mood', require('./routes/mood'));
app.use('/api/thinkofyou', require('./routes/thinkofyou'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/music', require('./routes/music'));
app.use('/api/friendship', require('./routes/friendship'));
app.use('/api/map', require('./routes/map'));
app.use('/api/rdv', require('./routes/rdv'));
app.use('/api/question', require('./routes/question'));
app.use('/api/onafait', require('./routes/onafait'));
app.use('/api/places', placesRoutes);
app.use('/api/messaging', require('./routes/messaging'));
app.use('/api/gallery', require('./routes/gallery'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Route inconnue' }));
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 :
        err.name === 'MulterError' ? 400 : err.status || 500;
    console.error('Erreur HTTP', status, req.path, err.code || err.name);
    res.status(status).json({ error: status === 413 ? 'Fichier trop volumineux' :
        status === 400 ? 'Données invalides' : 'Erreur serveur' });
});

// Page d'accueil
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (require.main === module) {
    app.listen(PORT, process.env.HOST || '127.0.0.1', () => console.log('Quatre+ • port ' + PORT));
}
module.exports = app;
