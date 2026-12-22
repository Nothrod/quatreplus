/**
 * =========================================================
 * QUATRE+ - Application Mobile Privée
 * Fichier: public/js/app.js (Point d'entrée principal)
 * =========================================================
 */

import { notifSystem } from './notif-bell.js';
import { initNavigation } from './navigation.js';
import { initAuth } from './auth.js';
import { initDashboard } from './dashboard.js';
import { initMood } from './mood.js';
import { initThinkOfYou } from './thinkofyou.js';
import { initPopup } from './popup.js';
import { initMusicWidget } from './musicwidget.js';
import { initFriendshipLevel } from './friendshiplevel.js';
import { initMap } from './map.js';
import { initRdv } from './rdv.js';
import { initQuestion } from './question.js';
import { initOnAFait } from './onafait.js';
import { initMessaging } from './messaging.js';

initNavigation();

// 2. Initialiser l'authentification.
// Quand la connexion réussit, on lance le chargement des widgets.
initAuth((userData) => {
    notifSystem.init(userData.user);
    initDashboard(userData);
    initMood();
    initThinkOfYou();
    initPopup();
    initMusicWidget();
    initFriendshipLevel(userData);
    initMap();
    initRdv();
    initQuestion(userData);
    initOnAFait();
    initMessaging();
});
