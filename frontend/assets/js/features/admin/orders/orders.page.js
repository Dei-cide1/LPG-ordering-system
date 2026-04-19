(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var ordersList = document.getElementById('ordersList');
    var ordersPagination = document.getElementById('ordersPagination');
    var statusFilter = document.getElementById('statusFilter');
    var timeSlotFilter = document.getElementById('timeSlotFilter');
    var searchFilter = document.getElementById('searchFilter');
    var refreshOrdersBtn = document.getElementById('refreshOrdersBtn');
    var guard = UI.createAsyncGuard();
    var state = {
        status: 'init',
        error: null,
        orders: [],
        staff: [],
        page: 1,
        pageSize: 5
    };

    if (!ordersList) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderOrders() {
        var filteredOrders = AdminOrdersUI.filterOrders(state.orders, {
            status: statusFilter ? statusFilter.value : '',
            timeSlot: timeSlotFilter ? timeSlotFilter.value : '',
            search: searchFilter ? searchFilter.value : ''
        });
        var paginationState = UI.paginate(filteredOrders, state.page, state.pageSize);

        state.page = paginationState.currentPage;

        AdminOrdersUI.renderOrdersList(ordersList, paginationState.items, state.staff);
        UI.renderPagination(ordersPagination, paginationState, 'admin-orders-page');
    }

    function resetToFirstPageAndRender() {
        state.page = 1;
        renderOrders();
    }

    function syncTimeSlotFilter() {
        if (!timeSlotFilter) {
            return;
        }

        var currentValue = timeSlotFilter.value || '';
        var options = AdminOrdersUI.getTimeSlotOptions(state.orders);
        timeSlotFilter.innerHTML = '<option value="">All time slots</option>' +
            options.map(function (slot) {
                return '<option value="' + UI.escapeHtml(slot) + '">' + UI.escapeHtml(slot) + '</option>';
            }).join('');

        if (currentValue && options.indexOf(currentValue) !== -1) {
            timeSlotFilter.value = currentValue;
            return;
        }

        timeSlotFilter.value = '';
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
            syncTimeSlotFilter();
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
        statusFilter.addEventListener('change', resetToFirstPageAndRender);
    }

    if (searchFilter) {
        searchFilter.addEventListener('input', resetToFirstPageAndRender);
    }

    if (timeSlotFilter) {
        timeSlotFilter.addEventListener('change', resetToFirstPageAndRender);
    }

    if (refreshOrdersBtn) {
        refreshOrdersBtn.addEventListener('click', loadPage);
    }

    if (ordersPagination) {
        ordersPagination.addEventListener('click', function (event) {
            var button = event.target.closest('button[data-page-key="admin-orders-page"]');
            if (!button) {
                return;
            }

            var targetPage = Number(button.getAttribute('data-page-target'));
            if (targetPage > 0 && targetPage !== state.page) {
                state.page = targetPage;
                renderOrders();
            }
        });
    }

    loadPage();
})();
