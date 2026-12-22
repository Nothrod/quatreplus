const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { parse } = require('dotenv');
const { keyFor, encrypt, decrypt } = require('../store/secure');
const migrate = require('../scripts/import');

test('Import vers un dossier neuf avec rotation, sans modifier la source', t => {
    delete process.env.MESSAGE_SECRET;
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'quatreplus-'));
    t.after(() => fs.rmSync(root, { force: true, recursive: true }));
    const old = path.join(root, 'old');
    const dest = path.join(root, 'new');
    for (const folder of [old, dest]) fs.mkdirSync(path.join(folder, 'data'), { recursive: true });
    const data = path.join(old, 'data');
    fs.writeFileSync(path.join(data, 'store.json'), '{"marc":{},"blandine":{}}');
    const key = keyFor(path.join(data, '.encryption-key'), '', true);
    const contents = JSON.stringify(encrypt(['bonjour'], key));
    fs.writeFileSync(path.join(data, 'messages.json'), contents);
    migrate(old, dest);
    const env = parse(fs.readFileSync(path.join(dest, '.env')));
    const result = JSON.parse(fs.readFileSync(path.join(dest, 'data/messages.json')));
    assert.deepEqual(decrypt(result, keyFor(null, env.MESSAGE_SECRET)), ['bonjour']);
    assert.throws(() => decrypt(result, key));
    assert.equal(fs.readFileSync(path.join(data, 'messages.json'), 'utf8'), contents);
    assert.throws(() => migrate(old, dest));
});
