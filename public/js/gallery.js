import { escapeText } from './ui.js';
// public/js/gallery.js

let allGalleryImages = []; // Stocke la liste complète pour la lightbox
let currentImageIndex = 0;

export async function loadGallery() {
    try {
        const res = await fetch('/api/gallery/list');
        if (res.status === 401) {
            window.location.href = '/';
            return;
        }
        if (!res.ok) throw new Error();
        allGalleryImages = await res.json();
        const grid = document.getElementById('gallery-grid');
        if (!grid) return;

        grid.innerHTML = '';

        if (allGalleryImages.length === 0) {
            grid.innerHTML = '<p style="text-align: center; color: #a0aec0; padding: 20px; grid-column: 1 / -1;">Aucune photo pour le moment. Ajoutez-en une ou plusieurs ! 📸</p>';
            return;
        }

        allGalleryImages.forEach((image, index) => {
            const date = new Date(image.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
            const uploaderName = image.uploadedBy === 'marc' ? 'Marc' : 'Blandine';

            const div = document.createElement('div');
            div.className = 'gallery-item';
            div.innerHTML = `
            <img src="/images/gallery/${image.filename}" alt="${escapeText(image.originalName)}" loading="lazy">
            <div class="gallery-info">
            <strong>${uploaderName}</strong><br>
            ${image.description ? escapeText(image.description) : 'Un beau souvenir'}<br>
            <small>${date}</small>
            </div>
            `;

            // Ouvrir la lightbox au clic
            div.addEventListener('click', () => openLightbox(index));
            grid.appendChild(div);
        });
    } catch (err) {
        document.getElementById('gallery-grid').textContent = 'Galerie indisponible. Réessaie dans un instant.';
    }
}

// --- GESTION DE LA LIGHTBOX & SWIPE ---
const lightbox = document.getElementById('gallery-lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxCounter = document.getElementById('lightbox-counter');

function openLightbox(index) {
    if (allGalleryImages.length === 0) return;
    currentImageIndex = index;
    updateLightboxImage();
    lightbox.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Empêche le scroll de la page derrière
}

function closeLightbox() {
    lightbox.style.display = 'none';
    document.body.style.overflow = ''; // Réactive le scroll
}

function updateLightboxImage() {
    const image = allGalleryImages[currentImageIndex];
    lightboxImg.src = `/images/gallery/${image.filename}`;
    lightboxCounter.textContent = `${currentImageIndex + 1} / ${allGalleryImages.length}`;
}

function nextImage() {
    if (currentImageIndex < allGalleryImages.length - 1) {
        currentImageIndex++;
        updateLightboxImage();
    }
}

function prevImage() {
    if (currentImageIndex > 0) {
        currentImageIndex--;
        updateLightboxImage();
    }
}

// Écouteurs pour la lightbox
if (lightbox) {
    document.getElementById('lightbox-close').addEventListener('click', closeLightbox);
    document.getElementById('lightbox-next').addEventListener('click', (e) => { e.stopPropagation(); nextImage(); });
    document.getElementById('lightbox-prev').addEventListener('click', (e) => { e.stopPropagation(); prevImage(); });

    // Fermer en cliquant en dehors de l'image
    lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) closeLightbox();
    });

        // --- GESTION DU SWIPE TACTILE (MOBILE) ---
        let touchStartX = 0;
        let touchEndX = 0;
        const swipeThreshold = 50; // Distance minimale pour valider un swipe

        lightbox.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });

        lightbox.addEventListener('touchend', (e) => {
            touchEndX = e.changedTouches[0].screenX;
            handleSwipe();
        }, { passive: true });

        function handleSwipe() {
            const diff = touchStartX - touchEndX;
            if (Math.abs(diff) > swipeThreshold) {
                if (diff > 0) {
                    nextImage(); // Swipe vers la gauche = image suivante
                } else {
                    prevImage(); // Swipe vers la droite = image précédente
                }
            }
        }

        // Support clavier (flèches et Echap)
        document.addEventListener('keydown', (e) => {
            if (lightbox.style.display === 'flex') {
                if (e.key === 'ArrowRight') nextImage();
                if (e.key === 'ArrowLeft') prevImage();
                if (e.key === 'Escape') closeLightbox();
            }
        });
}

// --- GESTION DE L'UPLOAD MULTIPLE ---
document.addEventListener('DOMContentLoaded', () => {
    const galleryInput = document.getElementById('gallery-input');
    const uploadBtn = document.getElementById('upload-btn');
    const galleryDesc = document.getElementById('gallery-desc');
    const galleryBackBtn = document.getElementById('gallery-back-btn');
    const widgetGalleryEntry = document.getElementById('widget-gallery-entry');

    if (widgetGalleryEntry) {
        widgetGalleryEntry.addEventListener('click', () => {
            document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
            document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
            const galleryTab = document.getElementById('tab-gallery');
            if (galleryTab) {
                galleryTab.classList.add('active');
                loadGallery();
            }
        });
    }

    if (galleryBackBtn) {
        galleryBackBtn.addEventListener('click', () => {
            document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
            document.getElementById('tab-home').classList.add('active');
            document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
            document.querySelector('.nav-btn[data-tab="tab-home"]').classList.add('active');
        });
    }

    if (galleryInput && uploadBtn) {
        galleryInput.addEventListener('change', () => {
            const files = galleryInput.files;
            uploadBtn.disabled = files.length === 0;
            if (files.length > 15 || Array.from(files).some(f => f.size > 10 * 1024 * 1024)) {
                galleryInput.value = '';
                uploadBtn.disabled = true;
                uploadBtn.textContent = 'Envoyer';
                return alert('Sélectionne 15 photos maximum, de 10 Mo chacune au plus.');
            }
            if (files.length > 0) {
                const totalSize = Array.from(files).reduce((acc, file) => acc + file.size, 0);
                uploadBtn.textContent = `Envoyer ${files.length} photo(s) (${(totalSize / 1024 / 1024).toFixed(1)} Mo)`;
            } else {
                uploadBtn.textContent = 'Envoyer';
            }
        });

        uploadBtn.addEventListener('click', async () => {
            const files = galleryInput.files;
            if (files.length === 0) return;

            const originalText = uploadBtn.textContent;
            uploadBtn.textContent = 'Compression et envoi en cours...';
            uploadBtn.disabled = true;

            const formData = new FormData();
            // Ajoute chaque fichier avec le même nom de champ 'images'
            for (let i = 0; i < files.length; i++) {
                formData.append('images', files[i]);
            }
            formData.append('description', galleryDesc.value);

            try {
                const res = await fetch('/api/gallery/upload', { method: 'POST', body: formData });
                const data = await res.json();

                if (data.success) {
                    galleryDesc.value = '';
                    galleryInput.value = '';
                    uploadBtn.textContent = 'Envoyer';
                    uploadBtn.disabled = true;
                    loadGallery(); // Recharge la grille
                } else {
                    alert('Erreur : ' + data.error);
                    uploadBtn.textContent = originalText;
                    uploadBtn.disabled = false;
                }
            } catch (err) {
                console.error('Erreur upload:', err);
                alert('Erreur réseau lors de l\'envoi.');
                uploadBtn.textContent = originalText;
                uploadBtn.disabled = false;
            }
        });
    }
});
