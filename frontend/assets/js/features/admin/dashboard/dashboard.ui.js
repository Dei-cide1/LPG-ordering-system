(function (global) {
    'use strict';

    function renderUsers(container, users) {
        if (!container) {
            return;
        }

        if (!users.length) {
            global.UI.renderEmpty(container, 'No users', 'User records will appear here.');
            return;
        }

        container.innerHTML =
            '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>ID</th><th>Name</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>' +
            users.map(function (user) {
                var nextStatus = user.status === 'active' ? 'inactive' : 'active';
                return '<tr data-user-id="' + user.id + '"><td>' + user.id + '</td><td>' + global.UI.escapeHtml(user.name) + '</td><td>' + global.UI.escapeHtml(global.AppUI.roleLabel(user.role)) + '</td><td>' + global.AppUI.statusBadge(user.status) + '</td><td><button type="button" class="btn btn-outline-secondary btn-sm" data-action="user-status" data-status="' + nextStatus + '">Set ' + nextStatus + '</button></td></tr>';
            }).join('') +
            '</tbody></table></div>';
    }

    function renderStaff(container, staff) {
        if (!container) {
            return;
        }

        if (!staff.length) {
            global.UI.renderEmpty(container, 'No riders', 'Rider records will appear here.');
            return;
        }

        container.innerHTML =
            '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>ID</th><th>Name</th><th>Availability</th><th></th></tr></thead><tbody>' +
            staff.map(function (member) {
                var nextAvailability = member.availability === 'Available' ? 'Unavailable' : 'Available';
                return '<tr data-staff-id="' + member.id + '"><td>' + member.id + '</td><td>' + global.UI.escapeHtml(member.name) + '</td><td>' + global.AppUI.statusBadge(member.availability) + '</td><td><button type="button" class="btn btn-outline-primary btn-sm" data-action="staff-availability" data-availability="' + nextAvailability + '">Set ' + nextAvailability + '</button></td></tr>';
            }).join('') +
            '</tbody></table></div>';
    }

    function renderDeliveries(container, deliveries) {
        if (!container) {
            return;
        }

        if (!deliveries.length) {
            global.UI.renderEmpty(container, 'No deliveries', 'Assigned and completed deliveries will appear here.');
            return;
        }

        container.innerHTML =
            '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>Order</th><th>Assigned Rider</th><th>Status</th><th>Assigned</th><th>Delivered</th></tr></thead><tbody>' +
            deliveries.map(function (delivery) {
                return '<tr><td>#' + global.UI.escapeHtml(delivery.order_id) + '</td><td>' + global.UI.escapeHtml(delivery.staff_name || delivery.staff_id) + '</td><td>' + global.AppUI.statusBadge(delivery.order_status) + '</td><td>' + global.UI.dateTime(delivery.assigned_at) + '</td><td>' + global.UI.dateTime(delivery.delivered_at) + '</td></tr>';
            }).join('') +
            '</tbody></table></div>';
    }

    function renderMonitoring(container, emptyMonitoring, missingTanks) {
        if (!container) {
            return;
        }

        container.innerHTML =
            '<div class="row g-3">' +
                '<div class="col-12"><div class="border rounded-3 p-3 bg-light"><h3 class="h6 mb-2">Empty Tank Monitoring</h3><pre class="mb-0 small">' + global.UI.escapeHtml(JSON.stringify(emptyMonitoring || {}, null, 2)) + '</pre></div></div>' +
                '<div class="col-12"><div class="border rounded-3 p-3 bg-light"><h3 class="h6 mb-2">Missing Tanks</h3><pre class="mb-0 small">' + global.UI.escapeHtml(JSON.stringify(missingTanks || {}, null, 2)) + '</pre></div></div>' +
            '</div>';
    }

    function renderReportTable(title, rows) {
        if (!rows.length) {
            return '<div class="card border-0 shadow-sm h-100"><div class="card-body"><h2 class="h5 mb-3">' + title + '</h2><p class="text-secondary mb-0">No records found.</p></div></div>';
        }

        var keys = Object.keys(rows[0]);
        return '' +
            '<div class="card border-0 shadow-sm h-100"><div class="card-body">' +
                '<h2 class="h5 mb-3">' + title + '</h2>' +
                '<div class="table-responsive">' +
                    '<table class="table table-sm align-middle">' +
                        '<thead><tr>' + keys.map(function (key) { return '<th>' + key + '</th>'; }).join('') + '</tr></thead>' +
                        '<tbody>' +
                            rows.map(function (row) {
                                return '<tr>' + keys.map(function (key) {
                                    return '<td>' + (row[key] == null ? '' : row[key]) + '</td>';
                                }).join('') + '</tr>';
                            }).join('') +
                        '</tbody>' +
                    '</table>' +
                '</div>' +
            '</div></div>';
    }

    function renderReports(container, reports) {
        if (!container) {
            return;
        }

        container.innerHTML =
            '<div class="col-12"><div class="card border-0 shadow-sm"><div class="card-body"><h2 class="h5 mb-3">Summary</h2><pre class="mb-0 small">' + global.UI.escapeHtml(JSON.stringify(reports.summary || {}, null, 2)) + '</pre></div></div></div>' +
            '<div class="col-12 col-xxl-6">' + renderReportTable('Orders Report', reports.orders || []) + '</div>' +
            '<div class="col-12 col-xxl-6">' + renderReportTable('Deliveries Report', reports.deliveries || []) + '</div>' +
            '<div class="col-12">' + renderReportTable('Sales Report', reports.sales || []) + '</div>' +
            '<div class="col-12"><div class="card border-0 shadow-sm"><div class="card-body"><h2 class="h5 mb-3">Empty Tank Monitoring</h2><pre class="mb-0 small">' + global.UI.escapeHtml(JSON.stringify(reports.monitoring || {}, null, 2)) + '</pre></div></div></div>';
    }

    global.AdminDashboardUI = {
        renderUsers: renderUsers,
        renderStaff: renderStaff,
        renderDeliveries: renderDeliveries,
        renderMonitoring: renderMonitoring,
        renderReports: renderReports
    };
})(window);
