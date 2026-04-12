(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var cartItems = document.getElementById('cartItems');
    var cartTotal = document.getElementById('cartTotal');
    var checkoutBtn = document.getElementById('checkoutBtn');

    if (!cartItems) {
        return;
    }

    UI.bindLogout('logoutBtn');
    UI.bindCustomerHeader();

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderCart(cart) {
        var items = cart && Array.isArray(cart.items) ? cart.items : [];
        cartTotal.textContent = UI.money(cart && typeof cart.total !== 'undefined' ? cart.total : 0);
        cartItems.innerHTML = '';

        if (!items.length) {
            UI.renderEmpty(cartItems, 'Cart is empty', 'Add products from the products page before checkout.');
            return;
        }

        items.forEach(function (item) {
            var row = document.createElement('div');
            row.className = 'border rounded-3 p-3 mb-3';
            row.setAttribute('data-product-id', item.product_id);
            row.innerHTML =
                '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
                    '<div>' +
                        '<h2 class="h5 mb-1">' + item.product_name + '</h2>' +
                        '<div class="text-secondary small mb-1">' + (item.size || 'Standard') + '</div>' +
                        '<div class="small text-secondary">Unit price: ' + UI.money(item.unit_price) + '</div>' +
                        '<div class="fw-semibold">Subtotal: ' + UI.money(item.subtotal) + '</div>' +
                    '</div>' +
                    '<div class="row g-2 align-items-end" style="min-width:280px">' +
                        '<div class="col-5"><label class="form-label small">Quantity</label><input data-role="quantity" type="number" min="1" class="form-control" value="' + Number(item.quantity || 1) + '"></div>' +
                        '<div class="col-7"><div class="form-check mt-4"><input data-role="return-empty" type="checkbox" class="form-check-input" ' + (item.return_empty ? 'checked' : '') + ' id="return-empty-' + item.product_id + '"><label class="form-check-label small" for="return-empty-' + item.product_id + '">Returning empty tank</label></div></div>' +
                        '<div class="col-6 d-grid"><button type="button" class="btn btn-outline-secondary btn-sm" data-action="update">Update</button></div>' +
                        '<div class="col-6 d-grid"><button type="button" class="btn btn-outline-danger btn-sm" data-action="remove">Remove</button></div>' +
                    '</div>' +
                '</div>';
            cartItems.appendChild(row);
        });
    }

    async function loadCart() {
        try {
            var cartResponse = await API.get('cart');
            await UI.loadAddresses('checkoutAddress', true);
            renderCart(UI.payloadOf(cartResponse));
        } catch (error) {
            renderCart({ items: [], total: 0 });
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    cartItems.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action]');
        if (!button) {
            return;
        }

        var row = button.closest('[data-product-id]');
        var productId = Number(row.getAttribute('data-product-id'));
        var quantity = Number(row.querySelector('[data-role="quantity"]').value || 0);
        var returnEmpty = !!row.querySelector('[data-role="return-empty"]').checked;

        try {
            UI.setButtonLoading(button, true, 'Saving...');
            if (button.getAttribute('data-action') === 'remove') {
                var deleteResponse = await API.del('cart', { product_id: productId });
                renderCart(UI.payloadOf(deleteResponse));
                setMessage('success', 'Cart item removed successfully.');
                return;
            }

            var updateResponse = await API.put('cart', {
                product_id: productId,
                quantity: quantity,
                return_empty: returnEmpty
            });
            renderCart(UI.payloadOf(updateResponse));
            setMessage('success', 'Cart updated successfully.');
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    checkoutBtn.addEventListener('click', async function () {
        try {
            UI.setButtonLoading(checkoutBtn, true, 'Placing...');
            var addressId = Number(document.getElementById('checkoutAddress').value || 0);
            if (!addressId) {
                throw new Error('Select an address before checkout.');
            }

            var response = await API.post('orders/checkout', {
                address_id: addressId,
                time_slot: document.getElementById('checkoutTimeSlot').value
            });

            var payload = UI.payloadOf(response);
            setMessage('success', 'Order created successfully as order #' + payload.order_id + '.');
            await loadCart();
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(checkoutBtn, false);
        }
    });

    loadCart();
})();
