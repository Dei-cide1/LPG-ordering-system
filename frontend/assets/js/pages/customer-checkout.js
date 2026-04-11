(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var summary = document.getElementById('checkoutSummary');
    var submitBtn = document.getElementById('submitBtn');
    var params = new URLSearchParams(window.location.search);
    var buyNowProductId = Number(params.get('product_id') || 0);
    var buyNowQuantity = Number(params.get('quantity') || 0);
    var buyNowReturnEmpty = params.get('return_empty') === 'true';

    if (!summary) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderSummary(cart) {
        if (buyNowProductId > 0 && buyNowQuantity > 0) {
            summary.innerHTML =
                '<div class="border rounded-3 p-3 bg-light">' +
                    '<div class="small text-secondary mb-2">Buy Now Summary</div>' +
                    '<div class="fw-semibold">Product #' + buyNowProductId + ' x ' + buyNowQuantity + '</div>' +
                    '<div class="text-secondary small">This page will submit a direct buy-now order.</div>' +
                '</div>';
            return;
        }

        var items = cart && Array.isArray(cart.items) ? cart.items : [];

        if (!items.length) {
            summary.innerHTML = '<div class="border rounded-3 p-3 bg-light">Cart is empty.</div>';
            return;
        }

        summary.innerHTML =
            '<div class="border rounded-3 p-3 bg-light">' +
                '<div class="small text-secondary mb-2">Cart Summary</div>' +
                '<ul class="mb-3">' +
                    items.map(function (item) {
                        return '<li>' + item.product_name + ' x ' + item.quantity + ' <span class="text-secondary">(' + UI.money(item.subtotal) + ')</span></li>';
                    }).join('') +
                '</ul>' +
                '<div class="fw-semibold">Total: ' + UI.money(cart.total) + '</div>' +
            '</div>';
    }

    async function loadPage() {
        try {
            await UI.loadAddresses('addressSelect', true);
            if (buyNowProductId > 0 && buyNowQuantity > 0) {
                renderSummary(null);
                return;
            }

            var cartResponse = await API.get('cart');
            renderSummary(UI.payloadOf(cartResponse));
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    submitBtn.addEventListener('click', async function () {
        try {
            var addressId = Number(document.getElementById('addressSelect').value || 0);
            if (!addressId) {
                throw new Error('Select an address first.');
            }

            var response;
            if (buyNowProductId > 0 && buyNowQuantity > 0) {
                response = await API.post('orders/buy-now', {
                    product_id: buyNowProductId,
                    quantity: buyNowQuantity,
                    return_empty: buyNowReturnEmpty,
                    address_id: addressId,
                    time_slot: document.getElementById('timeSlotSelect').value,
                    payment_method: 'COD'
                });
            } else {
                response = await API.post('orders/checkout', {
                    address_id: addressId,
                    time_slot: document.getElementById('timeSlotSelect').value
                });
            }

            var payload = UI.payloadOf(response);
            setMessage('success', 'Order created successfully as order #' + payload.order_id + '.');
            await loadPage();
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    });

    loadPage();
})();
