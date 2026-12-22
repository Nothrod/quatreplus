export function escapeText(value) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value ?? '').replace(/[&<>"']/g, ch => entities[ch]);
}

export function zoomPhoto(src) {
    const dialog = document.getElementById('photo-viewer');
    dialog.querySelector('img').src = src;
    dialog.showModal();
}
