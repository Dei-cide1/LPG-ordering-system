(function (global) {
    'use strict';

    global.API_CONFIG = Object.assign(
        {
            baseUrl: 'http://localhost/LPG-ordering-system/backend/api'
        },
        global.API_CONFIG || {}
    );
})(window);
