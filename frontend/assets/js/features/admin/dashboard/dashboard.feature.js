// --- dashboard.api.js ---
(function (global) {
    'use strict';

    function getDashboardSnapshot(options) {
        return global.API.get('admin/dashboard', options).then(function (response) {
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

    function getReports(startDate, endDate, options) {
        var query = buildReportQuery(startDate, endDate);

        return Promise.all([
            global.API.get('admin/reports' + query, options),
            global.API.get('admin/reports/orders' + query, options),
            global.API.get('admin/reports/deliveries' + query, options),
            global.API.get('admin/reports/sales' + query, options),
            global.API.get('admin/empty-tanks', options)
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


// --- dashboard.ui.js ---
(function (global) {
    'use strict';

    function kpiCard(title, value, tone) {
        var classes = tone || 'admin-kpi-pill--neutral';
        return '' +
            '<div class="col-12 col-md-6 col-xxl-3">' +
                '<section class="card border-0 shadow-sm h-100 admin-surface-card">' +
                    '<div class="card-body">' +
                        '<p class="text-secondary text-uppercase small fw-semibold mb-2">' + global.UI.escapeHtml(title) + '</p>' +
                        '<div class="admin-kpi-pill ' + classes + ' fs-6">' + global.UI.escapeHtml(value) + '</div>' +
                    '</div>' +
                '</section>' +
            '</div>';
    }

    function renderKpis(today) {
        return '' +
            '<div class="row g-3 mb-4">' +
                kpiCard('Total Orders Today', String(today.total_orders || 0), 'admin-kpi-pill--accent') +
                kpiCard('Delivered Today', String(today.delivered || 0), 'admin-kpi-pill--success') +
                kpiCard('Pending (Unassigned)', String(today.pending || 0), 'admin-kpi-pill--warning') +
                kpiCard('Revenue Today', global.UI.money(today.revenue || 0), 'admin-kpi-pill--neutral') +
            '</div>';
    }

    function renderRecentOrders(orders) {
        var header = '' +
            '<div class="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 mb-3">' +
                '<h2 class="h5 mb-0">Recent Orders</h2>' +
                '<a href="/pages/admin/orders.html" class="btn btn-outline-primary btn-sm">View All</a>' +
            '</div>';

        if (!orders.length) {
            return '<section class="card border-0 shadow-sm h-100 admin-surface-card"><div class="card-body">' + header + '<p class="text-secondary mb-0">No recent orders found.</p></div></section>';
        }

        var rows = orders.map(function (order) {
            var orderLabel = global.UI.escapeHtml(order.order_number || ('#' + order.order_id));
            var customer = global.UI.escapeHtml(order.customer || 'Unknown');
            return '' +
                '<article class="admin-surface-card border rounded-3 p-3 d-flex flex-column gap-2">' +
                    '<div class="row align-items-center g-2">' +
                        '<div class="col-12 col-md-3">' +
                            '<div class="fw-semibold">' + orderLabel + '</div>' +
                            '<div class="small text-secondary">' + global.UI.dateTime(order.time) + '</div>' +
                        '</div>' +
                        '<div class="col-12 col-md-3">' +
                            '<div class="small text-secondary mb-1">Customer</div>' +
                            '<div class="fw-semibold text-truncate" title="' + customer + '">' + customer + '</div>' +
                        '</div>' +
                        '<div class="col-6 col-md-2">' +
                            '<div class="small text-secondary mb-1">Status</div>' +
                            '<div>' + global.AppUI.statusBadge(order.status) + '</div>' +
                        '</div>' +
                        '<div class="col-6 col-md-4 text-md-end">' +
                            '<div class="small text-secondary mb-1">Total</div>' +
                            '<div class="fw-semibold">' + global.UI.money(order.total) + '</div>' +
                        '</div>' +
                    '</div>' +
                '</article>';
        }).join('');

        return '' +
            '<section class="card border-0 shadow-sm h-100 admin-surface-card">' +
                '<div class="card-body">' +
                    header +
                    '<div class="d-flex flex-column gap-2">' +
                        rows +
                    '</div>' +
                '</div>' +
            '</section>';
    }

    function renderStaffStatus(staff, currentPage, pageSize) {
        var paginationState = global.UI.paginate(staff, currentPage || 1, pageSize || 5);

        if (!staff.length) {
            return '<section class="card border-0 shadow-sm h-100 admin-surface-card"><div class="card-body"><h2 class="h5 mb-3">Staff Status</h2><p class="text-secondary mb-0">No rider records found.</p></div></section>';
        }

        return '' +
            '<section class="card border-0 shadow-sm h-100 admin-surface-card">' +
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
            return '<section class="card border-0 shadow-sm h-100 admin-surface-card"><div class="card-body"><h2 class="h5 mb-3">Low Stock Alert</h2><p class="text-secondary mb-0">No low stock alerts right now.</p></div></section>';
        }

        return '' +
            '<section class="card border-0 shadow-sm h-100 admin-surface-card">' +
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
            return '<div class="card border-0 shadow-sm h-100 admin-surface-card"><div class="card-body"><h2 class="h5 mb-3">' + title + '</h2><p class="text-secondary mb-0">No records found.</p></div></div>';
        }

        var keys = Object.keys(rows[0]);
        return '' +
            '<div class="card border-0 shadow-sm h-100 admin-surface-card"><div class="card-body">' +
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
            '<div class="col-12"><div class="card border-0 shadow-sm admin-surface-card"><div class="card-body"><h2 class="h5 mb-3">Summary</h2><pre class="mb-0 small">' + global.UI.escapeHtml(JSON.stringify(reports.summary || {}, null, 2)) + '</pre></div></div></div>' +
            '<div class="col-12 col-xxl-6">' + renderReportTable('Orders Report', reports.orders || []) + '</div>' +
            '<div class="col-12 col-xxl-6">' + renderReportTable('Deliveries Report', reports.deliveries || []) + '</div>' +
            '<div class="col-12">' + renderReportTable('Sales Report', reports.sales || []) + '</div>' +
            '<div class="col-12"><div class="card border-0 shadow-sm admin-surface-card"><div class="card-body"><h2 class="h5 mb-3">Empty Tank Monitoring</h2><pre class="mb-0 small">' + global.UI.escapeHtml(JSON.stringify(reports.monitoring || {}, null, 2)) + '</pre></div></div></div>';
    }

    function dashboardSkeleton() {
        var kpiSkel = '<div class="col-12 col-md-6 col-xxl-3">' +
            '<section class="card border-0 shadow-sm h-100 admin-surface-card skeleton-loader">' +
                '<div class="card-body">' +
                    '<div class="skeleton-line mb-3" style="width: 60%; height: 14px;"></div>' +
                    '<div class="skeleton-line" style="width: 50%; height: 32px; border-radius: 12px;"></div>' +
                '</div>' +
            '</section>' +
        '</div>';
        var tableSkel = '<section class="card border-0 shadow-sm h-100 admin-surface-card skeleton-loader">' +
            '<div class="card-body">' +
                '<div class="skeleton-line mb-3" style="width: 40%; height: 20px;"></div>' +
                '<div class="skeleton-line mb-2" style="width: 100%; height: 14px;"></div>' +
                '<div class="skeleton-line mb-2" style="width: 100%; height: 14px;"></div>' +
                '<div class="skeleton-line mb-2" style="width: 90%; height: 14px;"></div>' +
                '<div class="skeleton-line" style="width: 80%; height: 14px;"></div>' +
            '</div>' +
        '</section>';
        return '' +
            '<div class="row g-3 mb-4">' + kpiSkel + kpiSkel + kpiSkel + kpiSkel + '</div>' +
            '<div class="row g-4">' +
                '<div class="col-12 col-xxl-7">' + tableSkel + '</div>' +
                '<div class="col-12 col-xxl-5">' + tableSkel + '</div>' +
                '<div class="col-12">' + tableSkel + '</div>' +
            '</div>';
    }

    global.AdminDashboardUI = {
        renderDashboard: renderDashboard,
        renderReports: renderReports,
        dashboardSkeleton: dashboardSkeleton
    };
})(window);


// --- dashboard.page.js ---
(async function () {
    'use strict';

    if (!await Auth.requireAuth(['admin'])) {
        return;
    }
    var DASHBOARD_POLL_INTERVAL_MS = 15000;

    var pageMessage = document.getElementById('pageMessage');
    var dashboardContent = document.getElementById('dashboardContent');
    var reportsContent = document.getElementById('reportsContent');
    var runReportsBtn = document.getElementById('runReportsBtn');
    var startDate = document.getElementById('startDate');
    var endDate = document.getElementById('endDate');
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var pollingHandle = null;
    var state = {
        status: 'init',
        error: null,
        snapshot: null,
        staffStatusPage: 1,
        staffStatusPageSize: 5,
        dashboardRunId: 0,
        dashboardRequestInFlight: false,
        snapshotSignature: ''
    };

    UI.bindLogout('logoutBtn');

    function requestOptions() {
        return { signal: pageRequestController.signal };
    }

    function cleanupPage() {
        stopDashboardPolling();
        guard.startRun();
        pageRequestController.abort();
    }

    function renderDashboard() {
        AdminDashboardUI.renderDashboard(dashboardContent, state.snapshot, {
            staffStatusPage: state.staffStatusPage,
            staffStatusPageSize: state.staffStatusPageSize
        });
    }

    function snapshotSignature(snapshot) {
        var data = snapshot || {};
        var today = data.today || {};
        var recentOrders = Array.isArray(data.recent_orders) ? data.recent_orders : [];
        var staffStatus = Array.isArray(data.staff_status) ? data.staff_status : [];
        var lowStock = Array.isArray(data.low_stock) ? data.low_stock : [];

        return JSON.stringify({
            today: {
                total_orders: Number(today.total_orders || 0),
                delivered: Number(today.delivered || 0),
                pending: Number(today.pending || 0),
                revenue: Number(today.revenue || 0)
            },
            recentOrders: recentOrders.map(function (order) {
                return [order.order_id, order.order_number, order.status, order.total, order.time];
            }),
            staffStatus: staffStatus.map(function (member) {
                return [member.id || member.name, member.availability, member.active_deliveries_count];
            }),
            lowStock: lowStock.map(function (product) {
                return [product.name, product.current_stock];
            })
        });
    }

    async function fetchAndRenderDashboard(isInitialLoad) {
        var requestToken;

        if (state.dashboardRequestInFlight) {
            return;
        }

        if (!state.dashboardRunId) {
            state.dashboardRunId = guard.startRun();
        }

        requestToken = guard.startRequest();
        state.dashboardRequestInFlight = true;

        if (isInitialLoad) {
            state.status = 'loading';
            state.error = null;
            state.snapshot = null;
            UI.setAlert(pageMessage, '', '');
            if (dashboardContent) { dashboardContent.innerHTML = AdminDashboardUI.dashboardSkeleton(); }
        }

        try {
            var snapshot = await AdminDashboardApi.getDashboardSnapshot(requestOptions());

            if (!guard.isRequestActive(requestToken.runId, requestToken.requestId)) {
                return;
            }

            var nextSignature = snapshotSignature(snapshot);
            if (isInitialLoad || nextSignature !== state.snapshotSignature) {
                state.snapshot = snapshot;
                state.snapshotSignature = nextSignature;
                if (isInitialLoad) {
                    state.staffStatusPage = 1;
                }
                renderDashboard();
            }
            if (isInitialLoad) {
                state.status = 'success';
                UI.setRequestState(pageMessage, 'success');
            }
            return true;
        } catch (error) {
            if (!guard.isRequestActive(requestToken.runId, requestToken.requestId)) {
                return false;
            }

            if (API.isAbortError(error)) {
                return false;
            }

            if (isInitialLoad) {
                state.status = 'error';
                state.error = error;
                UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () {
                    bootDashboard();
                });
            }
            return false;
        } finally {
            if (guard.isRequestActive(requestToken.runId, requestToken.requestId)) {
                state.dashboardRequestInFlight = false;
            }
        }
    }

    function startDashboardPolling() {
        if (pollingHandle !== null || !dashboardContent) {
            return;
        }

        pollingHandle = globalThis.setInterval(function () {
            if (document.hidden) {
                return;
            }
            fetchAndRenderDashboard(false);
        }, DASHBOARD_POLL_INTERVAL_MS);
    }

    function stopDashboardPolling() {
        if (pollingHandle === null) {
            return;
        }

        globalThis.clearInterval(pollingHandle);
        pollingHandle = null;
    }

    function bootDashboard() {
        return fetchAndRenderDashboard(true).then(function (didLoad) {
            if (didLoad) {
                startDashboardPolling();
            }
            return didLoad;
        });
    }

    async function loadReports() {
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Running report...');
        UI.setButtonLoading(runReportsBtn, true, 'Running...');

        try {
            var reports = await AdminDashboardApi.getReports(
                startDate ? startDate.value : '',
                endDate ? endDate.value : '',
                requestOptions()
            );
            AdminDashboardUI.renderReports(reportsContent, reports);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadReports);
        } finally {
            UI.setButtonLoading(runReportsBtn, false);
        }
    }

    if (dashboardContent) {
        dashboardContent.addEventListener('click', function (event) {
            var button = event.target.closest('button[data-page-key="staff-status-page"]');
            if (!button || !state.snapshot) {
                return;
            }

            var targetPage = Number(button.getAttribute('data-page-target'));
            if (targetPage > 0 && targetPage !== state.staffStatusPage) {
                state.staffStatusPage = targetPage;
                renderDashboard();
            }
        });

        bootDashboard();
        globalThis.addEventListener('beforeunload', cleanupPage);
        globalThis.addEventListener('pagehide', cleanupPage);
        return;
    }

    if (reportsContent && runReportsBtn) {
        runReportsBtn.addEventListener('click', loadReports);
        loadReports();
    }
})();
