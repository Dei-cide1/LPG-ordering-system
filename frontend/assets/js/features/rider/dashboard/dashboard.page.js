(function () {
    'use strict';
    var DASHBOARD_POLL_INTERVAL_MS = 15000;

    var user = Auth.requireAuth(['staff']);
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

    if (!user || !activeDeliveryPanel || !assignedQueuePanel || !toggleBtn) {
        return;
    }

    UI.bindLogout('logoutBtn');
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
                RiderDashboardApi.getAvailability(),
                RiderDashboardApi.listDeliveries()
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
            await RiderDashboardApi.startDelivery(delivery.order_id);
            setMessage('success', 'Delivery started successfully.');
            return;
        }

        if (action === 'complete') {
            await RiderDashboardApi.completeDelivery(delivery.order_id, modalEmptyCheckbox.checked);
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
            deliveryModal.hide();
            await refreshDashboardState(false);
        } catch (error) {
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
            dashboardState.availability = await RiderDashboardApi.updateAvailability(requestedAvailability);
            RiderShared.syncShell(user, dashboardState.profile, dashboardState.availability);
            applyOfflineState();
            dashboardState.datasetSignature = buildDatasetSignature(dashboardState.availability, dashboardState.deliveries);
            setMessage('success', 'Availability updated successfully.');
        } catch (error) {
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
        });
    }

    bootDashboard();
    globalThis.addEventListener('beforeunload', stopPolling);
    globalThis.addEventListener('pagehide', stopPolling);
})();
