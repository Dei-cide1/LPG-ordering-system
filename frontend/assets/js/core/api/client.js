(function (global) {
    'use strict';

    var TOKEN_STORAGE_KEY = 'jwt_token';
    var AUTH_ERROR_MESSAGES = {
        EXPIRED: 'Session expired. Please sign in again.',
        INVALID: 'Authentication failed. Please sign in again.',
        UNAUTHORIZED: 'You are not authorized.'
    };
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
        try {
            var token = global.localStorage.getItem(TOKEN_STORAGE_KEY);
            token = normalizeToken(token);
            return isValidTokenShape(token) ? token : null;
        } catch (error) {
            return null;
        }
    }

    function normalizeToken(value) {
        return value == null ? '' : String(value).trim().replace(/^Bearer\s+/i, '');
    }

    function isValidTokenShape(token) {
        if (!token) {
            return false;
        }

        var parts = String(token).split('.');
        return parts.length === 3 && parts.every(function (part) {
            return String(part || '').trim() !== '';
        });
    }

    function setToken(token) {
        var normalizedToken = normalizeToken(token);
        if (!isValidTokenShape(normalizedToken)) {
            return getToken();
        }

        try {
            global.localStorage.setItem(TOKEN_STORAGE_KEY, normalizedToken);
        } catch (error) {
            return getToken();
        }

        return getToken();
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

    function emitAuthError(payload) {
        try {
            var event = new CustomEvent('auth:error', { detail: payload });
            global.dispatchEvent(event);
        } catch (error) {
            // Do not let auth event issues break request flow.
        }
    }

    function buildError(message, status, payload, errors) {
        var err = new Error(message || 'Request failed.');
        err.status = status;
        err.payload = payload || null;
        err.errors = errors || null;
        return err;
    }

    function buildAuthError(type, status, payload, errors) {
        var authType = AUTH_ERROR_MESSAGES[type] ? type : 'INVALID';
        var err = buildError(AUTH_ERROR_MESSAGES[authType], status, payload, errors);
        err.authType = authType;
        return err;
    }

    function isPublicAuthRequest(path, config) {
        var normalizedPath = String(path || '').replace(/^\/+/, '');
        var isKnownPublicPath = normalizedPath === 'auth/login' || normalizedPath === 'auth/register';
        return !!(config && config.skipAuth && isKnownPublicPath) || isKnownPublicPath;
    }

    function validateAuthorizationHeader(value) {
        if (!value) {
            return null;
        }

        var raw = String(value).trim();
        if (!/^Bearer\s+\S+$/i.test(raw)) {
            return null;
        }

        var token = normalizeToken(raw);
        return isValidTokenShape(token) ? token : null;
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

        var publicRequest = isPublicAuthRequest(path, config);
        var protectedRequest = !publicRequest;
        var token = null;
        var hadTokenAtSend = false;

        if (headers.Authorization) {
            token = validateAuthorizationHeader(headers.Authorization);
            if (!token) {
                throw buildError('Malformed authorization header.', 0, null, null);
            }
            headers.Authorization = 'Bearer ' + token;
        }

        if (protectedRequest && !headers.Authorization) {
            token = getToken();
            if (token) {
                headers.Authorization = 'Bearer ' + token;
            }
        }
        hadTokenAtSend = !!token;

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
                credentials: config.credentials || 'same-origin',
                signal: config.signal
            });
        } catch (networkError) {
            if (networkError && networkError.name === 'AbortError') {
                networkError.aborted = true;
                throw networkError;
            }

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
            var httpErrors = data && data.data && data.data.errors ? data.data.errors : null;
            var httpError;

            if (response.status === 401) {
                httpError = buildAuthError(hadTokenAtSend ? 'EXPIRED' : 'INVALID', response.status, data, httpErrors);
            } else if (response.status === 403) {
                httpError = buildAuthError('UNAUTHORIZED', response.status, data, httpErrors);
            } else {
                var errorMessage =
                    (data && (data.message || data.error)) ||
                    ('Request failed with status ' + response.status + '.');
                httpError = buildError(errorMessage, response.status, data, httpErrors);
            }

            emitApiError({
                type: 'http',
                path: path,
                method: method,
                status: response.status,
                error: httpError
            });

            if (response.status === 401 && protectedRequest) {
                emitAuthError({
                    type: hadTokenAtSend ? 'EXPIRED' : 'INVALID',
                    path: path,
                    method: method
                });
            }

            throw httpError;
        }

        return data;
    }

    var API = {
        getBaseUrl: resolveBaseUrl,
        setToken: setToken,
        getToken: getToken,
        isAbortError: function (error) {
            return !!(error && (error.name === 'AbortError' || error.aborted === true));
        },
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
