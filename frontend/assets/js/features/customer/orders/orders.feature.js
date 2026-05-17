// --- orders.api.js ---
(function (global) {
    'use strict';

    function listOrders(options) {
        return global.API.get('orders', options).then(function (response) {
            return global.UI.payloadOf(response).orders || [];
        });
    }

    function getOrderDetail(orderId, options) {
        return global.API.get('orders/' + orderId, options).then(function (response) {
            return global.UI.payloadOf(response).order || {};
        });
    }

    function cancelOrder(orderId, options) {
        return global.API.post('orders/' + orderId + '/cancel', {}, options);
    }

    function reorderOrder(orderId, payload, options) {
        return global.API.post('orders/' + orderId + '/reorder', payload, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function listAddresses(options) {
        return global.API.get('addresses', options).then(function (response) {
            return global.UI.payloadOf(response).addresses || [];
        });
    }

    function addCartItem(payload, options) {
        return global.API.post('cart', payload, options).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function confirmOrder(orderId, options) {
        return global.API.post('orders/' + orderId + '/confirm', {}, options);
    }

    global.CustomerOrdersApi = {
        listOrders: listOrders,
        getOrderDetail: getOrderDetail,
        cancelOrder: cancelOrder,
        confirmOrder: confirmOrder,
        reorderOrder: reorderOrder,
        listAddresses: listAddresses,
        addCartItem: addCartItem
    };
})(window);


// --- orders.ui.js ---
(function (global) {
    'use strict';

    // UI hint only — backend enforces the actual eligibility rule
    function canShowCancelButton(status) {
        return status === 'Pending' || status === 'Assigned';
    }

    // UI hint only — backend enforces the actual eligibility rule
    function canShowReorderButton(status) {
        return status === 'Delivered' || status === 'Completed';
    }

    function canShowConfirmButton(status) {
        return status === 'Delivered';
    }

    function returnStatusText(order) {
        if (typeof order.expected_empty_qty === 'undefined') {
            return 'Exchange required';
        }

        var expected = Number(order.expected_empty_qty || 0);
        if (expected === 0) {
            return 'No empty-cylinder return required';
        }

        var returned = Number(order.actual_empty_qty || 0);
        var missing = Number(order.missing_empty_qty || 0);
        var status = String(order.reconciliation_status || 'NONE');

        if (status === 'NONE') {
            return 'Pending';
        }

        if (missing > 0) {
            return 'Complete (' + missing + ' converted to purchase)';
        }

        return 'Complete';
    }

    function orderTimeline(order) {
        var status = order && order.status ? String(order.status) : 'Pending';
        var steps = ['Pending', 'Assigned', 'Out for Delivery', 'Delivered', 'Completed'];
        var currentIndex = steps.indexOf(status);
        if (status === 'Cancelled' || status === 'Failed') {
            currentIndex = 1;
        }

        return '' +
            '<div class="d-flex flex-wrap gap-2 align-items-center">' +
            steps.map(function (step, index) {
                var klass = index <= currentIndex && status !== 'Cancelled' && status !== 'Failed'
                    ? 'bg-success-subtle border-success text-success'
                    : 'bg-light text-secondary';
                return '<span class="badge border ' + klass + '">' + global.UI.escapeHtml(step) + '</span>';
            }).join('') +
            (status === 'Cancelled' ? '<span class="badge text-bg-secondary">Cancelled</span>' : '') +
            (status === 'Failed' ? '<span class="badge text-bg-danger">Failed</span>' : '') +
            '</div>';
    }

    function renderAddressOptions(select, addresses) {
        if (!select) {
            return;
        }

        select.innerHTML = '<option value="">Use original address</option>';
        (Array.isArray(addresses) ? addresses : []).forEach(function (address) {
            var option = document.createElement('option');
            option.value = address.id;
            option.textContent = address.label + ' - ' + address.house_street + ', ' + address.city;
            if (Number(address.is_default) === 1) {
                option.selected = true;
            }
            select.appendChild(option);
        });
    }

    function renderOrderDetail(container, order) {
        if (!container) {
            return;
        }

        if (!order || !order.id) {
            global.UI.renderEmpty(container, 'Select an order', 'Order details, items, timestamps, and actions appear here.');
            return;
        }

        var items = Array.isArray(order.items) ? order.items : [];
        var orderLabel = order.order_number || ('ORD-' + order.id);
        container.innerHTML =
            '<div class="d-flex justify-content-between align-items-start gap-3 mb-3">' +
            '<div><h2 class="h4 mb-1">' + global.UI.escapeHtml(orderLabel) + '</h2><div class="text-secondary">' + global.AppUI.statusBadge(order.status) + '</div></div>' +
            '<div class="text-end">' +
            '<div class="small text-secondary">Total</div><div class="fw-semibold">' + global.UI.money(order.total_amount) + '</div>' +
            '</div>' +
            '</div>' +
            '<div class="mb-3">' + orderTimeline(order) + '</div>' +
            '<div class="card bg-light border-0 mb-3">' +
            '<div class="card-body">' +
            '<h3 class="h6 mb-2">Delivery Details</h3>' +
            '<div class="fw-semibold">' + global.UI.escapeHtml(order.delivery_name || '') + '</div>' +
            '<div class="text-secondary small mb-1">' + global.UI.escapeHtml(order.delivery_phone || '') + '</div>' +
            '<div class="text-secondary small">' + global.UI.escapeHtml(order.delivery_address_line || '') + ', ' + global.UI.escapeHtml(order.delivery_barangay || '') + ', ' + global.UI.escapeHtml(order.delivery_city || '') + '</div>' +
            '</div>' +
            '</div>' +
            '<div class="row g-3 mb-3">' +
            '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Created</div><div class="fw-semibold">' + global.UI.dateTime(order.created_at) + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Updated</div><div class="fw-semibold">' + global.UI.dateTime(order.updated_at) + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Delivery Schedule</div><div class="fw-semibold">' + global.UI.escapeHtml(order.delivery_date || 'No date') + ' | ' + global.UI.escapeHtml(order.slot_label || order.time_slot || 'Not available') + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Payment Method</div><div class="fw-semibold">' + global.UI.escapeHtml(order.payment_method || 'COD') + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Purchase Type</div><div class="fw-semibold">' + global.UI.escapeHtml(order.purchase_type || 'PURCHASE') + '</div></div></div>' +
            '<div class="col-12"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Empty-cylinder return</div><div class="fw-semibold">' + global.UI.escapeHtml(returnStatusText(order)) + '</div></div></div>' +
            '</div>' +
            '<h3 class="h5 mb-3">Items</h3>' +
            (items.length
                ? '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>Product</th><th>Qty</th><th>Subtotal</th></tr></thead><tbody>' +
                items.map(function (item) {
                    return '<tr><td>' + global.UI.escapeHtml(item.product_name || ('Product #' + item.product_id)) + '</td><td>' + Number(item.quantity || 0) + '</td><td>' + global.UI.money(item.subtotal) + '</td></tr>';
                }).join('') +
                '</tbody></table></div>'
                : '<p class="text-secondary mb-0">No item breakdown returned by the backend.</p>') +
            (Number(order.additional_charge || 0) > 0
                ? '<div class="alert alert-warning border-warning mt-3 mb-0">' +
                  '<div class="fw-semibold mb-2">Missing Empty Cylinder Charge</div>' +
                  '<div class="d-flex justify-content-between mb-1"><span class="small">Base Amount (' + global.UI.escapeHtml(String(order.purchase_type || '')) + ')</span><span class="fw-semibold">' + global.UI.money(order.total_amount) + '</span></div>' +
                  '<div class="d-flex justify-content-between mb-2"><span class="small">' + Number(order.missing_empty_qty || 0) + ' missing cylinder' + (Number(order.missing_empty_qty || 0) !== 1 ? 's' : '') + ' \xd7 charge difference</span><span class="fw-semibold text-danger">+ ' + global.UI.money(order.additional_charge) + '</span></div>' +
                  '<hr class="my-2">' +
                  '<div class="d-flex justify-content-between fw-bold"><span>Final Total Collected</span><span>' + global.UI.money(Number(order.total_amount || 0) + Number(order.additional_charge || 0)) + '</span></div>' +
                  '</div>'
                : '') +
            '<div class="d-flex flex-wrap gap-2 mt-4 pt-3 border-top justify-content-end">' +
            (order.status === 'Delivered' || order.status === 'Completed'
                ? '<button type="button" data-action="view-receipt" data-url="' + global.API_CONFIG.baseUrl + '/orders/' + order.id + '/receipt?token=' + encodeURIComponent(global.Auth.getToken() || '') + '" class="btn btn-outline-primary btn-sm">Download Receipt</button>' : '') +
            (order.status === 'Delivered'
                ? '<button type="button" id="confirmDeliveryBtn" data-action="confirm" class="btn btn-success btn-sm">✓ Confirm Delivery</button>' : '') +
            '</div>';
    }

    function renderOrdersList(container, orders, options) {
        var config = options || {};

        if (!container) {
            return;
        }

        container.innerHTML = '';

        if (!orders.length) {
            global.UI.renderEmpty(container, 'No orders yet', 'Place an order from the products page first.');
            return;
        }

        orders.forEach(function (order) {
            var orderLabel = order.order_number || ('ORD-' + order.id);
            var showCancel = canShowCancelButton(order.status);
            var showReorder = canShowReorderButton(order.status);
            var card = document.createElement('article');
            card.className = 'border rounded-3 p-3 mb-3';
            card.setAttribute('data-order-id', order.id);
            card.innerHTML =
                '<div class="row align-items-center g-2">' +
                '<div class="col-12 col-md-3"><h2 class="h5 mb-1">' + global.UI.escapeHtml(orderLabel) + '</h2><div class="small text-secondary">' + global.UI.dateTime(order.created_at) + '</div></div>' +
                '<div class="col-12 col-md-3"><div class="fw-semibold text-truncate">Type: ' + global.UI.escapeHtml(order.purchase_type || 'PURCHASE') + '</div><div class="small text-secondary">Return: ' + global.UI.escapeHtml(returnStatusText(order)) + '</div></div>' +
                '<div class="col-6 col-md-2"><div class="small text-secondary mb-1">Schedule</div><div class="small fw-semibold">' + global.UI.escapeHtml(order.delivery_date || 'No date') + '</div><div class="small text-secondary">' + global.UI.escapeHtml(order.slot_label || order.time_slot || 'Any') + '</div></div>' +
                '<div class="col-6 col-md-2"><div class="small text-secondary mb-1">Total</div><div class="fw-semibold">' + global.UI.money(order.total_amount) + '</div></div>' +
                '<div class="col-12 col-md-2 text-md-end">' + global.AppUI.statusBadge(order.status) + '</div>' +
                '</div>' +
                '<div class="d-flex flex-wrap gap-2 pt-2 border-top mt-2">' +
                '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="details">View Details</button>' +
                (showCancel ? '<button type="button" class="btn btn-outline-danger btn-sm" data-action="cancel">Cancel</button>' : '') +
                (canShowConfirmButton(order.status) ? '<button type="button" class="btn btn-success btn-sm" data-action="confirm">✓ Confirm Delivery</button>' : '') +
                (showReorder ? '<button type="button" class="btn btn-outline-primary btn-sm" data-action="reorder">Reorder</button>' : '') +
                '</div>';
            container.appendChild(card);
        });

        if (config.paginationContainer) {
            global.UI.renderPagination(config.paginationContainer, config.paginationState || { currentPage: 1, totalPages: 1 }, 'orders_page');
        }
    }

    function orderCardSkeleton() {
        return '' +
            '<article class="border rounded-3 p-3 mb-3 skeleton-loader">' +
            '<div class="row align-items-center g-2">' +
            '<div class="col-12 col-md-3"><div class="skeleton-line mb-2" style="width: 40%; height: 20px;"></div><div class="skeleton-line" style="width: 60%; height: 14px;"></div></div>' +
            '<div class="col-12 col-md-3"><div class="skeleton-line mb-2" style="width: 55%; height: 16px;"></div><div class="skeleton-line" style="width: 45%; height: 14px;"></div></div>' +
            '<div class="col-6 col-md-2"><div class="skeleton-line mb-2" style="width: 60%; height: 14px;"></div><div class="skeleton-line mb-1" style="width: 80%; height: 14px;"></div><div class="skeleton-line" style="width: 50%; height: 14px;"></div></div>' +
            '<div class="col-6 col-md-2"><div class="skeleton-line mb-2" style="width: 40%; height: 14px;"></div><div class="skeleton-line" style="width: 70%; height: 16px;"></div></div>' +
            '<div class="col-12 col-md-2 d-flex justify-content-md-end"><div class="skeleton-line" style="width: 80px; height: 24px; border-radius: 12px;"></div></div>' +
            '</div>' +
            '<div class="d-flex flex-wrap gap-2 pt-2 border-top mt-2">' +
            '<div class="skeleton-line" style="width: 90px; height: 31px; border-radius: 4px;"></div>' +
            '<div class="skeleton-line" style="width: 70px; height: 31px; border-radius: 4px;"></div>' +
            '</div>' +
            '</article>';
    }

    function orderDetailSkeleton() {
        return '' +
            '<div class="skeleton-loader">' +
            '<div class="d-flex justify-content-between align-items-start gap-3 mb-3">' +
            '<div class="w-100">' +
            '<div class="skeleton-line mb-2" style="width: 50%; height: 24px;"></div>' +
            '<div class="skeleton-line" style="width: 30%; height: 24px; border-radius: 12px;"></div>' +
            '</div>' +
            '<div class="text-end w-100 d-flex flex-column align-items-end">' +
            '<div class="skeleton-line mb-1" style="width: 40px; height: 14px;"></div>' +
            '<div class="skeleton-line" style="width: 80px; height: 20px;"></div>' +
            '</div>' +
            '</div>' +
            '<div class="skeleton-line mb-4" style="width: 100%; height: 24px; border-radius: 12px;"></div>' +
            '<div class="card border-0 bg-light mb-3"><div class="card-body"><div class="skeleton-line mb-2" style="width: 30%; height: 20px;"></div><div class="skeleton-line mb-1" style="width: 50%; height: 16px;"></div><div class="skeleton-line mb-1" style="width: 40%; height: 14px;"></div><div class="skeleton-line" style="width: 80%; height: 14px;"></div></div></div>' +
            '<div class="row g-3 mb-3">' +
            '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="skeleton-line mb-2" style="width: 40%; height: 14px;"></div><div class="skeleton-line" style="width: 80%; height: 20px;"></div></div></div>' +
            '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="skeleton-line mb-2" style="width: 40%; height: 14px;"></div><div class="skeleton-line" style="width: 80%; height: 20px;"></div></div></div>' +
            '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="skeleton-line mb-2" style="width: 40%; height: 14px;"></div><div class="skeleton-line" style="width: 80%; height: 20px;"></div></div></div>' +
            '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="skeleton-line mb-2" style="width: 40%; height: 14px;"></div><div class="skeleton-line" style="width: 80%; height: 20px;"></div></div></div>' +
            '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="skeleton-line mb-2" style="width: 40%; height: 14px;"></div><div class="skeleton-line" style="width: 80%; height: 20px;"></div></div></div>' +
            '<div class="col-12"><div class="border rounded-3 p-3 h-100"><div class="skeleton-line mb-2" style="width: 30%; height: 14px;"></div><div class="skeleton-line" style="width: 60%; height: 20px;"></div></div></div>' +
            '</div>' +
            '<div class="skeleton-line mb-3" style="width: 20%; height: 20px;"></div>' +
            '<div class="skeleton-line" style="width: 100%; height: 120px; border-radius: 8px;"></div>' +
            '</div>';
    }


    global.CustomerOrdersUI = {
        renderAddressOptions: renderAddressOptions,
        renderOrderDetail: renderOrderDetail,
        renderOrdersList: renderOrdersList,
        canShowCancelButton: canShowCancelButton,
        canShowReorderButton: canShowReorderButton,
        orderTimeline: orderTimeline,
        orderCardSkeleton: orderCardSkeleton,
        orderDetailSkeleton: orderDetailSkeleton
    };
})(window);


// --- orders.page.js ---
(async function () {
    'use strict';

    if (!await Auth.requireAuth(['customer'])) {
        return;
    }
    var ORDERS_POLL_INTERVAL_MS = 15000;

    var pageMessage = document.getElementById('pageMessage');
    var ordersList = document.getElementById('ordersList');
    var orderDetailPanel = document.getElementById('orderDetailPanel');
    var ordersPagination = document.getElementById('ordersPagination');
    var orderDetailModalElement = document.getElementById('orderDetailModal');
    var orderDetailModal = orderDetailModalElement ? new bootstrap.Modal(orderDetailModalElement) : null;
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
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
        statusFilter: '',
        ordersSignature: '',
        detailSignature: ''
    };

    if (!ordersList || !orderDetailPanel) {
        return;
    }

    UI.bindLogout('logoutBtn');
    CustomerShellUI.bindHeaderName();

    function requestOptions() {
        return { signal: pageRequestController.signal };
    }

    function cleanupPage() {
        stopPolling();
        guard.startRun();
        pageRequestController.abort();
    }

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function buildOrdersSignature(orders) {
        return JSON.stringify((Array.isArray(orders) ? orders : []).map(function (order) {
            return [order.id, order.status, order.updated_at, order.delivery_date, order.time_slot, order.purchase_type, order.expected_return, order.returned_qty, order.return_status];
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
            delivery_date: order.delivery_date,
            time_slot: order.time_slot,
            purchase_type: order.purchase_type,
            expected_return: order.expected_return,
            returned_qty: order.returned_qty,
            return_status: order.return_status,
            item_count: Array.isArray(order.items) ? order.items.length : 0
        });
    }

    function renderOrders() {
        var filteredOrders = ordersPageState.orders;
        if (ordersPageState.statusFilter) {
            filteredOrders = ordersPageState.orders.filter(function (order) {
                var status = String(order.status || '').toUpperCase();
                if (ordersPageState.statusFilter === 'ACTIVE') {
                    return status === 'ASSIGNED' || status === 'OUT FOR DELIVERY';
                }
                return status === ordersPageState.statusFilter;
            });
        }

        if (!filteredOrders.length) {
            CustomerOrdersUI.renderOrdersList(ordersList, [], {
                paginationContainer: ordersPagination,
                paginationState: { currentPage: 1, totalPages: 1 }
            });
            return;
        }

        var pagination = UI.paginate(filteredOrders, ordersPageState.currentPage, ordersPageState.pageSize);
        ordersPageState.currentPage = pagination.currentPage;
        UI.setPageQuery('orders_page', ordersPageState.currentPage);
        CustomerOrdersUI.renderOrdersList(ordersList, pagination.items, {
            paginationContainer: ordersPagination,
            paginationState: pagination
        });
    }

    async function loadOrderDetail(orderId, options) {
        var order = await CustomerOrdersApi.getOrderDetail(orderId, options);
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
            UI.setAlert(pageMessage, '', '');
            ordersList.innerHTML = CustomerOrdersUI.orderCardSkeleton() + CustomerOrdersUI.orderCardSkeleton() + CustomerOrdersUI.orderCardSkeleton();
            orderDetailPanel.innerHTML = CustomerOrdersUI.orderDetailSkeleton();
        }

        try {
            var results = await Promise.all(isInitialLoad ? [
                CustomerOrdersApi.listAddresses({
                    signal: pageRequestController.signal
                }),
                CustomerOrdersApi.listOrders({
                    signal: pageRequestController.signal
                })
            ] : [
                Promise.resolve(null),
                CustomerOrdersApi.listOrders({
                    signal: pageRequestController.signal
                })
            ]);

            if (!guard.isRunActive(runId)) {
                return false;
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
                        await loadOrderDetail(targetOrderId, requestOptions());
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

            if (API.isAbortError(error)) {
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
                await loadOrderDetail(orderId, requestOptions());
                if (orderDetailModal) {
                    orderDetailModal.show();
                }
                return;
            }

            ordersPageState.actionInFlight = true;
            if (action === 'cancel') {
                await CustomerOrdersApi.cancelOrder(orderId, requestOptions());
                setMessage('success', 'Order cancelled successfully.');
                await loadOrders(orderId, false);
                return;
            }

            if (action === 'confirm') {
                await CustomerOrdersApi.confirmOrder(orderId, requestOptions());
                setMessage('success', 'Delivery confirmed. Thank you!');
                await loadOrders(orderId, false);
                return;
            }

            var order = await CustomerOrdersApi.getOrderDetail(orderId, requestOptions());
            var items = (order.items || []).filter(function (item) {
                return Number(item.is_reward) !== 1;
            });
            if (!items.length) {
                throw new Error('This order has no reorderable items.');
            }

            var targetCartItemIds = [];
            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                var cartPayload = {
                    product_id: item.product_id,
                    quantity: item.quantity,
                    purchase_type: item.purchase_type || order.purchase_type || 'EXCHANGE'
                };
                var cartRes = await CustomerOrdersApi.addCartItem(cartPayload, requestOptions());
                var updatedCartItems = cartRes.items || [];
                var addedItem = updatedCartItems.find(function (ci) {
                    return Number(ci.product_id) === Number(item.product_id) &&
                        String(ci.purchase_type || '').toUpperCase() === String(cartPayload.purchase_type || '').toUpperCase();
                });
                if (addedItem) {
                    targetCartItemIds.push(Number(addedItem.id));
                }
            }

            globalThis.sessionStorage.setItem('customer_checkout_selection', JSON.stringify(targetCartItemIds));

            var redirectUrl = '/pages/customer/checkout.html';
            if (order.address_id) {
                redirectUrl += '?address_id=' + order.address_id;
            }
            globalThis.location.href = redirectUrl;
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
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

    if (orderDetailPanel) {
        orderDetailPanel.addEventListener('click', async function(event) {
            var receiptBtn = event.target.closest('button[data-action="view-receipt"]');
            if (receiptBtn) {
                var url = receiptBtn.getAttribute('data-url');
                if (url) {
                    UI.showIframeModal('Order Receipt', url);
                }
                return;
            }

            var confirmBtn = event.target.closest('button[data-action="confirm"]');
            if (confirmBtn && ordersPageState.selectedOrderId) {
                UI.setButtonLoading(confirmBtn, true, 'Confirming...');
                try {
                    await CustomerOrdersApi.confirmOrder(ordersPageState.selectedOrderId, requestOptions());
                    setMessage('success', 'Delivery confirmed. Thank you!');
                    await loadOrders(ordersPageState.selectedOrderId, false);
                } catch (error) {
                    setMessage('danger', AppUI.getErrorMessage(error));
                } finally {
                    UI.setButtonLoading(confirmBtn, false);
                }
            }
        });
    }

    if (orderDetailModalElement) {
        orderDetailModalElement.addEventListener('hidden.bs.modal', function () {
            ordersPageState.selectedOrderId = null;
            ordersPageState.detailSignature = '';
            CustomerOrdersUI.renderOrderDetail(orderDetailPanel, null);
        });
    }

    var orderStatusFilterGroup = document.getElementById('orderStatusFilterGroup');
    if (orderStatusFilterGroup) {
        orderStatusFilterGroup.addEventListener('click', function (event) {
            var button = event.target.closest('button[data-status]');
            if (!button) {
                return;
            }

            var buttons = orderStatusFilterGroup.querySelectorAll('button[data-status]');
            Array.prototype.forEach.call(buttons, function (btn) {
                btn.classList.remove('active');
            });
            button.classList.add('active');

            ordersPageState.statusFilter = button.getAttribute('data-status');
            ordersPageState.currentPage = 1;
            renderOrders();
        });
    }

    loadOrders(null, true).then(function (didLoad) {
        if (didLoad) {
            startPolling();
        }
    });
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
