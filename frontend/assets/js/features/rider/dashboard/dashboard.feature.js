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

    function completeDelivery(orderId, returnedQty, options) {
        var payload = {
            order_id: Number(orderId)
        };

        if (returnedQty !== null && typeof returnedQty !== 'undefined') {
            payload.returned_qty = Number(returnedQty);
        }

        return global.API.post('staff/complete', payload, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function failDelivery(orderId, failureReason, failureNotes, options) {
        return global.API.post('staff/fail', {
            order_id: Number(orderId),
            failure_reason: failureReason,
            failure_notes: failureNotes || ''
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.RiderDashboardApi = {
        getAvailability: getAvailability,
        listDeliveries: listDeliveries,
        updateAvailability: updateAvailability,
        startDelivery: startDelivery,
        completeDelivery: completeDelivery,
        failDelivery: failDelivery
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

    function renderPanels(deliveries, availability, elements, timeSlot) {
        var filteredDeliveries = (Array.isArray(deliveries) ? deliveries : []).filter(function (delivery) {
            return !timeSlot || String(delivery.time_slot || '') === timeSlot;
        });
        var grouped = global.RiderDeliveryUI.groupDeliveries(filteredDeliveries);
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

        var requiresReturn = Number(delivery.requires_return || 0) === 1;
        var returnIsPending = requiresReturn && String(delivery.return_status || 'PENDING') === 'PENDING';

        if (mode === 'complete') {
            elements.modalActionBtn.classList.remove('d-none');
            elements.modalActionBtn.dataset.action = 'complete';
            elements.modalActionBtn.textContent = 'Mark as Delivered';
            elements.modalActionBtn.disabled = disableComplete;
            elements.modalFailBtn.classList.remove('d-none');
            elements.modalFailBtn.disabled = disableComplete;
            elements.modalReturnWrap.classList.toggle('d-none', !returnIsPending);
            elements.modalFailureWrap.classList.remove('d-none');
        } else if (mode === 'start') {
            elements.modalActionBtn.classList.remove('d-none');
            elements.modalActionBtn.dataset.action = 'start';
            elements.modalActionBtn.textContent = 'Start Delivery';
            elements.modalActionBtn.disabled = disableStart;
            elements.modalFailBtn.classList.add('d-none');
            elements.modalFailBtn.disabled = false;
            elements.modalReturnWrap.classList.add('d-none');
            elements.modalFailureWrap.classList.add('d-none');
        } else {
            elements.modalActionBtn.classList.add('d-none');
            elements.modalActionBtn.dataset.action = '';
            elements.modalActionBtn.disabled = false;
            elements.modalFailBtn.classList.add('d-none');
            elements.modalFailBtn.disabled = false;
            elements.modalReturnWrap.classList.add('d-none');
            elements.modalFailureWrap.classList.add('d-none');
        }

        if (elements.modalReturnedQty) {
            var draftReturnedQty = typeof delivery.draft_returned_qty !== 'undefined'
                ? delivery.draft_returned_qty
                : delivery.returned_qty;
            elements.modalReturnedQty.value = String(draftReturnedQty || 0);
            elements.modalReturnedQty.max = String(delivery.expected_return || 0);
        }

        if (elements.modalReturnHelp) {
            elements.modalReturnHelp.textContent = requiresReturn
                ? 'Expected return: ' + Number(delivery.expected_return || 0) + ' empty cylinder(s).'
                : 'This order does not require an empty-cylinder return.';
        }

        if (elements.modalFailureReason) {
            elements.modalFailureReason.value = 'CUSTOMER_NOT_AVAILABLE';
        }

        if (elements.modalFailureNotes) {
            elements.modalFailureNotes.value = '';
        }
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
    var timeSlotFilterGroup = document.getElementById('riderTimeSlotFilterGroup');
    var refreshDashboardBtn = document.getElementById('refreshDashboardBtn');
    var operationsWrap = document.getElementById('operationsWrap');
    var offlineNotice = document.getElementById('offlineNotice');
    var toggleBtn = document.getElementById('toggleAvailabilityBtn');
    var modalElement = document.getElementById('deliveryModal');
    var modalBody = document.getElementById('deliveryModalBody');
    var modalTitle = document.getElementById('deliveryModalTitle');
    var modalKicker = document.getElementById('deliveryModalKicker');
    var modalActionBtn = document.getElementById('deliveryModalActionBtn');
    var modalReturnWrap = document.getElementById('deliveryModalReturnWrap');
    var modalReturnedQty = document.getElementById('deliveryModalReturnedQty');
    var modalReturnBtn = document.getElementById('deliveryModalReturnBtn');
    var modalReturnHelp = document.getElementById('deliveryModalReturnHelp');
    var modalFailureWrap = document.getElementById('deliveryModalFailureWrap');
    var modalFailureReason = document.getElementById('deliveryModalFailureReason');
    var modalFailureNotes = document.getElementById('deliveryModalFailureNotes');
    var modalFailBtn = document.getElementById('deliveryModalFailBtn');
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
        timeSlot: '',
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
        modalReturnWrap: modalReturnWrap,
        modalReturnedQty: modalReturnedQty,
        modalReturnHelp: modalReturnHelp,
        modalFailureWrap: modalFailureWrap,
        modalFailureReason: modalFailureReason,
        modalFailureNotes: modalFailureNotes,
        modalFailBtn: modalFailBtn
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
        RiderDashboardUI.renderPanels(dashboardState.deliveries, dashboardState.availability, elements, dashboardState.timeSlot);
        syncTimeSlotFilterButtons();
    }

    function syncTimeSlotFilterButtons() {
        if (!timeSlotFilterGroup) {
            return;
        }

        Array.prototype.forEach.call(timeSlotFilterGroup.querySelectorAll('[data-time-slot]'), function (button) {
            var isActive = button.getAttribute('data-time-slot') === dashboardState.timeSlot;
            button.classList.toggle('active', isActive);
            button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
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
                    delivery.failure_reason,
                    delivery.assigned_at,
                    delivery.expected_return,
                    delivery.returned_qty,
                    delivery.return_status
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

    function applyDeliveryActionLocally(action, delivery) {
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
            } else if (action === 'fail') {
                nextItem.order_status = 'Failed';
                nextItem.failed_at = now;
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
            await RiderDashboardApi.completeDelivery(
                delivery.order_id,
                getReturnedQtyForCompletion(delivery),
                requestOptions()
            );
            setMessage('success', 'Delivery completed successfully.');
        }
    }

    function validateReturnedQty(delivery, returnedQty) {
        var expectedReturn = Number(delivery && delivery.expected_return || 0);

        if (!Number.isInteger(returnedQty) || returnedQty < 0) {
            setMessage('danger', 'Returned quantity must be zero or more.');
            return false;
        }

        if (expectedReturn > 0 && returnedQty > expectedReturn) {
            setMessage('danger', 'Returned quantity cannot exceed the expected return.');
            return false;
        }

        return true;
    }

    function saveCylinderReturnDraft() {
        if (!dashboardState.selectedDelivery || !modalReturnedQty || !modalReturnBtn) {
            return;
        }

        var returnedQty = Number(modalReturnedQty.value || 0);
        if (!validateReturnedQty(dashboardState.selectedDelivery, returnedQty)) {
            return;
        }

        dashboardState.deliveries = dashboardState.deliveries.map(function (item) {
            if (Number(item.order_id) !== Number(dashboardState.selectedDelivery.order_id)) {
                return item;
            }

            return Object.assign({}, item, {
                draft_returned_qty: returnedQty
            });
        });

        dashboardState.selectedDelivery = Object.assign({}, dashboardState.selectedDelivery, {
            draft_returned_qty: returnedQty
        });
        setMessage('success', 'Returned quantity saved. It will be submitted when you mark the delivery delivered.');
        RiderDashboardUI.renderModal(
            dashboardState.selectedDelivery,
            'complete',
            dashboardState.availability,
            elements
        );
        renderPanels();
    }

    function getReturnedQtyForCompletion(delivery) {
        var requiresReturn = Number(delivery.requires_return || 0) === 1;
        var returnIsPending = requiresReturn && String(delivery.return_status || 'PENDING') === 'PENDING';

        if (!returnIsPending) {
            return null;
        }

        var returnedQty = modalReturnedQty
            ? Number(modalReturnedQty.value || 0)
            : Number(delivery.draft_returned_qty || 0);

        if (!validateReturnedQty(delivery, returnedQty)) {
            throw new Error('Fix the returned quantity before marking the delivery delivered.');
        }

        return returnedQty;
    }

    function getFailurePayload() {
        var failureReason = modalFailureReason ? String(modalFailureReason.value || '') : '';
        var failureNotes = modalFailureNotes ? String(modalFailureNotes.value || '').trim() : '';

        if (!failureReason) {
            throw new Error('Choose a failure reason.');
        }

        if (failureReason === 'OTHER' && !failureNotes) {
            throw new Error('Enter failure notes when reason is Other.');
        }

        return {
            failureReason: failureReason,
            failureNotes: failureNotes
        };
    }

    async function failSelectedDelivery() {
        if (!dashboardState.selectedDelivery || !modalFailBtn || modalFailBtn.disabled) {
            return;
        }

        setMessage('', '');
        dashboardState.actionInFlight = true;
        UI.setButtonLoading(modalFailBtn, true, 'Failing...');

        try {
            var payload = getFailurePayload();
            await RiderDashboardApi.failDelivery(
                dashboardState.selectedDelivery.order_id,
                payload.failureReason,
                payload.failureNotes,
                requestOptions()
            );
            applyDeliveryActionLocally('fail', dashboardState.selectedDelivery);
            setMessage('success', 'Delivery marked failed successfully.');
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
            UI.setButtonLoading(modalFailBtn, false);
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

    if (timeSlotFilterGroup) {
        timeSlotFilterGroup.addEventListener('click', function (event) {
            var button = event.target.closest('[data-time-slot]');
            if (!button) {
                return;
            }

            dashboardState.timeSlot = button.getAttribute('data-time-slot') || '';
            renderPanels();
        });
    }

    if (refreshDashboardBtn) {
        refreshDashboardBtn.addEventListener('click', async function () {
            UI.setButtonLoading(refreshDashboardBtn, true, 'Refreshing...');
            try {
                await refreshDashboardState(false);
            } finally {
                UI.setButtonLoading(refreshDashboardBtn, false);
            }
        });
    }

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
            applyDeliveryActionLocally(action, dashboardState.selectedDelivery);
            dashboardState.modalOpen = false;
            dashboardState.selectedDelivery = null;
            dashboardState.actionInFlight = false;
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

    if (modalReturnBtn) {
        modalReturnBtn.addEventListener('click', saveCylinderReturnDraft);
    }

    if (modalFailBtn) {
        modalFailBtn.addEventListener('click', failSelectedDelivery);
    }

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
