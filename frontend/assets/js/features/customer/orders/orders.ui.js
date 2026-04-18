(function (global) {
    'use strict';

    function canCancelOrder(status) {
        return status === 'Pending' || status === 'Assigned';
    }

    function canReorderOrder(status) {
        return status === 'Delivered';
    }

    function orderTimeline(order) {
        var status = order && order.status ? String(order.status) : 'Pending';
        var steps = ['Pending', 'Assigned', 'Out for Delivery', 'Delivered'];
        var currentIndex = steps.indexOf(status);
        if (status === 'Cancelled') {
            currentIndex = 1;
        }

        return '' +
            '<div class="d-flex flex-wrap gap-2 align-items-center">' +
                steps.map(function (step, index) {
                    var klass = index <= currentIndex && status !== 'Cancelled'
                        ? 'bg-success-subtle border-success text-success'
                        : 'bg-light text-secondary';
                    return '<span class="badge border ' + klass + '">' + global.UI.escapeHtml(step) + '</span>';
                }).join('') +
                (status === 'Cancelled' ? '<span class="badge text-bg-secondary">Cancelled</span>' : '') +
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
        container.innerHTML =
            '<div class="d-flex justify-content-between align-items-start gap-3 mb-3">' +
                '<div><h2 class="h4 mb-1">Order #' + order.id + '</h2><div class="text-secondary">' + global.AppUI.statusBadge(order.status) + '</div></div>' +
                '<div class="text-end"><div class="small text-secondary">Total</div><div class="fw-semibold">' + global.UI.money(order.total_amount) + '</div></div>' +
            '</div>' +
            '<div class="mb-3">' + orderTimeline(order) + '</div>' +
            '<div class="row g-3 mb-3">' +
                '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Created</div><div class="fw-semibold">' + global.UI.dateTime(order.created_at) + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Updated</div><div class="fw-semibold">' + global.UI.dateTime(order.updated_at) + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Time Slot</div><div class="fw-semibold">' + global.UI.escapeHtml(order.time_slot || 'Not available') + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100"><div class="small text-secondary">Payment Method</div><div class="fw-semibold">' + global.UI.escapeHtml(order.payment_method || 'COD') + '</div></div></div>' +
            '</div>' +
            '<h3 class="h5 mb-3">Items</h3>' +
            (items.length
                ? '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>Product</th><th>Qty</th><th>Subtotal</th></tr></thead><tbody>' +
                    items.map(function (item) {
                        return '<tr><td>' + global.UI.escapeHtml(item.product_name || ('Product #' + item.product_id)) + '</td><td>' + Number(item.quantity || 0) + '</td><td>' + global.UI.money(item.subtotal) + '</td></tr>';
                    }).join('') +
                  '</tbody></table></div>'
                : '<p class="text-secondary mb-0">No item breakdown returned by the backend.</p>');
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
            var showCancel = canCancelOrder(order.status);
            var showReorder = canReorderOrder(order.status);
            var card = document.createElement('article');
            card.className = 'border rounded-3 p-3 mb-3';
            card.setAttribute('data-order-id', order.id);
            card.innerHTML =
                '<div class="d-flex flex-column gap-2">' +
                    '<div class="d-flex justify-content-between gap-3 align-items-start">' +
                        '<div><h2 class="h5 mb-1">Order #' + order.id + '</h2><div class="small text-secondary">' + global.UI.dateTime(order.created_at) + '</div></div>' +
                        '<div>' + global.AppUI.statusBadge(order.status) + '</div>' +
                    '</div>' +
                    '<div class="small text-secondary">Time slot: ' + global.UI.escapeHtml(order.time_slot || 'Not available') + '</div>' +
                    '<div class="fw-semibold">Total: ' + global.UI.money(order.total_amount) + '</div>' +
                    '<div class="d-flex flex-wrap gap-2 pt-1">' +
                        '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="details">View Details</button>' +
                        (showCancel ? '<button type="button" class="btn btn-outline-danger btn-sm" data-action="cancel">Cancel</button>' : '') +
                        (showReorder ? '<button type="button" class="btn btn-success btn-sm" data-action="reorder">Reorder</button>' : '') +
                    '</div>' +
                '</div>';
            container.appendChild(card);
        });

        if (config.paginationContainer) {
            global.UI.renderPagination(config.paginationContainer, config.paginationState || { currentPage: 1, totalPages: 1 }, 'orders_page');
        }
    }

    global.CustomerOrdersUI = {
        renderAddressOptions: renderAddressOptions,
        renderOrderDetail: renderOrderDetail,
        renderOrdersList: renderOrdersList,
        canCancelOrder: canCancelOrder,
        canReorderOrder: canReorderOrder,
        orderTimeline: orderTimeline
    };
})(window);
