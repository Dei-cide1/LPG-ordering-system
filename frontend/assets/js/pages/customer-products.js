(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var loadingState = document.getElementById('loadingState');
    var emptyState = document.getElementById('emptyState');
    var productGrid = document.getElementById('productGrid');
    var refreshBtn = document.getElementById('refreshBtn');
    var cartCount = document.getElementById('cartCount');
    var cartTotal = document.getElementById('cartTotal');
    var addressSelect = document.getElementById('addressSelect');
    var addressHelp = document.getElementById('addressHelp');
    var timeSlotSelect = document.getElementById('timeSlotSelect');
    var logoutBtn = document.getElementById('logoutBtn');

    if (!productGrid) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function setLoading(isLoading) {
        loadingState.classList.toggle('d-none', !isLoading);
        refreshBtn.disabled = isLoading;
        if (isLoading) {
            productGrid.classList.add('d-none');
            emptyState.classList.add('d-none');
        }
    }

    function renderCartSummary(cart) {
        var items = cart && Array.isArray(cart.items) ? cart.items : [];
        var total = cart && typeof cart.total !== 'undefined' ? cart.total : 0;
        var itemCount = items.reduce(function (sum, item) {
            return sum + Number(item.quantity || 0);
        }, 0);

        cartCount.textContent = itemCount + (itemCount === 1 ? ' item' : ' items');
        cartTotal.textContent = 'Total: ' + UI.money(total);
    }

    function renderAddresses(addresses) {
        addressSelect.innerHTML = '<option value="">Select an address</option>';

        addresses.forEach(function (address) {
            var option = document.createElement('option');
            option.value = address.id;
            option.textContent = address.label + ' - ' + address.house_street + ', ' + address.city;
            if (Number(address.is_default) === 1) {
                option.selected = true;
            }
            addressSelect.appendChild(option);
        });

        addressHelp.textContent = addresses.length
            ? 'Required for Buy Now.'
            : 'No saved address found. Add an address before using Buy Now.';
    }

    function createProductCard(product) {
        var col = document.createElement('div');
        col.className = 'col-12 col-md-6 col-xl-4';

        var imageMarkup = product.image
            ? '<img src="' + product.image + '" alt="' + product.name + '">'
            : '<span class="fw-bold text-success">LPG</span>';

        col.innerHTML =
            '<article class="product-card p-3 p-lg-4" data-product-id="' + product.id + '">' +
                '<div class="product-media mb-3">' + imageMarkup + '</div>' +
                '<div class="d-flex justify-content-between align-items-start gap-3 mb-2">' +
                    '<div>' +
                        '<h2 class="h5 mb-1">' + product.name + '</h2>' +
                        '<div class="text-secondary small">' + (product.size || 'Standard size') + '</div>' +
                    '</div>' +
                    '<span class="badge text-bg-light border">' + Number(product.stock_quantity || 0) + ' in stock</span>' +
                '</div>' +
                '<p class="text-secondary mb-3">' + (product.description || 'No product description available.') + '</p>' +
                '<div class="row g-2 mb-3">' +
                    '<div class="col-6"><div class="border rounded-3 p-2 h-100"><div class="price-label">With Empty</div><div class="fw-semibold">' + UI.money(product.price_with_return) + '</div></div></div>' +
                    '<div class="col-6"><div class="border rounded-3 p-2 h-100"><div class="price-label">Without Return</div><div class="fw-semibold">' + UI.money(product.price_without_return) + '</div></div></div>' +
                '</div>' +
                '<div class="row g-3 align-items-end mb-3">' +
                    '<div class="col-5"><label class="form-label small text-secondary mb-1">Quantity</label><input data-role="quantity" type="number" min="1" value="1" class="form-control"></div>' +
                    '<div class="col-7"><div class="form-check form-switch mt-4"><input data-role="return-empty" class="form-check-input" type="checkbox" id="return-empty-' + product.id + '"><label class="form-check-label small" for="return-empty-' + product.id + '">Returning empty tank</label></div></div>' +
                '</div>' +
                '<div class="d-grid gap-2 d-sm-flex">' +
                    '<button type="button" class="btn btn-outline-secondary flex-fill" data-action="add-to-cart">Add to Cart</button>' +
                    '<button type="button" class="btn btn-aj flex-fill" data-action="order-now">Buy Now</button>' +
                '</div>' +
            '</article>';

        return col;
    }

    function renderProducts(products) {
        productGrid.innerHTML = '';

        if (!products.length) {
            productGrid.classList.add('d-none');
            emptyState.classList.remove('d-none');
            return;
        }

        emptyState.classList.add('d-none');
        productGrid.classList.remove('d-none');

        products.forEach(function (product) {
            productGrid.appendChild(createProductCard(product));
        });
    }

    async function loadProducts() {
        setLoading(true);
        setMessage('', '');

        try {
            var response = await API.get('products');
            var payload = UI.payloadOf(response);
            renderProducts(Array.isArray(payload.products) ? payload.products : []);
        } catch (error) {
            renderProducts([]);
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            setLoading(false);
        }
    }

    async function loadCartSummary() {
        try {
            var response = await API.get('cart');
            renderCartSummary(UI.payloadOf(response) || { items: [], total: 0 });
        } catch (error) {
            renderCartSummary({ items: [], total: 0 });
        }
    }

    async function loadAddresses() {
        try {
            var response = await API.get('addresses');
            var payload = UI.payloadOf(response);
            renderAddresses(Array.isArray(payload.addresses) ? payload.addresses : []);
        } catch (error) {
            renderAddresses([]);
        }
    }

    async function addToCart(productId, quantity, returnEmpty, button) {
        UI.setButtonLoading(button, true, 'Adding...');

        try {
            var response = await API.post('cart', {
                product_id: productId,
                quantity: quantity,
                return_empty: returnEmpty
            });
            renderCartSummary(UI.payloadOf(response) || { items: [], total: 0 });
        } finally {
            UI.setButtonLoading(button, false);
        }
    }

    async function buyNow(productId, quantity, returnEmpty, button) {
        var addressId = Number(addressSelect.value || 0);
        if (!addressId) {
            throw new Error('Select a delivery address before using Buy Now.');
        }

        UI.setButtonLoading(button, true, 'Ordering...');

        try {
            var response = await API.post('orders/buy-now', {
                product_id: productId,
                quantity: quantity,
                return_empty: returnEmpty,
                address_id: addressId,
                payment_method: 'COD',
                time_slot: String(timeSlotSelect.value || 'Morning')
            });
            return UI.payloadOf(response);
        } finally {
            UI.setButtonLoading(button, false);
        }
    }

    productGrid.addEventListener('click', async function (event) {
        var actionButton = event.target.closest('button[data-action]');
        if (!actionButton) {
            return;
        }

        var card = actionButton.closest('[data-product-id]');
        var productId = Number(card.getAttribute('data-product-id'));
        var productName = card.querySelector('h2').textContent;
        var quantity = Number(card.querySelector('[data-role="quantity"]').value || 1);
        var returnEmpty = !!card.querySelector('[data-role="return-empty"]').checked;

        if (!productId || quantity < 1) {
            setMessage('danger', 'Please enter a valid quantity.');
            return;
        }

        setMessage('', '');

        try {
            if (actionButton.getAttribute('data-action') === 'order-now') {
                var order = await buyNow(productId, quantity, returnEmpty, actionButton);
                setMessage('success', productName + ' ordered successfully as order #' + order.order_id + '.');
            } else {
                await addToCart(productId, quantity, returnEmpty, actionButton);
                setMessage('success', productName + ' added to cart successfully.');
            }
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    });

    refreshBtn.addEventListener('click', function () {
        loadProducts();
        loadCartSummary();
        loadAddresses();
    });

    loadProducts();
    loadCartSummary();
    loadAddresses();
})();
