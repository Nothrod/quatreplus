import { zoomPhoto } from './ui.js';
export function initDashboard(userData) {
    // Récupération des éléments avec vérification de sécurité
    const dashboardPhoto = document.getElementById('dashboard-photo');
    const sharedPhoto = document.getElementById('shared-photo');
    const photoFallback = document.getElementById('photo-fallback');
    const photoUpload = document.getElementById('photo-upload');
    const photoAuthorText = document.getElementById('photo-author'); // Peut être null si absent du HTML
    const counterEl = document.getElementById('days-counter');

    async function loadSharedPhoto() {
        try {
            const res = await fetch('/api/shared/photo');
            const data = await res.json();

            document.getElementById('photo-expand-btn').disabled = !data.photoUrl;
            if (data.photoUrl) {
                if (sharedPhoto) {
                    sharedPhoto.src = data.photoUrl;
                    sharedPhoto.style.display = 'block';
                }
                if (photoFallback) {
                    photoFallback.style.display = 'none';
                }
            } else {
                if (sharedPhoto) sharedPhoto.style.display = 'none';
                if (photoFallback) photoFallback.style.display = 'flex';
            }

            // ✅ SÉCURITÉ : On ne touche à textContent que si l'élément existe ET que author est une chaîne
            if (photoAuthorText) {
                if (data.author && typeof data.author === 'string') {
                    const authorName = data.author.toLowerCase() === 'marc' ? 'Marc' : 'Blandine';
                    photoAuthorText.textContent = `📸 ${authorName}`;
                } else {
                    photoAuthorText.textContent = '';
                }
            }
        } catch (err) {
            console.error('Erreur chargement photo:', err);
        }
    }

    // ✅ SÉCURITÉ : L'écouteur d'événement n'est ajouté que si le bouton existe
    if (photoUpload) {
        photoUpload.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const formData = new FormData();
            formData.append('photo', file);

            try {
                const res = await fetch('/api/shared/photo', { method: 'POST', body: formData });
                const data = await res.json();

                if (!data.success) return alert(data.error || 'Envoi impossible');
                await loadSharedPhoto();
            } catch (err) {
                console.error('Erreur upload photo:', err);
                alert('Erreur serveur lors de l\'upload');
            } finally {
                photoUpload.value = ''; // Reset pour permettre de réuploader la même image
            }
        });
    }

    dashboardPhoto?.addEventListener('click', event => {
        if (event.target.closest('.photo-change-btn')) return;
        if (sharedPhoto?.src && sharedPhoto.style.display !== 'none') zoomPhoto(sharedPhoto.src);
    });

    // Compteur de jours (avec vérification)
    if (counterEl) {
        if (userData?.myProfile?.startDate) {
            const diffDays = Math.floor(Math.abs(new Date() - new Date(userData.myProfile.startDate)) / (1000 * 60 * 60 * 24));
            counterEl.textContent = diffDays;
        } else {
            counterEl.textContent = '—';
        }
    }

    // Lancement du chargement
    loadSharedPhoto();
}
