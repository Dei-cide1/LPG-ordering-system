// --- deliveries.api.js ---
(function (global) {
    'use strict';

    function buildListPath(status, page, pageSize) {
        return 'staff/deliveries?status=' + encodeURIComponent(String(status || 'active')) +
            '&page=' + encodeURIComponent(String(page || 1)) +
            '&per_page=' + encodeURIComponent(String(pageSize || 5));
    }

    function getAvailability(options) {
        return global.API.get('staff/availability', options).then(function (response) {
            return global.UI.payloadOf(response).availability || null;
        });
    }

    function listSummaryDeliveries(options) {
        return global.API.get('staff/deliveries', options).then(function (response) {
            return global.UI.payloadOf(response).deliveries || [];
        });
    }

    function listDeliveries(status, page, pageSize, options) {
        return global.API.get(buildListPath(status, page, pageSize), options).then(function (response) {
            return global.UI.payloadOf(response).deliveries || [];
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

    global.RiderDeliveriesApi = {
        getAvailability: getAvailability,
        listSummaryDeliveries: listSummaryDeliveries,
        listDeliveries: listDeliveries,
        startDelivery: startDelivery,
        completeDelivery: completeDelivery,
        failDelivery: failDelivery
    };
})(window);


// --- deliveries.ui.js ---
(function (global) {
    'use strict';

    function statusForTab(tab) {
        if (tab === 'delivered' || tab === 'failed' || tab === 'cancelled') {
            return tab;
        }

        return 'active';
    }

    function renderTabButtons(currentTab) {
        Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (button) {
            button.classList.toggle('active', button.getAttribute('data-tab') === currentTab);
        });
    }

    function filterByTimeSlot(deliveries, timeSlot) {
        return (Array.isArray(deliveries) ? deliveries : []).filter(function (delivery) {
            return !timeSlot || String(delivery.time_slot || '') === timeSlot;
        });
    }

    function summarizeDeliveries(deliveries) {
        var source = Array.isArray(deliveries) ? deliveries : [];

        return source.reduce(function (summary, delivery) {
            var status = String(delivery && delivery.order_status || '');
        if (status === 'Assigned' || status === 'Out for Delivery') {
            summary.active += 1;
        } else if (status === 'Delivered') {
            summary.delivered += 1;
        } else if (status === 'Failed') {
            summary.failed += 1;
        } else if (status === 'Cancelled') {
            summary.cancelled += 1;
        }

        return summary;
        }, {
            delivered: 0,
            active: 0,
            failed: 0,
            cancelled: 0
        });
    }

    function renderSummary(summaryContainer, summary) {
        if (!summaryContainer) {
            return;
        }

        var data = summary || { delivered: 0, active: 0, failed: 0, cancelled: 0 };
        var cards = [
            { label: 'Delivered', value: data.delivered, tone: 'success' },
            { label: 'Active Orders', value: data.active, tone: 'primary' },
            { label: 'Failed', value: data.failed, tone: 'danger' },
            { label: 'Cancelled', value: data.cancelled, tone: 'secondary' }
        ];

        summaryContainer.innerHTML = cards.map(function (card) {
            return '' +
                '<div class="col-12 col-md-6 col-xl-3">' +
                    '<div class="border rounded-4 bg-white h-100 p-3">' +
                        '<div class="small text-uppercase text-secondary fw-semibold mb-2">' + global.UI.escapeHtml(card.label) + '</div>' +
                        '<div class="d-flex align-items-end justify-content-between gap-3">' +
                            '<div class="display-6 fw-bold mb-0">' + Number(card.value || 0) + '</div>' +
                            '<span class="badge text-bg-' + card.tone + '">' + global.UI.escapeHtml(card.label) + '</span>' +
                        '</div>' +
                    '</div>' +
                '</div>';
        }).join('');
    }

    function renderPagination(container, currentPage, hasNextPage) {
        var page = Number(currentPage || 1);

        if (!container) {
            return;
        }

        if (page <= 1 && !hasNextPage) {
            container.innerHTML = '';
            container.classList.add('d-none');
            return;
        }

        container.classList.remove('d-none');
        container.innerHTML = '' +
            '<nav aria-label="Deliveries pagination">' +
                '<ul class="pagination pagination-sm mb-0 justify-content-end">' +
                    '<li class="page-item' + (page <= 1 ? ' disabled' : '') + '">' +
                        '<button type="button" class="page-link" data-page-target="' + (page - 1) + '">Previous</button>' +
                    '</li>' +
                    '<li class="page-item active" aria-current="page">' +
                        '<span class="page-link">Page ' + page + '</span>' +
                    '</li>' +
                    '<li class="page-item' + (!hasNextPage ? ' disabled' : '') + '">' +
                        '<button type="button" class="page-link" data-page-target="' + (page + 1) + '">Next</button>' +
                    '</li>' +
                '</ul>' +
            '</nav>';
    }

    function renderLoading(panel) {
        if (panel) {
            panel.innerHTML = 'Loading...';
        }
    }

    function renderTabContent(panel, pagination, deliveries, currentTab, availability, page, hasNextPage, timeSlot) {
        var filteredDeliveries = filterByTimeSlot(deliveries, timeSlot);

        if (!panel) {
            return;
        }

        if (!filteredDeliveries.length) {
            global.UI.renderEmpty(panel, 'No deliveries found', 'There are no deliveries in this tab for the current rider account.');
            renderPagination(pagination, 1, false);
            return;
        }

        panel.innerHTML = filteredDeliveries.map(function (delivery) {
            var isAssigned = delivery.order_status === 'Assigned';
            var action = currentTab === 'active'
                ? (isAssigned ? 'start' : 'complete')
                : '';
            var actionLabel = isAssigned ? 'Start Delivery' : 'Mark as Delivered';

            return global.RiderDeliveryUI.deliveryCard(delivery, {
                action: action,
                actionLabel: actionLabel,
                canStart: currentTab === 'active' && isAssigned,
                canComplete: currentTab === 'active' && !isAssigned,
                disabled: global.RiderShared.isOffline(availability)
            });
        }).join('');

        renderPagination(pagination, page, hasNextPage);
    }

    function renderModal(delivery, currentTab, availability, elements) {
        if (!delivery) {
            return;
        }

        var isAssigned = delivery.order_status === 'Assigned';
        var canAct = currentTab === 'active';

        elements.modalTitle.textContent = 'Order #' + delivery.order_id;
        elements.modalKicker.textContent = currentTab === 'active'
            ? (isAssigned ? 'Assigned Delivery' : 'Out for Delivery')
            : (currentTab === 'delivered' ? 'Delivered Delivery' : (currentTab === 'failed' ? 'Failed Delivery' : 'Cancelled Delivery'));
        elements.modalBody.innerHTML = global.RiderDeliveryUI.deliveryModalBody(delivery);

        var requiresReturn = Number(delivery.requires_return || 0) === 1;
        var returnIsPending = requiresReturn && String(delivery.return_status || 'PENDING') === 'PENDING';

        if (canAct) {
            elements.modalActionBtn.classList.remove('d-none');
            elements.modalActionBtn.dataset.action = isAssigned ? 'start' : 'complete';
            elements.modalActionBtn.textContent = isAssigned ? 'Start Delivery' : 'Mark as Delivered';
            elements.modalActionBtn.disabled = global.RiderShared.isOffline(availability);
            elements.modalFailBtn.classList.toggle('d-none', isAssigned);
            elements.modalFailBtn.disabled = isAssigned || global.RiderShared.isOffline(availability);
            elements.modalReturnWrap.classList.toggle('d-none', isAssigned || !returnIsPending);
            elements.modalFailureWrap.classList.toggle('d-none', isAssigned);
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

    global.RiderDeliveriesUI = {
        statusForTab: statusForTab,
        summarizeDeliveries: summarizeDeliveries,
        renderSummary: renderSummary,
        renderTabButtons: renderTabButtons,
        filterByTimeSlot: filterByTimeSlot,
        renderPagination: renderPagination,
        renderLoading: renderLoading,
        renderTabContent: renderTabContent,
        renderModal: renderModal
    };
})(window);


// --- deliveries.page.js ---
(async function () {
    'use strict';

    var user = await Auth.requireAuth(['staff']);
    if (!user) {
        return;
    }
    var DELIVERIES_POLL_INTERVAL_MS = 15000;
    var pageMessage = document.getElementById('pageMessage');
    var summaryContainer = document.getElementById('deliveriesSummary');
    var panel = document.getElementById('deliveriesTabPanel');
    var pagination = document.getElementById('deliveriesPagination');
    var timeSlotFilterGroup = document.getElementById('deliveriesTimeSlotFilterGroup');
    var refreshDeliveriesBtn = document.getElementById('refreshDeliveriesBtn');
    var modalElement = document.getElementById('deliveryHistoryModal');
    var modalBody = document.getElementById('deliveryHistoryBody');
    var modalTitle = document.getElementById('deliveryHistoryTitle');
    var modalKicker = document.getElementById('deliveryHistoryKicker');
    var modalActionBtn = document.getElementById('deliveryHistoryActionBtn');
    var modalReturnWrap = document.getElementById('deliveryHistoryReturnWrap');
    var modalReturnedQty = document.getElementById('deliveryHistoryReturnedQty');
    var modalReturnBtn = document.getElementById('deliveryHistoryReturnBtn');
    var modalReturnHelp = document.getElementById('deliveryHistoryReturnHelp');
    var modalFailureWrap = document.getElementById('deliveryHistoryFailureWrap');
    var modalFailureReason = document.getElementById('deliveryHistoryFailureReason');
    var modalFailureNotes = document.getElementById('deliveryHistoryFailureNotes');
    var modalFailBtn = document.getElementById('deliveryHistoryFailBtn');
    var deliveryModal = modalElement ? new bootstrap.Modal(modalElement) : null;
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var pollingHandle = null;
    var state = {
        status: 'init',
        error: null,
        availability: null,
        currentTab: 'active',
        deliveries: [],
        summary: {
            delivered: 0,
            active: 0,
            failed: 0,
            cancelled: 0
        },
        selectedDelivery: null,
        pageSize: 5,
        timeSlot: '',
        pages: {
            active: 1,
            delivered: 1,
            failed: 1,
            cancelled: 1
        },
        hasNextPage: false,
        requestInFlight: false,
        actionInFlight: false,
        modalOpen: false,
        pendingRefresh: false,
        summarySignature: '',
        tabSignature: ''
    };
    var elements = {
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

    if (!summaryContainer || !panel || !pagination) {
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

    var availabilityBadge = document.getElementById('riderAvailabilityBadge');
    var deliveriesSection = panel.closest('section');
    var gatedNodes = [availabilityBadge, deliveriesSection];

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

    function currentPage() {
        return Number(state.pages[state.currentTab] || 1);
    }

    function setCurrentPage(page) {
        state.pages[state.currentTab] = Math.max(Number(page || 1), 1);
    }

    function renderTabContent() {
        var scrollX = globalThis.scrollX || 0;
        var scrollY = globalThis.scrollY || 0;
        RiderDeliveriesUI.renderSummary(summaryContainer, state.summary);
        RiderDeliveriesUI.renderTabButtons(state.currentTab);
        syncTimeSlotFilterButtons();
        RiderDeliveriesUI.renderTabContent(
            panel,
            pagination,
            state.deliveries,
            state.currentTab,
            state.availability,
            currentPage(),
            state.hasNextPage,
            state.timeSlot
        );
        globalThis.scrollTo(scrollX, scrollY);
    }

    function syncTimeSlotFilterButtons() {
        if (!timeSlotFilterGroup) {
            return;
        }

        Array.prototype.forEach.call(timeSlotFilterGroup.querySelectorAll('[data-time-slot]'), function (button) {
            var isActive = button.getAttribute('data-time-slot') === state.timeSlot;
            button.classList.toggle('active', isActive);
            button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
    }

    function buildSummarySignature(summary) {
        var value = summary || { delivered: 0, active: 0, failed: 0, cancelled: 0 };
        return JSON.stringify([value.delivered, value.active, value.failed, value.cancelled]);
    }

    function buildTabSignature(deliveries, hasNextPage, availability) {
        return JSON.stringify({
            availability: availability || '',
            hasNextPage: !!hasNextPage,
            timeSlot: state.timeSlot || '',
            deliveries: RiderDeliveriesUI.filterByTimeSlot(deliveries, state.timeSlot).map(function (delivery) {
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

    async function loadSummary(runId) {
        var deliveries = await RiderDeliveriesApi.listSummaryDeliveries(requestOptions());
        if (!guard.isRunActive(runId)) {
            return;
        }

        state.summary = RiderDeliveriesUI.summarizeDeliveries(deliveries);
    }

    async function loadDeliveries(runId) {
        var request = guard.startRequest();
        var tab = state.currentTab;
        var page = currentPage();

        var deliveries = await RiderDeliveriesApi.listDeliveries(
            RiderDeliveriesUI.statusForTab(state.currentTab),
            page,
            state.pageSize,
            requestOptions()
        );

        if (!guard.isRequestActive(runId, request.requestId) || tab !== state.currentTab || page !== currentPage()) {
            return;
        }

        state.deliveries = deliveries;
        state.hasNextPage = state.deliveries.length === state.pageSize;

        if (!state.deliveries.length && page > 1) {
            setCurrentPage(page - 1);
            await loadDeliveries(runId);
        }
    }

    async function refreshPage(isInitialLoad) {
        var runId;

        if (state.requestInFlight || state.actionInFlight || state.modalOpen) {
            state.pendingRefresh = !isInitialLoad;
            return false;
        }

        runId = guard.startRun();
        state.requestInFlight = true;

        if (isInitialLoad) {
            state.status = 'loading';
            state.error = null;
            hideNodes(gatedNodes);
            UI.setRequestState(pageMessage, 'loading', 'Loading rider state...');
            RiderDeliveriesUI.renderLoading(panel);
        }

        try {
            state.availability = await RiderDeliveriesApi.getAvailability(requestOptions());
            if (!guard.isRunActive(runId)) {
                return false;
            }

            RiderShared.syncShell(user, user, state.availability);
            showNodes(gatedNodes);
            await loadSummary(runId);
            if (!guard.isRunActive(runId)) {
                return false;
            }
            await loadDeliveries(runId);
            if (!guard.isRunActive(runId)) {
                return false;
            }

            var nextSummarySignature = buildSummarySignature(state.summary);
            var nextTabSignature = buildTabSignature(state.deliveries, state.hasNextPage, state.availability);
            if (isInitialLoad || nextSummarySignature !== state.summarySignature || nextTabSignature !== state.tabSignature) {
                state.summarySignature = nextSummarySignature;
                state.tabSignature = nextTabSignature;
                renderTabContent();
            }

            if (isInitialLoad) {
                state.status = 'success';
                UI.setRequestState(pageMessage, 'success');
            }
            return true;
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return false;
            }

            if (API.isAbortError(error)) {
                return false;
            }

            if (isInitialLoad) {
                state.status = 'error';
                state.error = error;
                hideNodes(gatedNodes);
                UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () {
                    refreshPage(true);
                });
            }
            return false;
        } finally {
            if (guard.isRunActive(runId)) {
                state.requestInFlight = false;
                if (state.pendingRefresh && !state.actionInFlight && !state.modalOpen) {
                    state.pendingRefresh = false;
                    refreshPage(false);
                }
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

            refreshPage(false);
        }, DELIVERIES_POLL_INTERVAL_MS);
    }

    function stopPolling() {
        if (pollingHandle === null) {
            return;
        }

        globalThis.clearInterval(pollingHandle);
        pollingHandle = null;
    }

    function openModal(delivery) {
        state.selectedDelivery = delivery;
        RiderDeliveriesUI.renderModal(delivery, state.currentTab, state.availability, elements);
        deliveryModal.show();
    }

    deliveriesSection.addEventListener('click', function (event) {
        var tabButton = event.target.closest('[data-tab]');
        if (tabButton) {
            var nextTab = tabButton.getAttribute('data-tab');
            if (nextTab === state.currentTab) {
                return;
            }

            state.currentTab = nextTab;
            setCurrentPage(1);
            setMessage('', '');
            state.status = 'loading';
            RiderDeliveriesUI.renderTabButtons(state.currentTab);
            refreshPage(false);
            return;
        }

        var pageButton = event.target.closest('button[data-page-target]');
        if (pageButton) {
            var targetPage = Number(pageButton.getAttribute('data-page-target'));
            if (targetPage > 0 && targetPage !== currentPage()) {
                setCurrentPage(targetPage);
                setMessage('', '');
                state.status = 'loading';
                refreshPage(false);
            }
        }
    });

    if (timeSlotFilterGroup) {
        timeSlotFilterGroup.addEventListener('click', function (event) {
            var button = event.target.closest('[data-time-slot]');
            if (!button) {
                return;
            }

            var nextTimeSlot = button.getAttribute('data-time-slot') || '';
            if (nextTimeSlot === state.timeSlot) {
                return;
            }

            state.timeSlot = nextTimeSlot;
            renderTabContent();
        });
    }

    if (refreshDeliveriesBtn) {
        refreshDeliveriesBtn.addEventListener('click', async function () {
            UI.setButtonLoading(refreshDeliveriesBtn, true, 'Refreshing...');
            try {
                await refreshPage(false);
            } finally {
                UI.setButtonLoading(refreshDeliveriesBtn, false);
            }
        });
    }

    panel.addEventListener('click', function (event) {
        var button = event.target.closest('button[data-action]');
        if (!button) {
            return;
        }

        var card = button.closest('[data-order-id]');
        var orderId = Number(card && card.getAttribute('data-order-id'));
        var delivery = state.deliveries.find(function (item) {
            return Number(item.order_id) === orderId;
        });

        if (!delivery) {
            return;
        }

        openModal(delivery);
    });

    modalActionBtn.addEventListener('click', async function () {
        var action = modalActionBtn.dataset.action || '';
        if (!state.selectedDelivery || state.currentTab !== 'active' || !action) {
            return;
        }

        setMessage('', '');
        state.actionInFlight = true;
        UI.setButtonLoading(modalActionBtn, true, action === 'start' ? 'Starting...' : 'Completing...');

        try {
            if (action === 'start') {
                await RiderDeliveriesApi.startDelivery(state.selectedDelivery.order_id, requestOptions());
                setMessage('success', 'Delivery started successfully.');
            } else {
                await RiderDeliveriesApi.completeDelivery(
                    state.selectedDelivery.order_id,
                    getReturnedQtyForCompletion(state.selectedDelivery),
                    requestOptions()
                );
                setMessage('success', 'Delivery completed successfully.');
            }
            state.modalOpen = false;
            state.selectedDelivery = null;
            state.actionInFlight = false;
            deliveryModal.hide();
            await refreshPage(false);
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            state.actionInFlight = false;
            UI.setButtonLoading(modalActionBtn, false);
        }
    });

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
        if (!state.selectedDelivery || !modalReturnedQty || !modalReturnBtn) {
            return;
        }

        var returnedQty = Number(modalReturnedQty.value || 0);
        if (!validateReturnedQty(state.selectedDelivery, returnedQty)) {
            return;
        }

        state.deliveries = state.deliveries.map(function (item) {
            if (Number(item.order_id) !== Number(state.selectedDelivery.order_id)) {
                return item;
            }

            return Object.assign({}, item, {
                draft_returned_qty: returnedQty
            });
        });

        state.selectedDelivery = Object.assign({}, state.selectedDelivery, {
            draft_returned_qty: returnedQty
        });
        setMessage('success', 'Returned quantity saved. It will be submitted when you mark the delivery delivered.');
        RiderDeliveriesUI.renderModal(state.selectedDelivery, state.currentTab, state.availability, elements);
        renderTabContent();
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
        if (!state.selectedDelivery || !modalFailBtn || modalFailBtn.disabled) {
            return;
        }

        setMessage('', '');
        state.actionInFlight = true;
        UI.setButtonLoading(modalFailBtn, true, 'Failing...');

        try {
            var payload = getFailurePayload();
            await RiderDeliveriesApi.failDelivery(
                state.selectedDelivery.order_id,
                payload.failureReason,
                payload.failureNotes,
                requestOptions()
            );
            setMessage('success', 'Delivery marked failed successfully.');
            state.modalOpen = false;
            state.selectedDelivery = null;
            state.actionInFlight = false;
            deliveryModal.hide();
            await refreshPage(false);
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            state.actionInFlight = false;
            UI.setButtonLoading(modalFailBtn, false);
        }
    }

    if (modalReturnBtn) {
        modalReturnBtn.addEventListener('click', saveCylinderReturnDraft);
    }

    if (modalFailBtn) {
        modalFailBtn.addEventListener('click', failSelectedDelivery);
    }

    if (modalElement) {
        modalElement.addEventListener('shown.bs.modal', function () {
            state.modalOpen = true;
        });
        modalElement.addEventListener('hidden.bs.modal', function () {
            state.modalOpen = false;
        });
    }

    refreshPage(true).then(function (didLoad) {
        if (didLoad) {
            startPolling();
        }
    });
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
