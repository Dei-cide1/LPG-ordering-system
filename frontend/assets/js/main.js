(function (global) {
    'use strict';

    function getPathname() {
        return String(global.location && global.location.pathname ? global.location.pathname : '').toLowerCase();
    }

    function guardByPath() {
        if (!global.Auth || typeof global.Auth.requireAuth !== 'function') {
            return;
        }

        var path = getPathname();

        if (path.indexOf('/frontend/pages/customer/') !== -1) {
            global.Auth.requireAuth(['customer']);
            return;
        }

        if (path.indexOf('/frontend/pages/staff/') !== -1) {
            global.Auth.requireAuth(['staff']);
            return;
        }

        if (path.indexOf('/frontend/pages/admin/') !== -1) {
            global.Auth.requireAuth(['admin']);
            return;
        }

        if (path === '/profile.html' || /\/profile\.html$/.test(path)) {
            global.Auth.requireAuth(['customer', 'staff', 'admin']);
            return;
        }

        // Auth pages stay public for guests.
    }

    function requireAuth() {
        guardByPath();
    }

    global.requireAuth = global.requireAuth || requireAuth;
    global.runGlobalGuard = guardByPath;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', guardByPath);
    } else {
        guardByPath();
    }
})(window);
