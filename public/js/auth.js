export function initAuth(onLoginSuccess) {
    const form = document.getElementById('login-form');
    const error = document.getElementById('login-error');
    const submit = form.querySelector('button');
    const logout = document.getElementById('logout-btn');
    const password = document.getElementById('password');

    async function checkSession(afterLogin = false) {
        submit.disabled = true;
        try {
            const response = await fetch('/api/auth/me');
            if (!response.ok) throw new Error();
            const data = await response.json();
            if (!data.loggedIn) {
                if (afterLogin) error.textContent = 'Session non enregistrée. Vérifie les cookies et le HTTPS.';
                return;
            }
            password.value = '';
            document.getElementById('welcome-msg').textContent = 'Bonjour, ' + (data.myProfile.name || data.user) + ' 🤍';
            document.getElementById('login-screen').classList.remove('active');
            document.getElementById('main-screen').classList.add('active');
            onLoginSuccess(data);
        } catch (err) {
            console.error(err);
            error.textContent = 'Impossible de vérifier la session.';
        } finally {
            submit.disabled = false;
        }
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (submit.disabled) return;
        submit.disabled = true;
        error.textContent = 'Connexion en cours…';
        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: document.getElementById('username').value.trim(),
                    password: password.value
                })
            });
            const data = await response.json();
            if (!response.ok) error.textContent = data.error || 'Connexion refusée.';
            else await checkSession(true);
        } catch {
            error.textContent = 'Serveur indisponible. Réessaie dans un instant.';
        } finally {
            submit.disabled = false;
        }
    });

    logout.addEventListener('click', async () => {
        logout.disabled = true;
        try {
            const response = await fetch('/api/auth/logout', { method: 'POST' });
            if (!response.ok) throw new Error();
            // Détruire également les temporisateurs et l’état privé des widgets.
            location.replace('/');
        } catch {
            alert('Déconnexion impossible. Vérifie ta connexion et réessaie.');
            logout.disabled = false;
        }
    });
    checkSession();
}
