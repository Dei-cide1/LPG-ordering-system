(function () {
    'use strict';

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
    var dashboardState = {
        status: 'init',
        error: null,
        profile: null,
        availability: null,
        deliveries: [],
        selectedDelivery: null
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

    function openDeliveryModal(delivery, mode) {
        dashboardState.selectedDelivery = delivery;
        RiderDashboardUI.renderModal(
            delivery,
            mode,
            dashboardState.deliveries,
            dashboardState.availability,
            elements
        );
        deliveryModal.show();
    }

    async function loadDeliveries(runId) {
        var request = guard.startRequest();
        RiderDashboardUI.renderLoading(elements);

        var deliveries = await RiderDashboardApi.listDeliveries();
        if (!guard.isRequestActive(runId, request.requestId)) {
            return;
        }

        dashboardState.deliveries = deliveries;
        applyOfflineState();
        renderPanels();
    }

    async function startPage() {
        var runId = guard.startRun();
        dashboardState.status = 'loading';
        dashboardState.error = null;
        dashboardState.profile = Object.assign({}, user || {});
        dashboardState.availability = null;
        hideNodes(gatedNodes);
        UI.setRequestState(pageMessage, 'loading', 'Loading rider state...');

        try {
            dashboardState.availability = await RiderDashboardApi.getAvailability();
            if (!guard.isRunActive(runId)) {
                return;
            }

            RiderShared.syncShell(user, dashboardState.profile, dashboardState.availability);
            showNodes(gatedNodes);
            UI.setRequestState(pageMessage, 'success');
            dashboardState.status = 'success';
            await loadDeliveries(runId);
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            dashboardState.status = 'error';
            dashboardState.error = error;
            hideNodes(gatedNodes);
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), startPage);
        }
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
        UI.setButtonLoading(modalActionBtn, true, action === 'complete' ? 'Completing...' : 'Starting...');

        try {
            await runAction(action, dashboardState.selectedDelivery);
            deliveryModal.hide();
            await loadDeliveries(guard.startRun());
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(modalActionBtn, false);
        }
    });

    toggleBtn.addEventListener('click', async function () {
        setMessage('', '');
        UI.setButtonLoading(toggleBtn, true, 'Updating...');

        try {
            var requestedAvailability = RiderShared.isOffline(dashboardState.availability) ? 'Available' : 'Unavailable';
            dashboardState.availability = await RiderDashboardApi.updateAvailability(requestedAvailability);
            RiderShared.syncShell(user, dashboardState.profile, dashboardState.availability);
            applyOfflineState();
            setMessage('success', 'Availability updated successfully.');
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(toggleBtn, false);
        }
    });

    startPage();
})();
