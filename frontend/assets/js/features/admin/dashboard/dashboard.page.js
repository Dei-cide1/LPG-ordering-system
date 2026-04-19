(function () {
    'use strict';

    Auth.requireAuth(['admin']);
    var DASHBOARD_POLL_INTERVAL_MS = 15000;

    var pageMessage = document.getElementById('pageMessage');
    var dashboardContent = document.getElementById('dashboardContent');
    var reportsContent = document.getElementById('reportsContent');
    var runReportsBtn = document.getElementById('runReportsBtn');
    var startDate = document.getElementById('startDate');
    var endDate = document.getElementById('endDate');
    var guard = UI.createAsyncGuard();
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
                return [order.order_id, order.status, order.total, order.time];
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
            UI.setRequestState(pageMessage, 'loading', 'Loading dashboard...');
        }

        try {
            var snapshot = await AdminDashboardApi.getDashboardSnapshot();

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
                endDate ? endDate.value : ''
            );
            AdminDashboardUI.renderReports(reportsContent, reports);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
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
        globalThis.addEventListener('beforeunload', stopDashboardPolling);
        globalThis.addEventListener('pagehide', stopDashboardPolling);
        return;
    }

    if (reportsContent && runReportsBtn) {
        runReportsBtn.addEventListener('click', loadReports);
        loadReports();
    }
})();
