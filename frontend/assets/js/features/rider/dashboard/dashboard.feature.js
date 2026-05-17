// --- dashboard.api.js ---
(function (global) {
    'use strict';

    async function getAvailability(options) {
        var opts = options || {};
        var response = await global.API.get('/staff/availability', { signal: opts.signal });
        var payload = global.UI.payloadOf ? global.UI.payloadOf(response) : (response.data || {});
        return payload.availability;
    }

    async function listDeliveries(options) {
        var opts = options || {};
        var response = await global.API.get('/staff/deliveries', { signal: opts.signal });
        var payload = global.UI.payloadOf ? global.UI.payloadOf(response) : (response.data || {});
        return payload.deliveries || [];
    }

    async function updateAvailability(status, options) {
        var opts = options || {};
        var payloadData = { availability: status };
        var response = await global.API.patch('staff/availability', payloadData, { signal: opts.signal });
        var payload = global.UI.payloadOf ? global.UI.payloadOf(response) : (response.data || {});
        return payload.availability;
    }

    global.RiderDashboardApi = {
        getAvailability: getAvailability,
        listDeliveries: listDeliveries,
        updateAvailability: updateAvailability
    };
})(window);


// --- dashboard.ui.js ---
(function (global) {
    'use strict';

    function applyAvailabilityState(availability, elements) {
        var offline = global.RiderShared.isOffline(availability);
        var operationsWrap = elements.operationsWrap;
        var offlineNotice = elements.offlineNotice;
        var toggleBtn = elements.toggleBtn;

        if (operationsWrap) {
            operationsWrap.classList.toggle('rider-section-disabled', offline);
        }

        if (offlineNotice) {
            offlineNotice.classList.toggle('d-none', !offline);
        }

        if (toggleBtn) {
            var textNode = toggleBtn.querySelector('#toggleAvailabilityText');
            if (textNode) {
                textNode.textContent = offline ? 'Go Online' : 'Go Offline';
            } else {
                toggleBtn.textContent = offline ? 'Go Online' : 'Go Offline';
            }
            if (offline) {
                toggleBtn.classList.remove('btn-outline-danger');
                toggleBtn.classList.add('btn-aj');
            } else {
                toggleBtn.classList.remove('btn-aj');
                toggleBtn.classList.add('btn-outline-danger');
            }
        }
    }

    function renderMetrics(deliveries, elements) {
        var assignedCount = 0;
        var activeCount = 0;
        var completedCount = 0;
        var failedCount = 0;

        (Array.isArray(deliveries) ? deliveries : []).forEach(function (delivery) {
            var status = String(delivery.order_status || '').toUpperCase();
            if (status === 'ASSIGNED') {
                assignedCount++;
            } else if (status === 'OUT FOR DELIVERY') {
                activeCount++;
            } else if (status === 'DELIVERED') {
                completedCount++;
            } else if (status === 'FAILED') {
                failedCount++;
            }
        });

        if (elements.metricAssigned) elements.metricAssigned.textContent = assignedCount;
        if (elements.metricActive) elements.metricActive.textContent = activeCount;
        if (elements.metricCompleted) elements.metricCompleted.textContent = completedCount;
        if (elements.metricFailed) elements.metricFailed.textContent = failedCount;

        if (elements.recentActivityList) {
            var recent = (Array.isArray(deliveries) ? deliveries : []).slice().sort(function (a, b) {
                var timeA = new Date(a.delivered_at || a.failed_at || a.started_at || a.assigned_at || 0).getTime();
                var timeB = new Date(b.delivered_at || b.failed_at || b.started_at || b.assigned_at || 0).getTime();
                return timeB - timeA;
            }).slice(0, 5);

            if (recent.length > 0) {
                elements.recentActivityList.innerHTML = recent.map(function (item) {
                    var status = String(item.order_status || '').toUpperCase();
                    var badgeClass = 'text-bg-secondary';
                    if (status === 'ASSIGNED') badgeClass = 'text-bg-primary';
                    if (status === 'OUT FOR DELIVERY') badgeClass = 'text-bg-warning';
                    if (status === 'DELIVERED') badgeClass = 'text-bg-success';
                    if (status === 'FAILED') badgeClass = 'text-bg-danger';

                    var orderLabel = item.order_number || ('#' + item.order_id);
                    return '<div class="d-flex justify-content-between align-items-center py-2 border-bottom">' +
                        '<div>' +
                        '<div class="fw-bold text-dark mb-1">Order ' + global.UI.escapeHtml(orderLabel) + '</div>' +
                        '<div class="small">' + global.UI.escapeHtml(item.shipping_address || 'No address') + '</div>' +
                        '</div>' +
                        '<span class="badge ' + badgeClass + '">' + global.UI.escapeHtml(item.order_status) + '</span>' +
                        '</div>';
                }).join('');
            } else {
                elements.recentActivityList.innerHTML = '<div class="text-muted small py-2">No recent activity found.</div>';
            }
        }
    }

    function renderLoading(elements) {
        if (elements.metricAssigned) elements.metricAssigned.textContent = '-';
        if (elements.metricActive) elements.metricActive.textContent = '-';
        if (elements.metricCompleted) elements.metricCompleted.textContent = '-';
        if (elements.metricFailed) elements.metricFailed.textContent = '-';

        if (elements.recentActivityList) {
            elements.recentActivityList.innerHTML = '<div class="spinner-border spinner-border-sm text-primary my-2" role="status"></div><span class="ms-2 small text-muted">Loading activity...</span>';
        }
    }

    global.RiderDashboardUI = {
        applyAvailabilityState: applyAvailabilityState,
        renderMetrics: renderMetrics,
        renderLoading: renderLoading
    };
})(window);


