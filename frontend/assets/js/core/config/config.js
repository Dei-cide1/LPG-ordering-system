(function (global) {
    'use strict';

    var renderConfiguredApiBaseUrl = '';

    function deriveLocalApiBaseUrl() {
        var location = global.location || {};
        var origin = typeof location.origin === 'string' ? location.origin : '';
        if (location.port === '5500') {
            return origin.replace(':5500', ':80') + '/api';
        }
        return origin.replace(/\/+$/, '') + '/api';

    }

    function resolveConfiguredApiBaseUrl() {
        var configured = '';

        if (global.API_CONFIG && typeof global.API_CONFIG.baseUrl === 'string') {
            configured = global.API_CONFIG.baseUrl.trim();
        }

        if (configured === '' && global.APP_CONFIG && typeof global.APP_CONFIG.apiBaseUrl === 'string') {
            configured = global.APP_CONFIG.apiBaseUrl.trim();
        }

        if (configured === '') {
            if (renderConfiguredApiBaseUrl !== '') {
                configured = renderConfiguredApiBaseUrl;
            } else {
                return deriveLocalApiBaseUrl();
            }
        }

        return configured.replace(/\/+$/, '');
    }

    global.API_CONFIG = Object.assign(
        {
            baseUrl: resolveConfiguredApiBaseUrl()
        },
        global.API_CONFIG || {}
    );
})(window);
