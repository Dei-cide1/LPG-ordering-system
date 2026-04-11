(function () {
    'use strict';

    Auth.requireAuth(['admin']);
    UI.bindLogout('logoutBtn');
})();
