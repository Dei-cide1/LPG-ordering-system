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
    var guard = UI.createAsyncGuard();
    var state = {
        status: 'init',
        error: null
    };
    var productMap = {};
    var activeProductId = null;

    if (!productGrid || !productModal) {
        return;
    }

    UI.bindLogout('logoutBtn');
    CustomerShellUI.bindHeaderName();

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function modalNodes() {
        return {
            title: modalTitle,
            media: modalMedia,
            size: modalSize,
            price: modalPrice,
            stock: modalStock,
            description: modalDescription,
            quantity: modalQuantity,
            returnEmpty: modalReturnEmpty
        };
    }

    function rewardsNodes() {
        return {
            ratio: rewardsRatio,
            next: rewardsNext,
            progressBar: rewardsProgressBar,
            completedLabel: rewardsCompletedLabel,
            remainingLabel: rewardsRemainingLabel
        };
    }

    function rebuildProductMap(products) {
        productMap = {};
        products.forEach(function (product) {
            productMap[String(product.id)] = product;
        });
    }

    async function loadProducts() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        CustomerProductsUI.setLoading(loadingState, refreshBtn, productGrid, emptyState, true);
        UI.setRequestState(pageMessage, 'loading', 'Loading products...');

        try {
            var results = await Promise.all([
                CustomerProductsApi.listProducts(),
                CustomerProductsApi.getCartSummary().catch(function () {
                    return { items: [], total: 0 };
                }),
                CustomerProductsApi.getRewardsProgress().catch(function () {
                    return {};
                })
            ]);

            if (!guard.isRunActive(runId)) {
                return;
            }

            var products = results[0];
            rebuildProductMap(products);
            CustomerProductsUI.renderProducts(productGrid, emptyState, products);
            CustomerProductsUI.renderCartSummary(cartCount, cartCountBadge, cartTotal, results[1]);
            CustomerProductsUI.renderRewards(rewardsNodes(), results[2]);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            rebuildProductMap([]);
            CustomerProductsUI.renderProducts(productGrid, emptyState, []);
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadProducts);
        } finally {
            CustomerProductsUI.setLoading(loadingState, refreshBtn, productGrid, emptyState, false);
        }
    }

    async function addToCart(productId, quantity, returnEmpty, button) {
        UI.setButtonLoading(button, true, 'Adding...');

        try {
            var cart = await CustomerProductsApi.addToCart({
                product_id: productId,
                quantity: quantity,
                return_empty: returnEmpty
            });
            CustomerProductsUI.renderCartSummary(cartCount, cartCountBadge, cartTotal, cart);
        } finally {
            UI.setButtonLoading(button, false);
        }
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

        activeProductId = Number(product.id);
        CustomerProductsUI.renderProductModal(modalNodes(), product);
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
            setMessage('danger', AppUI.getErrorMessage(error));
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

        CustomerProductsUI.redirectToCheckout(activeProductId, quantity, returnEmpty);
    });

    refreshBtn.addEventListener('click', function () {
        loadProducts();
    });

    loadProducts();
})();
