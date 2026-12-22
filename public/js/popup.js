export function initPopup() {
    const thought = document.getElementById('think-popup');
    const proposal = document.getElementById('friendship-validation-popup');
    window.addEventListener('thinkOfYouReceived', () => thought.showModal());

    async function refresh() {
        if (document.hidden) return;
        try {
            const response = await fetch('/api/friendship/pending');
            if (!response.ok) return;
            const data = await response.json();
            if (!data.hasPending) return proposal.close();
            const name = data.proposedBy === 'marc' ? 'Marc' : 'Blandine';
            document.getElementById('popup-text').textContent =
                name + ' propose de passer au niveau ' + data.proposedLevel + '+.';
            if (!proposal.open) proposal.showModal();
        } catch (error) {
            console.error('Proposition indisponible', error);
        }
    }

    for (const action of ['accept', 'reject']) {
        const button = document.getElementById('popup-' + action + '-btn');
        button.addEventListener('click', async () => {
            const buttons = proposal.querySelectorAll('button');
            buttons.forEach(btn => btn.disabled = true);
            try {
                const response = await fetch('/api/friendship/' + action, { method: 'POST' });
                if (!response.ok) throw new Error();
                proposal.close();
                window.dispatchEvent(new Event('friendship-level-updated'));
            } catch {
                alert('Impossible de confirmer ton choix.');
            } finally {
                buttons.forEach(btn => btn.disabled = false);
            }
        });
    }
    refresh();
    setInterval(refresh, 30000);
}
