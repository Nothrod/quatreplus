export function initNavigation() {
    const viewer = document.getElementById('photo-viewer');
    viewer.addEventListener('click', () => viewer.close());
    viewer.addEventListener('close', () => viewer.querySelector('img').removeAttribute('src'));
    document.querySelectorAll('.clickable-widget').forEach(widget => {
        widget.tabIndex = 0;
        widget.setAttribute('role', 'button');
        widget.addEventListener('keydown', event => {
            if (event.target === widget && ['Enter', ' '].includes(event.key)) {
                event.preventDefault();
                widget.click();
            }
        });
    });
    document.querySelectorAll('.modal-close').forEach(btn => btn.setAttribute('aria-label', 'Fermer'));
    const navBtns = document.querySelectorAll('.nav-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            navBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(t => t.classList.remove('active'));
            
            document.querySelector('main').scrollTop = 0;
            btn.classList.add('active');
            const targetTabId = btn.getAttribute('data-tab');
            const targetTab = document.getElementById(targetTabId);
            if (targetTab) targetTab.classList.add('active');
        });
    });
}