(function () {
    'use strict';
    var ORDERS_POLL_INTERVAL_MS = 15000;

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var ordersList = document.getElementById('ordersList');
    var orderDetailPanel = document.getElementById('orderDetailPanel');
    var ordersPagination = document.getElementById('ordersPagination');
    var reorderAddress = document.getElementById('reorderAddress');
    var reorderTimeSlot = document.getElementById('reorderTimeSlot');
    var guard = UI.createAsyncGuard();
    var pollingHandle = null;
    var ordersPageState = {
        status: 'init',
        error: null,
        currentPage: UI.getPageFromQuery('orders_page', 1),
        pageSize: 5,
        orders: [],
        selectedOrderId: null,
        requestInFlight: false,
        actionInFlight: false,
        ordersSignature: '',
        detailSignature: ''
    };

    if (!ordersList || !orderDetailPanel || !reorderAddress || !reorderTimeSlot) {
        return;
    }

    UI.bindLogout('logoutBtn');
    CustomerShellUI.bindHeaderName();

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function buildOrdersSignature(orders) {
        return JSON.stringify((Array.isArray(orders) ? orders : []).map(function (order) {
            return [order.id, order.status, order.updated_at];
        }));
    }

    function buildDetailSignature(order) {
        if (!order || !order.id) {
            return '';
        }

        return JSON.stringify({
            id: order.id,
            status: order.status,
            updated_at: order.updated_at,
            item_count: Array.isArray(order.items) ? order.items.length : 0
        });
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
        ordersPageState.selectedOrderId = Number(orderId);
        ordersPageState.detailSignature = buildDetailSignature(order);
        CustomerOrdersUI.renderOrderDetail(orderDetailPanel, order);
    }

    async function loadOrders(selectedOrderId, isInitialLoad) {
        var runId;

        if (ordersPageState.requestInFlight || ordersPageState.actionInFlight) {
            return false;
        }

        runId = guard.startRun();
        ordersPageState.requestInFlight = true;
        if (isInitialLoad) {
            ordersPageState.status = 'loading';
            ordersPageState.error = null;
            UI.setRequestState(pageMessage, 'loading', 'Loading orders...');
        }

        try {
            var results = await Promise.all(isInitialLoad ? [
                CustomerOrdersApi.listAddresses(),
                CustomerOrdersApi.listOrders()
            ] : [
                Promise.resolve(null),
                CustomerOrdersApi.listOrders()
            ]);

            if (!guard.isRunActive(runId)) {
                return false;
            }

            if (isInitialLoad && results[0]) {
                CustomerOrdersUI.renderAddressOptions(reorderAddress, results[0]);
            }

            var nextOrders = results[1];
            var nextSignature = buildOrdersSignature(nextOrders);
            var shouldRenderOrders = isInitialLoad || nextSignature !== ordersPageState.ordersSignature;

            ordersPageState.orders = nextOrders;
            if (shouldRenderOrders) {
                ordersPageState.ordersSignature = nextSignature;
                renderOrders();
            }

            var targetOrderId = selectedOrderId || ordersPageState.selectedOrderId;
            if (targetOrderId) {
                var summaryOrder = nextOrders.find(function (order) {
                    return Number(order.id) === Number(targetOrderId);
                });

                if (summaryOrder) {
                    var nextDetailSignature = buildDetailSignature(summaryOrder);
                    if (isInitialLoad || nextDetailSignature !== ordersPageState.detailSignature) {
                        await loadOrderDetail(targetOrderId);
                    }
                } else {
                    ordersPageState.selectedOrderId = null;
                    ordersPageState.detailSignature = '';
                    CustomerOrdersUI.renderOrderDetail(orderDetailPanel, null);
                }
            } else if (isInitialLoad) {
                CustomerOrdersUI.renderOrderDetail(orderDetailPanel, null);
            }

            if (isInitialLoad) {
                ordersPageState.status = 'success';
                UI.setRequestState(pageMessage, 'success');
            }
            return true;
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return false;
            }

            if (isInitialLoad) {
                ordersPageState.status = 'error';
                ordersPageState.error = error;
                UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () {
                    loadOrders(selectedOrderId, true);
                });
            }
            return false;
        } finally {
            if (guard.isRunActive(runId)) {
                ordersPageState.requestInFlight = false;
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

            loadOrders(ordersPageState.selectedOrderId, false);
        }, ORDERS_POLL_INTERVAL_MS);
    }

    function stopPolling() {
        if (pollingHandle === null) {
            return;
        }

        globalThis.clearInterval(pollingHandle);
        pollingHandle = null;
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

            ordersPageState.actionInFlight = true;
            if (action === 'cancel') {
                await CustomerOrdersApi.cancelOrder(orderId);
                setMessage('success', 'Order cancelled successfully.');
                await loadOrders(orderId, false);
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
            await loadOrders(reorderData.order_id, false);
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            ordersPageState.actionInFlight = false;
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

    loadOrders(null, true).then(function (didLoad) {
        if (didLoad) {
            startPolling();
        }
    });
    globalThis.addEventListener('beforeunload', stopPolling);
    globalThis.addEventListener('pagehide', stopPolling);
})();
