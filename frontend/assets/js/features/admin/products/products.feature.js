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

    function updateStatus(productId, status, options) {
        return global.API.patch('admin/products', {
            action: 'status',
            product_id: productId,
            status: status
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.AdminProductsApi = {
        listProducts: listProducts,
        createProduct: createProduct,
        updateProduct: updateProduct,
        deleteProduct: deleteProduct,
        uploadImage: uploadImage,
        updateStock: updateStock,
        updateStatus: updateStatus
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
        return '' +
            '<article class="product-list-row" data-product-id="' + product.id + '">' +
            '<div class="product-list-row__main">' +
            '<div class="product-list-row__identity">' +
            '<div class="product-list-row__image-wrap">' +
            (product.image
                ? '<img src="' + global.UI.escapeHtml(product.image) + '" alt="' + global.UI.escapeHtml(product.name) + '" class="product-list-row__image">'
                : '<div class="product-list-row__image product-list-row__image--empty">No image</div>') +
            '</div>' +
            '<div>' +
            '<div class="d-flex flex-wrap align-items-center gap-2 mb-1">' +
            '<h3 class="product-list-row__title">' + global.UI.escapeHtml(product.name) + '</h3>' +
            statusBadge(product.status) +
            (Number(product.is_reward || 0) === 1 ? '<span class="badge rounded-pill text-bg-warning">Reward</span>' : '') +
            '</div>' +
            '<div class="product-list-row__meta">' +
            '<span>ID #' + global.UI.escapeHtml(product.id) + '</span>' +
            '<span>' + global.UI.escapeHtml(product.size || 'No size') + '</span>' +
            '</div>' +
            '</div>' +
            '</div>' +
            '<div class="product-list-row__stats">' +
            '<div class="product-list-row__stat"><span>With Return</span><strong>' + global.UI.money(product.price_with_return || 0) + '</strong></div>' +
            '<div class="product-list-row__stat"><span>Without Return</span><strong>' + global.UI.money(product.price_without_return || 0) + '</strong></div>' +
            '<div class="product-list-row__stat"><span>Stock</span><strong>' + global.UI.escapeHtml(product.stock_quantity) + '</strong></div>' +
            '</div>' +
            '</div>' +
            '<div class="product-list-row__actions">' +
            '<button type="button" data-action="edit" class="btn btn-primary">Edit</button>' +
            '<button type="button" data-action="restock" class="btn btn-outline-primary">Restock</button>' +
            '</div>' +
            '</article>';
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

        container.innerHTML = '<div class="products-list">' + products.map(renderRow).join('') + '</div>';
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
        return '' +
            '<article class="product-list-row skeleton-loader">' +
            '<div class="product-list-row__main">' +
            '<div class="product-list-row__identity">' +
            '<div class="product-list-row__image-wrap">' +
            '<div class="skeleton-line product-list-row__image"></div>' +
            '</div>' +
            '<div>' +
            '<div class="skeleton-line mb-2" style="width: 55%; height: 20px;"></div>' +
            '<div class="skeleton-line" style="width: 80%; height: 14px;"></div>' +
            '</div>' +
            '</div>' +
            '<div class="product-list-row__stats">' +
            '<div class="product-list-row__stat"><div class="skeleton-line" style="width: 80px; height: 14px;"></div></div>' +
            '<div class="product-list-row__stat"><div class="skeleton-line" style="width: 80px; height: 14px;"></div></div>' +
            '<div class="product-list-row__stat"><div class="skeleton-line" style="width: 40px; height: 14px;"></div></div>' +
            '</div>' +
            '</div>' +
            '<div class="product-list-row__actions">' +
            '<div class="skeleton-line" style="width: 70px; height: 36px; border-radius: 4px;"></div>' +
            '<div class="skeleton-line" style="width: 90px; height: 36px; border-radius: 4px;"></div>' +
            '</div>' +
            '</article>';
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
    var editProductImagePreview = document.getElementById('editProductImagePreview');
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var createProductModal = createProductModalElement ? new bootstrap.Modal(createProductModalElement) : null;
    var editProductModal = editProductModalElement ? new bootstrap.Modal(editProductModalElement) : null;
    var restockProductModal = restockProductModalElement ? new bootstrap.Modal(restockProductModalElement) : null;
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
    }

    function fillRestockForm(product) {
        if (!product) {
            return;
        }

        restockProductForm.elements.product_id.value = product.id;
        restockProductForm.elements.stock_quantity.value = product.stock_quantity || 0;
        restockProductLabel.textContent = 'Update current stock for ' + product.name + '.';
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
        fillRestockForm(product);
        restockProductModal.show();
    }

    async function loadProducts(isSilent) {
        var runId = guard.startRun();
        
        if (!isSilent) {
            state.status = 'loading';
            state.error = null;
            UI.setAlert(pageMessage, '', '');
            if (productsSummary) { productsSummary.textContent = ''; }
            if (productsList) {
                productsList.innerHTML = '<div class="products-list">' +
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
            var result = await AdminProductsApi.createProduct({
                name: formData.get('name'),
                description: formData.get('description'),
                size: formData.get('size'),
                price_with_return: Number(formData.get('price_with_return') || 0),
                price_without_return: Number(formData.get('price_without_return') || 0),
                stock_quantity: Number(formData.get('stock_quantity') || 0),
                image: '',
                status: formData.get('status'),
                is_reward: formData.get('is_reward') === 'on'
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
        }
    });

    saveProductButton.addEventListener('click', async function () {
        var productId = Number(editProductForm.elements.product_id.value);
        UI.setButtonLoading(saveProductButton, true, 'Saving...');
        setMessage('', '');

        try {
            var existingProduct = getProductById(productId);
            await AdminProductsApi.updateProduct(productId, {
                name: editProductForm.elements.name.value,
                description: editProductForm.elements.description.value,
                size: editProductForm.elements.size.value,
                price_with_return: Number(editProductForm.elements.price_with_return.value || 0),
                price_without_return: Number(editProductForm.elements.price_without_return.value || 0),
                stock_quantity: Number(existingProduct ? existingProduct.stock_quantity : 0),
                status: editProductForm.elements.status.value,
                image: existingProduct ? existingProduct.image || '' : '',
                is_reward: editProductForm.elements.is_reward.checked
            }, requestOptions());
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

    uploadProductImageButton.addEventListener('click', async function () {
        var productId = Number(editProductForm.elements.product_id.value);
        var fileInput = editProductForm.elements.image_file;
        setMessage('', '');

        if (!fileInput.files || !fileInput.files.length) {
            setMessage('danger', 'Choose an image file first.');
            return;
        }

        UI.setButtonLoading(uploadProductImageButton, true, 'Uploading...');

        try {
            await AdminProductsApi.uploadImage(productId, fileInput.files[0], requestOptions());
            setMessage('success', 'Product image updated successfully.');
            await loadProducts();
            fillEditProductForm(getProductById(productId));
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(uploadProductImageButton, false);
        }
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

    saveRestockButton.addEventListener('click', async function () {
        var productId = Number(restockProductForm.elements.product_id.value);
        UI.setButtonLoading(saveRestockButton, true, 'Updating...');
        setMessage('', '');

        try {
            await AdminProductsApi.updateStock(productId, restockProductForm.elements.stock_quantity.value, requestOptions());
            if (restockProductModal) {
                restockProductModal.hide();
            }
            setMessage('success', 'Product stock updated successfully.');
            await loadProducts();
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(saveRestockButton, false);
        }
    });

    loadProducts(false).then(function() {
        startPolling();
    });
    
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
