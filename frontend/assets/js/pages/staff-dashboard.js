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
    var pageRunId = 0;
    var deliveriesRequestId = 0;
    var dashboardState = {
        profile: null,
        availability: null,
        deliveries: [],
        selectedDelivery: null
    };

    if (!user || !activeDeliveryPanel || !assignedQueuePanel || !toggleBtn) {
        return;
    }

    UI.bindLogout('logoutBtn');
    var availabilityWrap = toggleBtn.parentElement;
    var statusWrap = document.getElementById('riderAvailabilityBadge');
    statusWrap = statusWrap ? statusWrap.parentElement : null;
    var gatedNodes = [operationsWrap, offlineNotice, availabilityWrap, statusWrap];

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function applyOfflineState() {
        var offline = RiderUI.isOffline(dashboardState.availability);

        if (operationsWrap) {
            operationsWrap.classList.toggle('rider-section-disabled', offline);
        }

        if (offlineNotice) {
            offlineNotice.classList.toggle('d-none', !offline);
        }

        toggleBtn.textContent = offline ? 'Go Online' : 'Go Offline';
    }

    function renderPanels() {
        var grouped = RiderUI.groupDeliveries(dashboardState.deliveries);
        var offline = RiderUI.isOffline(dashboardState.availability);

        if (grouped.active) {
            activeDeliveryPanel.innerHTML = RiderUI.deliveryCard(grouped.active, {
                action: 'complete',
                actionLabel: 'Mark as Delivered',
                canComplete: true,
                disabled: offline
            });
        } else {
            UI.renderEmpty(activeDeliveryPanel, 'No active delivery', 'Your current Out for Delivery assignment will appear here.');
        }

        if (!grouped.assigned.length) {
            UI.renderEmpty(assignedQueuePanel, 'No assigned queue', 'Assigned deliveries will appear here when dispatch is available.');
            return;
        }

        assignedQueuePanel.innerHTML = grouped.assigned.map(function (delivery) {
            return RiderUI.deliveryCard(delivery, {
                action: 'start',
                actionLabel: 'Start Delivery',
                canStart: !grouped.active,
                disabled: offline || !!grouped.active
            });
        }).join('');
    }

    function openDeliveryModal(delivery, mode) {
        var grouped = RiderUI.groupDeliveries(dashboardState.deliveries);
        var offline = RiderUI.isOffline(dashboardState.availability);
        var disableStart = mode === 'start' && (!!grouped.active || offline);
        var disableComplete = mode === 'complete' && offline;

        dashboardState.selectedDelivery = delivery;
        modalTitle.textContent = 'Order #' + delivery.order_id;
        modalKicker.textContent = mode === 'complete' ? 'Active Delivery' : 'Assigned Order';
        modalBody.innerHTML = RiderUI.deliveryModalBody(delivery);

        if (mode === 'complete') {
            modalActionBtn.classList.remove('d-none');
            modalActionBtn.dataset.action = 'complete';
            modalActionBtn.textContent = 'Mark as Delivered';
            modalActionBtn.disabled = disableComplete;
            modalEmptyWrap.classList.remove('d-none');
        } else if (mode === 'start') {
            modalActionBtn.classList.remove('d-none');
            modalActionBtn.dataset.action = 'start';
            modalActionBtn.textContent = 'Start Delivery';
            modalActionBtn.disabled = disableStart;
            modalEmptyWrap.classList.add('d-none');
        } else {
            modalActionBtn.classList.add('d-none');
            modalActionBtn.dataset.action = '';
            modalActionBtn.disabled = false;
            modalEmptyWrap.classList.add('d-none');
        }

        modalEmptyCheckbox.checked = !!delivery.empty_received;
        deliveryModal.show();
    }

    async function loadDeliveries(runId) {
        var requestId = deliveriesRequestId + 1;
        activeDeliveryPanel.innerHTML = 'Loading...';
        assignedQueuePanel.innerHTML = 'Loading...';
        deliveriesRequestId = requestId;

        var deliveriesResponse = await API.get('staff/deliveries');
        if (runId !== pageRunId || requestId !== deliveriesRequestId) {
            return;
        }

        dashboardState.deliveries = UI.payloadOf(deliveriesResponse).deliveries || [];
        applyOfflineState();
        renderPanels();
    }

    async function startPage() {
        var runId = pageRunId + 1;
        pageRunId = runId;

        var context = await RiderUI.initializePage({
            activeKey: 'home',
            loadingNode: pageMessage,
            gatedNodes: gatedNodes,
            onRetry: startPage,
            onReady: function (context) {
                if (runId !== pageRunId) {
                    return;
                }

                dashboardState.profile = Object.assign({}, context.authUser);
                dashboardState.availability = context.availability;
            },
            onProfile: function (profile, context) {
                if (runId !== pageRunId) {
                    return;
                }

                dashboardState.profile = Object.assign({}, context.authUser, profile || {});
                RiderUI.syncShell(context.authUser, profile || {}, dashboardState.availability);
            }
        });

        if (!context || runId !== pageRunId) {
            return;
        }

        await loadDeliveries(runId);
    }

    async function runAction(action, delivery) {
        if (!delivery) {
            return;
        }

        if (action === 'start') {
            await API.post('staff/start', { order_id: Number(delivery.order_id) });
            setMessage('success', 'Delivery started successfully.');
            return;
        }

        if (action === 'complete') {
            await API.post('staff/complete', {
                order_id: Number(delivery.order_id),
                empty_received: !!modalEmptyCheckbox.checked
            });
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
        if (!action || !dashboardState.selectedDelivery) {
            return;
        }

        if (modalActionBtn.disabled) {
            return;
        }

        setMessage('', '');
        UI.setButtonLoading(modalActionBtn, true, action === 'complete' ? 'Completing...' : 'Starting...');

        try {
            await runAction(action, dashboardState.selectedDelivery);
            deliveryModal.hide();
            await loadDeliveries(pageRunId);
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(modalActionBtn, false);
        }
    });

    toggleBtn.addEventListener('click', async function () {
        setMessage('', '');
        UI.setButtonLoading(toggleBtn, true, 'Updating...');

        try {
            var requestedAvailability = RiderUI.isOffline(dashboardState.availability) ? 'Available' : 'Unavailable';
            var response = await API.patch('staff/availability', {
                availability: requestedAvailability
            });
            dashboardState.availability = UI.payloadOf(response).availability || requestedAvailability;
            RiderUI.syncShell(user, dashboardState.profile, dashboardState.availability);
            applyOfflineState();
            setMessage('success', 'Availability updated successfully.');
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(toggleBtn, false);
        }
    });

    startPage().catch(function (error) {
        if (RiderUI.isStaleInitError && RiderUI.isStaleInitError(error)) {
            return;
        }

        if (dashboardState.availability !== null) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    });
})();
