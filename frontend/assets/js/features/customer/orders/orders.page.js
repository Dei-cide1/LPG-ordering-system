(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var ordersList = document.getElementById('ordersList');
    var orderDetailPanel = document.getElementById('orderDetailPanel');
    var ordersPagination = document.getElementById('ordersPagination');
    var reorderAddress = document.getElementById('reorderAddress');
    var reorderTimeSlot = document.getElementById('reorderTimeSlot');
    var guard = UI.createAsyncGuard();
    var ordersPageState = {
        status: 'init',
        error: null,
        currentPage: UI.getPageFromQuery('orders_page', 1),
        pageSize: 5,
        orders: []
    };

    if (!ordersList || !orderDetailPanel || !reorderAddress || !reorderTimeSlot) {
        return;
    }

    UI.bindLogout('logoutBtn');
    CustomerShellUI.bindHeaderName();

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderOrders() {
        if (!ordersPageState.orders.length) {
            CustomerOrdersUI.renderOrdersList(ordersList, [], {
                paginationContainer: ordersPagination,
                paginationState: { currentPage: 1, totalPages: 1 }
            });
            CustomerOrdersUI.renderOrderDetail(orderDetailPanel, null);
            return;
        }

        var pagination = UI.paginate(ordersPageState.orders, ordersPageState.currentPage, ordersPageState.pageSize);
        ordersPageState.currentPage = pagination.currentPage;
        UI.setPageQuery('orders_page', ordersPageState.currentPage);
        CustomerOrdersUI.renderOrdersList(ordersList, pagination.items, {
            paginationContainer: ordersPagination,
            paginationState: pagination
        });
    }

    async function loadOrderDetail(orderId) {
        var order = await CustomerOrdersApi.getOrderDetail(orderId);
        CustomerOrdersUI.renderOrderDetail(orderDetailPanel, order);
    }

    async function loadOrders(selectedOrderId) {
        var runId = guard.startRun();
        ordersPageState.status = 'loading';
        ordersPageState.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading orders...');

        try {
            var results = await Promise.all([
                CustomerOrdersApi.listAddresses(),
                CustomerOrdersApi.listOrders()
            ]);

            if (!guard.isRunActive(runId)) {
                return;
            }

            CustomerOrdersUI.renderAddressOptions(reorderAddress, results[0]);
            ordersPageState.orders = results[1];
            renderOrders();

            if (selectedOrderId) {
                await loadOrderDetail(selectedOrderId);
            } else {
                CustomerOrdersUI.renderOrderDetail(orderDetailPanel, null);
            }

            ordersPageState.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            ordersPageState.status = 'error';
            ordersPageState.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () {
                loadOrders(selectedOrderId);
            });
        }
    }

    ordersList.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action]');
        if (!button) {
            return;
        }

        var card = button.closest('[data-order-id]');
        var orderId = Number(card.getAttribute('data-order-id'));
        var action = button.getAttribute('data-action');

        setMessage('', '');
        UI.setButtonLoading(button, true, 'Working...');

        try {
            if (action === 'details') {
                await loadOrderDetail(orderId);
                return;
            }

            if (action === 'cancel') {
                await CustomerOrdersApi.cancelOrder(orderId);
                setMessage('success', 'Order cancelled successfully.');
                await loadOrders(orderId);
                return;
            }

            var payload = {
                time_slot: reorderTimeSlot.value
            };
            var selectedAddressId = Number(reorderAddress.value || 0);
            if (selectedAddressId > 0) {
                payload.address_id = selectedAddressId;
            }

            var reorderData = await CustomerOrdersApi.reorderOrder(orderId, payload);
            setMessage('success', 'Reorder created successfully as order #' + reorderData.order_id + '.');
            await loadOrders(reorderData.order_id);
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    if (ordersPagination) {
        ordersPagination.addEventListener('click', function (event) {
            var button = event.target.closest('button[data-page-target]');
            if (!button || button.closest('.disabled, .active')) {
                return;
            }

            ordersPageState.currentPage = Number(button.getAttribute('data-page-target') || 1);
            renderOrders();
        });
    }

    loadOrders();
})();
