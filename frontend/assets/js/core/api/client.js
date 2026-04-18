(function (global) {
    'use strict';

    var TOKEN_STORAGE_KEY = 'jwt_token';

    function joinUrl(base, path) {
        var cleanBase = String(base || '').replace(/\/+$/, '');
        var cleanPath = String(path || '').replace(/^\/+/, '');
        return cleanBase + '/' + cleanPath;
    }

    function resolveBaseUrl() {
        if (global.API_CONFIG && typeof global.API_CONFIG.baseUrl === 'string' && global.API_CONFIG.baseUrl.trim() !== '') {
            return global.API_CONFIG.baseUrl.trim();
        }

        return deriveBaseUrlFromLocation();
    }

    function deriveBaseUrlFromLocation() {
        var location = global.location || {};
        var origin = typeof location.origin === 'string' ? location.origin : '';
        var pathname = typeof location.pathname === 'string' ? location.pathname : '/';
        var normalizedPath = pathname.replace(/\\/g, '/');
        var markerIndex = normalizedPath.indexOf('/frontend/');
        var rootPath = markerIndex >= 0 ? normalizedPath.slice(0, markerIndex) : '';

        if (rootPath === '' && normalizedPath.indexOf('/backend/') >= 0) {
            rootPath = normalizedPath.slice(0, normalizedPath.indexOf('/backend/'));
        }

        return origin + rootPath.replace(/\/+$/, '') + '/backend/api';
    }

    function getToken() {
        if (global.Auth && typeof global.Auth.getToken === 'function' && global.Auth.getToken !== getToken) {
            return global.Auth.getToken();
        }

        try {
            var token = global.localStorage.getItem(TOKEN_STORAGE_KEY);
            return token ? String(token).trim() : null;
        } catch (error) {
            return null;
        }
    }

    function setToken(token) {
        try {
            if (token) {
                global.localStorage.setItem(TOKEN_STORAGE_KEY, String(token).trim());
            } else {
                global.localStorage.removeItem(TOKEN_STORAGE_KEY);
            }
        } catch (error) {
            // localStorage may be blocked; fail silently and keep app usable.
        }
    }

    function parseJsonSafely(text) {
        if (!text || String(text).trim() === '') {
            return null;
        }

        try {
            return JSON.parse(text);
        } catch (error) {
            return null;
        }
    }

    function emitApiError(payload) {
        try {
            var event = new CustomEvent('api:error', { detail: payload });
            global.dispatchEvent(event);
        } catch (error) {
            // Do not let event issues break request flow.
        }
    }

    function buildError(message, status, payload, errors) {
        var err = new Error(message || 'Request failed.');
        err.status = status;
        err.payload = payload || null;
        err.errors = errors || null;
        return err;
    }

    function isPublicAuthRequest(path, config) {
        var normalizedPath = String(path || '').replace(/^\/+/, '');
        if (config && config.skipAuth) {
            return true;
        }

        return normalizedPath === 'auth/login' || normalizedPath === 'auth/register';
    }

    async function request(path, options) {
        var config = options || {};
        var method = String(config.method || 'GET').toUpperCase();
        var baseUrl = resolveBaseUrl();
        var url = joinUrl(baseUrl, path);

        var headers = Object.assign(
            {
                Accept: 'application/json'
            },
            config.headers || {}
        );

        var token = getToken();
        if (!headers.Authorization && !isPublicAuthRequest(path, config) && !token) {
            throw buildError('Authentication token is missing.', 0, null, null);
        }

        if (token && !config.skipAuth && !headers.Authorization) {
            token = String(token).trim().replace(/^Bearer\s+/i, '');
            headers.Authorization = 'Bearer ' + token;
        }

        var body = config.body;
        var isJsonPayload = body != null && !(body instanceof FormData);
        if (isJsonPayload && typeof body !== 'string') {
            body = JSON.stringify(body);
        }

        if (isJsonPayload && !headers['Content-Type']) {
            headers['Content-Type'] = 'application/json';
        }

        var response;
        try {
            response = await fetch(url, {
                method: method,
                headers: headers,
                body: body,
                credentials: config.credentials || 'same-origin'
            });
        } catch (networkError) {
            var requestError = buildError('Network error. Please check your connection.', 0, null, null);
            emitApiError({
                type: 'network',
                path: path,
                method: method,
                error: requestError
            });
            throw requestError;
        }

        var raw = await response.text();
        var data = parseJsonSafely(raw);

        if (!response.ok) {
            var errorMessage =
                (data && (data.message || data.error)) ||
                ('Request failed with status ' + response.status + '.');

            var httpErrors = data && data.data && data.data.errors ? data.data.errors : null;
            var httpError = buildError(errorMessage, response.status, data, httpErrors);
            emitApiError({
                type: 'http',
                path: path,
                method: method,
                status: response.status,
                error: httpError
            });

            if (response.status === 401 && !isPublicAuthRequest(path, config)) {
                emitApiError({ type: 'unauthorized', path: path, method: method, error: httpError });
            }

            throw httpError;
        }

        return data;
    }

    var API = {
        getBaseUrl: resolveBaseUrl,
        setToken: setToken,
        getToken: getToken,
        request: request,
        get: function (path, options) {
            return request(path, Object.assign({}, options, { method: 'GET' }));
        },
        post: function (path, body, options) {
            return request(path, Object.assign({}, options, { method: 'POST', body: body }));
        },
        put: function (path, body, options) {
            return request(path, Object.assign({}, options, { method: 'PUT', body: body }));
        },
        patch: function (path, body, options) {
            return request(path, Object.assign({}, options, { method: 'PATCH', body: body }));
        },
        del: function (path, body, options) {
            return request(path, Object.assign({}, options, { method: 'DELETE', body: body }));
        }
    };

    global.API = API;
})(window);
