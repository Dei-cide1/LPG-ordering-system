(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var ordersList = document.getElementById('ordersList');

    if (!ordersList) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderOrders(orders) {
        ordersList.innerHTML = '';

        if (!orders.length) {
            UI.renderEmpty(ordersList, 'No orders yet', 'Place an order from the products page first.');
            return;
        }

        orders.forEach(function (order) {
            var card = document.createElement('article');
            card.className = 'border rounded-3 p-3 mb-3';
            card.setAttribute('data-order-id', order.id);
            card.innerHTML =
                '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
                    '<div>' +
                        '<h2 class="h5 mb-1">Order #' + order.id + '</h2>' +
                        '<div class="text-secondary small mb-2">' + UI.dateTime(order.created_at) + '</div>' +
                        '<div class="mb-2"><span class="badge text-bg-light border">' + order.status + '</span></div>' +
                        '<div class="small text-secondary">Time slot: ' + order.time_slot + '</div>' +
                        '<div class="fw-semibold">Total: ' + UI.money(order.total_amount) + '</div>' +
                    '</div>' +
                    '<div class="d-flex flex-wrap gap-2 align-items-start">' +
                        '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="details">View Details</button>' +
                        '<button type="button" class="btn btn-outline-danger btn-sm" data-action="cancel">Cancel</button>' +
                        '<button type="button" class="btn btn-success btn-sm" data-action="reorder">Reorder</button>' +
                    '</div>' +
                '</div>' +
                '<div class="mt-3 d-none" data-role="details"></div>';
            ordersList.appendChild(card);
        });
    }

    async function loadOrders() {
        try {
            await UI.loadAddresses('reorderAddress', true);
            var response = await API.get('orders');
            renderOrders(UI.payloadOf(response).orders || []);
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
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
        var detailBox = card.querySelector('[data-role="details"]');

        try {
            if (action === 'details') {
                var detailResponse = await API.get('orders/' + orderId);
                var order = UI.payloadOf(detailResponse).order || {};
                var items = Array.isArray(order.items) ? order.items : [];

                detailBox.classList.remove('d-none');
                detailBox.innerHTML =
                    '<div class="border-top pt-3">' +
                        '<div class="small text-secondary mb-2">Payment method: ' + (order.payment_method || 'Cash on Delivery') + '</div>' +
                        '<ul class="mb-0">' +
                            items.map(function (item) {
                                return '<li>Product #' + item.product_id + ' x ' + item.quantity + ' <span class="text-secondary">(' + UI.money(item.subtotal) + ')</span></li>';
                            }).join('') +
                        '</ul>' +
                    '</div>';
                return;
            }

            if (action === 'cancel') {
                await API.post('orders/' + orderId + '/cancel', {});
                setMessage('success', 'Order cancelled successfully.');
                await loadOrders();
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
            await loadOrders();
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    });

    loadOrders();
})();
