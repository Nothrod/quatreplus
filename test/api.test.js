// Exécuter uniquement dans une copie temporaire sans .env ni données réelles.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(root, '.test-'));
const data = path.join(dir, 'data');
let server, origin, marc, blandine;

async function request(url, cookie, method = 'GET', body, status = 200) {
    const headers = cookie ? { cookie } : {};
    if (body && !(body instanceof FormData)) {
        headers['content-type'] = 'application/json';
        body = JSON.stringify(body);
    }
    const response = await fetch(origin + url, { method, headers, body });
    assert.equal(response.status, status, method + ' ' + url + ' • ' + response.status);
    const result = await response.json();
    if (result.user && url.endsWith('/login')) return response.headers.get('set-cookie').split(';')[0];
    return result;
}

before(async () => {
    fs.mkdirSync(path.join(data, 'questions'), { recursive: true });
    for (const file of ['server.js', 'data/store.js', 'routes', 'store']) {
        fs.cpSync(path.join(root, file), path.join(dir, file), { recursive: true });
    }
    fs.writeFileSync(path.join(data, 'questions/general.json'), '["Café ou thé ?"]');
    fs.writeFileSync(path.join(data, 'onafait.json'), '[{"id":1,"title":"Test","points":0.1}]');
    process.chdir(dir);
    for (const key of Object.keys(process.env)) {
        if (key.startsWith('VAPID_') || key === 'MESSAGE_SECRET') delete process.env[key];
    }
    Object.assign(process.env, { NODE_ENV: 'test', MARC_PASSWORD: 'test-a', BLANDINE_PASSWORD: 'test-b' });
    server = require(path.join(dir, 'server.js')).listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    origin = 'http://127.0.0.1:' + server.address().port;
    marc = await request('/api/auth/login', '', 'POST', { username: ' Marc ', password: 'test-a' });
    blandine = await request('/api/auth/login', '', 'POST', { username: 'Blandine', password: 'test-b' });
});
after(() => {
    server?.close();
    process.chdir(root);
    fs.rmSync(dir, { recursive: true, force: true });
});

test('Les ressources privées demandent une session', async () => {
    for (const url of ['/api/rdv', '/api/question', '/api/messaging', '/images/shared-photo.jpg', '/images/gallery/test.webp']) {
        await request(url, '', 'GET', null, 401);
    }
    assert.equal((await request('/api/auth/me', marc)).user, 'marc');
});

test('Agenda • validation, modification et suppression', async () => {
    const url = '/api/rdv';
    const item = { title: 'Sortie', date: '2030-02-28T15:15' };
    await request(url, marc, 'POST', { ...item, date: '2030-02-30T15:15' }, 400);
    const { rdv } = await request(url, marc, 'POST', item);
    const target = url + '/' + rdv.id;
    await request(target, blandine, 'PUT', { title: 'Cinéma', id: 'autre' });
    assert.equal((await request(url, marc))[0].title, 'Cinéma');
    await request(target, marc, 'DELETE');
    await request(target, marc, 'DELETE', null, 404);
    assert.deepEqual(await request(url, marc), []);
});

test('Un fichier illisible reste intact', async () => {
    for (const [file, route, body] of [
        ['rdv.json', '/api/rdv', null],
        ['messages.json', '/api/messaging', { text: 'Bonjour' }],
        ['question_history.json', '/api/question', null]
    ]) {
        const target = path.join(data, file);
        fs.writeFileSync(target, '{');
        await request(route, marc, body ? 'POST' : 'GET', body, 500);
        assert.equal(fs.readFileSync(target, 'utf8'), '{');
        fs.unlinkSync(target);
    }
});

test('Les deux comptes voient la même question sans modifier le catalogue', async () => {
    const { current } = await request('/api/question', marc);
    assert.equal(current.text, 'Café ou thé ?');
    for (const cookie of [marc, blandine]) {
        await request('/api/question/answer', cookie, 'POST', { questionId: current.id, answer: 'Thé' });
    }
    assert.equal((await request('/api/question', blandine)).comeBackTomorrow, true);
    assert.equal(JSON.parse(fs.readFileSync(path.join(data, 'questions/general.json'))).length, 1);
});

test('Lieux et souvenirs • auteur et destinataire', async () => {
    await request('/api/notifications/pending', blandine);
    const location = { name: 'Parc', title: 'Parc', lat: 47, lng: 6, date: '2026-01-02' };
    const { place } = await request('/api/places', marc, 'POST', location);
    const { memory } = await request('/api/map/memories', marc, 'POST', location);
    assert.equal(place.addedBy, 'marc');
    assert.equal(memory.addedBy, 'marc');
    await request('/api/places', marc, 'POST', { ...location, lat: 95 }, 400);
    const { notifications } = await request('/api/notifications/pending', blandine);
    assert.deepEqual(notifications.map(n => n.type), ['visiter', 'lieux']);
});

test('Photos • auteur, refus des fichiers invalides et deux ajouts simultanés', async () => {
    const bytes = await sharp({ create: { width: 10, height: 10, channels: 3, background: 'pink' } }).png().toBuffer();
    function upload(key, buffer = bytes) {
        const form = new FormData();
        form.append(key, new Blob([buffer]), 'photo.png');
        return form;
    }
    const url = '/api/shared/photo';
    await request(url, marc, 'POST', upload('photo'));
    await request(url, blandine, 'POST', upload('photo', 'invalide'), 400);
    assert.equal((await request(url, blandine)).author, 'marc');
    await Promise.all([marc, blandine].map(cookie => request('/api/gallery/upload', cookie, 'POST', upload('images'))));
    assert.equal((await request('/api/gallery/list', marc)).length, 2);
});

test('La Cabane • photo de plus de 100 Ko et compteur de lecture', async () => {
    const photo = 'data:image/jpeg;base64,' + 'AAAA'.repeat(32000);
    await request('/api/messaging', marc, 'POST', { photo });
    assert.equal((await request('/api/messaging/unread', blandine)).count, 1);
    await request('/api/messaging/read', blandine, 'POST');
    assert.equal((await request('/api/messaging/unread', blandine)).count, 0);
});

test('Proposition refusée puis acceptée et points non déduits deux fois', async () => {
    for (const action of ['reject', 'accept']) {
        await request('/api/friendship/propose', marc, 'POST', { level: 3.7 });
        await request('/api/friendship/' + action, blandine, 'POST');
        assert.equal((await request('/api/friendship', marc)).amIWaiting, false);
    }
    for (const completed of [true, false, false]) {
        await request('/api/onafait/toggle', marc, 'POST', { id: 1, completed });
    }
    assert.equal((await request('/api/friendship', blandine)).currentLevel, 3.7);
});

test('Une seule pensée quotidienne, déconnexion effective', async () => {
    await request('/api/thinkofyou/send', marc, 'POST');
    await request('/api/thinkofyou/send', marc, 'POST', null, 400);
    await request('/api/auth/logout', marc, 'POST');
    assert.equal((await request('/api/auth/me', marc)).loggedIn, false);
});
