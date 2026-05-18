// --- products.api.js ---
(function (global) {
    'use strict';

    function listProducts(options) {
        return global.API.get('admin/products', options).then(function (response) {
            return global.UI.payloadOf(response).products || [];
        });
    }

    function createProduct(payload, options) {
        return global.API.post('admin/products', payload, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateProduct(productId, payload, options) {
        return global.API.put('admin/products/' + productId, payload, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function deleteProduct(productId, options) {
        return global.API.del('admin/products/' + productId, {}, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function uploadImage(productId, file, options) {
        var uploadData = new FormData();
        uploadData.append('image', file);

        return global.API.request('admin/products/' + productId + '/image', {
            method: 'POST',
            body: uploadData,
            signal: options && options.signal
        }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateStock(productId, stockQuantity, options) {
        return global.API.patch('admin/products', {
            action: 'stock',
            product_id: productId,
            stock_quantity: Number(stockQuantity || 0)
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function adjustStock(productId, adjustmentType, amount, options) {
        return global.API.patch('admin/products', {
            action: 'adjust_stock',
            product_id: productId,
            adjustment_type: adjustmentType,
            amount: Number(amount)
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateStatus(productId, status, options) {
        return global.API.patch('admin/products', {
            action: 'status',
            product_id: productId,
            status: status
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function restockCylinders(productId, quantity, options) {
        return global.API.patch('admin/products', {
            action: 'restock',
            product_id: productId,
            quantity: Number(quantity)
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function getMovements(productId, options) {
        return global.API.get('admin/products/' + productId + '/movements', options).then(function (response) {
            return global.UI.payloadOf(response).movements || [];
        });
    }

    global.AdminProductsApi = {
        listProducts: listProducts,
        createProduct: createProduct,
        updateProduct: updateProduct,
        deleteProduct: deleteProduct,
        uploadImage: uploadImage,
        updateStock: updateStock,
        adjustStock: adjustStock,
        updateStatus: updateStatus,
        restockCylinders: restockCylinders,
        getMovements: getMovements
    };
})(window);


// --- products.ui.js ---
(function (global) {
    'use strict';

    function renderContractWarning(node) {
        if (!node) {
            return;
        }

        node.classList.add('d-none');
        node.textContent = '';
    }

    function statusBadge(status) {
        var normalized = String(status || '').toLowerCase();
        var badgeClass = normalized === 'available' ? 'text-bg-success' : 'text-bg-secondary';
        var label = normalized ? normalized.charAt(0).toUpperCase() + normalized.slice(1) : 'Unknown';
        return '<span class="badge rounded-pill ' + badgeClass + '">' + global.UI.escapeHtml(label) + '</span>';
    }

    function filterProducts(products, filters) {
        var search = String(filters && filters.search || '').trim().toLowerCase();
        var status = String(filters && filters.status || '').trim().toLowerCase();
        var type = String(filters && filters.type || '').trim().toLowerCase();
        var stock = String(filters && filters.stock || '').trim().toLowerCase();

        return (Array.isArray(products) ? products : []).filter(function (product) {
            var normalizedStatus = String(product.status || '').toLowerCase();
            var isReward = Number(product.is_reward || 0) === 1;
            var stockQuantity = Number(product.stock_quantity || 0);
            var haystack = [
                String(product.id || ''),
                String(product.name || ''),
                String(product.size || '')
            ].join(' ').toLowerCase();

            var matchesSearch = !search || haystack.indexOf(search) !== -1;
            var matchesStatus = !status || normalizedStatus === status;
            var matchesType = !type || (type === 'reward' ? isReward : !isReward);
            var matchesStock = !stock || (stock === 'in_stock' ? stockQuantity > 0 : stockQuantity <= 0);

            return matchesSearch && matchesStatus && matchesType && matchesStock;
        });
    }

    function renderSummary(node, products) {
        if (!node) {
            return;
        }

        if (!products.length) {
            node.innerHTML = '<strong>0</strong> products in catalog';
            return;
        }

        var availableCount = products.filter(function (product) {
            return String(product.status || '').toLowerCase() === 'available';
        }).length;
        var rewardCount = products.filter(function (product) {
            return Number(product.is_reward || 0) === 1;
        }).length;

        node.innerHTML = '<strong>' + products.length + '</strong> products <span class="text-muted">|</span> <strong>' + availableCount + '</strong> available <span class="text-muted">|</span> <strong>' + rewardCount + '</strong> rewards';
    }

    function renderRow(product) {
        var isReward  = Number(product.is_reward || 0) === 1;
        var emptyQty  = Number(product.empty_stock_quantity || 0);
        var filledQty = Number(product.stock_quantity || 0);

        var imgHtml = product.image
            ? '<img src="' + global.UI.escapeHtml(product.image) + '" alt="' + global.UI.escapeHtml(product.name) + '" style="width:52px;height:52px;object-fit:cover;border-radius:0.75rem;border:1px solid var(--admin-border);">'
            : '<div style="width:52px;height:52px;border-radius:0.75rem;border:1px solid var(--admin-border);background:var(--admin-surface-soft);display:flex;align-items:center;justify-content:center;font-size:0.7rem;color:var(--admin-muted);">No img</div>';

        var priceHtml = isReward
            ? '<div class="col-6 col-md-2"><div class="small text-secondary mb-1">Price</div><div class="fw-semibold">' + global.UI.money(product.price_with_return || 0) + '</div></div>'
            : '<div class="col-6 col-md-2"><div class="small text-secondary mb-1">With Return</div><div class="fw-semibold">' + global.UI.money(product.price_with_return || 0) + '</div><div class="small text-muted">' + global.UI.money(product.price_without_return || 0) + ' w/o</div></div>';

        var stockHtml = isReward
            ? '<div class="col-6 col-md-2"><div class="small text-secondary mb-1">Stock</div><div class="fw-semibold">' + filledQty + '</div></div>'
            : '<div class="col-6 col-md-1"><div class="small text-secondary mb-1">Filled</div><div class="fw-semibold">' + filledQty + '</div></div>' +
              '<div class="col-6 col-md-1"><div class="small text-secondary mb-1">Empties</div>' +
              '<div class="fw-semibold ' + (emptyQty > 0 ? 'text-warning' : 'text-muted') + '">' + emptyQty + '</div></div>';

        var actionsHtml =
            '<button type="button" data-action="edit" class="btn btn-outline-primary btn-sm">Edit</button>' +
            '<button type="button" data-action="restock" class="btn btn-outline-primary btn-sm">Adjust Stock</button>' +
            (!isReward
                ? (emptyQty > 0
                    ? '<button type="button" data-action="cylinder-restock" class="btn btn-outline-warning btn-sm">Restock Empties (' + emptyQty + ')</button>'
                    : '<button type="button" data-action="cylinder-restock" class="btn btn-outline-secondary btn-sm" disabled title="No empty cylinders to restock">Restock Empties</button>')
                : '') +
            (!isReward
                ? '<button type="button" data-action="inventory-log" class="btn btn-outline-secondary btn-sm">View Log</button>'
                : '');

        return '<div class="col-12">' +
            '<article class="admin-surface-card border rounded-3 p-3 h-100 d-flex flex-column gap-2" data-product-id="' + product.id + '">' +
            '<div class="row align-items-center g-2">' +

            '<div class="col-12 col-md-3">' +
            '<div class="d-flex align-items-center gap-3">' +
            imgHtml +
            '<div>' +
            '<h2 class="h6 mb-1 fw-bold">' + global.UI.escapeHtml(product.name) + '</h2>' +
            '<div class="d-flex flex-wrap gap-1">' +
            statusBadge(product.status) +
            (isReward ? '<span class="badge rounded-pill text-bg-warning">Reward</span>' : '') +
            '</div>' +
            '</div>' +
            '</div>' +
            '</div>' +

            '<div class="col-6 col-md-2">' +
            '<div class="small text-secondary mb-1">Size</div>' +
            '<div class="fw-semibold">' + global.UI.escapeHtml(product.size || '\u2014') + '</div>' +
            '<div class="small text-muted">ID #' + global.UI.escapeHtml(product.id) + '</div>' +
            '</div>' +

            priceHtml +
            stockHtml +

            '</div>' +

            '<div class="d-flex flex-wrap gap-2 pt-2 border-top mt-1" style="border-color: var(--admin-border) !important;">' +
            actionsHtml +
            '</div>' +

            '</article>' +
            '</div>';
    }

    function renderProductsList(container, products, summaryNode) {
        if (!container) {
            return;
        }

        renderSummary(summaryNode, products);

        if (!products.length) {
            global.UI.renderEmpty(container, 'No products found', 'Create a product to populate this list.');
            return;
        }

        container.innerHTML = '<div class="row g-3">' + products.map(renderRow).join('') + '</div>';
    }

    function renderEditPreview(node, product) {
        if (!node) {
            return;
        }

        if (!product || !product.image) {
            node.innerHTML = '<div class="product-modal__image product-modal__image--empty">No image uploaded</div>';
            return;
        }

        node.innerHTML = '<img src="' + global.UI.escapeHtml(product.image) + '" alt="' + global.UI.escapeHtml(product.name) + '" class="product-modal__image">';
    }

    function productRowSkeleton() {
        return '<div class="col-12">' +
            '<article class="admin-surface-card border rounded-3 p-3 skeleton-loader">' +
            '<div class="row align-items-center g-2">' +
            '<div class="col-12 col-md-3"><div class="d-flex align-items-center gap-3">' +
            '<div class="skeleton-line" style="width:52px;height:52px;border-radius:0.75rem;flex-shrink:0;"></div>' +
            '<div style="flex:1"><div class="skeleton-line mb-2" style="width:60%;height:18px;"></div><div class="skeleton-line" style="width:40%;height:14px;"></div></div>' +
            '</div></div>' +
            '<div class="col-6 col-md-2"><div class="skeleton-line mb-1" style="width:40%;height:12px;"></div><div class="skeleton-line" style="width:60%;height:16px;"></div></div>' +
            '<div class="col-6 col-md-2"><div class="skeleton-line mb-1" style="width:50%;height:12px;"></div><div class="skeleton-line" style="width:70%;height:16px;"></div></div>' +
            '<div class="col-6 col-md-1"><div class="skeleton-line mb-1" style="width:50%;height:12px;"></div><div class="skeleton-line" style="width:40%;height:16px;"></div></div>' +
            '<div class="col-6 col-md-1"><div class="skeleton-line mb-1" style="width:50%;height:12px;"></div><div class="skeleton-line" style="width:40%;height:16px;"></div></div>' +
            '</div>' +
            '<div class="d-flex gap-2 pt-2 border-top mt-2">' +
            '<div class="skeleton-line" style="width:60px;height:31px;border-radius:6px;"></div>' +
            '<div class="skeleton-line" style="width:90px;height:31px;border-radius:6px;"></div>' +
            '<div class="skeleton-line" style="width:110px;height:31px;border-radius:6px;"></div>' +
            '</div>' +
            '</article>' +
            '</div>';
    }

    global.AdminProductsUI = {
        renderContractWarning: renderContractWarning,
        filterProducts: filterProducts,
        renderProductsList: renderProductsList,
        renderEditPreview: renderEditPreview,
        productRowSkeleton: productRowSkeleton
    };
})(window);


// --- products.page.js ---
(async function () {
    'use strict';

    if (!await Auth.requireAuth(['admin'])) {
        return;
    }

    var pageMessage = document.getElementById('pageMessage');
    var productsList = document.getElementById('productsList');
    var productsSummary = document.getElementById('productsSummary');

    // Header Search Setup
    var headerControls = UI.setupHeaderSearch({
        placeholder: 'Search by name, size, or ID...',
        searchId: 'productSearchInput',
        filterTarget: '#productsFilterModal'
    });

    var productSearchInput = headerControls ? headerControls.searchInput : null;
    var refreshProductsButton = document.getElementById('refreshProductsButton'); var productStatusFilter = document.getElementById('productStatusFilter');
    var productTypeFilter = document.getElementById('productTypeFilter');
    var productStockFilter = document.getElementById('productStockFilter');
    var resetProductsFilterButton = document.getElementById('resetProductsFilterButton');
    var productForm = document.getElementById('productForm');
    var contractWarning = document.getElementById('contractWarning');
    var openCreateProductModalButton = document.getElementById('openCreateProductModal');
    var createProductModalElement = document.getElementById('createProductModal');
    var editProductModalElement = document.getElementById('editProductModal');
    var restockProductModalElement = document.getElementById('restockProductModal');
    var editProductForm = document.getElementById('editProductForm');
    var restockProductForm = document.getElementById('restockProductForm');
    var saveProductButton = document.getElementById('saveProductButton');
    var deleteProductButton = document.getElementById('deleteProductButton');
    var uploadProductImageButton = document.getElementById('uploadProductImageButton');
    var saveRestockButton = document.getElementById('saveRestockButton');
    var restockProductLabel = document.getElementById('restockProductLabel');
    var restockCurrentStock = document.getElementById('restockCurrentStock');
    var restockPreviewValue = document.getElementById('restockPreviewValue');
    var cylinderRestockModalElement = document.getElementById('cylinderRestockModal');
    var cylinderRestockModalTitle  = document.getElementById('cylinderRestockModalTitle');
    var cylinderRestockFilledQty   = document.getElementById('cylinderRestockFilledQty');
    var cylinderRestockEmptyQty    = document.getElementById('cylinderRestockEmptyQty');
    var cylinderRestockAmount      = document.getElementById('cylinderRestockAmount');
    var cylinderRestockAlert       = document.getElementById('cylinderRestockAlert');
    var cylinderRestockConfirmBtn  = document.getElementById('cylinderRestockConfirmBtn');
    var inventoryLogModalElement   = document.getElementById('inventoryLogModal');
    var inventoryLogModalTitle     = document.getElementById('inventoryLogModalTitle');
    var inventoryLogModalSubtitle  = document.getElementById('inventoryLogModalSubtitle');
    var inventoryLogBody           = document.getElementById('inventoryLogBody');
    var inventoryLogSearch         = document.getElementById('inventoryLogSearch');
    var inventoryLogFilter         = document.getElementById('inventoryLogFilter');
    var inventoryLogDateFilter     = document.getElementById('inventoryLogDateFilter');
    var editProductImagePreview = document.getElementById('editProductImagePreview');
    
    var currentInventoryMovements = [];
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var createProductModal = createProductModalElement ? new bootstrap.Modal(createProductModalElement) : null;
    var editProductModal = editProductModalElement ? new bootstrap.Modal(editProductModalElement) : null;
    var restockProductModal = restockProductModalElement ? new bootstrap.Modal(restockProductModalElement) : null;
    var cylinderRestockModal = cylinderRestockModalElement ? new bootstrap.Modal(cylinderRestockModalElement) : null;
    var inventoryLogModal = inventoryLogModalElement ? new bootstrap.Modal(inventoryLogModalElement) : null;
    var createProductPriceFields = document.getElementById('createProductPriceFields');
    var editProductPriceFields = document.getElementById('editProductPriceFields');
    var createProductRewardPriceField = document.getElementById('createProductRewardPriceField');
    var editProductRewardPriceField = document.getElementById('editProductRewardPriceField');
    var createProductSizeField = document.getElementById('createProductSizeField');
    var editProductSizeField = document.getElementById('editProductSizeField');
    var createIsRewardCheckbox = document.getElementById('productIsReward');
    var editIsRewardCheckbox = document.getElementById('editProductIsReward');
    var createRewardPriceInput = document.getElementById('productRewardPrice');
    var editRewardPriceInput = document.getElementById('editProductRewardPrice');
    var productSizeInput = document.getElementById('productSize');
    var editProductSizeInput = document.getElementById('editProductSize');
    var state = {
        status: 'init',
        error: null,
        products: [],
        selectedProductId: null,
        filters: {
            search: '',
            status: '',
            type: '',
            stock: ''
        }
    };
    var PRODUCTS_POLL_INTERVAL_MS = 15000;
    var pollingHandle = null;

    if (!productsList || !productForm || !editProductForm || !restockProductForm) {
        return;
    }

    UI.bindLogout('logoutBtn');
    AdminProductsUI.renderContractWarning(contractWarning);

    /**
     * Switch a product form between standard-LPG mode and reward-item mode.
     *
     * Standard:  Size visible | two-price row visible | single-price row hidden
     * Reward:    Size hidden  | two-price row hidden   | single-price row visible (one price)
     */
    function applyRewardMode(sizeField, stdPriceContainer, rewardPriceContainer, isReward) {
        function show(el, required) {
            if (!el) return;
            el.classList.remove('d-none');
            if (required !== undefined) {
                var inputs = el.querySelectorAll('input[type="number"]');
                Array.prototype.forEach.call(inputs, function (inp) {
                    if (required) { inp.setAttribute('required', ''); }
                    else { inp.removeAttribute('required'); }
                });
            }
        }
        function hide(el) {
            if (!el) return;
            el.classList.add('d-none');
            var inputs = el.querySelectorAll('input[type="number"]');
            Array.prototype.forEach.call(inputs, function (inp) {
                inp.removeAttribute('required');
            });
        }

        if (isReward) {
            hide(sizeField);
            hide(stdPriceContainer);
            show(rewardPriceContainer, false); // single price, not required
        } else {
            show(sizeField);
            show(stdPriceContainer, true);     // two prices, required
            hide(rewardPriceContainer);
            if (rewardPriceContainer) {
                var rInput = rewardPriceContainer.querySelector('input[type="number"]');
                if (rInput) { rInput.value = ''; }
            }
        }
    }

    if (createIsRewardCheckbox) {
        createIsRewardCheckbox.addEventListener('change', function () {
            applyRewardMode(createProductSizeField, createProductPriceFields, createProductRewardPriceField, createIsRewardCheckbox.checked);
        });
    }

    if (editIsRewardCheckbox) {
        editIsRewardCheckbox.addEventListener('change', function () {
            applyRewardMode(editProductSizeField, editProductPriceFields, editProductRewardPriceField, editIsRewardCheckbox.checked);
        });
    }

    function formatSizeInput(event) {
        var input = event.target;
        var value = String(input.value || '').trim();
        if (value && /^\d+(?:\.\d+)?$/.test(value)) {
            input.value = value + 'kg';
        } else if (value && /^\d+(?:\.\d+)?\s+kg$/i.test(value)) {
            input.value = value.replace(/\s+kg$/i, 'kg');
        } else if (value && /^\d+(?:\.\d+)?kg$/i.test(value)) {
            input.value = value.toLowerCase();
        }
    }

    if (productSizeInput) {
        productSizeInput.addEventListener('blur', formatSizeInput);
    }

    if (editProductSizeInput) {
        editProductSizeInput.addEventListener('blur', formatSizeInput);
    }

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
        if (productSearchInput) {
            productSearchInput.value = state.filters.search;
        }
        if (productStatusFilter) {
            productStatusFilter.value = state.filters.status;
        }
        if (productTypeFilter) {
            productTypeFilter.value = state.filters.type;
        }
        if (productStockFilter) {
            productStockFilter.value = state.filters.stock;
        }
    }

    function renderProducts() {
        var visibleProducts = AdminProductsUI.filterProducts(state.products, state.filters);
        AdminProductsUI.renderProductsList(productsList, visibleProducts, productsSummary);
    }

    function getProductById(productId) {
        return state.products.find(function (product) {
            return Number(product.id) === Number(productId);
        }) || null;
    }

    function fillEditProductForm(product) {
        if (!product) {
            return;
        }

        editProductForm.elements.product_id.value = product.id;
        editProductForm.elements.name.value = product.name || '';
        editProductForm.elements.description.value = product.description || '';
        editProductForm.elements.size.value = product.size || '';
        editProductForm.elements.price_with_return.value = product.price_with_return || 0;
        editProductForm.elements.price_without_return.value = product.price_without_return || 0;
        editProductForm.elements.status.value = product.status || 'available';
        editProductForm.elements.is_reward.checked = Number(product.is_reward || 0) === 1;
        editProductForm.elements.image_file.value = '';
        AdminProductsUI.renderEditPreview(editProductImagePreview, product);
        // Populate reward price input with the stored price_with_return value
        if (editRewardPriceInput) {
            editRewardPriceInput.value = product.price_with_return || 0;
        }
        applyRewardMode(editProductSizeField, editProductPriceFields, editProductRewardPriceField, editProductForm.elements.is_reward.checked);
    }

    function computeRestockPreview() {
        var currentStock = Number(restockCurrentStock ? restockCurrentStock.value : 0);
        var amountInput = restockProductForm ? restockProductForm.elements.amount : null;
        var amount = Number(amountInput && amountInput.value ? amountInput.value : 0);
        var adjustmentTypeInput = restockProductForm ? restockProductForm.elements.adjustment_type : null;
        var adjustmentType = adjustmentTypeInput ? String(adjustmentTypeInput.value || 'add') : 'add';
        var isAdd = adjustmentType === 'add';
        var preview = isAdd ? currentStock + amount : Math.max(0, currentStock - amount);
        var isValid = amount > 0 && Number.isInteger(amount);

        if (restockPreviewValue) {
            if (!isValid) {
                restockPreviewValue.textContent = '—';
                restockPreviewValue.className = 'fs-5 fw-bold text-secondary';
            } else {
                restockPreviewValue.textContent = String(preview);
                restockPreviewValue.className = 'fs-5 fw-bold ' + (isAdd ? 'text-success' : 'text-danger');
            }
        }

        if (saveRestockButton && !saveRestockButton.dataset.isLoading) {
            var addSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 16 16" class="me-1"><path d="M8 4a.5.5 0 0 1 .5.5v3h3a.5.5 0 0 1 0 1h-3v3a.5.5 0 0 1-1 0v-3h-3a.5.5 0 0 1 0-1h3v-3A.5.5 0 0 1 8 4z"/></svg>';
            var deductSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 16 16" class="me-1"><path d="M4 8a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 0 1h-7A.5.5 0 0 1 4 8z"/></svg>';
            saveRestockButton.innerHTML = (isAdd ? addSvg + 'Add Stock' : deductSvg + 'Deduct Stock');
            saveRestockButton.className = 'btn ' + (isAdd ? 'btn-success' : 'btn-danger');
        }
    }

    function fillRestockForm(product) {
        if (!product) {
            return;
        }

        restockProductForm.elements.product_id.value = product.id;
        if (restockCurrentStock) {
            restockCurrentStock.value = product.stock_quantity || 0;
        }
        if (restockProductForm.elements.amount) {
            restockProductForm.elements.amount.value = '';
        }
        if (restockProductForm.elements.adjustment_type) {
            restockProductForm.elements.adjustment_type.value = 'add';
        }
        if (restockProductLabel) {
            restockProductLabel.textContent = 'Adjusting stock for ' + product.name + '. Current: ' + (product.stock_quantity || 0) + ' units.';
        }
        computeRestockPreview();
    }

    function openEditModal(productId) {
        var product = getProductById(productId);
        if (!product || !editProductModal) {
            return;
        }

        state.selectedProductId = Number(product.id);
        fillEditProductForm(product);
        editProductModal.show();
    }

    function openRestockModal(productId) {
        var product = getProductById(productId);
        if (!product || !restockProductModal) {
            return;
        }

        state.selectedProductId = Number(product.id);
        // Reset to Add mode before filling
        if (restockProductForm && restockProductForm.elements.adjustment_type) {
            restockProductForm.elements.adjustment_type.value = 'add';
        }
        fillRestockForm(product);
        restockProductModal.show();
    }

    function openCylinderRestockModal(productId) {
        var product = getProductById(productId);
        if (!product || !cylinderRestockModal) {
            return;
        }

        state.selectedProductId = Number(product.id);

        if (cylinderRestockModalTitle) {
            cylinderRestockModalTitle.textContent = 'Restock — ' + product.name;
        }
        if (cylinderRestockFilledQty) {
            cylinderRestockFilledQty.textContent = Number(product.stock_quantity || 0);
        }
        if (cylinderRestockEmptyQty) {
            cylinderRestockEmptyQty.textContent = Number(product.empty_stock_quantity || 0);
        }
        if (cylinderRestockAmount) {
            cylinderRestockAmount.value = '';
            cylinderRestockAmount.max = Number(product.empty_stock_quantity || 0);
        }
        if (cylinderRestockAlert) {
            cylinderRestockAlert.className = 'alert d-none';
            cylinderRestockAlert.textContent = '';
        }
        cylinderRestockModal.show();
    }

    // Movement type → { label, badge class }
    var MOVEMENT_TYPE_META = {
        RETURN_EMPTY:        { label: 'Return Empty',      cls: 'text-bg-warning' },
        RESTOCK_REFILL:      { label: 'Restock Refill',    cls: 'text-bg-success' },
        SALE_FILLED:         { label: 'Sale',              cls: 'text-bg-primary' },
        MANUAL_ADJUSTMENT:   { label: 'Adjustment',        cls: 'text-bg-secondary' },
        DAMAGED:             { label: 'Damaged',           cls: 'text-bg-danger' },
        SUPPLIER_PURCHASE:   { label: 'Supplier Purchase', cls: 'text-bg-info' }
    };

    function movementTypeBadge(type) {
        var meta = MOVEMENT_TYPE_META[type] || { label: type, cls: 'text-bg-secondary' };
        return '<span class="badge rounded-pill ' + meta.cls + '">' + meta.label + '</span>';
    }

    function renderMovementsTable(movements) {
        if (!movements || movements.length === 0) {
            return '<div class="text-center text-secondary py-5">No inventory movements recorded yet for this product.</div>';
        }

        var rows = movements.map(function (m) {
            var refText = m.reference_id
                ? '<span class="text-muted small">' + UI.escapeHtml(m.reference_type || '') + ' #' + m.reference_id + '</span>'
                : '<span class="text-muted small">—</span>';
            var actor = m.created_by_name
                ? UI.escapeHtml(m.created_by_name)
                : '<span class="text-muted">System</span>';
            var date = m.created_at
                ? new Date(m.created_at).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })
                : '—';
            return '<tr>' +
                '<td>' + movementTypeBadge(m.movement_type) + '</td>' +
                '<td class="fw-semibold">' + Number(m.quantity) + '</td>' +
                '<td>' + refText + '</td>' +
                '<td>' + actor + '</td>' +
                '<td class="text-muted small">' + date + '</td>' +
                '</tr>';
        }).join('');

        return '<div class="table-responsive">' +
            '<table class="table table-sm table-hover align-middle mb-0">' +
            '<thead class="table-light">' +
            '<tr>' +
            '<th>Type</th><th>Qty</th><th>Reference</th><th>By</th><th>Date</th>' +
            '</tr>' +
            '</thead>' +
            '<tbody>' + rows + '</tbody>' +
            '</table>' +
            '</div>';
    }

    async function openInventoryLogModal(productId) {
        var product = getProductById(productId);
        if (!product || !inventoryLogModal) {
            return;
        }

        if (inventoryLogModalTitle) {
            inventoryLogModalTitle.textContent = 'Inventory Log — ' + product.name;
        }
        if (inventoryLogModalSubtitle) {
            inventoryLogModalSubtitle.textContent =
                'Filled: ' + Number(product.stock_quantity || 0) +
                ' · Empties: ' + Number(product.empty_stock_quantity || 0);
        }
        if (inventoryLogBody) {
            inventoryLogBody.innerHTML = '<div class="text-center text-secondary py-5">Loading movements…</div>';
        }

        inventoryLogModal.show();

        try {
            var movements = await AdminProductsApi.getMovements(productId, requestOptions());
            currentInventoryMovements = movements;
            if (inventoryLogSearch) inventoryLogSearch.value = '';
            if (inventoryLogFilter) inventoryLogFilter.value = '';
            if (inventoryLogDateFilter) inventoryLogDateFilter.value = '';
            renderFilteredMovements();
        } catch (err) {
            if (!API.isAbortError(err) && inventoryLogBody) {
                inventoryLogBody.innerHTML =
                    '<div class="alert alert-danger m-3">' +
                    UI.escapeHtml(AppUI.getErrorMessage(err)) +
                    '</div>';
            }
        }
    }

    function renderFilteredMovements() {
        if (!inventoryLogBody) return;
        
        var searchQuery = inventoryLogSearch ? inventoryLogSearch.value.toLowerCase() : '';
        var filterValue = inventoryLogFilter ? inventoryLogFilter.value : '';
        var dateFilter = inventoryLogDateFilter ? inventoryLogDateFilter.value : '';
        
        var filtered = currentInventoryMovements.filter(function (movement) {
            if (filterValue && movement.movement_type !== filterValue) {
                return false;
            }
            if (dateFilter) {
                if (!movement.created_at || movement.created_at.indexOf(dateFilter) !== 0) {
                    return false;
                }
            }
            if (searchQuery) {
                var notes = (movement.notes || '').toLowerCase();
                var ref = (movement.reference_type || '').toLowerCase();
                var by = (movement.created_by_name || '').toLowerCase();
                if (notes.indexOf(searchQuery) === -1 && ref.indexOf(searchQuery) === -1 && by.indexOf(searchQuery) === -1) {
                    return false;
                }
            }
            return true;
        });
        
        inventoryLogBody.innerHTML = renderMovementsTable(filtered);
    }

    async function loadProducts(isSilent) {
        var runId = guard.startRun();
        
        if (!isSilent) {
            state.status = 'loading';
            state.error = null;
            UI.setAlert(pageMessage, '', '');
            if (productsSummary) { productsSummary.textContent = ''; }
            if (productsList) {
                productsList.innerHTML = '<div class="row g-3">' +
                    AdminProductsUI.productRowSkeleton() +
                    AdminProductsUI.productRowSkeleton() +
                    AdminProductsUI.productRowSkeleton() +
                    '</div>';
            }
        }

        try {
            var products = await AdminProductsApi.listProducts(requestOptions());
            if (!guard.isRunActive(runId)) {
                return;
            }
            state.products = products.slice();
            if (!isSilent) {
                syncFilterControls();
            }
            renderProducts();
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
                if (productsSummary) {
                    productsSummary.textContent = 'Unable to load products';
                }
                UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function() { loadProducts(false); });
            }
        }
    }

    if (openCreateProductModalButton && createProductModal) {
        openCreateProductModalButton.addEventListener('click', function () {
            productForm.reset();
            productForm.elements.stock_quantity.value = 0;
            productForm.elements.status.value = 'available';
            productForm.elements.is_reward.checked = false;
            applyRewardMode(createProductSizeField, createProductPriceFields, createProductRewardPriceField, false);
            createProductModal.show();
        });
    }

    if (productSearchInput) {
        productSearchInput.addEventListener('input', function () {
            state.filters.search = String(productSearchInput.value || '').trim();
            renderProducts();
        });
    }

    if (productStatusFilter) {
        productStatusFilter.addEventListener('change', function () {
            state.filters.status = productStatusFilter.value || '';
            renderProducts();
        });
    }

    if (productTypeFilter) {
        productTypeFilter.addEventListener('change', function () {
            state.filters.type = productTypeFilter.value || '';
            renderProducts();
        });
    }

    if (productStockFilter) {
        productStockFilter.addEventListener('change', function () {
            state.filters.stock = productStockFilter.value || '';
            renderProducts();
        });
    }

    if (resetProductsFilterButton) {
        resetProductsFilterButton.addEventListener('click', function () {
            state.filters = {
                search: state.filters.search,
                status: '',
                type: '',
                stock: ''
            };
            syncFilterControls();
            renderProducts();
        });
    }

    if (refreshProductsButton) {
        refreshProductsButton.addEventListener('click', async function () {
            UI.setButtonLoading(refreshProductsButton, true, 'Refreshing...');
            try {
                await loadProducts();
            } finally {
                UI.setButtonLoading(refreshProductsButton, false);
            }
        });
    }

    productForm.addEventListener('submit', async function (event) {
        event.preventDefault();

        var formData = new FormData(productForm);
        var submitButton = productForm.querySelector('button[type="submit"]');
        var imageFile = productForm.elements.image_file.files[0] || null;
        UI.setButtonLoading(submitButton, true, 'Creating...');
        setMessage('', '');

        try {
            var isReward = formData.get('is_reward') === 'on';
            var rewardPrice = Number(createRewardPriceInput ? createRewardPriceInput.value || 0 : 0);
            var result = await AdminProductsApi.createProduct({
                name: formData.get('name'),
                description: formData.get('description'),
                size: isReward ? '' : (formData.get('size') || ''),
                price_with_return: isReward ? rewardPrice : Number(formData.get('price_with_return') || 0),
                price_without_return: isReward ? rewardPrice : Number(formData.get('price_without_return') || 0),
                stock_quantity: Number(formData.get('stock_quantity') || 0),
                image: '',
                status: formData.get('status'),
                is_reward: isReward
            }, requestOptions());

            if (imageFile && result && result.product && result.product.id) {
                try {
                    await AdminProductsApi.uploadImage(result.product.id, imageFile, requestOptions());
                } catch (uploadError) {
                    if (!API.isAbortError(uploadError)) {
                        setMessage('warning', 'Product created but image upload failed. You can upload it from the Edit modal.');
                    }
                }
            }

            productForm.reset();
            productForm.elements.stock_quantity.value = 0;
            productForm.elements.status.value = 'available';
            productForm.elements.is_reward.checked = false;
            applyRewardMode(createProductSizeField, createProductPriceFields, createProductRewardPriceField, false);
            if (createProductModal) {
                createProductModal.hide();
            }
            setMessage('success', 'Product created successfully.');
            await loadProducts();
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(submitButton, false);
        }
    });

    productsList.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action]');
        if (!button) {
            return;
        }

        var row = button.closest('[data-product-id]');
        var productId = Number(row.getAttribute('data-product-id'));
        var action = button.getAttribute('data-action');

        if (action === 'edit') {
            openEditModal(productId);
            return;
        }

        if (action === 'restock') {
            openRestockModal(productId);
            return;
        }

        if (action === 'cylinder-restock') {
            openCylinderRestockModal(productId);
            return;
        }

        if (action === 'inventory-log') {
            openInventoryLogModal(productId);
        }
    });

    if (inventoryLogSearch) {
        inventoryLogSearch.addEventListener('input', renderFilteredMovements);
    }
    if (inventoryLogFilter) {
        inventoryLogFilter.addEventListener('change', renderFilteredMovements);
    }
    if (inventoryLogDateFilter) {
        inventoryLogDateFilter.addEventListener('change', renderFilteredMovements);
    }

    saveProductButton.addEventListener('click', async function () {
        var productId = Number(editProductForm.elements.product_id.value);
        var fileInput = editProductForm.elements.image_file;
        var stagedFile = fileInput && fileInput.files && fileInput.files.length ? fileInput.files[0] : null;
        UI.setButtonLoading(saveProductButton, true, 'Saving...');
        setMessage('', '');

        try {
            var existingProduct = getProductById(productId);
            var editIsReward = editProductForm.elements.is_reward.checked;
            var editRewardPrice = Number(editRewardPriceInput ? editRewardPriceInput.value || 0 : 0);
            await AdminProductsApi.updateProduct(productId, {
                name: editProductForm.elements.name.value,
                description: editProductForm.elements.description.value,
                size: editIsReward ? '' : editProductForm.elements.size.value,
                price_with_return: editIsReward ? editRewardPrice : Number(editProductForm.elements.price_with_return.value || 0),
                price_without_return: editIsReward ? editRewardPrice : Number(editProductForm.elements.price_without_return.value || 0),
                stock_quantity: Number(existingProduct ? existingProduct.stock_quantity : 0),
                status: editProductForm.elements.status.value,
                image: existingProduct ? existingProduct.image || '' : '',
                is_reward: editIsReward
            }, requestOptions());

            // Upload the staged image file now that the product details are saved.
            if (stagedFile) {
                try {
                    await AdminProductsApi.uploadImage(productId, stagedFile, requestOptions());
                } catch (uploadError) {
                    if (!API.isAbortError(uploadError)) {
                        setMessage('warning', 'Product saved but image upload failed. Try uploading the image again.');
                        await loadProducts();
                        return;
                    }
                }
            }

            if (editProductModal) {
                editProductModal.hide();
            }
            setMessage('success', 'Product updated successfully.');
            await loadProducts();
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(saveProductButton, false);
        }
    });

    // "Upload" button: show a local preview only — no backend call yet.
    // The actual upload happens inside saveProductButton once the admin saves.
    uploadProductImageButton.addEventListener('click', function () {
        var fileInput = editProductForm.elements.image_file;

        if (!fileInput.files || !fileInput.files.length) {
            setMessage('danger', 'Choose an image file first.');
            return;
        }

        var objectUrl = URL.createObjectURL(fileInput.files[0]);
        AdminProductsUI.renderEditPreview(editProductImagePreview, {
            image: objectUrl,
            name: editProductForm.elements.name.value || 'Preview'
        });
        setMessage('info', 'Image preview updated. Click \'Save Changes\' to apply.');
    });


    deleteProductButton.addEventListener('click', async function () {
        var productId = Number(editProductForm.elements.product_id.value);
        UI.setButtonLoading(deleteProductButton, true, 'Deleting...');
        setMessage('', '');

        try {
            await AdminProductsApi.deleteProduct(productId, requestOptions());
            if (editProductModal) {
                editProductModal.hide();
            }
            setMessage('success', 'Product marked as unavailable successfully.');
            await loadProducts();
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(deleteProductButton, false);
        }
    });

    if (restockProductModalElement) {
        restockProductModalElement.addEventListener('change', function (event) {
            var target = event.target;
            if (target && target.name === 'adjustment_type') {
                computeRestockPreview();
            }
        });

        restockProductModalElement.addEventListener('input', function (event) {
            var target = event.target;
            if (target && target.name === 'amount') {
                computeRestockPreview();
            }
        });
    }

    saveRestockButton.addEventListener('click', async function () {
        var productId = Number(restockProductForm.elements.product_id.value);
        var amountEl = restockProductForm.elements.amount;
        var adjustmentTypeEl = restockProductForm.elements.adjustment_type;
        var amount = Number(amountEl ? amountEl.value : 0);
        var adjustmentType = adjustmentTypeEl ? String(adjustmentTypeEl.value || 'add') : 'add';

        if (!amount || amount <= 0 || !Number.isInteger(amount)) {
            setMessage('danger', 'Enter a valid whole number greater than zero.');
            return;
        }

        saveRestockButton.dataset.isLoading = '1';
        var isAdd = adjustmentType === 'add';
        UI.setButtonLoading(saveRestockButton, true, isAdd ? 'Adding...' : 'Deducting...');
        setMessage('', '');

        try {
            await AdminProductsApi.adjustStock(productId, adjustmentType, amount, requestOptions());
            if (restockProductModal) {
                restockProductModal.hide();
            }
            var verb = isAdd ? 'added to' : 'deducted from';
            setMessage('success', 'Stock ' + verb + ' product successfully.');
            await loadProducts();
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            delete saveRestockButton.dataset.isLoading;
            UI.setButtonLoading(saveRestockButton, false);
            computeRestockPreview();
        }
    });

    if (cylinderRestockConfirmBtn) {
        cylinderRestockConfirmBtn.addEventListener('click', async function () {
            var productId = state.selectedProductId;
            var qty = parseInt(cylinderRestockAmount ? cylinderRestockAmount.value : '', 10);

            if (!qty || qty <= 0) {
                if (cylinderRestockAlert) {
                    cylinderRestockAlert.className = 'alert alert-danger mt-3';
                    cylinderRestockAlert.textContent = 'Enter a valid quantity greater than zero.';
                }
                return;
            }

            var maxQty = cylinderRestockAmount ? Number(cylinderRestockAmount.max || 0) : 0;
            if (maxQty > 0 && qty > maxQty) {
                if (cylinderRestockAlert) {
                    cylinderRestockAlert.className = 'alert alert-danger mt-3';
                    cylinderRestockAlert.textContent = 'Quantity exceeds available empty cylinders (' + maxQty + ').';
                }
                return;
            }

            UI.setButtonLoading(cylinderRestockConfirmBtn, true, 'Restocking...');
            if (cylinderRestockAlert) {
                cylinderRestockAlert.className = 'alert d-none';
            }
            setMessage('', '');

            try {
                await AdminProductsApi.restockCylinders(productId, qty, requestOptions());
                if (cylinderRestockModal) {
                    cylinderRestockModal.hide();
                }
                setMessage('success', 'Cylinders restocked successfully. Filled stock increased by ' + qty + '.');
                await loadProducts();
            } catch (error) {
                if (API.isAbortError(error)) {
                    return;
                }
                var errMsg = AppUI.getErrorMessage(error);
                if (cylinderRestockAlert) {
                    cylinderRestockAlert.className = 'alert alert-danger mt-3';
                    cylinderRestockAlert.textContent = errMsg;
                } else {
                    setMessage('danger', errMsg);
                }
            } finally {
                UI.setButtonLoading(cylinderRestockConfirmBtn, false);
            }
        });
    }

    loadProducts(false).then(function() {
        startPolling();
    });
    
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
