(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var loadingState = document.getElementById('loadingState');
    var emptyState = document.getElementById('emptyState');
    var productGrid = document.getElementById('productGrid');
    var refreshBtn = document.getElementById('refreshBtn');
    var cartCount = document.getElementById('cartCount');
    var cartCountBadge = document.getElementById('cartCountBadge');
    var cartTotal = document.getElementById('cartTotal');
    var logoutBtn = document.getElementById('logoutBtn');
    var rewardsRatio = document.getElementById('rewardsRatio');
    var rewardsNext = document.getElementById('rewardsNext');
    var rewardsProgressBar = document.getElementById('rewardsProgressBar');
    var rewardsCompletedLabel = document.getElementById('rewardsCompletedLabel');
    var rewardsRemainingLabel = document.getElementById('rewardsRemainingLabel');
    var productModalElement = document.getElementById('productModal');
    var modalTitle = document.getElementById('productModalTitle');
    var modalMedia = document.getElementById('productModalMedia');
    var modalSize = document.getElementById('productModalSize');
    var modalPrice = document.getElementById('productModalPrice');
    var modalStock = document.getElementById('productModalStock');
    var modalDescription = document.getElementById('productModalDescription');
    var modalQuantity = document.getElementById('modalQuantity');
    var modalReturnEmpty = document.getElementById('modalReturnEmpty');
    var modalAddToCartBtn = document.getElementById('modalAddToCartBtn');
    var modalBuyNowBtn = document.getElementById('modalBuyNowBtn');
    var productModal = productModalElement ? new bootstrap.Modal(productModalElement) : null;
    var productMap = {};
    var activeProductId = null;

    if (!productGrid || !productModal) {
        return;
    }

    UI.bindLogout('logoutBtn');
    UI.bindCustomerHeader();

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

    function getDisplayPrice(product) {
        return Number(product.price_with_return || product.price_without_return || 0);
    }

    function renderCartSummary(cart) {
        var items = cart && Array.isArray(cart.items) ? cart.items : [];
        var total = cart && typeof cart.total !== 'undefined' ? cart.total : 0;
        var itemCount = items.reduce(function (sum, item) {
            return sum + Number(item.quantity || 0);
        }, 0);

        cartCount.textContent = itemCount + (itemCount === 1 ? ' item' : ' items');
        cartTotal.textContent = 'Total: ' + UI.money(total);
        if (cartCountBadge) {
            cartCountBadge.textContent = String(itemCount);
        }
    }

    function renderRewards(progress) {
        var completed = Number(progress && progress.completed_orders || 0);
        var ordersLeft = Number(progress && progress.orders_left || 0);
        var cycleTarget = 5;
        var cycleProgress = completed > 0 && completed % cycleTarget === 0
            ? cycleTarget
            : completed % cycleTarget;
        var progressPercent = Math.min((cycleProgress / cycleTarget) * 100, 100);

        rewardsRatio.textContent = cycleProgress + '/' + cycleTarget;
        rewardsNext.textContent = String(progress && progress.next_reward_at || cycleTarget);
        rewardsProgressBar.style.width = progressPercent + '%';
        rewardsProgressBar.parentElement.setAttribute('aria-valuenow', String(cycleProgress));
        rewardsCompletedLabel.textContent = completed + (completed === 1 ? ' completed order' : ' completed orders');
        rewardsRemainingLabel.textContent = ordersLeft + (ordersLeft === 1 ? ' left' : ' left');
    }

    function createProductCard(product) {
        var col = document.createElement('div');
        col.className = 'col-12 col-md-6 col-xl-4';

        var imageMarkup = product.image
            ? '<img src="' + product.image + '" alt="' + UI.escapeHtml(product.name) + '">'
            : '<span class="product-fallback">LPG</span>';

        col.innerHTML =
            '<article class="product-card h-100" data-product-id="' + product.id + '">' +
                '<button type="button" class="product-card-button h-100" data-action="open-modal">' +
                    '<div class="product-media">' + imageMarkup + '</div>' +
                    '<div class="product-body">' +
                        '<div class="d-flex justify-content-between align-items-start gap-3 mb-2">' +
                            '<div>' +
                                '<h2 class="h5 mb-1">' + UI.escapeHtml(product.name) + '</h2>' +
                                '<div class="product-size">' + UI.escapeHtml(product.size || 'Standard size') + '</div>' +
                            '</div>' +
                            '<span class="badge text-bg-light border">' + Number(product.stock_quantity || 0) + '</span>' +
                        '</div>' +
                        '<div class="product-price">' + UI.money(getDisplayPrice(product)) + '</div>' +
                    '</div>' +
                '</button>' +
            '</article>';

        return col;
    }

    function renderProducts(products) {
        productGrid.innerHTML = '';
        productMap = {};

        if (!products.length) {
            productGrid.classList.add('d-none');
            emptyState.classList.remove('d-none');
            return;
        }

        emptyState.classList.add('d-none');
        productGrid.classList.remove('d-none');

        products.forEach(function (product) {
            productMap[String(product.id)] = product;
            productGrid.appendChild(createProductCard(product));
        });
    }

    function populateModal(product) {
        activeProductId = Number(product.id);
        modalTitle.textContent = product.name || 'Product';
        modalSize.textContent = product.size || 'Standard size';
        modalPrice.textContent = UI.money(getDisplayPrice(product));
        modalStock.textContent = Number(product.stock_quantity || 0) + ' in stock';
        modalDescription.textContent = product.description || 'No product description available.';
        modalQuantity.value = '1';
        modalReturnEmpty.checked = false;
        modalMedia.innerHTML = product.image
            ? '<img src="' + product.image + '" alt="' + UI.escapeHtml(product.name) + '">'
            : '<span class="product-fallback">LPG</span>';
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

    async function loadRewardsProgress() {
        try {
            var response = await API.get('customer/rewards/progress');
            renderRewards(UI.payloadOf(response) || {});
        } catch (error) {
            renderRewards({});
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

    function redirectToCheckout(productId, quantity, returnEmpty) {
        var params = new URLSearchParams({
            product_id: String(productId),
            quantity: String(quantity),
            return_empty: returnEmpty ? 'true' : 'false'
        });

        window.location.href = '/frontend/pages/customer/checkout.html?' + params.toString();
    }

    productGrid.addEventListener('click', function (event) {
        var actionButton = event.target.closest('[data-action="open-modal"]');
        if (!actionButton) {
            return;
        }

        var card = actionButton.closest('[data-product-id]');
        var product = productMap[String(card.getAttribute('data-product-id'))];
        if (!product) {
            return;
        }

        populateModal(product);
        productModal.show();
    });

    modalAddToCartBtn.addEventListener('click', async function () {
        var product = productMap[String(activeProductId)];
        var quantity = Number(modalQuantity.value || 1);
        var returnEmpty = !!modalReturnEmpty.checked;

        if (!product || quantity < 1) {
            setMessage('danger', 'Please enter a valid quantity.');
            return;
        }

        setMessage('', '');

        try {
            await addToCart(activeProductId, quantity, returnEmpty, modalAddToCartBtn);
            productModal.hide();
            setMessage('success', (product.name || 'Product') + ' added to cart successfully.');
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    });

    modalBuyNowBtn.addEventListener('click', function () {
        var product = productMap[String(activeProductId)];
        var quantity = Number(modalQuantity.value || 1);
        var returnEmpty = !!modalReturnEmpty.checked;

        if (!product || quantity < 1) {
            setMessage('danger', 'Please enter a valid quantity.');
            return;
        }

        redirectToCheckout(activeProductId, quantity, returnEmpty);
    });

    refreshBtn.addEventListener('click', function () {
        loadProducts();
        loadCartSummary();
        loadRewardsProgress();
    });

    loadProducts();
    loadCartSummary();
    loadRewardsProgress();
})();
