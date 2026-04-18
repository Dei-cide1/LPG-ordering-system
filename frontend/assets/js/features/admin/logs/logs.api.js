(function (global) {
    'use strict';

    function buildQuery(filters) {
        var params = [];

        if (filters && filters.userId) {
            params.push('user_id=' + encodeURIComponent(String(filters.userId)));
        }

        if (filters && filters.startDate) {
            params.push('start_date=' + encodeURIComponent(String(filters.startDate)));
        }

        if (filters && filters.endDate) {
            params.push('end_date=' + encodeURIComponent(String(filters.endDate)));
        }

        return params.length ? ('?' + params.join('&')) : '';
    }

    function listLogs(filters) {
        return global.API.get('admin/activity-logs' + buildQuery(filters)).then(function (response) {
            return global.UI.payloadOf(response).activity_logs || [];
        });
    }

    global.AdminLogsApi = {
        listLogs: listLogs
    };
})(window);
