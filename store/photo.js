const sharp = require('sharp');

module.exports = async function photo(buffer) {
    const image = sharp(buffer, { limitInputPixels: 60_000_000 });
    const { format } = await image.metadata().catch(() => ({}));
    if (!['jpeg', 'png', 'webp', 'gif', 'avif', 'heif'].includes(format)) {
        throw Object.assign(new Error('Photo invalide'), { status: 400 });
    }
    return image.rotate().resize(1920, 1920, { fit: 'inside', withoutEnlargement: true });
};
