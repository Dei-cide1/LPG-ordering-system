(function (global) {
    'use strict';

    function getDashboardSnapshot() {
        return global.API.get('admin/dashboard').then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function buildReportQuery(startDate, endDate) {
        var params = [];
        if (startDate) {
            params.push('start_date=' + encodeURIComponent(startDate));
        }
        if (endDate) {
            params.push('end_date=' + encodeURIComponent(endDate));
        }
        return params.length ? ('?' + params.join('&')) : '';
    }

    function getReports(startDate, endDate) {
        var query = buildReportQuery(startDate, endDate);

        return Promise.all([
            global.API.get('admin/reports' + query),
            global.API.get('admin/reports/orders' + query),
            global.API.get('admin/reports/deliveries' + query),
            global.API.get('admin/reports/sales' + query),
            global.API.get('admin/empty-tanks')
        ]).then(function (responses) {
            return {
                summary: global.UI.payloadOf(responses[0]).summary || {},
                orders: global.UI.payloadOf(responses[1]).orders || [],
                deliveries: global.UI.payloadOf(responses[2]).deliveries || [],
                sales: global.UI.payloadOf(responses[3]).sales || [],
                monitoring: global.UI.payloadOf(responses[4]).monitoring || {}
            };
        });
    }

    global.AdminDashboardApi = {
        getDashboardSnapshot: getDashboardSnapshot,
        getReports: getReports
    };
})(window);
