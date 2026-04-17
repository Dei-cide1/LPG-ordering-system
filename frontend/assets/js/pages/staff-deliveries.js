(function () {
    'use strict';

    var user = Auth.requireAuth(['staff']);
    var pageMessage = document.getElementById('pageMessage');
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
    var pageRunId = 0;
    var tabRequestId = 0;
    var state = {
        availability: null,
        currentTab: 'active',
        deliveries: [],
        selectedDelivery: null,
        pageSize: 5,
        pages: {
            active: 1,
            delivered: 1,
            cancelled: 1
        },
        hasNextPage: false
    };

    if (!user || !panel || !pagination) {
        return;
    }

    UI.bindLogout('logoutBtn');
    var availabilityBadge = document.getElementById('riderAvailabilityBadge');
    var deliveriesSection = panel.closest('section');
    var gatedNodes = [availabilityBadge, deliveriesSection];

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function statusForTab(tab) {
        if (tab === 'active') {
            return 'active';
        }

        if (tab === 'delivered') {
            return 'delivered';
        }

        return 'cancelled';
    }

    function renderTabButtons() {
        Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (button) {
            button.classList.toggle('active', button.getAttribute('data-tab') === state.currentTab);
        });
    }

    function currentPage() {
        return Number(state.pages[state.currentTab] || 1);
    }

    function setCurrentPage(page) {
        state.pages[state.currentTab] = Math.max(Number(page || 1), 1);
    }

    function renderPagination() {
        var page = currentPage();

        if (page <= 1 && !state.hasNextPage) {
            pagination.innerHTML = '';
            pagination.classList.add('d-none');
            return;
        }

        pagination.classList.remove('d-none');
        pagination.innerHTML = '' +
            '<nav aria-label="Deliveries pagination">' +
                '<ul class="pagination pagination-sm mb-0 justify-content-end">' +
                    '<li class="page-item' + (page <= 1 ? ' disabled' : '') + '">' +
                        '<button type="button" class="page-link" data-page-target="' + (page - 1) + '">Previous</button>' +
                    '</li>' +
                    '<li class="page-item active" aria-current="page">' +
                        '<span class="page-link">Page ' + page + '</span>' +
                    '</li>' +
                    '<li class="page-item' + (!state.hasNextPage ? ' disabled' : '') + '">' +
                        '<button type="button" class="page-link" data-page-target="' + (page + 1) + '">Next</button>' +
                    '</li>' +
                '</ul>' +
            '</nav>';
    }

    function renderTabContent() {
        if (!state.deliveries.length) {
            UI.renderEmpty(panel, 'No deliveries found', 'There are no deliveries in this tab for the current rider account.');
            renderPagination();
            return;
        }

        panel.innerHTML = state.deliveries.map(function (delivery) {
            return RiderUI.deliveryCard(delivery, {
                action: state.currentTab === 'active' ? 'complete' : '',
                actionLabel: 'Mark as Delivered',
                canComplete: state.currentTab === 'active',
                disabled: RiderUI.isOffline(state.availability)
            });
        }).join('');
        renderPagination();
    }

    async function loadDeliveries(runId) {
        var requestId = tabRequestId + 1;
        var tab = state.currentTab;
        var page = currentPage();
        tabRequestId = requestId;
        var deliveriesResponse = await API.get(
            RiderUI.getStatusQuery(statusForTab(state.currentTab)) +
            '&page=' + encodeURIComponent(String(page)) +
            '&per_page=' + encodeURIComponent(String(state.pageSize))
        );
        if (runId !== pageRunId || requestId !== tabRequestId || tab !== state.currentTab || page !== currentPage()) {
            return;
        }

        state.deliveries = UI.payloadOf(deliveriesResponse).deliveries || [];
        state.hasNextPage = state.deliveries.length === state.pageSize;

        if (!state.deliveries.length && page > 1) {
            setCurrentPage(page - 1);
            await loadDeliveries(runId);
        }
    }

    async function loadTab(runId) {
        panel.innerHTML = 'Loading...';

        try {
            await loadDeliveries(runId);
            if (runId !== pageRunId) {
                return;
            }

            renderTabButtons();
            renderTabContent();
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    function openModal(delivery) {
        state.selectedDelivery = delivery;
        modalTitle.textContent = 'Order #' + delivery.order_id;
        modalKicker.textContent = state.currentTab === 'active' ? 'Active Delivery' : (state.currentTab === 'delivered' ? 'Delivered Delivery' : 'Cancelled Delivery');
        modalBody.innerHTML = RiderUI.deliveryModalBody(delivery);

        if (state.currentTab === 'active') {
            modalActionBtn.classList.remove('d-none');
            modalActionBtn.textContent = 'Mark as Delivered';
            modalActionBtn.disabled = RiderUI.isOffline(state.availability);
            modalEmptyWrap.classList.remove('d-none');
            modalEmptyCheckbox.checked = !!delivery.empty_received;
        } else {
            modalActionBtn.classList.add('d-none');
            modalActionBtn.disabled = false;
            modalEmptyWrap.classList.add('d-none');
        }

        deliveryModal.show();
    }

    deliveriesSection.addEventListener('click', function (event) {
        var tabButton = event.target.closest('[data-tab]');
        if (tabButton) {
            state.currentTab = tabButton.getAttribute('data-tab');
            setCurrentPage(1);
            setMessage('', '');
            loadTab(pageRunId);
            return;
        }

        var pageButton = event.target.closest('button[data-page-target]');
        if (pageButton) {
            var targetPage = Number(pageButton.getAttribute('data-page-target'));
            if (targetPage > 0 && targetPage !== currentPage()) {
                setCurrentPage(targetPage);
                setMessage('', '');
                loadTab(pageRunId);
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
        if (!state.selectedDelivery || state.currentTab !== 'active') {
            return;
        }

        setMessage('', '');
        UI.setButtonLoading(modalActionBtn, true, 'Completing...');

        try {
            await API.post('staff/complete', {
                order_id: Number(state.selectedDelivery.order_id),
                empty_received: !!modalEmptyCheckbox.checked
            });
            setMessage('success', 'Delivery completed successfully.');
            deliveryModal.hide();
            await loadTab(pageRunId);
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(modalActionBtn, false);
        }
    });

    async function startPage() {
        var runId = pageRunId + 1;
        pageRunId = runId;

        var context = await RiderUI.initializePage({
            activeKey: 'deliveries',
            loadingNode: pageMessage,
            gatedNodes: gatedNodes,
            onRetry: startPage,
            onReady: function (context) {
                if (runId !== pageRunId) {
                    return;
                }

                state.availability = context.availability;
            },
            onProfile: function (profile, context) {
                if (runId !== pageRunId) {
                    return;
                }

                RiderUI.syncShell(context.authUser, profile || {}, state.availability);
            }
        });

        if (!context || runId !== pageRunId) {
            return;
        }

        await loadTab(runId);
    }

    startPage().catch(function (error) {
        if (RiderUI.isStaleInitError && RiderUI.isStaleInitError(error)) {
            return;
        }

        if (state.availability !== null) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    });
})();
