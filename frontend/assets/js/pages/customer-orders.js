(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var ordersList = document.getElementById('ordersList');
    var orderDetailPanel = document.getElementById('orderDetailPanel');
    var ordersPagination = document.getElementById('ordersPagination');
    var ordersPageState = {
        currentPage: UI.getPageFromQuery('orders_page', 1),
        pageSize: 5
    };

    if (!ordersList || !orderDetailPanel) {
        return;
    }

    UI.bindLogout('logoutBtn');
    UI.bindCustomerHeader();

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderOrderDetail(order) {
        if (!order || !order.id) {
            UI.renderEmpty(orderDetailPanel, 'Select an order', 'Order details, items, timestamps, and actions appear here.');
            return;
        }

        var items = Array.isArray(order.items) ? order.items : [];
        orderDetailPanel.innerHTML =
            '<div class="d-flex justify-content-between align-items-start gap-3 mb-3">' +
                '<div><h2 class="h4 mb-1">Order #' + order.id + '</h2><div class="text-secondary">' + UI.statusBadge(order.status) + '</div></div>' +
                '<div class="text-end"><div class="small text-secondary">Total</div><div class="fw-semibold">' + UI.money(order.total_amount) + '</div></div>' +
            '</div>' +
            '<div class="mb-3">' + UI.orderTimeline(order) + '</div>' +
            '<div class="row g-3 mb-3">' +
                '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Created</div><div class="fw-semibold">' + UI.dateTime(order.created_at) + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Updated</div><div class="fw-semibold">' + UI.dateTime(order.updated_at) + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Time Slot</div><div class="fw-semibold">' + UI.escapeHtml(order.time_slot || 'Not available') + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Payment Method</div><div class="fw-semibold">' + UI.escapeHtml(order.payment_method || 'COD') + '</div></div></div>' +
            '</div>' +
            '<h3 class="h5 mb-3">Items</h3>' +
            (items.length
                ? '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>Product</th><th>Qty</th><th>Subtotal</th></tr></thead><tbody>' +
                    items.map(function (item) {
                        return '<tr><td>' + UI.escapeHtml(item.product_name || ('Product #' + item.product_id)) + '</td><td>' + Number(item.quantity || 0) + '</td><td>' + UI.money(item.subtotal) + '</td></tr>';
                    }).join('') +
                  '</tbody></table></div>'
                : '<p class="text-secondary mb-0">No item breakdown returned by the backend.</p>');
    }

    function renderOrders(orders) {
        ordersList.innerHTML = '';

        if (!orders.length) {
            UI.renderEmpty(ordersList, 'No orders yet', 'Place an order from the products page first.');
            UI.renderPagination(ordersPagination, { currentPage: 1, totalPages: 1 }, 'orders_page');
            renderOrderDetail(null);
            return;
        }

        var pagination = UI.paginate(orders, ordersPageState.currentPage, ordersPageState.pageSize);
        ordersPageState.currentPage = pagination.currentPage;
        UI.setPageQuery('orders_page', ordersPageState.currentPage);
        UI.renderPagination(ordersPagination, pagination, 'orders_page');

        pagination.items.forEach(function (order) {
            var showCancel = UI.canCancelOrder(order.status);
            var showReorder = UI.canReorderOrder(order.status);
            var card = document.createElement('article');
            card.className = 'border rounded-3 p-3 mb-3';
            card.setAttribute('data-order-id', order.id);
            card.innerHTML =
                '<div class="d-flex flex-column gap-2">' +
                    '<div class="d-flex justify-content-between gap-3 align-items-start">' +
                        '<div><h2 class="h5 mb-1">Order #' + order.id + '</h2><div class="small text-secondary">' + UI.dateTime(order.created_at) + '</div></div>' +
                        '<div>' + UI.statusBadge(order.status) + '</div>' +
                    '</div>' +
                    '<div class="small text-secondary">Time slot: ' + UI.escapeHtml(order.time_slot || 'Not available') + '</div>' +
                    '<div class="fw-semibold">Total: ' + UI.money(order.total_amount) + '</div>' +
                    '<div class="d-flex flex-wrap gap-2 pt-1">' +
                        '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="details">View Details</button>' +
                        (showCancel ? '<button type="button" class="btn btn-outline-danger btn-sm" data-action="cancel">Cancel</button>' : '') +
                        (showReorder ? '<button type="button" class="btn btn-success btn-sm" data-action="reorder">Reorder</button>' : '') +
                    '</div>' +
                '</div>';
            ordersList.appendChild(card);
        });
    }

    async function loadOrders(selectedOrderId) {
        try {
            await UI.loadAddresses('reorderAddress', true);
            var response = await API.get('orders');
            var orders = UI.payloadOf(response).orders || [];
            renderOrders(orders);
            if (selectedOrderId) {
                await loadOrderDetail(selectedOrderId);
            } else {
                renderOrderDetail(null);
            }
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    async function loadOrderDetail(orderId) {
        var response = await API.get('orders/' + orderId);
        renderOrderDetail(UI.payloadOf(response).order || {});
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
                await API.post('orders/' + orderId + '/cancel', {});
                setMessage('success', 'Order cancelled successfully.');
                await loadOrders(orderId);
                return;
            }

            var reorderAddress = Number(document.getElementById('reorderAddress').value || 0);
            var reorderPayload = {
                time_slot: document.getElementById('reorderTimeSlot').value
            };

            if (reorderAddress > 0) {
                reorderPayload.address_id = reorderAddress;
            }

            var reorderResponse = await API.post('orders/' + orderId + '/reorder', reorderPayload);
            var reorderData = UI.payloadOf(reorderResponse);
            setMessage('success', 'Reorder created successfully as order #' + reorderData.order_id + '.');
            await loadOrders(reorderData.order_id);
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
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
            loadOrders();
        });
    }

    loadOrders();
})();
