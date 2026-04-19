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
        return global.API.get('staff/deliveries?page=1&per_page=100', options).then(function (response) {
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

    function completeDelivery(orderId, emptyReceived, options) {
        return global.API.post('staff/complete', {
            order_id: Number(orderId),
            empty_received: !!emptyReceived
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.RiderDeliveriesApi = {
        getAvailability: getAvailability,
        listSummaryDeliveries: listSummaryDeliveries,
        listDeliveries: listDeliveries,
        startDelivery: startDelivery,
        completeDelivery: completeDelivery
    };
})(window);


// --- deliveries.ui.js ---
(function (global) {
    'use strict';

    function statusForTab(tab) {
        if (tab === 'delivered' || tab === 'cancelled') {
            return tab;
        }

        return 'active';
    }

    function renderTabButtons(currentTab) {
        Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (button) {
            button.classList.toggle('active', button.getAttribute('data-tab') === currentTab);
        });
    }

    function summarizeDeliveries(deliveries) {
        var source = Array.isArray(deliveries) ? deliveries : [];

        return source.reduce(function (summary, delivery) {
            var status = String(delivery && delivery.order_status || '');
            if (status === 'Assigned') {
                summary.assigned += 1;
            } else if (status === 'Delivered') {
                summary.delivered += 1;
            } else if (status === 'Cancelled') {
                summary.cancelled += 1;
            }

            return summary;
        }, {
            delivered: 0,
            assigned: 0,
            cancelled: 0
        });
    }

    function renderSummary(summaryContainer, summary) {
        if (!summaryContainer) {
            return;
        }

        var data = summary || { delivered: 0, assigned: 0, cancelled: 0 };
        var cards = [
            { label: 'Delivered', value: data.delivered, tone: 'success' },
            { label: 'Assigned Orders', value: data.assigned, tone: 'primary' },
            { label: 'Cancelled', value: data.cancelled, tone: 'secondary' }
        ];

        summaryContainer.innerHTML = cards.map(function (card) {
            return '' +
                '<div class="col-12 col-md-4">' +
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

    function renderTabContent(panel, pagination, deliveries, currentTab, availability, page, hasNextPage) {
        if (!panel) {
            return;
        }

        if (!deliveries.length) {
            global.UI.renderEmpty(panel, 'No deliveries found', 'There are no deliveries in this tab for the current rider account.');
            renderPagination(pagination, 1, false);
            return;
        }

        panel.innerHTML = deliveries.map(function (delivery) {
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
            : (currentTab === 'delivered' ? 'Delivered Delivery' : 'Cancelled Delivery');
        elements.modalBody.innerHTML = global.RiderDeliveryUI.deliveryModalBody(delivery);

        if (canAct) {
            elements.modalActionBtn.classList.remove('d-none');
            elements.modalActionBtn.dataset.action = isAssigned ? 'start' : 'complete';
            elements.modalActionBtn.textContent = isAssigned ? 'Start Delivery' : 'Mark as Delivered';
            elements.modalActionBtn.disabled = global.RiderShared.isOffline(availability);
            elements.modalEmptyWrap.classList.toggle('d-none', isAssigned);
            elements.modalEmptyCheckbox.checked = !!delivery.empty_received;
        } else {
            elements.modalActionBtn.classList.add('d-none');
            elements.modalActionBtn.dataset.action = '';
            elements.modalActionBtn.disabled = false;
            elements.modalEmptyWrap.classList.add('d-none');
        }
    }

    global.RiderDeliveriesUI = {
        statusForTab: statusForTab,
        summarizeDeliveries: summarizeDeliveries,
        renderSummary: renderSummary,
        renderTabButtons: renderTabButtons,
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
    var modalElement = document.getElementById('deliveryHistoryModal');
    var modalBody = document.getElementById('deliveryHistoryBody');
    var modalTitle = document.getElementById('deliveryHistoryTitle');
    var modalKicker = document.getElementById('deliveryHistoryKicker');
    var modalActionBtn = document.getElementById('deliveryHistoryActionBtn');
    var modalEmptyWrap = document.getElementById('deliveryHistoryEmptyWrap');
    var modalEmptyCheckbox = document.getElementById('deliveryHistoryEmptyReceived');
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
            assigned: 0,
            cancelled: 0
        },
        selectedDelivery: null,
        pageSize: 5,
        pages: {
            active: 1,
            delivered: 1,
            cancelled: 1
        },
        hasNextPage: false,
        requestInFlight: false,
        actionInFlight: false,
        modalOpen: false,
        summarySignature: '',
        tabSignature: ''
    };
    var elements = {
        modalBody: modalBody,
        modalTitle: modalTitle,
        modalKicker: modalKicker,
        modalActionBtn: modalActionBtn,
        modalEmptyWrap: modalEmptyWrap,
        modalEmptyCheckbox: modalEmptyCheckbox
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
        RiderDeliveriesUI.renderTabContent(
            panel,
            pagination,
            state.deliveries,
            state.currentTab,
            state.availability,
            currentPage(),
            state.hasNextPage
        );
        globalThis.scrollTo(scrollX, scrollY);
    }

    function buildSummarySignature(summary) {
        var value = summary || { delivered: 0, assigned: 0, cancelled: 0 };
        return JSON.stringify([value.delivered, value.assigned, value.cancelled]);
    }

    function buildTabSignature(deliveries, hasNextPage, availability) {
        return JSON.stringify({
            availability: availability || '',
            hasNextPage: !!hasNextPage,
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
            state.currentTab = tabButton.getAttribute('data-tab');
            setCurrentPage(1);
            setMessage('', '');
            state.status = 'loading';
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
                await RiderDeliveriesApi.completeDelivery(state.selectedDelivery.order_id, modalEmptyCheckbox.checked, requestOptions());
                setMessage('success', 'Delivery completed successfully.');
            }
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