// --- dashboard.page.js ---
(async function () {
    'use strict';

    var user = await Auth.requireAuth(['staff']);
    if (!user) {
        return;
    }
    var DASHBOARD_POLL_INTERVAL_MS = 15000;
    var pageMessage = document.getElementById('pageMessage');
    var offlineNotice = document.getElementById('offlineNotice');
    var toggleBtn = document.getElementById('toggleAvailabilityBtn');

    var dashboardMetricsWrap = document.getElementById('dashboardMetricsWrap');
    var dashboardActionsWrap = document.getElementById('dashboardActionsWrap');
    var dashboardActivityWrap = document.getElementById('dashboardActivityWrap');

    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var pollingHandle = null;
    var dashboardState = {
        status: 'init',
        error: null,
        profile: null,
        availability: null,
        deliveries: [],
        requestInFlight: false,
        datasetSignature: ''
    };
    var elements = {
        offlineNotice: offlineNotice,
        toggleBtn: toggleBtn,
        operationsWrap: dashboardActionsWrap,
        metricAssigned: document.getElementById('metricAssigned'),
        metricActive: document.getElementById('metricActive'),
        metricCompleted: document.getElementById('metricCompleted'),
        metricFailed: document.getElementById('metricFailed'),
        recentActivityList: document.getElementById('recentActivityList')
    };

    if (!dashboardMetricsWrap || !toggleBtn) {
        return;
    }

    UI.bindLogout('logoutBtn');
    function requestOptions() {
        return { signal: pageRequestController.signal };
    }

    function cleanupPage() {
        stopPolling();
        guard.startRun();
        pageRequestController.abort();
    }

    var availabilityWrap = toggleBtn.parentElement;
    var statusWrap = document.getElementById('riderAvailabilityBadge');
    statusWrap = statusWrap ? statusWrap.parentElement : null;
    var gatedNodes = [dashboardMetricsWrap, dashboardActionsWrap, dashboardActivityWrap, offlineNotice, availabilityWrap, statusWrap];

    function hideNodes(nodes) {
        (Array.isArray(nodes) ? nodes : []).filter(Boolean).forEach(function (node) {
            node.classList.add('d-none');
        });
    }

    function showNodes(nodes) {
        (Array.isArray(nodes) ? nodes : []).filter(Boolean).forEach(function (node) {
            node.classList.remove('d-none');
        });
    }

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function applyOfflineState() {
        RiderDashboardUI.applyAvailabilityState(dashboardState.availability, elements);
    }

    function renderMetrics() {
        RiderDashboardUI.renderMetrics(dashboardState.deliveries, elements);
    }

    function buildDatasetSignature(availability, deliveries) {
        return JSON.stringify({
            availability: availability || '',
            deliveries: (Array.isArray(deliveries) ? deliveries : []).map(function (delivery) {
                return [
                    delivery.order_id,
                    delivery.order_status,
                    delivery.staff_id,
                    delivery.started_at,
                    delivery.delivered_at,
                    delivery.failed_at,
                    delivery.assigned_at
                ];
            })
        });
    }

    async function refreshDashboardState(isInitialLoad) {
        var runId;
        var request;
        var results;

        if (dashboardState.requestInFlight) {
            return false;
        }

        runId = guard.startRun();
        request = guard.startRequest();
        dashboardState.requestInFlight = true;

        if (isInitialLoad) {
            dashboardState.status = 'loading';
            dashboardState.error = null;
            dashboardState.profile = Object.assign({}, user || {});
            dashboardState.availability = null;

            [offlineNotice, availabilityWrap, statusWrap].forEach(function (node) {
                if (node) node.classList.add('d-none');
            });
            if (dashboardMetricsWrap) dashboardMetricsWrap.classList.remove('d-none');
            if (dashboardActionsWrap) dashboardActionsWrap.classList.remove('d-none');
            if (dashboardActivityWrap) dashboardActivityWrap.classList.remove('d-none');

            RiderDashboardUI.renderLoading(elements);
            UI.setAlert(pageMessage, '', '');
        }

        try {
            results = await Promise.all([
                RiderDashboardApi.getAvailability({
                    signal: pageRequestController.signal
                }),
                RiderDashboardApi.listDeliveries({
                    signal: pageRequestController.signal
                })
            ]);

            if (!guard.isRequestActive(runId, request.requestId)) {
                return false;
            }

            var nextAvailability = results[0];
            var nextDeliveries = results[1];
            var nextSignature = buildDatasetSignature(nextAvailability, nextDeliveries);

            dashboardState.availability = nextAvailability;
            RiderShared.syncShell(user, dashboardState.profile, dashboardState.availability);
            showNodes(gatedNodes);

            if (isInitialLoad || nextSignature !== dashboardState.datasetSignature) {
                dashboardState.deliveries = nextDeliveries;
                dashboardState.datasetSignature = nextSignature;
                applyOfflineState();
                renderMetrics();
            }

            if (isInitialLoad) {
                UI.setRequestState(pageMessage, 'success');
                dashboardState.status = 'success';
            }
            return true;
        } catch (error) {
            if (!guard.isRequestActive(runId, request.requestId)) {
                return false;
            }

            if (API.isAbortError(error)) {
                return false;
            }

            if (isInitialLoad) {
                dashboardState.status = 'error';
                dashboardState.error = error;
                hideNodes(gatedNodes);
                UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () {
                    bootDashboard();
                });
            }
            return false;
        } finally {
            if (guard.isRequestActive(runId, request.requestId)) {
                dashboardState.requestInFlight = false;
            }
        }
    }

    function startPolling() {
        if (pollingHandle !== null) {
            return;
        }

        pollingHandle = globalThis.setInterval(function () {
            if (document.hidden) {
                return;
            }

            refreshDashboardState(false);
        }, DASHBOARD_POLL_INTERVAL_MS);
    }

    function stopPolling() {
        if (pollingHandle === null) {
            return;
        }

        globalThis.clearInterval(pollingHandle);
        pollingHandle = null;
    }

    function bootDashboard() {
        return refreshDashboardState(true).then(function (didLoad) {
            if (didLoad) {
                startPolling();
            }
            return didLoad;
        });
    }

    toggleBtn.addEventListener('click', async function () {
        setMessage('', '');
        dashboardState.requestInFlight = true;
        UI.setButtonLoading(toggleBtn, true, 'Updating...');

        try {
            var requestedAvailability = RiderShared.isOffline(dashboardState.availability) ? 'Available' : 'Unavailable';
            dashboardState.availability = await RiderDashboardApi.updateAvailability(requestedAvailability, requestOptions());
            RiderShared.syncShell(user, dashboardState.profile, dashboardState.availability);
            dashboardState.datasetSignature = buildDatasetSignature(dashboardState.availability, dashboardState.deliveries);
            setMessage('success', 'Availability updated successfully.');
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            dashboardState.requestInFlight = false;
            UI.setButtonLoading(toggleBtn, false);
            applyOfflineState();
        }
    });

    bootDashboard();
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
