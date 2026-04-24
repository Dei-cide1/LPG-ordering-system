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
        try {
            var token = global.localStorage.getItem(TOKEN_STORAGE_KEY);
            token = normalizeToken(token);
            return token || null;
        } catch (error) {
            return null;
        }
    }

    function normalizeToken(value) {
        return value == null ? '' : String(value).trim().replace(/^Bearer\s+/i, '');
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

    function isPublicAuthRequest(path, config) {
        var normalizedPath = String(path || '').replace(/^\/+/, '');
        var isKnownPublicPath = normalizedPath === 'auth/login' || normalizedPath === 'auth/register';
        return !!(config && config.skipAuth && isKnownPublicPath) || isKnownPublicPath;
    }

    function buildRequestConfig(path, options) {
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

        if (headers.Authorization) {
            headers.Authorization = 'Bearer ' + normalizeToken(headers.Authorization);
        }

        if (protectedRequest && !headers.Authorization) {
            var token = getToken();
            if (token) {
                headers.Authorization = 'Bearer ' + token;
            }
        }

        var body = config.body;
        var isJsonPayload = body != null && !(body instanceof FormData);
        if (isJsonPayload && typeof body !== 'string') {
            body = JSON.stringify(body);
        }

        if (isJsonPayload && !headers['Content-Type']) {
            headers['Content-Type'] = 'application/json';
        }

        return {
            path: path,
            method: method,
            url: url,
            headers: headers,
            body: body,
            protectedRequest: protectedRequest,
            credentials: config.credentials || 'same-origin',
            signal: config.signal
        };
    }

    async function sendRequest(config) {
        try {
            return await fetch(config.url, {
                method: config.method,
                headers: config.headers,
                body: config.body,
                credentials: config.credentials,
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
                path: config.path,
                method: config.method,
                error: requestError
            });
            throw requestError;
        }
    }

    async function buildHttpError(response, config) {
        var raw = await response.text();
        var data = parseJsonSafely(raw);
        var httpErrors = data && data.data && data.data.errors ? data.data.errors : null;
        var httpError;

        if (response.status === 401) {
            httpError = buildError('Session expired. Please sign in again.', response.status, data, httpErrors);
        } else {
            var errorMessage =
                (data && (data.message || data.error)) ||
                ('Request failed with status ' + response.status + '.');
            httpError = buildError(errorMessage, response.status, data, httpErrors);
        }

        emitApiError({
            type: 'http',
            path: config.path,
            method: config.method,
            status: response.status,
            error: httpError
        });

        if (response.status === 401 && config.protectedRequest) {
            emitAuthError({
                path: config.path,
                method: config.method,
                status: response.status
            });
        }

        throw httpError;
    }

    function resolveDownloadFileName(response, fallbackName) {
        var contentDisposition = response.headers.get('Content-Disposition') || '';
        var fileNameMatch = contentDisposition.match(/filename=\"?([^"]+)\"?/i);
        return fileNameMatch && fileNameMatch[1] ? fileNameMatch[1] : fallbackName;
    }

    async function request(path, options) {
        var config = buildRequestConfig(path, options);
        var response = await sendRequest(config);

        if (!response.ok) {
            return buildHttpError(response, config);
        }

        var raw = await response.text();
        var data = parseJsonSafely(raw);
        return data;
    }

    async function download(path, options) {
        var config = buildRequestConfig(path, options);
        var response = await sendRequest(config);

        if (!response.ok) {
            return buildHttpError(response, config);
        }

        return {
            blob: await response.blob(),
            fileName: resolveDownloadFileName(response, options && options.fileName ? options.fileName : 'download.bin'),
            contentType: response.headers.get('Content-Type') || '',
            response: response
        };
    }

    var API = {
        getBaseUrl: resolveBaseUrl,
        setToken: setToken,
        getToken: getToken,
        isAbortError: function (error) {
            return !!(error && (error.name === 'AbortError' || error.aborted === true));
        },
        request: request,
        download: download,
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
