// Exécuter depuis une installation neuve, avant le premier démarrage.
const path = require('node:path');
const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const dotenv = require('dotenv');
const { keyFor, decrypt, encrypt } = require('../store/secure');

function migrate(source, target) {
    source = fs.realpathSync(source);
    target = fs.realpathSync(target);
    if (source === target || !fs.existsSync(path.join(source, 'data/store.json'))) {
        throw new Error('Indique le dossier de l’ancienne installation contenant data/store.json.');
    }
    for (const file of ['.env', 'data', 'public/images']) {
        const dest = path.join(target, file);
        if (!fs.existsSync(dest)) continue;
        const allowed = file === 'data' ? ['questions', 'store.js', 'onafait.json'] : ['favicon.png'];
        if (file === '.env' || fs.readdirSync(dest).some(f => !allowed.includes(f))) {
            throw new Error('Utilise un dossier neuf. Données déjà présentes dans ' + file);
        }
    }

    const oldEnv = path.join(source, '.env');
    const config = fs.existsSync(oldEnv) ? dotenv.parse(fs.readFileSync(oldEnv)) : {};
    const random = () => randomBytes(32).toString('hex');
    const secret = random();
    const env = {
        NODE_ENV: 'production', HOST: '127.0.0.1', PORT: '3006',
        SESSION_SECRET: random(), MESSAGE_SECRET: secret,
        MARC_PASSWORD: random().slice(0, 24), BLANDINE_PASSWORD: random().slice(0, 24)
    };
    const keys = {
        'messages.json': '.encryption-key', 'messaging-meta.json': '.encryption-key',
        'question_history.json': '.question_key'
    };
    const files = new Map();
    for (const name of ['store.json', 'gallery.json', 'music.json', 'photo-meta.json', 'rdv.json', ...Object.keys(keys)]) {
        const file = path.join(source, 'data', name);
        if (!fs.existsSync(file)) continue;
        let value = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (keys[name]) {
            if (value.encrypted) {
                const key = keyFor(path.join(source, 'data', keys[name]), process.env.MESSAGE_SECRET || config.MESSAGE_SECRET);
                value = decrypt(value, key);
            }
            value = encrypt(value, keyFor(null, secret));
        }
        if (name === 'store.json') {
            for (const user of ['marc', 'blandine']) {
                if (!value[user]) throw new Error('Compte absent du fichier de profils');
                delete value[user].password;
            }
        }
        files.set(name, JSON.stringify(value));
    }
    // Aucune écriture avant la validation des archives chiffrées.
    for (const [file, text] of files) {
        fs.writeFileSync(path.join(target, 'data', file), text, { flag: 'wx', mode: 0o600 });
    }
    for (const name of ['shared-photo.jpg', 'gallery', 'marc.jpg', 'blandine.jpg']) {
        const file = path.join(source, 'public/images', name);
        if (fs.existsSync(file)) fs.cpSync(file, path.join(target, 'public/images', name), {
            recursive: true, errorOnExist: true, force: false
        });
    }
    fs.writeFileSync(path.join(target, '.env'), Object.entries(env).map(pair => pair.join('=')).join('\n') + '\n',
        { flag: 'wx', mode: 0o600 });
}

if (require.main === module) {
    if (!process.argv[2]) throw new Error('Usage : node scripts/import.js <ancien dossier>');
    migrate(process.argv[2], path.resolve(__dirname, '..'));
    console.log('Import terminé. Consulte les nouveaux mots de passe dans le fichier local .env.');
}
module.exports = migrate;
