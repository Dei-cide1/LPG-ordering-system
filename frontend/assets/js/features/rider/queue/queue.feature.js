// --- queue.api.js ---
(function (global) {
    'use strict';

    async function getAvailability(options) {
        var opts = options || {};
        var response = await global.API.get('staff/availability', { signal: opts.signal });
        var payload = global.UI.payloadOf ? global.UI.payloadOf(response) : (response.data || {});
        return payload.availability;
    }

    async function listDeliveries(options) {
        var opts = options || {};
        var response = await global.API.get('staff/deliveries', { signal: opts.signal });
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

    global.RiderQueueApi = {
        getAvailability: getAvailability,
        listDeliveries: listDeliveries,
        updateAvailability: updateAvailability
    };
})(window);


// --- queue.ui.js ---
(function (global) {
    'use strict';

    function renderPanels(deliveries, availability, elements, tab, timeSlot) {
        var filteredDeliveries = (Array.isArray(deliveries) ? deliveries : []).filter(function (delivery) {
            var isCorrectTab = tab === 'assigned'
                ? String(delivery.order_status || '').toUpperCase() === 'ASSIGNED'
                : String(delivery.order_status || '').toUpperCase() === 'OUT FOR DELIVERY';

            var isCorrectTimeSlot = !timeSlot || String(delivery.time_slot || '') === timeSlot;
            return isCorrectTab && isCorrectTimeSlot;
        });

        var grouped = global.RiderDeliveryUI.groupDeliveries(filteredDeliveries);
        var offline = global.RiderShared.isOffline(availability);
        var queueTabPanel = elements.queueTabPanel;

        if (tab === 'assigned') {
            if (grouped.assigned.length) {
                queueTabPanel.innerHTML = grouped.assigned.map(function (delivery) {
                    return global.RiderDeliveryUI.deliveryCard(delivery, {
                        action: 'start',
                        actionLabel: 'Start Delivery',
                        canStart: true,
                        disabled: offline
                    });
                }).join('');
            } else {
                global.UI.renderEmpty(queueTabPanel, 'No assigned deliveries', 'Assigned deliveries will appear here when dispatch assigns them.');
            }
        } else if (tab === 'active') {
            if (grouped.activeDeliveries.length) {
                queueTabPanel.innerHTML = grouped.activeDeliveries.map(function (delivery) {
                    return global.RiderDeliveryUI.deliveryCard(delivery, {
                        action: 'complete',
                        actionLabel: 'Mark as Delivered',
                        canComplete: true,
                        disabled: offline
                    });
                }).join('');
            } else {
                global.UI.renderEmpty(queueTabPanel, 'No active deliveries', 'Your current Out for Delivery items will appear here.');
            }
        }
    }

    function renderLoading(elements) {
        var skeletons = global.RiderDeliveryUI.deliveryCardSkeleton() +
            global.RiderDeliveryUI.deliveryCardSkeleton();

        if (elements.queueTabPanel) {
            elements.queueTabPanel.className = '';
            elements.queueTabPanel.innerHTML = skeletons;
        }
    }

    function renderModal(delivery, mode, availability, elements) {
        var offline = global.RiderShared.isOffline(availability);
        var disableStart = mode === 'start' && offline;
        var disableComplete = mode === 'complete' && offline;

        var orderLabel = delivery.order_number || ('#' + delivery.order_id);
        elements.modalTitle.textContent = 'Order ' + orderLabel;
        elements.modalKicker.textContent = mode === 'complete' ? 'Out for Delivery' : 'Assigned Delivery';
        elements.modalBody.innerHTML = global.RiderDeliveryUI.deliveryModalBody(delivery);

        var requiresReturn = Number(delivery.requires_return || 0) === 1;
        var returnIsPending = requiresReturn && String(delivery.return_status || 'PENDING') === 'PENDING';

        if (mode === 'complete') {
            elements.modalConfirmBtn.classList.remove('d-none');
            elements.modalConfirmBtn.dataset.action = 'complete';
            elements.modalConfirmBtn.textContent = 'Mark as Delivered';
            elements.modalConfirmBtn.disabled = disableComplete;
            elements.modalFailBtn.classList.remove('d-none');
            elements.modalFailBtn.disabled = disableComplete;
            elements.modalReturnWrap.classList.toggle('d-none', !returnIsPending);
            elements.modalFailureWrap.classList.remove('d-none');
        } else if (mode === 'start') {
            elements.modalConfirmBtn.classList.remove('d-none');
            elements.modalConfirmBtn.dataset.action = 'start';
            elements.modalConfirmBtn.textContent = 'Start Delivery';
            elements.modalConfirmBtn.disabled = disableStart;
            elements.modalFailBtn.classList.add('d-none');
            elements.modalFailBtn.disabled = false;
            elements.modalReturnWrap.classList.add('d-none');
            elements.modalFailureWrap.classList.add('d-none');
        } else {
            elements.modalConfirmBtn.classList.add('d-none');
            elements.modalConfirmBtn.dataset.action = '';
            elements.modalConfirmBtn.disabled = false;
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

    function updateBadges(deliveries, elements) {
        var assigned = 0;
        var active = 0;

        (Array.isArray(deliveries) ? deliveries : []).forEach(function (delivery) {
            var status = String(delivery.order_status || '').toUpperCase();
            if (status === 'ASSIGNED') assigned++;
            else if (status === 'OUT FOR DELIVERY') active++;
        });

        if (elements.badgeAssigned) elements.badgeAssigned.textContent = assigned;
        if (elements.badgeActive) elements.badgeActive.textContent = active;
    }

    global.RiderQueueUI = {
        renderPanels: renderPanels,
        renderLoading: renderLoading,
        renderModal: renderModal,
        updateBadges: updateBadges
    };
})(window);


// --- queue.page.js ---
(async function () {
    'use strict';

    var user = await Auth.requireAuth(['staff']);
    if (!user) {
        return;
    }
    var QUEUE_POLL_INTERVAL_MS = 15000;

    var urlParams = new URLSearchParams(window.location.search);
    var initialTab = urlParams.get('tab');
    if (initialTab !== 'assigned' && initialTab !== 'active') {
        initialTab = 'assigned';
    }

    var pageMessage = document.getElementById('pageMessage');
    var queueTabPanel = document.getElementById('queueTabPanel');
    var timeSlotFilterGroup = document.getElementById('queueTimeSlotFilterGroup');
    var refreshQueueBtn = document.getElementById('refreshQueueBtn');

    var modalElement = document.getElementById('deliveryActionModal');
    var modalBody = document.getElementById('deliveryActionBody');
    var modalTitle = document.getElementById('deliveryActionTitle');
    var modalKicker = document.getElementById('deliveryActionKicker');
    var modalConfirmBtn = document.getElementById('deliveryActionConfirmBtn');
    var modalReturnWrap = document.getElementById('deliveryActionReturnWrap');
    var modalReturnedQty = document.getElementById('deliveryActionReturnedQty');
    var modalReturnBtn = document.getElementById('deliveryActionReturnBtn');
    var modalReturnHelp = document.getElementById('deliveryActionReturnHelp');
    var modalFailureWrap = document.getElementById('deliveryActionFailureWrap');
    var modalFailureReason = document.getElementById('deliveryActionFailureReason');
    var modalFailureNotes = document.getElementById('deliveryActionFailureNotes');
    var modalFailBtn = document.getElementById('deliveryActionFailBtn');
    var deliveryModal = modalElement ? new bootstrap.Modal(modalElement) : null;

    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var pollingHandle = null;
    var queueState = {
        status: 'init',
        error: null,
        profile: null,
        availability: null,
        deliveries: [],
        tab: initialTab,
        timeSlot: '',
        selectedDelivery: null,
        requestInFlight: false,
        actionInFlight: false,
        modalOpen: false,
        datasetSignature: ''
    };
    var elements = {
        queueTabPanel: queueTabPanel,
        modalBody: modalBody,
        modalTitle: modalTitle,
        modalKicker: modalKicker,
        modalConfirmBtn: modalConfirmBtn,
        modalReturnWrap: modalReturnWrap,
        modalReturnedQty: modalReturnedQty,
        modalReturnHelp: modalReturnHelp,
        modalFailureWrap: modalFailureWrap,
        modalFailureReason: modalFailureReason,
        modalFailureNotes: modalFailureNotes,
        modalFailBtn: modalFailBtn,
        badgeAssigned: document.getElementById('badgeAssigned'),
        badgeActive: document.getElementById('badgeActive')
    };

    if (!queueTabPanel) {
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

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderPanels() {
        RiderQueueUI.updateBadges(queueState.deliveries, elements);
        RiderQueueUI.renderPanels(queueState.deliveries, queueState.availability, elements, queueState.tab, queueState.timeSlot);
        syncTimeSlotFilterButtons();
        syncTabButtons();
    }

    function syncTimeSlotFilterButtons() {
        if (!timeSlotFilterGroup) {
            return;
        }

        Array.prototype.forEach.call(timeSlotFilterGroup.querySelectorAll('[data-time-slot]'), function (button) {
            var isActive = button.getAttribute('data-time-slot') === queueState.timeSlot;
            button.classList.toggle('active', isActive);
            button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
    }

    function syncTabButtons() {
        Array.prototype.forEach.call(document.querySelectorAll('.rider-tab'), function (button) {
            var isActive = button.getAttribute('data-tab') === queueState.tab;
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
        queueState.selectedDelivery = delivery;
        RiderQueueUI.renderModal(
            delivery,
            mode,
            queueState.availability,
            elements
        );
        deliveryModal.show();
    }

    function applyDeliveryActionLocally(action, delivery) {
        if (!delivery) {
            return;
        }

        var now = new Date().toISOString().slice(0, 19).replace('T', ' ');
        queueState.deliveries = queueState.deliveries.map(function (item) {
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

        queueState.datasetSignature = buildDatasetSignature(queueState.availability, queueState.deliveries);
        renderPanels();
    }

    async function refreshQueueState(isInitialLoad) {
        var runId;
        var request;
        var results;

        if (queueState.requestInFlight || queueState.actionInFlight || queueState.modalOpen) {
            return false;
        }

        runId = guard.startRun();
        request = guard.startRequest();
        queueState.requestInFlight = true;

        if (isInitialLoad) {
            queueState.status = 'loading';
            queueState.error = null;
            queueState.profile = Object.assign({}, user || {});
            queueState.availability = null;

            RiderQueueUI.renderLoading(elements);
            UI.setAlert(pageMessage, '', '');
        }

        try {
            results = await Promise.all([
                RiderQueueApi.getAvailability({
                    signal: pageRequestController.signal
                }),
                RiderQueueApi.listDeliveries({
                    signal: pageRequestController.signal
                })
            ]);

            if (!guard.isRequestActive(runId, request.requestId)) {
                return false;
            }

            var nextAvailability = results[0];
            var nextDeliveries = results[1];
            var nextSignature = buildDatasetSignature(nextAvailability, nextDeliveries);

            queueState.availability = nextAvailability;
            RiderShared.syncShell(user, queueState.profile, queueState.availability);

            if (isInitialLoad || nextSignature !== queueState.datasetSignature) {
                queueState.deliveries = nextDeliveries;
                queueState.datasetSignature = nextSignature;
                renderPanels();
            }

            if (isInitialLoad) {
                UI.setRequestState(pageMessage, 'success');
                queueState.status = 'success';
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
                queueState.status = 'error';
                queueState.error = error;
                UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () {
                    bootQueue();
                });
            }
            return false;
        } finally {
            if (guard.isRequestActive(runId, request.requestId)) {
                queueState.requestInFlight = false;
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

            refreshQueueState(false);
        }, QUEUE_POLL_INTERVAL_MS);
    }

    function stopPolling() {
        if (pollingHandle === null) {
            return;
        }

        globalThis.clearInterval(pollingHandle);
        pollingHandle = null;
    }

    function bootQueue() {
        return refreshQueueState(true).then(function (didLoad) {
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
            await RiderDeliveryWorkflow.startDelivery(delivery.order_id, requestOptions());
            setMessage('success', 'Delivery started successfully.');
            return;
        }

        if (action === 'complete') {
            await RiderDeliveryWorkflow.completeDelivery(
                delivery.order_id,
                getReturnedQtyForCompletion(delivery),
                requestOptions()
            );
            setMessage('success', 'Delivery completed successfully.');
        }
    }

    function saveCylinderReturnDraft() {
        if (!queueState.selectedDelivery || !modalReturnedQty || !modalReturnBtn) {
            return;
        }

        try {
            var draftState = RiderDeliveryWorkflow.applyReturnedQtyDraft(
                queueState.deliveries,
                queueState.selectedDelivery,
                modalReturnedQty.value
            );

            queueState.deliveries = draftState.deliveries;
            queueState.selectedDelivery = draftState.selectedDelivery;
            setMessage('success', 'Returned quantity saved. It will be submitted when you mark the delivery delivered.');
            RiderQueueUI.renderModal(
                queueState.selectedDelivery,
                'complete',
                queueState.availability,
                elements
            );
            renderPanels();
        } catch (error) {
            setMessage('danger', error.message || 'Unable to save returned quantity.');
        }
    }

    function getReturnedQtyForCompletion(delivery) {
        return RiderDeliveryWorkflow.getReturnedQtyForCompletion(
            delivery,
            modalReturnedQty ? modalReturnedQty.value : delivery.draft_returned_qty
        );
    }

    function getFailurePayload() {
        return RiderDeliveryWorkflow.buildFailurePayload(
            modalFailureReason ? modalFailureReason.value : '',
            modalFailureNotes ? modalFailureNotes.value : ''
        );
    }

    async function failSelectedDelivery() {
        if (!queueState.selectedDelivery || !modalFailBtn || modalFailBtn.disabled) {
            return;
        }

        setMessage('', '');
        queueState.actionInFlight = true;
        UI.setButtonLoading(modalFailBtn, true, 'Failing...');

        try {
            var payload = getFailurePayload();
            await RiderDeliveryWorkflow.failDelivery(
                queueState.selectedDelivery.order_id,
                payload.failureReason,
                payload.failureNotes,
                requestOptions()
            );
            applyDeliveryActionLocally('fail', queueState.selectedDelivery);
            setMessage('success', 'Delivery marked failed successfully.');
            queueState.modalOpen = false;
            queueState.selectedDelivery = null;
            deliveryModal.hide();
            await refreshQueueState(false);
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            queueState.actionInFlight = false;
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
        var delivery = queueState.deliveries.find(function (item) {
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

    document.body.addEventListener('click', function (event) {
        var tabBtn = event.target.closest('.rider-tab');
        if (!tabBtn) {
            return;
        }
        var newTab = tabBtn.getAttribute('data-tab');
        if (newTab && newTab !== queueState.tab) {
            queueState.tab = newTab;

            // update URL silently
            var url = new URL(window.location);
            url.searchParams.set('tab', newTab);
            window.history.replaceState({}, '', url);

            renderPanels();
        }
    });

    if (timeSlotFilterGroup) {
        timeSlotFilterGroup.addEventListener('click', function (event) {
            var button = event.target.closest('[data-time-slot]');
            if (!button) {
                return;
            }

            queueState.timeSlot = button.getAttribute('data-time-slot') || '';
            renderPanels();
        });
    }

    if (refreshQueueBtn) {
        refreshQueueBtn.addEventListener('click', async function () {
            UI.setButtonLoading(refreshQueueBtn, true, 'Refreshing...');
            try {
                await refreshQueueState(false);
            } finally {
                UI.setButtonLoading(refreshQueueBtn, false);
            }
        });
    }

    modalConfirmBtn.addEventListener('click', async function () {
        var action = modalConfirmBtn.dataset.action || '';
        if (!action || !queueState.selectedDelivery || modalConfirmBtn.disabled) {
            return;
        }

        setMessage('', '');
        queueState.actionInFlight = true;
        UI.setButtonLoading(modalConfirmBtn, true, action === 'complete' ? 'Completing...' : 'Starting...');

        try {
            await runAction(action, queueState.selectedDelivery);
            applyDeliveryActionLocally(action, queueState.selectedDelivery);
            queueState.modalOpen = false;
            queueState.selectedDelivery = null;
            queueState.actionInFlight = false;
            deliveryModal.hide();
            await refreshQueueState(false);
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            queueState.actionInFlight = false;
            UI.setButtonLoading(modalConfirmBtn, false);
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
            queueState.modalOpen = true;
        });
        modalElement.addEventListener('hidden.bs.modal', function () {
            queueState.modalOpen = false;
            queueState.selectedDelivery = null;
        });
    }

    bootQueue();
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
