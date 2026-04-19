(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var productsList = document.getElementById('productsList');
    var productsSummary = document.getElementById('productsSummary');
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
    var createProductModal = createProductModalElement ? new bootstrap.Modal(createProductModalElement) : null;
    var editProductModal = editProductModalElement ? new bootstrap.Modal(editProductModalElement) : null;
    var restockProductModal = restockProductModalElement ? new bootstrap.Modal(restockProductModalElement) : null;
    var state = {
        status: 'init',
        error: null,
        products: [],
        selectedProductId: null
    };

    if (!productsList || !productForm || !editProductForm || !restockProductForm) {
        return;
    }

    UI.bindLogout('logoutBtn');
    AdminProductsUI.renderContractWarning(contractWarning);

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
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
        editProductForm.elements.image.value = product.image || '';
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

    async function loadProducts() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading products...');
        if (productsSummary) {
            productsSummary.textContent = 'Loading products...';
        }

        try {
            var products = await AdminProductsApi.listProducts();
            if (!guard.isRunActive(runId)) {
                return;
            }
            state.products = products.slice();
            AdminProductsUI.renderProductsList(productsList, state.products, productsSummary);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            state.products = [];
            if (productsSummary) {
                productsSummary.textContent = 'Unable to load products';
            }
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadProducts);
        }
    }

    if (openCreateProductModalButton && createProductModal) {
        openCreateProductModalButton.addEventListener('click', function () {
            productForm.reset();
            productForm.elements.stock_quantity.value = 0;
            productForm.elements.status.value = 'available';
            createProductModal.show();
        });
    }

    productForm.addEventListener('submit', async function (event) {
        event.preventDefault();

        var formData = new FormData(productForm);
        var submitButton = productForm.querySelector('button[type="submit"]');
        UI.setButtonLoading(submitButton, true, 'Creating...');
        setMessage('', '');

        try {
            await AdminProductsApi.createProduct({
                name: formData.get('name'),
                description: formData.get('description'),
                size: formData.get('size'),
                price_with_return: Number(formData.get('price_with_return') || 0),
                price_without_return: Number(formData.get('price_without_return') || 0),
                stock_quantity: Number(formData.get('stock_quantity') || 0),
                image: formData.get('image'),
                status: formData.get('status')
            });

            productForm.reset();
            productForm.elements.stock_quantity.value = 0;
            productForm.elements.status.value = 'available';
            if (createProductModal) {
                createProductModal.hide();
            }
            setMessage('success', 'Product created successfully.');
            await loadProducts();
        } catch (error) {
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
            await AdminProductsApi.updateProduct(productId, {
                name: editProductForm.elements.name.value,
                description: editProductForm.elements.description.value,
                size: editProductForm.elements.size.value,
                price_with_return: Number(editProductForm.elements.price_with_return.value || 0),
                price_without_return: Number(editProductForm.elements.price_without_return.value || 0),
                stock_quantity: Number(getProductById(productId).stock_quantity || 0),
                status: editProductForm.elements.status.value,
                image: editProductForm.elements.image.value
            });
            if (editProductModal) {
                editProductModal.hide();
            }
            setMessage('success', 'Product updated successfully.');
            await loadProducts();
        } catch (error) {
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
            await AdminProductsApi.uploadImage(productId, fileInput.files[0]);
            setMessage('success', 'Product image updated successfully.');
            await loadProducts();
            fillEditProductForm(getProductById(productId));
        } catch (error) {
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
            await AdminProductsApi.deleteProduct(productId);
            if (editProductModal) {
                editProductModal.hide();
            }
            setMessage('success', 'Product marked as unavailable successfully.');
            await loadProducts();
        } catch (error) {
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
            await AdminProductsApi.updateStock(productId, restockProductForm.elements.stock_quantity.value);
            if (restockProductModal) {
                restockProductModal.hide();
            }
            setMessage('success', 'Product stock updated successfully.');
            await loadProducts();
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(saveRestockButton, false);
        }
    });

    loadProducts();
})();
