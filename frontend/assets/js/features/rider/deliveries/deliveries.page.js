(function () {
    'use strict';
    var DELIVERIES_POLL_INTERVAL_MS = 15000;

    var user = Auth.requireAuth(['staff']);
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

    if (!user || !summaryContainer || !panel || !pagination) {
        return;
    }

    UI.bindLogout('logoutBtn');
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
        var deliveries = await RiderDeliveriesApi.listSummaryDeliveries();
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
            state.pageSize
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
            state.availability = await RiderDeliveriesApi.getAvailability();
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
                await RiderDeliveriesApi.startDelivery(state.selectedDelivery.order_id);
                setMessage('success', 'Delivery started successfully.');
            } else {
                await RiderDeliveriesApi.completeDelivery(state.selectedDelivery.order_id, modalEmptyCheckbox.checked);
                setMessage('success', 'Delivery completed successfully.');
            }
            deliveryModal.hide();
            await refreshPage(false);
        } catch (error) {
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
    globalThis.addEventListener('beforeunload', stopPolling);
    globalThis.addEventListener('pagehide', stopPolling);
})();
