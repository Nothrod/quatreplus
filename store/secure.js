const crypto = require('node:crypto');
const fs = require('node:fs');

// Format historique commun aux conversations et à la question du jour.
function keyFor(file, secret, create = false) {
    if (secret) return crypto.createHash('sha256').update(secret).digest();
    if (!fs.existsSync(file) && create) {
        fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' });
    }
    const key = Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'hex');
    if (key.length !== 32) throw new Error('Clé de stockage invalide');
    return key;
}

function encrypt(value, key) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const bytes = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
    return {
        encrypted: true, iv: iv.toString('base64'),
        tag: cipher.getAuthTag().toString('base64'), data: bytes.toString('base64')
    };
}

function decrypt(value, key) {
    const decoder = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(value.iv, 'base64'));
    decoder.setAuthTag(Buffer.from(value.tag, 'base64'));
    return JSON.parse(Buffer.concat([decoder.update(Buffer.from(value.data, 'base64')), decoder.final()]).toString('utf8'));
}

module.exports = { keyFor, encrypt, decrypt };
