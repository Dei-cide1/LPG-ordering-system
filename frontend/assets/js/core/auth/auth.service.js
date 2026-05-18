(function (global) {
    'use strict';

    var TOKEN_STORAGE_KEY = 'jwt_token';
    var USER_STORAGE_KEY = 'auth_user';

    var DEFAULT_PATHS = {
        login: '/',
        register: '/pages/auth/register.html',
        forgotPassword: '/pages/auth/forgot-password.html',
        customer: '/pages/customer/products.html',
        staff: '/pages/staff/dashboard.html',
        admin: '/pages/admin/dashboard.html',
        profile: '/pages/customer/profile.html'
    };

    function normalizeToken(value) {
        return value == null ? '' : String(value).trim().replace(/^Bearer\s+/i, '');
    }

    function getConfigPath(key) {
        if (global.AUTH_CONFIG && global.AUTH_CONFIG.paths && global.AUTH_CONFIG.paths[key]) {
            return global.AUTH_CONFIG.paths[key];
        }

        return DEFAULT_PATHS[key];
    }

    function clearSession() {
        try {
            global.localStorage.removeItem(TOKEN_STORAGE_KEY);
            global.localStorage.removeItem(USER_STORAGE_KEY);
        } catch (error) {
            // Ignore storage failures to avoid blocking logout flow.
        }
    }

    function saveSession(token, user) {
        var normalizedToken = normalizeToken(token);

        if (!normalizedToken) {
            throw new Error('Missing authentication token.');
        }

        try {
            global.localStorage.setItem(TOKEN_STORAGE_KEY, normalizedToken);
            if (user) {
                global.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
            } else {
                global.localStorage.removeItem(USER_STORAGE_KEY);
            }
        } catch (error) {
            throw new Error('Unable to store session data.');
        }

        if (getToken() !== normalizedToken) {
            throw new Error('Authentication token did not persist correctly.');
        }
    }

    function getStoredUser() {
        try {
            var raw = global.localStorage.getItem(USER_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (error) {
            return null;
        }
    }

    function setUser(user) {
        try {
            if (user) {
                global.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
            } else {
                global.localStorage.removeItem(USER_STORAGE_KEY);
            }
        } catch (error) {
            // Ignore storage failures to avoid blocking auth flow.
        }

        return user || null;
    }

    async function login(email, password) {
        if (!global.API || typeof global.API.post !== 'function') {
            throw new Error('API module is required before auth module.');
        }

        var response = await global.API.post('auth/login', {
            email: String(email || '').trim(),
            password: String(password || '')
        }, {
            skipAuth: true
        });

        var payload = global.UI && typeof global.UI.payloadOf === 'function'
            ? global.UI.payloadOf(response)
            : (response && response.data ? response.data : response);
        var token = payload && payload.token;
        var user = payload && payload.user ? payload.user : null;

        saveSession(token, user);
        if (getToken() !== normalizeToken(token)) {
            throw new Error('Authentication session is not ready.');
        }
        return payload;
    }

    async function requestOtp(email) {
        if (!global.API || typeof global.API.post !== 'function') {
            throw new Error('API module is required before auth module.');
        }

        var response = await global.API.post('auth/request-otp', {
            email: String(email || '').trim()
        }, {
            skipAuth: true
        });

        return global.UI && typeof global.UI.payloadOf === 'function'
            ? global.UI.payloadOf(response)
            : (response && response.data ? response.data : response);
    }

    async function register(payload) {
        if (!global.API || typeof global.API.post !== 'function') {
            throw new Error('API module is required before auth module.');
        }

        var response = await global.API.post('auth/register', {
            name: String(payload && payload.name ? payload.name : '').trim(),
            first_name: String(payload && payload.first_name ? payload.first_name : '').trim(),
            middle_name: String(payload && payload.middle_name ? payload.middle_name : '').trim(),
            last_name: String(payload && payload.last_name ? payload.last_name : '').trim(),
            email: String(payload && payload.email ? payload.email : '').trim(),
            password: String(payload && payload.password ? payload.password : ''),
            otp_code: String(payload && payload.otp_code ? payload.otp_code : '').trim(),
            contact_number: payload && payload.contact_number != null
                ? String(payload.contact_number).trim()
                : '',
            role: payload && payload.role ? String(payload.role).trim() : 'customer'
        }, {
            skipAuth: true
        });

        var result = global.UI && typeof global.UI.payloadOf === 'function'
            ? global.UI.payloadOf(response)
            : (response && response.data ? response.data : response);
        var token = result && result.token;
        var user = result && result.user ? result.user : null;

        if (token) {
            saveSession(token, user);
            if (getToken() !== normalizeToken(token)) {
                throw new Error('Authentication session is not ready.');
            }
        }
        return result;
    }

    async function requestPasswordResetOtp(email) {
        if (!global.API || typeof global.API.post !== 'function') {
            throw new Error('API module is required before auth module.');
        }

        var response = await global.API.post('auth/request-password-reset-otp', {
            email: String(email || '').trim()
        }, {
            skipAuth: true
        });

        return global.UI && typeof global.UI.payloadOf === 'function'
            ? global.UI.payloadOf(response)
            : (response && response.data ? response.data : response);
    }

    async function resetPassword(payload) {
        if (!global.API || typeof global.API.post !== 'function') {
            throw new Error('API module is required before auth module.');
        }

        var response = await global.API.post('auth/reset-password', {
            email: String(payload && payload.email ? payload.email : '').trim(),
            otp_code: String(payload && payload.otp_code ? payload.otp_code : '').trim(),
            new_password: String(payload && payload.new_password ? payload.new_password : '')
        }, {
            skipAuth: true
        });

        return global.UI && typeof global.UI.payloadOf === 'function'
            ? global.UI.payloadOf(response)
            : (response && response.data ? response.data : response);
    }

    async function logout() {
        try {
            var token = getToken();
            if (token && global.API && typeof global.API.post === 'function') {
                await global.API.post('auth/logout', {});
            }
        } catch (error) {
            // Ignore API logout failure and clear local session anyway.
        } finally {
            clearSession();
        }
    }

    async function logoutAndRedirect() {
        await logout();
        global.location.href = getConfigPath('login');
    }

    function invalidateSession(redirectToLogin) {
        var shouldRedirect = redirectToLogin !== false;

        clearSession();

        if (shouldRedirect) {
            global.location.href = getConfigPath('login');
        }
    }

    function getToken() {
        try {
            var token = global.localStorage.getItem(TOKEN_STORAGE_KEY);
            token = normalizeToken(token);
            return token || null;
        } catch (error) {
            return null;
        }
    }

    function setToken(token) {
        var normalizedToken = normalizeToken(token);

        if (!normalizedToken) {
            return getToken();
        }

        try {
            global.localStorage.setItem(TOKEN_STORAGE_KEY, normalizedToken);
        } catch (error) {
            return getToken();
        }

        return getToken();
    }

    function getUser() {
        var user = getStoredUser();
        if (user && user.role) {
            return user;
        }

        return null;
    }

    function requireAuth(allowedRoles) {
        var token = getToken();
        if (!token) {
            clearSession();
            global.location.href = getConfigPath('login');
            return null;
        }

        var user = getUser();

        if (!user || !user.role) {
            return {
                id: null,
                role: null
            };
        }

        if (Array.isArray(allowedRoles) && allowedRoles.length > 0 && allowedRoles.indexOf(user.role) === -1) {
            redirectByRole(user.role);
            return null;
        }

        return user;
    }

    function redirectByRole(role) {
        if (role === 'admin') {
            global.location.href = getConfigPath('admin');
            return;
        }

        if (role === 'staff') {
            global.location.href = getConfigPath('staff');
            return;
        }

        if (role === 'customer') {
            global.location.href = getConfigPath('customer');
            return;
        }

        global.location.href = getConfigPath('login');
    }

    global.Auth = {
        login: login,
        requestOtp: requestOtp,
        register: register,
        requestPasswordResetOtp: requestPasswordResetOtp,
        resetPassword: resetPassword,
        logout: logout,
        logoutAndRedirect: logoutAndRedirect,
        invalidateSession: invalidateSession,
        getToken: getToken,
        setToken: setToken,
        setUser: setUser,
        getUser: getUser,
        requireAuth: requireAuth,
        redirectByRole: redirectByRole
    };

    global.login = login;
    global.requestOtp = requestOtp;
    global.register = register;
    global.requestPasswordResetOtp = requestPasswordResetOtp;
    global.resetPassword = resetPassword;
    global.logout = logout;
    global.logoutAndRedirect = logoutAndRedirect;
    global.invalidateSession = invalidateSession;
    global.getToken = getToken;
    global.setToken = setToken;
    global.setUser = setUser;
    global.getUser = getUser;
    global.requireAuth = requireAuth;
    global.redirectByRole = redirectByRole;
})(window);
