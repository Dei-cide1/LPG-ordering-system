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

        if (filters && filters.action) {
            params.push('action=' + encodeURIComponent(String(filters.action)));
        }

        if (filters && filters.referenceType) {
            params.push('reference_type=' + encodeURIComponent(String(filters.referenceType)));
        }

        if (filters && filters.query) {
            params.push('q=' + encodeURIComponent(String(filters.query)));
        }

        if (filters && filters.page) {
            params.push('page=' + encodeURIComponent(String(filters.page)));
        }

        if (filters && filters.perPage) {
            params.push('per_page=' + encodeURIComponent(String(filters.perPage)));
        }

        return params.length ? ('?' + params.join('&')) : '';
    }

    function listLogs(filters) {
        return global.API.get('admin/activity-logs' + buildQuery(filters)).then(function (response) {
            var payload = global.UI.payloadOf(response);
            return {
                rows: payload.rows || [],
                total: Number(payload.total || 0),
                page: Number(payload.page || (filters && filters.page) || 1),
                perPage: Number(payload.per_page || (filters && filters.perPage) || 10),
                totalPages: Number(payload.total_pages || 1)
            };
        });
    }

    global.AdminLogsApi = {
        listLogs: listLogs
    };
})(window);
