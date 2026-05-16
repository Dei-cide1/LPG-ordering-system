(function (global) {
    'use strict';

    var CHECKOUT_SELECTION_KEY = 'customer_checkout_selection';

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

    function removeCartItem(cartItemId, options) {
        return global.API.del('cart', { cart_item_id: cartItemId }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function readSelection() {
        try {
            var raw = global.sessionStorage.getItem(CHECKOUT_SELECTION_KEY);
            if (!raw) {
                return null;
            }

            return JSON.parse(raw).map(function (value) {
                return Number(value || 0);
            }).filter(function (value) {
                return value > 0;
            });
        } catch (error) {
            return null;
        }
    }

    function writeSelection(cartItemIds) {
        try {
            global.sessionStorage.setItem(CHECKOUT_SELECTION_KEY, JSON.stringify(cartItemIds));
        } catch (error) {
            // Ignore storage failures.
        }
    }

    function syncSelection(items, selectedCartItemIds) {
        var availableIds = (Array.isArray(items) ? items : []).map(function (item) {
            return Number(item.id || 0);
        }).filter(function (productId) {
            return productId > 0;
        });

        if (!availableIds.length) {
            writeSelection([]);
            return [];
        }

        var hasExplicitSelection = Array.isArray(selectedCartItemIds);
        var selected = (hasExplicitSelection ? selectedCartItemIds : []).filter(function (cartItemId) {
            return availableIds.indexOf(cartItemId) !== -1;
        });

        if (!hasExplicitSelection) {
            selected = availableIds.slice();
        }

        writeSelection(selected);
        return selected;
    }

    function renderCartItems(container, totalNode, selectedCountNode, cart, selectedCartItemIds) {
        var items = cart && Array.isArray(cart.items) ? cart.items : [];
        var selected = Array.isArray(selectedCartItemIds) ? selectedCartItemIds : [];
        var selectedTotal = items.reduce(function (sum, item) {
            var cartItemId = Number(item.id || 0);
            if (selected.indexOf(cartItemId) === -1) {
                return sum;
            }

            return sum + Number(item.subtotal || 0);
        }, 0);

        if (totalNode) {
            totalNode.textContent = global.UI.money(selectedTotal);
        }

        if (selectedCountNode) {
            selectedCountNode.textContent = String(selected.length);
        }

        if (!container) {
            return;
        }

        container.innerHTML = '';

        if (!items.length) {
            global.UI.renderEmpty(container, 'Cart is empty', 'Add products from the products page before continuing to checkout.');
            return;
        }

        items.forEach(function (item) {
            var cartItemId = Number(item.id || 0);
            var productId = Number(item.product_id || 0);
            var checked = selected.indexOf(cartItemId) !== -1;
            var row = document.createElement('div');
            row.className = 'border rounded-3 p-3 mb-3';
            row.setAttribute('data-cart-item-id', cartItemId);
            row.innerHTML =
                '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
                    '<div class="d-flex gap-3">' +
                        '<div class="form-check pt-1">' +
                            '<input data-role="select-item" type="checkbox" class="form-check-input" id="checkout-select-' + cartItemId + '"' + (checked ? ' checked' : '') + '>' +
                        '</div>' +
                        '<div>' +
                            '<label class="form-check-label d-block" for="checkout-select-' + cartItemId + '">' +
                                '<h2 class="h5 mb-1">' + global.UI.escapeHtml(item.product_name) + '</h2>' +
                            '</label>' +
                            '<div class="text-secondary small mb-1">' + global.UI.escapeHtml(item.size || 'Standard') + '</div>' +
                            '<div class="small text-secondary">Unit price: ' + global.UI.money(item.unit_price) + '</div>' +
                            '<div class="fw-semibold">Subtotal: ' + global.UI.money(item.subtotal) + '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="row g-2 align-items-end" style="min-width:280px">' +
                        '<div class="col-5"><label class="form-label small">Quantity</label><input data-role="quantity" type="number" min="1" max="' + Number(item.stock_quantity || 1) + '" class="form-control" value="' + Number(item.quantity || 1) + '"></div>' +
                        '<div class="col-7"><label class="form-label small">Purchase Type</label><select data-role="purchase-type" class="form-select form-select-sm"><option value="EXCHANGE"' + (item.purchase_type === 'EXCHANGE' ? ' selected' : '') + '>Exchange</option><option value="PURCHASE"' + (item.purchase_type === 'PURCHASE' ? ' selected' : '') + '>Purchase</option></select></div>' +
                        '<div class="col-6 d-grid"><button type="button" class="btn btn-outline-secondary btn-sm" data-action="update">Update</button></div>' +
                        '<div class="col-6 d-grid"><button type="button" class="btn btn-outline-danger btn-sm" data-action="remove">Remove</button></div>' +
                    '</div>' +
                '</div>';
            container.appendChild(row);
        });
    }

    function renderCartSkeleton(container) {
        if (!container) return;
        var skeletonRow = 
            '<div class="border rounded-3 p-3 mb-3 skeleton-loader">' +
                '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
                    '<div class="d-flex gap-3 w-100">' +
                        '<div class="skeleton-line mt-1" style="width: 20px; height: 20px; border-radius: 4px;"></div>' +
                        '<div class="w-100">' +
                            '<div class="skeleton-line mb-2" style="width: 40%; height: 24px;"></div>' +
                            '<div class="skeleton-line mb-1" style="width: 30%; height: 16px;"></div>' +
                            '<div class="skeleton-line mb-1" style="width: 50%; height: 16px;"></div>' +
                            '<div class="skeleton-line" style="width: 60%; height: 16px;"></div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="row g-2 align-items-end w-100 flex-shrink-0" style="max-width: 280px;">' +
                        '<div class="col-5"><div class="skeleton-line mb-1" style="width: 60%; height: 14px;"></div><div class="skeleton-line" style="width: 100%; height: 31px; border-radius: 4px;"></div></div>' +
                        '<div class="col-7"><div class="skeleton-line mb-1" style="width: 60%; height: 14px;"></div><div class="skeleton-line" style="width: 100%; height: 31px; border-radius: 4px;"></div></div>' +
                        '<div class="col-6"><div class="skeleton-line" style="width: 100%; height: 31px; border-radius: 4px;"></div></div>' +
                        '<div class="col-6"><div class="skeleton-line" style="width: 100%; height: 31px; border-radius: 4px;"></div></div>' +
                    '</div>' +
                '</div>' +
            '</div>';
        
        container.innerHTML = skeletonRow + skeletonRow;
    }

    async function bootCartPage() {
        if (!await global.Auth.requireAuth(['customer'])) {
            return;
        }

        var pageMessage = document.getElementById('pageMessage');
        var cartItems = document.getElementById('cartItems');
        var cartTotal = document.getElementById('cartTotal');
        var selectedItemsCount = document.getElementById('selectedItemsCount');
        var continueCheckoutBtn = document.getElementById('continueCheckoutBtn');
        var selectAllBtn = document.getElementById('selectAllBtn');
        var clearSelectionBtn = document.getElementById('clearSelectionBtn');
        var pageRequestController = new AbortController();
        var guard = global.UI.createAsyncGuard();
        var state = {
            cart: { items: [], total: 0 },
            selectedCartItemIds: [],
            status: 'init',
            error: null
        };

        if (!cartItems || !cartTotal || !continueCheckoutBtn || !selectedItemsCount) {
            return;
        }

        global.UI.bindLogout('logoutBtn');
        global.CustomerShellUI.bindHeaderName();

        function requestOptions() {
            return { signal: pageRequestController.signal };
        }

        function cleanupPage() {
            guard.startRun();
            pageRequestController.abort();
        }

        function setMessage(type, text) {
            global.UI.setAlert(pageMessage, type, text);
        }

        function renderCart() {
            renderCartItems(cartItems, cartTotal, selectedItemsCount, state.cart, state.selectedCartItemIds);
            continueCheckoutBtn.disabled = state.selectedCartItemIds.length === 0;
        }

        function updateSelection(cartItemIds) {
            state.selectedCartItemIds = syncSelection(state.cart.items, cartItemIds);
            renderCart();
        }

        async function loadCart() {
            var runId = guard.startRun();
            state.status = 'loading';
            state.error = null;
            global.UI.setAlert(pageMessage, '', '');
            renderCartSkeleton(cartItems);

            try {
                state.cart = await getCart(requestOptions());
                if (!guard.isRunActive(runId)) {
                    return;
                }

                state.selectedCartItemIds = syncSelection(state.cart.items, readSelection());
                renderCart();
                state.status = 'success';
                global.UI.setRequestState(pageMessage, 'success');
            } catch (error) {
                if (!guard.isRunActive(runId) || global.API.isAbortError(error)) {
                    return;
                }

                state.status = 'error';
                state.error = error;
                state.cart = { items: [], total: 0 };
                state.selectedCartItemIds = [];
                renderCart();
                global.UI.setRequestState(pageMessage, 'error', global.AppUI.getErrorMessage(error), loadCart);
            }
        }

        cartItems.addEventListener('change', function (event) {
            var checkbox = event.target.closest('[data-role="select-item"]');
            if (!checkbox) {
                return;
            }

            var row = checkbox.closest('[data-cart-item-id]');
            var cartItemId = Number(row && row.getAttribute('data-cart-item-id') || 0);
            if (cartItemId <= 0) {
                return;
            }

            var nextSelection = state.selectedCartItemIds.slice();
            var existingIndex = nextSelection.indexOf(cartItemId);

            if (checkbox.checked && existingIndex === -1) {
                nextSelection.push(cartItemId);
            } else if (!checkbox.checked && existingIndex !== -1) {
                nextSelection.splice(existingIndex, 1);
            }

            writeSelection(nextSelection);
            updateSelection(nextSelection);
        });

        cartItems.addEventListener('click', async function (event) {
            var button = event.target.closest('button[data-action]');
            if (!button) {
                return;
            }

            var row = button.closest('[data-cart-item-id]');
            var cartItemId = Number(row && row.getAttribute('data-cart-item-id') || 0);
            var quantity = Number(row.querySelector('[data-role="quantity"]').value || 0);
            var maxQuantity = Number(row.querySelector('[data-role="quantity"]').max || 0);
            var purchaseType = String(row.querySelector('[data-role="purchase-type"]').value || 'PURCHASE');

            if (quantity > maxQuantity) {
                setMessage('danger', 'Cannot order more than available stock.');
                return;
            }

            try {
                global.UI.setButtonLoading(button, true, 'Saving...');

                if (button.getAttribute('data-action') === 'remove') {
                    state.cart = await removeCartItem(cartItemId, requestOptions());
                    state.selectedCartItemIds = syncSelection(state.cart.items, state.selectedCartItemIds);
                    renderCart();
                    setMessage('success', 'Cart item removed successfully.');
                    return;
                }

                state.cart = await updateCartItem({
                    cart_item_id: cartItemId,
                    quantity: quantity,
                    purchase_type: purchaseType
                }, requestOptions());
                state.selectedCartItemIds = syncSelection(state.cart.items, state.selectedCartItemIds);
                renderCart();
                setMessage('success', 'Cart updated successfully.');
            } catch (error) {
                if (global.API.isAbortError(error)) {
                    return;
                }

                setMessage('danger', global.AppUI.getErrorMessage(error));
            } finally {
                global.UI.setButtonLoading(button, false);
            }
        });

        selectAllBtn.addEventListener('click', function () {
            var nextSelection = state.cart.items.map(function (item) {
                return Number(item.id || 0);
            }).filter(function (cartItemId) {
                return cartItemId > 0;
            });
            writeSelection(nextSelection);
            updateSelection(nextSelection);
        });

        clearSelectionBtn.addEventListener('click', function () {
            writeSelection([]);
            updateSelection([]);
        });

        continueCheckoutBtn.addEventListener('click', function () {
            if (!state.selectedCartItemIds.length) {
                setMessage('danger', 'Select at least one cart item before continuing to checkout.');
                return;
            }

            writeSelection(state.selectedCartItemIds);
            global.location.href = '/pages/customer/checkout.html';
        });

        loadCart();
        global.addEventListener('beforeunload', cleanupPage);
        global.addEventListener('pagehide', cleanupPage);
    }

    bootCartPage();
})(window);
