const replaceFile = require('../store/write');
const express = require('express');
const router = express.Router();
const multer = require('multer');
const photo = require('../store/photo');
const fs = require('fs');
const path = require('path');

const checkAuth = (req, res, next) => {
    if (!req.session.user || !req.session.user.username) return res.status(401).json({ error: 'Non connecté' });
    req.currentUser = req.session.user.username.toLowerCase();
    next();
};

// Configuration de multer
const upload = multer({
    storage: multer.memoryStorage(),
                      limits: { files: 15, fileSize: 10 * 1024 * 1024 } // 10 Mo max par fichier
});

// ✅ SOLUTION BULLETPROOF : Accepte à la fois 'images' (pluriel) et 'image' (singulier)
const uploadMiddleware = upload.fields([
    { name: 'images', maxCount: 15 },
    { name: 'image', maxCount: 1 }
]);

const galleryDataPath = path.join(__dirname, '../data/gallery.json');
const uploadDir = path.join(__dirname, '../public/images/gallery');

if (!fs.existsSync(galleryDataPath)) replaceFile(galleryDataPath, JSON.stringify([]));
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

router.get('/list', checkAuth, (req, res) => {
    try {
        const data = fs.readFileSync(galleryDataPath, 'utf8');
        res.json(JSON.parse(data));
    } catch (err) {
        console.error('❌ Erreur GET /api/gallery/list:', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

router.post('/upload', checkAuth, uploadMiddleware, async (req, res) => {
    const written = [];
    try {
        // Récupère les fichiers, qu'ils soient arrivés sous 'images' ou 'image'
        const filesToProcess = req.files?.images || (req.files?.image ? [req.files.image[0]] : []);

        if (!filesToProcess || filesToProcess.length === 0) {
            return res.status(400).json({ error: 'Aucun fichier fourni' });
        }


        const newImages = [];

        // Traitement de chaque image
        for (const file of filesToProcess) {
            const filename = `gallery_${Date.now()}_${Math.random().toString(36).substring(7)}.webp`;
            const outputPath = path.join(uploadDir, filename);

            const image = await photo(file.buffer);
            written.push(outputPath);
            await image
            .webp({ quality: 80, effort: 6 })
            .toFile(outputPath);

            newImages.push({
                id: Date.now().toString() + Math.random().toString(36).substring(7),
                           filename: filename,
                           originalName: file.originalname,
                           uploadedBy: req.currentUser,
                           date: new Date().toISOString(),
                           description: req.body.description || ''
            });
        }

        // Ajoute les nouvelles images au début du tableau
        const data = JSON.parse(fs.readFileSync(galleryDataPath, 'utf8'));
        const updatedData = [...newImages, ...data];
        replaceFile(galleryDataPath, JSON.stringify(updatedData, null, 2));

        res.json({ success: true, count: newImages.length, images: newImages });
    } catch (err) {
        for (const file of written) fs.rmSync(file, { force: true });
        if (err.status === 400) return res.status(400).json({ error: 'Photo invalide ou trop grande' });
        console.error('❌ Erreur POST /api/gallery/upload:', err);
        res.status(500).json({ error: 'Erreur lors de la compression' });
    }
});

module.exports = router;
