// --- cart.api.js ---
(function (global) {
    'use strict';

    function getCart(options) {
        return global.API.get('cart', options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateCartItem(payload, options) {
        return global.API.put('cart', payload, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function removeCartItem(productId, options) {
        return global.API.del('cart', { product_id: productId }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function checkout(payload, options) {
        return global.API.post('orders/checkout', payload, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function listAddresses(options) {
        return global.API.get('addresses', options).then(function (response) {
            return global.UI.payloadOf(response).addresses || [];
        });
    }

    global.CustomerCartApi = {
        getCart: getCart,
        updateCartItem: updateCartItem,
        removeCartItem: removeCartItem,
        checkout: checkout,
        listAddresses: listAddresses
    };
})(window);


// --- cart.ui.js ---
(function (global) {
    'use strict';

    function renderAddressOptions(select, addresses) {
        if (!select) {
            return;
        }

        select.innerHTML = '<option value="">Select an address</option>';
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

    function renderCartItems(container, totalNode, cart) {
        var items = cart && Array.isArray(cart.items) ? cart.items : [];

        if (totalNode) {
            totalNode.textContent = global.UI.money(cart && typeof cart.total !== 'undefined' ? cart.total : 0);
        }

        if (!container) {
            return;
        }

        container.innerHTML = '';

        if (!items.length) {
            global.UI.renderEmpty(container, 'Cart is empty', 'Add products from the products page before checkout.');
            return;
        }

        items.forEach(function (item) {
            var row = document.createElement('div');
            row.className = 'border rounded-3 p-3 mb-3';
            row.setAttribute('data-product-id', item.product_id);
            row.innerHTML =
                '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
                    '<div>' +
                        '<h2 class="h5 mb-1">' + global.UI.escapeHtml(item.product_name) + '</h2>' +
                        '<div class="text-secondary small mb-1">' + global.UI.escapeHtml(item.size || 'Standard') + '</div>' +
                        '<div class="small text-secondary">Unit price: ' + global.UI.money(item.unit_price) + '</div>' +
                        '<div class="fw-semibold">Subtotal: ' + global.UI.money(item.subtotal) + '</div>' +
                    '</div>' +
                    '<div class="row g-2 align-items-end" style="min-width:280px">' +
                        '<div class="col-5"><label class="form-label small">Quantity</label><input data-role="quantity" type="number" min="1" class="form-control" value="' + Number(item.quantity || 1) + '"></div>' +
                        '<div class="col-7"><div class="form-check mt-4"><input data-role="return-empty" type="checkbox" class="form-check-input" ' + (item.return_empty ? 'checked' : '') + ' id="return-empty-' + item.product_id + '"><label class="form-check-label small" for="return-empty-' + item.product_id + '">Returning empty tank</label></div></div>' +
                        '<div class="col-6 d-grid"><button type="button" class="btn btn-outline-secondary btn-sm" data-action="update">Update</button></div>' +
                        '<div class="col-6 d-grid"><button type="button" class="btn btn-outline-danger btn-sm" data-action="remove">Remove</button></div>' +
                    '</div>' +
                '</div>';
            container.appendChild(row);
        });
    }

    global.CustomerCartUI = {
        renderAddressOptions: renderAddressOptions,
        renderCartItems: renderCartItems
    };
})(window);


// --- cart.page.js ---
(async function () {
    'use strict';

    if (!await Auth.requireAuth(['customer'])) {
        return;
    }

    var pageMessage = document.getElementById('pageMessage');
    var cartItems = document.getElementById('cartItems');
    var cartTotal = document.getElementById('cartTotal');
    var checkoutBtn = document.getElementById('checkoutBtn');
    var checkoutAddress = document.getElementById('checkoutAddress');
    var checkoutTimeSlot = document.getElementById('checkoutTimeSlot');
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var state = {
        status: 'init',
        error: null
    };

    if (!cartItems || !cartTotal || !checkoutBtn || !checkoutAddress || !checkoutTimeSlot) {
        return;
    }

    UI.bindLogout('logoutBtn');
    CustomerShellUI.bindHeaderName();

    function requestOptions() {
        return { signal: pageRequestController.signal };
    }

    function cleanupPage() {
        guard.startRun();
        pageRequestController.abort();
    }

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    async function loadCart() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading cart...');

        try {
            var results = await Promise.all([
                CustomerCartApi.getCart(requestOptions()),
                CustomerCartApi.listAddresses(requestOptions())
            ]);

            if (!guard.isRunActive(runId)) {
                return;
            }

            CustomerCartUI.renderAddressOptions(checkoutAddress, results[1]);
            CustomerCartUI.renderCartItems(cartItems, cartTotal, results[0]);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            if (API.isAbortError(error)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            CustomerCartUI.renderCartItems(cartItems, cartTotal, { items: [], total: 0 });
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadCart);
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
                var removedCart = await CustomerCartApi.removeCartItem(productId, requestOptions());
                CustomerCartUI.renderCartItems(cartItems, cartTotal, removedCart);
                setMessage('success', 'Cart item removed successfully.');
                return;
            }

            var updatedCart = await CustomerCartApi.updateCartItem({
                product_id: productId,
                quantity: quantity,
                return_empty: returnEmpty
            }, requestOptions());
            CustomerCartUI.renderCartItems(cartItems, cartTotal, updatedCart);
            setMessage('success', 'Cart updated successfully.');
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    checkoutBtn.addEventListener('click', async function () {
        try {
            UI.setButtonLoading(checkoutBtn, true, 'Placing...');
            var addressId = Number(checkoutAddress.value || 0);
            if (!addressId) {
                throw new Error('Select an address before checkout.');
            }

            var payload = await CustomerCartApi.checkout({
                address_id: addressId,
                time_slot: checkoutTimeSlot.value
            }, requestOptions());

            setMessage('success', 'Order created successfully as order #' + payload.order_id + '.');
            await loadCart();
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(checkoutBtn, false);
        }
    });

    loadCart();
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
