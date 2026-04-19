(function (global) {
    'use strict';

    function kpiCard(title, value, tone) {
        var classes = tone || 'text-bg-light';
        return '' +
            '<div class="col-12 col-md-6 col-xxl-3">' +
                '<section class="card border-0 shadow-sm h-100">' +
                    '<div class="card-body">' +
                        '<p class="text-secondary text-uppercase small fw-semibold mb-2">' + global.UI.escapeHtml(title) + '</p>' +
                        '<div class="badge ' + classes + ' fs-6 px-3 py-2">' + global.UI.escapeHtml(value) + '</div>' +
                    '</div>' +
                '</section>' +
            '</div>';
    }

    function renderKpis(today) {
        return '' +
            '<div class="row g-3 mb-4">' +
                kpiCard('Total Orders Today', String(today.total_orders || 0), 'text-bg-primary') +
                kpiCard('Delivered Today', String(today.delivered || 0), 'text-bg-success') +
                kpiCard('Pending (Unassigned)', String(today.pending || 0), 'text-bg-warning text-dark') +
                kpiCard('Revenue Today', global.UI.money(today.revenue || 0), 'text-bg-dark') +
            '</div>';
    }

    function renderRecentOrders(orders) {
        var header = '' +
            '<div class="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 mb-3">' +
                '<h2 class="h5 mb-0">Recent Orders</h2>' +
                '<a href="/frontend/pages/admin/orders.html" class="btn btn-outline-primary btn-sm">View All</a>' +
            '</div>';

        if (!orders.length) {
            return '<section class="card border-0 shadow-sm h-100"><div class="card-body">' + header + '<p class="text-secondary mb-0">No recent orders found.</p></div></section>';
        }

        return '' +
            '<section class="card border-0 shadow-sm h-100">' +
                '<div class="card-body">' +
                    header +
                    '<div class="table-responsive">' +
                        '<table class="table table-sm align-middle mb-0">' +
                            '<thead><tr><th>Order ID</th><th>Customer</th><th>Status</th><th>Total</th><th>Time</th></tr></thead>' +
                            '<tbody>' +
                                orders.map(function (order) {
                                    return '<tr>' +
                                        '<td>#' + global.UI.escapeHtml(order.order_id) + '</td>' +
                                        '<td>' + global.UI.escapeHtml(order.customer) + '</td>' +
                                        '<td>' + global.AppUI.statusBadge(order.status) + '</td>' +
                                        '<td>' + global.UI.money(order.total) + '</td>' +
                                        '<td>' + global.UI.dateTime(order.time) + '</td>' +
                                    '</tr>';
                                }).join('') +
                            '</tbody>' +
                        '</table>' +
                    '</div>' +
                '</div>' +
            '</section>';
    }

    function renderStaffStatus(staff, currentPage, pageSize) {
        var paginationState = global.UI.paginate(staff, currentPage || 1, pageSize || 5);

        if (!staff.length) {
            return '<section class="card border-0 shadow-sm h-100"><div class="card-body"><h2 class="h5 mb-3">Staff Status</h2><p class="text-secondary mb-0">No rider records found.</p></div></section>';
        }

        return '' +
            '<section class="card border-0 shadow-sm h-100">' +
                '<div class="card-body">' +
                    '<div class="d-flex justify-content-between align-items-center gap-3 mb-3">' +
                        '<h2 class="h5 mb-0">Staff Status</h2>' +
                        '<div class="small text-secondary">Page ' + paginationState.currentPage + ' of ' + paginationState.totalPages + '</div>' +
                    '</div>' +
                    '<div class="list-group list-group-flush">' +
                        paginationState.items.map(function (member) {
                            var workloadText = Number(member.active_deliveries_count || 0) === 1
                                ? '1 active delivery'
                                : String(Number(member.active_deliveries_count || 0)) + ' active deliveries';

                            return '' +
                                '<div class="list-group-item px-0">' +
                                    '<div class="d-flex justify-content-between align-items-start gap-3">' +
                                        '<div>' +
                                            '<div class="fw-semibold">' + global.UI.escapeHtml(member.name) + '</div>' +
                                            '<div class="text-secondary small">' + global.UI.escapeHtml(workloadText) + '</div>' +
                                        '</div>' +
                                        '<div>' + global.AppUI.statusBadge(member.availability) + '</div>' +
                                    '</div>' +
                                '</div>';
                        }).join('') +
                    '</div>' +
                    '<div class="mt-3" id="staffStatusPagination"></div>' +
                '</div>' +
            '</section>';
    }

    function renderLowStock(products) {
        if (!products.length) {
            return '<section class="card border-0 shadow-sm h-100"><div class="card-body"><h2 class="h5 mb-3">Low Stock Alert</h2><p class="text-secondary mb-0">No low stock alerts right now.</p></div></section>';
        }

        return '' +
            '<section class="card border-0 shadow-sm h-100">' +
                '<div class="card-body">' +
                    '<h2 class="h5 mb-3">Low Stock Alert</h2>' +
                    '<div class="table-responsive">' +
                        '<table class="table table-sm align-middle mb-0">' +
                            '<thead><tr><th>Product</th><th>Current Stock</th></tr></thead>' +
                            '<tbody>' +
                                products.map(function (product) {
                                    return '<tr>' +
                                        '<td>' + global.UI.escapeHtml(product.name) + '</td>' +
                                        '<td>' + global.UI.escapeHtml(product.current_stock) + '</td>' +
                                    '</tr>';
                                }).join('') +
                            '</tbody>' +
                        '</table>' +
                    '</div>' +
                '</div>' +
            '</section>';
    }

    function renderDashboard(container, snapshot, options) {
        if (!container) {
            return;
        }

        var config = options || {};
        var today = snapshot && snapshot.today ? snapshot.today : {};
        var recentOrders = snapshot && Array.isArray(snapshot.recent_orders) ? snapshot.recent_orders : [];
        var staffStatus = snapshot && Array.isArray(snapshot.staff_status) ? snapshot.staff_status : [];
        var lowStock = snapshot && Array.isArray(snapshot.low_stock) ? snapshot.low_stock : [];

        container.innerHTML =
            renderKpis(today) +
            '<div class="row g-4">' +
                '<div class="col-12 col-xxl-7">' + renderRecentOrders(recentOrders) + '</div>' +
                '<div class="col-12 col-xxl-5">' + renderStaffStatus(staffStatus, config.staffStatusPage || 1, config.staffStatusPageSize || 5) + '</div>' +
                '<div class="col-12">' + renderLowStock(lowStock) + '</div>' +
            '</div>';

        var staffPaginationContainer = container.querySelector('#staffStatusPagination');
        if (staffPaginationContainer) {
            var paginationState = global.UI.paginate(staffStatus, config.staffStatusPage || 1, config.staffStatusPageSize || 5);
            global.UI.renderPagination(staffPaginationContainer, paginationState, 'staff-status-page');
        }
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
        renderDashboard: renderDashboard,
        renderReports: renderReports
    };
})(window);
