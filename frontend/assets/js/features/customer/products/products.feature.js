// --- products.api.js ---
(function (global) {
    'use strict';

    function listProducts(options) {
        return global.API.get('products', options).then(function (response) {
            var payload = global.UI.payloadOf(response);
            var products = Array.isArray(payload.products) ? payload.products : [];
            return products.filter(function (product) {
                return !global.CustomerProductsUI.isRewardOnlyProduct(product);
            });
        });
    }

    function getCartSummary(options) {
        return global.API.get('cart', options).then(function (response) {
            return global.UI.payloadOf(response) || { items: [], total: 0 };
        });
    }

    function getRewardsProgress(options) {
        return global.API.get('customer/rewards/progress', options).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function addToCart(payload, options) {
        return global.API.post('cart', payload, options).then(function (response) {
            return global.UI.payloadOf(response) || { items: [], total: 0 };
        });
    }

    global.CustomerProductsApi = {
        listProducts: listProducts,
        getCartSummary: getCartSummary,
        getRewardsProgress: getRewardsProgress,
        addToCart: addToCart
    };
})(window);


// --- products.ui.js ---
(function (global) {
    'use strict';

    function getDisplayPrice(product) {
        return Number(product.price_with_return || product.price_without_return || 0);
    }

    function getExchangePrice(product) {
        return Number(product.price_with_return || 0);
    }

    function getPurchasePrice(product) {
        return Number(product.price_without_return || 0);
    }

    function isRewardOnlyProduct(product) {
        return Number(product && product.is_reward || 0) === 1;
    }

    /**
     * Parse the numeric kg value from a size string.
     * '11kg' → 11, '11 KG' → 11, '11' → 11, '11.5kg' → 11.5, '' → null
     */
    function parseSizeKg(size) {
        if (!size) return null;
        var match = String(size).match(/^\s*(\d+(?:\.\d+)?)\s*kg?\s*$/i);
        return match ? parseFloat(match[1]) : null;
    }

    /**
     * Map a size string to a category key.
     *   1–5kg    → 'portable'
     *   6–15kg   → 'household'
     *   16–49kg  → 'commercial'
     *   50kg+    → 'industrial'
     *   unknown  → '' (no category)
     */
    function getCategoryForSize(size) {
        var kg = parseSizeKg(size);
        if (kg === null) return '';
        if (kg >= 1  && kg <= 5)  return 'portable';
        if (kg >= 6  && kg <= 15) return 'household';
        if (kg >= 16 && kg <= 49) return 'commercial';
        if (kg >= 50)             return 'industrial';
        return '';
    }

    function filterProducts(products, filters) {
        var search = String(filters && filters.search || '').trim().toLowerCase();
        var category = String(filters && filters.category || '').trim().toLowerCase();
        var stock = String(filters && filters.stock || '').trim().toLowerCase();

        return (Array.isArray(products) ? products : []).filter(function (product) {
            var stockQuantity = Number(product.stock_quantity || 0);
            var haystack = [
                String(product.id || ''),
                String(product.name || ''),
                String(product.size || '')
            ].join(' ').toLowerCase();

            var matchesSearch = !search || haystack.indexOf(search) !== -1;
            var matchesCategory = !category || getCategoryForSize(product.size) === category;
            var matchesStock = !stock || (stock === 'in_stock' ? stockQuantity > 0 : stockQuantity <= 0);

            return matchesSearch && matchesCategory && matchesStock;
        });
    }

    function createProductSkeleton() {
        var col = document.createElement('div');
        col.className = 'col-12 col-md-6 col-xl-4';
        col.innerHTML =
            '<article class="product-card h-100 skeleton-loader">' +
            '<div class="product-card-button h-100 d-block text-start" style="cursor: default; pointer-events: none;">' +
            '<div class="product-media skeleton-line rounded-0" style="background-color: transparent;"></div>' +
            '<div class="product-body">' +
            '<div class="d-flex justify-content-between align-items-start gap-3 mb-2">' +
            '<div class="w-100">' +
            '<div class="skeleton-line mb-2" style="width: 70%; height: 24px;"></div>' +
            '<div class="skeleton-line" style="width: 50%; height: 16px;"></div>' +
            '</div>' +
            '<div class="skeleton-line flex-shrink-0" style="width: 40px; height: 24px; border-radius: 12px;"></div>' +
            '</div>' +
            '<div class="skeleton-line mt-3" style="width: 40%; height: 24px;"></div>' +
            '</div>' +
            '</div>' +
            '</article>';
        return col;
    }

    function setLoading(loadingNode, refreshButton, productGrid, outOfStockHeader, outOfStockGrid, emptyState, isLoading) {
        if (loadingNode) {
            loadingNode.classList.add('d-none');
        }

        if (refreshButton) {
            refreshButton.disabled = !!isLoading;
        }

        if (isLoading) {
            if (outOfStockHeader) outOfStockHeader.classList.add('d-none');
            if (outOfStockGrid) outOfStockGrid.classList.add('d-none');

            if (productGrid) {
                productGrid.innerHTML = '';
                productGrid.classList.remove('d-none');
                for (var i = 0; i < 6; i++) {
                    productGrid.appendChild(createProductSkeleton());
                }
            }

            if (emptyState) {
                emptyState.classList.add('d-none');
            }
        }
    }

    function renderCartSummary(cartCountNode, cartCountBadgeNode, cartTotalNode, cart) {
        var items = cart && Array.isArray(cart.items) ? cart.items : [];
        var total = cart && typeof cart.total !== 'undefined' ? cart.total : 0;
        var itemCount = items.reduce(function (sum, item) {
            return sum + Number(item.quantity || 0);
        }, 0);

        if (cartCountNode) {
            cartCountNode.textContent = itemCount + (itemCount === 1 ? ' item' : ' items');
        }

        if (cartTotalNode) {
            cartTotalNode.textContent = 'Total: ' + global.UI.money(total);
        }

        if (cartCountBadgeNode) {
            cartCountBadgeNode.textContent = String(itemCount);
        }
    }

    function renderRewards(rewardsNodes, progress) {
        var completed = Number(progress && progress.completed_orders || 0);
        var ordersLeft = Number(progress && progress.orders_left || 0);
        var cycleTarget = 5;
        var cycleProgress = completed > 0 && completed % cycleTarget === 0
            ? cycleTarget
            : completed % cycleTarget;
        var progressPercent = Math.min((cycleProgress / cycleTarget) * 100, 100);

        if (rewardsNodes.ratio) {
            rewardsNodes.ratio.textContent = cycleProgress + '/' + cycleTarget;
        }

        if (rewardsNodes.next) {
            rewardsNodes.next.textContent = String(progress && progress.next_reward_at || cycleTarget);
        }

        if (rewardsNodes.progressBar) {
            rewardsNodes.progressBar.style.width = progressPercent + '%';
            if (rewardsNodes.progressBar.parentElement) {
                rewardsNodes.progressBar.parentElement.setAttribute('aria-valuenow', String(cycleProgress));
            }
        }

        if (rewardsNodes.completedLabel) {
            rewardsNodes.completedLabel.textContent = completed + (completed === 1 ? ' completed order' : ' completed orders');
        }

        if (rewardsNodes.remainingLabel) {
            rewardsNodes.remainingLabel.textContent = ordersLeft + (ordersLeft === 1 ? ' left' : ' left');
        }
    }

    function createProductCard(product) {
        var col = document.createElement('div');
        var isOutOfStock = Number(product.stock_quantity || 0) <= 0;
        var imageMarkup = product.image
            ? '<img src="' + product.image + '" alt="' + global.UI.escapeHtml(product.name) + '">'
            : '<span class="product-fallback">LPG</span>';
        var stockBadge = isOutOfStock
            ? '<span class="badge text-bg-danger">Out of Stock</span>'
            : '<span class="badge text-bg-light border">' + Number(product.stock_quantity) + '</span>';

        col.className = 'col-12 col-md-6 col-xl-4';
        col.innerHTML =
            '<article class="product-card h-100' + (isOutOfStock ? ' product-card--out-of-stock' : '') + '" data-product-id="' + product.id + '">' +
            '<button type="button" class="product-card-button h-100" data-action="open-modal">' +
            '<div class="product-media">' + imageMarkup +
            (isOutOfStock ? '<div class="product-oos-overlay"><span class="badge text-bg-danger fs-6">Out of Stock</span></div>' : '') +
            '</div>' +
            '<div class="product-body">' +
            '<div class="d-flex justify-content-between align-items-start gap-3 mb-2">' +
            '<div>' +
            '<h2 class="h5 mb-1">' + global.UI.escapeHtml(product.name) + '</h2>' +
            '<div class="product-size">' + global.UI.escapeHtml(product.size || 'Standard size') + '</div>' +
            '</div>' +
            stockBadge +
            '</div>' +
            '<div class="product-price">' + global.UI.money(getDisplayPrice(product)) + '</div>' +
            '</div>' +
            '</button>' +
            '</article>';

        return col;
    }

    function renderProducts(productGrid, outOfStockHeader, outOfStockGrid, emptyState, products) {
        if (!productGrid || !outOfStockGrid || !emptyState) {
            return;
        }

        productGrid.innerHTML = '';
        outOfStockGrid.innerHTML = '';

        if (!products.length) {
            productGrid.classList.add('d-none');
            if (outOfStockHeader) outOfStockHeader.classList.add('d-none');
            outOfStockGrid.classList.add('d-none');
            emptyState.classList.remove('d-none');
            return;
        }

        emptyState.classList.add('d-none');

        var inStock = [];
        var outOfStock = [];

        products.forEach(function (product) {
            var isOutOfStock = Number(product.stock_quantity || 0) <= 0;
            if (isOutOfStock) {
                outOfStock.push(product);
            } else {
                inStock.push(product);
            }
        });

        if (inStock.length > 0) {
            productGrid.classList.remove('d-none');
            inStock.forEach(function (product) {
                productGrid.appendChild(createProductCard(product));
            });
        } else {
            productGrid.classList.add('d-none');
        }

        if (outOfStock.length > 0) {
            if (outOfStockHeader) outOfStockHeader.classList.remove('d-none');
            outOfStockGrid.classList.remove('d-none');
            outOfStock.forEach(function (product) {
                outOfStockGrid.appendChild(createProductCard(product));
            });
        } else {
            if (outOfStockHeader) outOfStockHeader.classList.add('d-none');
            outOfStockGrid.classList.add('d-none');
        }
    }

    function renderProductModal(modalNodes, product) {
        if (!product) {
            return;
        }

        var isOutOfStock = Number(product.stock_quantity || 0) <= 0;

        modalNodes.title.textContent = product.name || 'Product';
        modalNodes.size.textContent = product.size || 'Standard size';
        modalNodes.price.innerHTML =
            '<div class="product-price-stack">' +
            '<div class="product-price-row product-price-row--highlight">' +
            '<div><span class="d-block small text-secondary fw-semibold" style="font-size:0.72rem;letter-spacing:0.03em;">EXCHANGE</span><span class="fw-semibold small">With empty tank</span></div>' +
            '<strong class="fs-5">' + global.UI.money(getExchangePrice(product)) + '</strong>' +
            '</div>' +
            '<div class="product-price-row">' +
            '<div><span class="d-block small text-secondary fw-semibold" style="font-size:0.72rem;letter-spacing:0.03em;">PURCHASE</span><span class="fw-semibold small">Without empty tank</span></div>' +
            '<strong class="fs-5">' + global.UI.money(getPurchasePrice(product)) + '</strong>' +
            '</div>' +
            '</div>';

        if (isOutOfStock) {
            modalNodes.stock.textContent = 'Out of Stock';
            modalNodes.stock.className = 'badge text-bg-danger';
        } else {
            modalNodes.stock.textContent = Number(product.stock_quantity) + ' in stock';
            modalNodes.stock.className = 'badge text-bg-light border';
        }

        modalNodes.description.textContent = product.description || 'No product description available.';
        modalNodes.quantity.value = '1';
        modalNodes.quantity.max = String(product.stock_quantity || 1);
        modalNodes.quantity.disabled = isOutOfStock;
        modalNodes.returnEmpty.checked = false;
        modalNodes.returnEmpty.disabled = isOutOfStock;
        modalNodes.media.innerHTML = product.image
            ? '<img src="' + product.image + '" alt="' + global.UI.escapeHtml(product.name) + '">'
            : '<span class="product-fallback">LPG</span>';

        if (modalNodes.addToCartBtn) {
            modalNodes.addToCartBtn.disabled = isOutOfStock;
        }
        if (modalNodes.buyNowBtn) {
            modalNodes.buyNowBtn.disabled = isOutOfStock;
        }
    }

    function purchaseTypeFromReturnEmpty(returnEmpty) {
        return returnEmpty ? 'EXCHANGE' : 'PURCHASE';
    }

    function redirectToCheckout(productId, quantity, returnEmpty) {
        var params = new URLSearchParams({
            product_id: String(productId),
            quantity: String(quantity),
            purchase_type: purchaseTypeFromReturnEmpty(returnEmpty)
        });

        window.location.href = '/pages/customer/checkout.html?' + params.toString();
    }

    global.CustomerProductsUI = {
        getDisplayPrice: getDisplayPrice,
        isRewardOnlyProduct: isRewardOnlyProduct,
        filterProducts: filterProducts,
        setLoading: setLoading,
        renderCartSummary: renderCartSummary,
        renderRewards: renderRewards,
        renderProducts: renderProducts,
        renderProductModal: renderProductModal,
        getPurchaseTypeFromReturnEmpty: purchaseTypeFromReturnEmpty,
        redirectToCheckout: redirectToCheckout,
        getCategoryForSize: getCategoryForSize
    };
})(window);


// --- products.page.js ---
(async function () {
    'use strict';

    if (document.body.getAttribute('data-page') !== 'customer-products') {
        return;
    }

    var Auth = window.Auth;
    if (!Auth || !await Auth.requireAuth(['customer'])) {
        return;
    }

    var pageMessage = document.getElementById('pageMessage');
    var loadingState = document.getElementById('loadingState');
    var emptyState = document.getElementById('emptyState');
    var productGrid = document.getElementById('productGrid');
    var outOfStockHeader = document.getElementById('outOfStockHeader');
    var outOfStockGrid = document.getElementById('outOfStockGrid');
    var refreshBtn = document.getElementById('refreshBtn');
    var customerRefreshProductsBtn = document.getElementById('customerRefreshProductsBtn');

    // Header Search Setup
    var headerControls = UI.setupHeaderSearch({
        placeholder: 'Search for products...',
        searchId: 'customerProductSearchInput',
        filterTarget: '#customerProductsFilterModal'
    });

    var customerProductSearchInput = headerControls ? headerControls.searchInput : null;
    var customerProductCategoryFilter = document.getElementById('customerProductCategoryFilter');
    var customerProductStockFilter = document.getElementById('customerProductStockFilter');
    var categoryFilterBar = document.getElementById('categoryFilterBar');
    var resetCustomerProductsFilterBtn = document.getElementById('resetCustomerProductsFilterBtn');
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
    var pageRequestController = new AbortController();
    var state = {
        status: 'init',
        error: null,
        products: [],
        filters: {
            search: '',
            category: '',
            stock: ''
        }
    };
    var PRODUCTS_POLL_INTERVAL_MS = 15000;
    var productMap = {};
    var activeProductId = null;
    var pollingHandle = null;

    if (!productGrid || !outOfStockGrid || !productModal) {
        return;
    }

    UI.bindLogout('logoutBtn');
    CustomerShellUI.bindHeaderName();

    // Hide the rewards panel if the admin has disabled the reward feature.
    // CustomerShellUI.getCustomerSettings() is cached after the first call.
    var rewardEnabled = true; // optimistic default
    var rewardsPanel = document.querySelector('.rewards-panel');
    CustomerShellUI.getCustomerSettings().then(function (settings) {
        rewardEnabled = settings.reward_enabled !== false && settings.reward_enabled !== 0;
        if (!rewardEnabled && rewardsPanel) {
            rewardsPanel.style.display = 'none';
        }
    }).catch(function () { /* fail open */ });

    function requestOptions() {
        return { signal: pageRequestController.signal };
    }

    function startPolling() {
        if (pollingHandle !== null) {
            return;
        }

        pollingHandle = globalThis.setInterval(function () {
            if (document.hidden) {
                return;
            }

            loadProducts(true);
        }, PRODUCTS_POLL_INTERVAL_MS);
    }

    function stopPolling() {
        if (pollingHandle === null) {
            return;
        }

        globalThis.clearInterval(pollingHandle);
        pollingHandle = null;
    }

    function cleanupPage() {
        stopPolling();
        guard.startRun();
        pageRequestController.abort();
    }

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function syncFilterControls() {
        if (customerProductSearchInput) {
            customerProductSearchInput.value = state.filters.search;
        }
        if (customerProductCategoryFilter) {
            customerProductCategoryFilter.value = state.filters.category;
        }
        if (customerProductStockFilter) {
            customerProductStockFilter.value = state.filters.stock;
        }
        
        if (categoryFilterBar) {
            var btns = categoryFilterBar.querySelectorAll('.category-btn');
            for (var i = 0; i < btns.length; i++) {
                var btnCat = String(btns[i].getAttribute('data-category') || '');
                if (btnCat === state.filters.category) {
                    btns[i].classList.add('active');
                } else {
                    btns[i].classList.remove('active');
                }
            }
        }
    }

    function renderVisibleProducts() {
        var visibleProducts = CustomerProductsUI.filterProducts(state.products, state.filters);
        CustomerProductsUI.renderProducts(productGrid, outOfStockHeader, outOfStockGrid, emptyState, visibleProducts);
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
            returnEmpty: modalReturnEmpty,
            addToCartBtn: modalAddToCartBtn,
            buyNowBtn: modalBuyNowBtn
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

    async function loadProducts(isSilent) {
        var runId = guard.startRun();

        if (!isSilent) {
            state.status = 'loading';
            state.error = null;
            CustomerProductsUI.setLoading(loadingState, refreshBtn, productGrid, outOfStockHeader, outOfStockGrid, emptyState, true);
            UI.setAlert(pageMessage, '', '');
        }

        try {
            var results = await Promise.all([
                CustomerProductsApi.listProducts(requestOptions()),
                CustomerProductsApi.getCartSummary(requestOptions()).catch(function (error) {
                    if (API.isAbortError(error)) {
                        throw error;
                    }
                    return { items: [], total: 0 };
                }),
                CustomerProductsApi.getRewardsProgress(requestOptions()).catch(function (error) {
                    if (API.isAbortError(error)) {
                        throw error;
                    }
                    return {};
                })
            ]);

            if (!guard.isRunActive(runId)) {
                return;
            }

            var products = results[0];
            state.products = products.slice();
            rebuildProductMap(products);
            if (!isSilent) {
                syncFilterControls();
            }
            renderVisibleProducts();
            CustomerProductsUI.renderCartSummary(cartCount, cartCountBadge, cartTotal, results[1]);
            if (rewardEnabled) {
                CustomerProductsUI.renderRewards(rewardsNodes(), results[2]);
            }
            state.status = 'success';

            if (!isSilent) {
                UI.setRequestState(pageMessage, 'success');
            }
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            if (API.isAbortError(error)) {
                return;
            }

            if (!isSilent) {
                state.status = 'error';
                state.error = error;
                state.products = [];
                rebuildProductMap([]);
                CustomerProductsUI.renderProducts(productGrid, outOfStockHeader, outOfStockGrid, emptyState, []);
                UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () { loadProducts(false); });
            }
        } finally {
            if (!isSilent) {
                CustomerProductsUI.setLoading(loadingState, refreshBtn, productGrid, outOfStockHeader, outOfStockGrid, emptyState, false);
            }
        }
    }

    async function addToCart(productId, quantity, returnEmpty, button) {
        UI.setButtonLoading(button, true, 'Adding...');

        try {
            var cart = await CustomerProductsApi.addToCart({
                product_id: productId,
                quantity: quantity,
                purchase_type: CustomerProductsUI.getPurchaseTypeFromReturnEmpty(returnEmpty)
            }, requestOptions());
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

        if (quantity > Number(product.stock_quantity || 0)) {
            setMessage('danger', 'Cannot order more than available stock.');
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

        if (quantity > Number(product.stock_quantity || 0)) {
            setMessage('danger', 'Cannot order more than available stock.');
            return;
        }

        CustomerProductsUI.redirectToCheckout(activeProductId, quantity, returnEmpty);
    });

    refreshBtn.addEventListener('click', function () {
        loadProducts();
    });

    if (customerRefreshProductsBtn) {
        customerRefreshProductsBtn.addEventListener('click', async function () {
            UI.setButtonLoading(customerRefreshProductsBtn, true, 'Refreshing...');
            try {
                await loadProducts();
            } finally {
                UI.setButtonLoading(customerRefreshProductsBtn, false);
            }
        });
    }

    if (customerProductSearchInput) {
        customerProductSearchInput.addEventListener('input', function () {
            state.filters.search = String(customerProductSearchInput.value || '').trim();
            renderVisibleProducts();
        });
    }

    if (customerProductCategoryFilter) {
        customerProductCategoryFilter.addEventListener('change', function () {
            state.filters.category = customerProductCategoryFilter.value || '';
            syncFilterControls();
            renderVisibleProducts();
        });
    }
    
    if (categoryFilterBar) {
        categoryFilterBar.addEventListener('click', function (e) {
            var btn = e.target.closest('.category-btn');
            if (!btn) return;
            state.filters.category = String(btn.getAttribute('data-category') || '');
            syncFilterControls();
            renderVisibleProducts();
        });
    }

    if (customerProductStockFilter) {
        customerProductStockFilter.addEventListener('change', function () {
            state.filters.stock = customerProductStockFilter.value || '';
            renderVisibleProducts();
        });
    }

    if (resetCustomerProductsFilterBtn) {
        resetCustomerProductsFilterBtn.addEventListener('click', function () {
            state.filters = {
                search: state.filters.search,
                category: '',
                stock: ''
            };
            syncFilterControls();
            renderVisibleProducts();
        });
    }

    loadProducts(false).then(function () {
        startPolling();
    });

    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
