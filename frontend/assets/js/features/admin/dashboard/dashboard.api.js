(function (global) {
    'use strict';

    function listUsers() {
        return global.API.get('admin/users').then(function (response) {
            return global.UI.payloadOf(response).users || [];
        });
    }

    function listStaff() {
        return global.API.get('admin/staff').then(function (response) {
            return global.UI.payloadOf(response).staff || [];
        });
    }

    function listDeliveries() {
        return global.API.get('admin/deliveries').then(function (response) {
            return global.UI.payloadOf(response).deliveries || [];
        });
    }

    function getEmptyTankMonitoring() {
        return global.API.get('admin/empty-tanks').then(function (response) {
            return global.UI.payloadOf(response).monitoring || {};
        });
    }

    function getMissingTanks() {
        return global.API.get('admin/tanks/missing').then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function updateUserStatus(userId, status) {
        return global.API.patch('admin/users', {
            user_id: Number(userId),
            status: status
        }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateStaffAvailability(staffId, availability) {
        return global.API.patch('admin/staff', {
            staff_id: Number(staffId),
            availability: availability
        }).then(function (response) {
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
        listUsers: listUsers,
        listStaff: listStaff,
        listDeliveries: listDeliveries,
        getEmptyTankMonitoring: getEmptyTankMonitoring,
        getMissingTanks: getMissingTanks,
        updateUserStatus: updateUserStatus,
        updateStaffAvailability: updateStaffAvailability,
        getReports: getReports
    };
})(window);
