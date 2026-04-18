(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var ordersList = document.getElementById('ordersList');
    var statusFilter = document.getElementById('statusFilter');
    var searchFilter = document.getElementById('searchFilter');
    var refreshOrdersBtn = document.getElementById('refreshOrdersBtn');
    var guard = UI.createAsyncGuard();
    var state = {
        status: 'init',
        error: null,
        orders: [],
        staff: []
    };

    if (!ordersList) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderOrders() {
        var orders = AdminOrdersUI.filterOrders(state.orders, {
            status: statusFilter ? statusFilter.value : '',
            search: searchFilter ? searchFilter.value : ''
        });

        AdminOrdersUI.renderOrdersList(ordersList, orders, state.staff);
    }

    async function loadPage() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading orders...');

        try {
            var results = await Promise.all([
                AdminOrdersApi.listOrders(),
                AdminOrdersApi.listStaff()
            ]);

            if (!guard.isRunActive(runId)) {
                return;
            }

            state.orders = results[0];
            state.staff = results[1];
            renderOrders();
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadPage);
        }
    }

    ordersList.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action="assign"]');
        if (!button) {
            return;
        }

        var card = button.closest('[data-order-id]');
        var orderId = Number(card.getAttribute('data-order-id'));
        var staffId = Number(card.querySelector('[data-role="staff"]').value || 0);
        var notes = card.querySelector('[data-role="notes"]').value;

        setMessage('', '');
        UI.setButtonLoading(button, true, 'Assigning...');

        try {
            if (!staffId) {
                throw new Error('Select a rider first.');
            }

            await AdminOrdersApi.assignOrder({
                order_id: orderId,
                staff_id: staffId,
                notes: notes
            });

            setMessage('success', 'Order assigned successfully.');
            await loadPage();
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    if (statusFilter) {
        statusFilter.addEventListener('change', renderOrders);
    }

    if (searchFilter) {
        searchFilter.addEventListener('input', renderOrders);
    }

    if (refreshOrdersBtn) {
        refreshOrdersBtn.addEventListener('click', loadPage);
    }

    loadPage();
})();
