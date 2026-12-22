// Un seul processus Node. Garder l'ancien fichier si le remplacement échoue.
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');

module.exports = function replaceFile(file, content) {
    const temp = file + '.' + randomUUID() + '.tmp';
    try {
        fs.writeFileSync(temp, content, { flag: 'wx', mode: 0o600 });
        fs.renameSync(temp, file);
    } finally {
        fs.rmSync(temp, { force: true });
    }
};
