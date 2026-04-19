(function () {
    'use strict';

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
        hasNextPage: false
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

    async function loadTab(runId) {
        RiderDeliveriesUI.renderLoading(panel);

        try {
            await loadDeliveries(runId);
            if (!guard.isRunActive(runId)) {
                return;
            }

            renderTabContent();
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () {
                state.status = 'loading';
                loadTab(guard.startRun());
            });
        }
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
            loadTab(guard.startRun());
            return;
        }

        var pageButton = event.target.closest('button[data-page-target]');
        if (pageButton) {
            var targetPage = Number(pageButton.getAttribute('data-page-target'));
            if (targetPage > 0 && targetPage !== currentPage()) {
                setCurrentPage(targetPage);
                setMessage('', '');
                state.status = 'loading';
                loadTab(guard.startRun());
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
            var runId = guard.startRun();
            state.status = 'loading';
            await loadSummary(runId);
            if (!guard.isRunActive(runId)) {
                return;
            }
            await loadTab(runId);
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(modalActionBtn, false);
        }
    });

    async function startPage() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        hideNodes(gatedNodes);
        UI.setRequestState(pageMessage, 'loading', 'Loading rider state...');

        try {
            state.availability = await RiderDeliveriesApi.getAvailability();
            if (!guard.isRunActive(runId)) {
                return;
            }

            RiderShared.syncShell(user, user, state.availability);
            showNodes(gatedNodes);
            state.status = 'success';
            await loadSummary(runId);
            if (!guard.isRunActive(runId)) {
                return;
            }
            await loadTab(runId);
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            hideNodes(gatedNodes);
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), startPage);
        }
    }

    startPage();
})();
