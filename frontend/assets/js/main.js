(function (global) {
    'use strict';

    var handlingUnauthorized = false;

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

    function handleApiError(event) {
        var detail = event && event.detail ? event.detail : null;
        var path = getPathname();

        if (!detail || detail.type !== 'unauthorized') {
            return;
        }

        if (handlingUnauthorized) {
            return;
        }

        handlingUnauthorized = true;

        if (global.Auth && typeof global.Auth.invalidateSession === 'function') {
            global.Auth.invalidateSession(path.indexOf('/frontend/pages/auth/') === -1);
            return;
        }

        if (global.Auth && typeof global.Auth.logout === 'function') {
            global.Auth.logout(path.indexOf('/frontend/pages/auth/') === -1);
        }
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
    global.addEventListener('api:error', handleApiError);
    global.addEventListener('storage', handleStorageEvent);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', guardByPath);
    } else {
        guardByPath();
    }
})(window);
