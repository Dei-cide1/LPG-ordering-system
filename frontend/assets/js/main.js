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

    function handleAuthError(event) {
        var detail = event && event.detail ? event.detail : null;
        if (!detail || !detail.type) {
            return;
        }

        if (!global.AuthModal || typeof global.AuthModal.open !== 'function') {
            return;
        }

        if (global.AuthModal.isOpen && global.AuthModal.isOpen()) {
            return;
        }

        global.AuthModal.open(detail.type);
    }

    function handleStorageEvent(event) {
        var path = getPathname();
        if (!event || event.key !== 'jwt_token') {
            return;
        }

        if (path.indexOf('/frontend/pages/auth/') !== -1) {
            return;
        }

        if (event.newValue === null && global.Auth && typeof global.Auth.invalidateSession === 'function') {
            global.Auth.invalidateSession(true);
        }
    }

    global.requireAuth = global.requireAuth || requireAuth;
    global.runGlobalGuard = guardByPath;
    global.addEventListener('auth:error', handleAuthError);
    global.addEventListener('storage', handleStorageEvent);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', guardByPath);
    } else {
        guardByPath();
    }
})(window);
