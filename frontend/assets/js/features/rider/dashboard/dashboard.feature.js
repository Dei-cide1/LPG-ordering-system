// --- dashboard.api.js ---
(function (global) {
    'use strict';

    function listDeliveries(options) {
        return global.API.get('staff/deliveries', options).then(function (response) {
            return global.UI.payloadOf(response).deliveries || [];
        });
    }

    function getAvailability(options) {
        return global.API.get('staff/availability', options).then(function (response) {
            return global.UI.payloadOf(response).availability || null;
        });
    }

    function updateAvailability(availability, options) {
        return global.API.patch('staff/availability', {
            availability: availability
        }, options).then(function (response) {
            return global.UI.payloadOf(response).availability || availability;
        });
    }

    function startDelivery(orderId, options) {
        return global.API.post('staff/start', {
            order_id: Number(orderId)
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function completeDelivery(orderId, emptyReceived, options) {
        return global.API.post('staff/complete', {
            order_id: Number(orderId),
            empty_received: !!emptyReceived
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.RiderDashboardApi = {
        getAvailability: getAvailability,
        listDeliveries: listDeliveries,
        updateAvailability: updateAvailability,
        startDelivery: startDelivery,
        completeDelivery: completeDelivery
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
            toggleBtn.textContent = offline ? 'Go Online' : 'Go Offline';
        }
    }

    function renderPanels(deliveries, availability, elements) {
        var grouped = global.RiderDeliveryUI.groupDeliveries(deliveries);
        var offline = global.RiderShared.isOffline(availability);
        var activeDeliveryPanel = elements.activeDeliveryPanel;
        var assignedQueuePanel = elements.assignedQueuePanel;

        if (grouped.activeDeliveries.length) {
            activeDeliveryPanel.innerHTML = grouped.activeDeliveries.map(function (delivery) {
                return global.RiderDeliveryUI.deliveryCard(delivery, {
                    action: 'complete',
                    actionLabel: 'Mark as Delivered',
                    canComplete: true,
                    disabled: offline
                });
            }).join('');
        } else {
            global.UI.renderEmpty(activeDeliveryPanel, 'No active deliveries', 'Your current Out for Delivery assignments will appear here.');
        }

        if (!grouped.assigned.length) {
            global.UI.renderEmpty(assignedQueuePanel, 'No assigned queue', 'Assigned deliveries will appear here when dispatch is available.');
            return;
        }

        assignedQueuePanel.innerHTML = grouped.assigned.map(function (delivery) {
            return global.RiderDeliveryUI.deliveryCard(delivery, {
                action: 'start',
                actionLabel: 'Start Delivery',
                canStart: true,
                disabled: offline
            });
        }).join('');
    }

    function renderLoading(elements) {
        if (elements.activeDeliveryPanel) {
            elements.activeDeliveryPanel.innerHTML = 'Loading...';
        }

        if (elements.assignedQueuePanel) {
            elements.assignedQueuePanel.innerHTML = 'Loading...';
        }
    }

    function renderModal(delivery, mode, availability, elements) {
        var offline = global.RiderShared.isOffline(availability);
        var disableStart = mode === 'start' && offline;
        var disableComplete = mode === 'complete' && offline;

        elements.modalTitle.textContent = 'Order #' + delivery.order_id;
        elements.modalKicker.textContent = mode === 'complete' ? 'Out for Delivery' : 'Assigned Delivery';
        elements.modalBody.innerHTML = global.RiderDeliveryUI.deliveryModalBody(delivery);

        if (mode === 'complete') {
            elements.modalActionBtn.classList.remove('d-none');
            elements.modalActionBtn.dataset.action = 'complete';
            elements.modalActionBtn.textContent = 'Mark as Delivered';
            elements.modalActionBtn.disabled = disableComplete;
            elements.modalEmptyWrap.classList.remove('d-none');
        } else if (mode === 'start') {
            elements.modalActionBtn.classList.remove('d-none');
            elements.modalActionBtn.dataset.action = 'start';
            elements.modalActionBtn.textContent = 'Start Delivery';
            elements.modalActionBtn.disabled = disableStart;
            elements.modalEmptyWrap.classList.add('d-none');
        } else {
            elements.modalActionBtn.classList.add('d-none');
            elements.modalActionBtn.dataset.action = '';
            elements.modalActionBtn.disabled = false;
            elements.modalEmptyWrap.classList.add('d-none');
        }

        elements.modalEmptyCheckbox.checked = !!delivery.empty_received;
    }

    global.RiderDashboardUI = {
        applyAvailabilityState: applyAvailabilityState,
        renderPanels: renderPanels,
        renderLoading: renderLoading,
        renderModal: renderModal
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
    var activeDeliveryPanel = document.getElementById('activeDeliveryPanel');
    var assignedQueuePanel = document.getElementById('assignedQueuePanel');
    var operationsWrap = document.getElementById('operationsWrap');
    var offlineNotice = document.getElementById('offlineNotice');
    var toggleBtn = document.getElementById('toggleAvailabilityBtn');
    var modalElement = document.getElementById('deliveryModal');
    var modalBody = document.getElementById('deliveryModalBody');
    var modalTitle = document.getElementById('deliveryModalTitle');
    var modalKicker = document.getElementById('deliveryModalKicker');
    var modalActionBtn = document.getElementById('deliveryModalActionBtn');
    var modalEmptyWrap = document.getElementById('deliveryModalEmptyWrap');
    var modalEmptyCheckbox = document.getElementById('deliveryModalEmptyReceived');
    var deliveryModal = modalElement ? new bootstrap.Modal(modalElement) : null;
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var pollingHandle = null;
    var dashboardState = {
        status: 'init',
        error: null,
        profile: null,
        availability: null,
        deliveries: [],
        selectedDelivery: null,
        requestInFlight: false,
        actionInFlight: false,
        modalOpen: false,
        datasetSignature: ''
    };
    var elements = {
        activeDeliveryPanel: activeDeliveryPanel,
        assignedQueuePanel: assignedQueuePanel,
        operationsWrap: operationsWrap,
        offlineNotice: offlineNotice,
        toggleBtn: toggleBtn,
        modalBody: modalBody,
        modalTitle: modalTitle,
        modalKicker: modalKicker,
        modalActionBtn: modalActionBtn,
        modalEmptyWrap: modalEmptyWrap,
        modalEmptyCheckbox: modalEmptyCheckbox
    };

    if (!activeDeliveryPanel || !assignedQueuePanel || !toggleBtn) {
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
    var gatedNodes = [operationsWrap, offlineNotice, availabilityWrap, statusWrap];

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

    function renderPanels() {
        RiderDashboardUI.renderPanels(dashboardState.deliveries, dashboardState.availability, elements);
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
                    delivery.assigned_at,
                    delivery.empty_received
                ];
            })
        });
    }

    function openDeliveryModal(delivery, mode) {
        dashboardState.selectedDelivery = delivery;
        RiderDashboardUI.renderModal(
            delivery,
            mode,
            dashboardState.availability,
            elements
        );
        deliveryModal.show();
    }

    function applyDeliveryActionLocally(action, delivery, emptyReceived) {
        if (!delivery) {
            return;
        }

        var now = new Date().toISOString().slice(0, 19).replace('T', ' ');
        dashboardState.deliveries = dashboardState.deliveries.map(function (item) {
            if (Number(item.order_id) !== Number(delivery.order_id)) {
                return item;
            }

            var nextItem = Object.assign({}, item);

            if (action === 'start') {
                nextItem.order_status = 'Out for Delivery';
                nextItem.started_at = now;
            } else if (action === 'complete') {
                nextItem.order_status = 'Delivered';
                nextItem.delivered_at = now;
                nextItem.empty_received = emptyReceived ? 1 : 0;
            }

            return nextItem;
        });

        dashboardState.datasetSignature = buildDatasetSignature(dashboardState.availability, dashboardState.deliveries);
        renderPanels();
    }

    async function refreshDashboardState(isInitialLoad) {
        var runId;
        var request;
        var results;

        if (dashboardState.requestInFlight || dashboardState.actionInFlight || dashboardState.modalOpen) {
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
            hideNodes(gatedNodes);
            RiderDashboardUI.renderLoading(elements);
            UI.setRequestState(pageMessage, 'loading', 'Loading rider state...');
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
                renderPanels();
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

    async function runAction(action, delivery) {
        if (!delivery) {
            return;
        }

        if (action === 'start') {
            await RiderDashboardApi.startDelivery(delivery.order_id, requestOptions());
            setMessage('success', 'Delivery started successfully.');
            return;
        }

        if (action === 'complete') {
            await RiderDashboardApi.completeDelivery(delivery.order_id, modalEmptyCheckbox.checked, requestOptions());
            setMessage('success', 'Delivery completed successfully.');
        }
    }

    document.body.addEventListener('click', function (event) {
        var button = event.target.closest('button[data-action]');
        if (!button) {
            return;
        }

        var card = button.closest('[data-order-id]');
        var orderId = Number(card && card.getAttribute('data-order-id'));
        var delivery = dashboardState.deliveries.find(function (item) {
            return Number(item.order_id) === orderId;
        });

        if (!delivery) {
            return;
        }

        if (button.getAttribute('data-action') === 'view') {
            openDeliveryModal(delivery, delivery.order_status === 'Out for Delivery' ? 'complete' : 'start');
            return;
        }

        openDeliveryModal(delivery, button.getAttribute('data-action'));
    });

    modalActionBtn.addEventListener('click', async function () {
        var action = modalActionBtn.dataset.action || '';
        if (!action || !dashboardState.selectedDelivery || modalActionBtn.disabled) {
            return;
        }

        setMessage('', '');
        dashboardState.actionInFlight = true;
        UI.setButtonLoading(modalActionBtn, true, action === 'complete' ? 'Completing...' : 'Starting...');

        try {
            await runAction(action, dashboardState.selectedDelivery);
            applyDeliveryActionLocally(action, dashboardState.selectedDelivery, modalEmptyCheckbox.checked);
            dashboardState.modalOpen = false;
            dashboardState.selectedDelivery = null;
            deliveryModal.hide();
            await refreshDashboardState(false);
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            dashboardState.actionInFlight = false;
            UI.setButtonLoading(modalActionBtn, false);
        }
    });

    toggleBtn.addEventListener('click', async function () {
        setMessage('', '');
        dashboardState.actionInFlight = true;
        UI.setButtonLoading(toggleBtn, true, 'Updating...');

        try {
            var requestedAvailability = RiderShared.isOffline(dashboardState.availability) ? 'Available' : 'Unavailable';
            dashboardState.availability = await RiderDashboardApi.updateAvailability(requestedAvailability, requestOptions());
            RiderShared.syncShell(user, dashboardState.profile, dashboardState.availability);
            applyOfflineState();
            dashboardState.datasetSignature = buildDatasetSignature(dashboardState.availability, dashboardState.deliveries);
            setMessage('success', 'Availability updated successfully.');
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            dashboardState.actionInFlight = false;
            UI.setButtonLoading(toggleBtn, false);
        }
    });

    if (modalElement) {
        modalElement.addEventListener('shown.bs.modal', function () {
            dashboardState.modalOpen = true;
        });
        modalElement.addEventListener('hidden.bs.modal', function () {
            dashboardState.modalOpen = false;
            dashboardState.selectedDelivery = null;
        });
    }

    bootDashboard();
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
