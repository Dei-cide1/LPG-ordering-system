(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var cartItems = document.getElementById('cartItems');
    var cartTotal = document.getElementById('cartTotal');
    var checkoutBtn = document.getElementById('checkoutBtn');
    var checkoutAddress = document.getElementById('checkoutAddress');
    var checkoutTimeSlot = document.getElementById('checkoutTimeSlot');
    var guard = UI.createAsyncGuard();
    var state = {
        status: 'init',
        error: null
    };

    if (!cartItems || !cartTotal || !checkoutBtn || !checkoutAddress || !checkoutTimeSlot) {
        return;
    }

    UI.bindLogout('logoutBtn');
    CustomerShellUI.bindHeaderName();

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
                CustomerCartApi.getCart(),
                CustomerCartApi.listAddresses()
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
                var removedCart = await CustomerCartApi.removeCartItem(productId);
                CustomerCartUI.renderCartItems(cartItems, cartTotal, removedCart);
                setMessage('success', 'Cart item removed successfully.');
                return;
            }

            var updatedCart = await CustomerCartApi.updateCartItem({
                product_id: productId,
                quantity: quantity,
                return_empty: returnEmpty
            });
            CustomerCartUI.renderCartItems(cartItems, cartTotal, updatedCart);
            setMessage('success', 'Cart updated successfully.');
        } catch (error) {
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
            });

            setMessage('success', 'Order created successfully as order #' + payload.order_id + '.');
            await loadCart();
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(checkoutBtn, false);
        }
    });

    loadCart();
})();
