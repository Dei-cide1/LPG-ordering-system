(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var productsList = document.getElementById('productsList');
    var productForm = document.getElementById('productForm');
    var contractWarning = document.getElementById('contractWarning');
    var guard = UI.createAsyncGuard();
    var state = {
        status: 'init',
        error: null
    };

    if (!productsList || !productForm) {
        return;
    }

    UI.bindLogout('logoutBtn');
    AdminProductsUI.renderContractWarning(contractWarning);

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    async function loadProducts() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading products...');

        try {
            var products = await AdminProductsApi.listProducts();
            if (!guard.isRunActive(runId)) {
                return;
            }
            AdminProductsUI.renderProductsList(productsList, products);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadProducts);
        }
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

        var card = button.closest('[data-product-id]');
        var productId = Number(card.getAttribute('data-product-id'));
        var action = button.getAttribute('data-action');
        setMessage('', '');

        UI.setButtonLoading(button, true, 'Saving...');

        try {
            if (action === 'save-details') {
                await AdminProductsApi.updateProduct(productId, {
                    name: card.querySelector('[data-role="name"]').value,
                    description: card.querySelector('[data-role="description"]').value,
                    size: card.querySelector('[data-role="size"]').value,
                    price_with_return: Number(card.querySelector('[data-role="price-with-return"]').value || 0),
                    price_without_return: Number(card.querySelector('[data-role="price-without-return"]').value || 0),
                    stock_quantity: Number(card.querySelector('[data-role="stock"]').value || 0),
                    status: card.querySelector('[data-role="status"]').value
                });
                setMessage('success', 'Product updated successfully.');
            } else if (action === 'delete') {
                await AdminProductsApi.deleteProduct(productId);
                setMessage('success', 'Product marked as unavailable successfully.');
            } else if (action === 'upload-image') {
                var fileInput = card.querySelector('[data-role="image-file"]');
                if (!fileInput.files || !fileInput.files.length) {
                    throw new Error('Choose an image file first.');
                }

                await AdminProductsApi.uploadImage(productId, fileInput.files[0]);
                setMessage('success', 'Product image updated successfully.');
            } else if (action === 'stock') {
                await AdminProductsApi.updateStock(productId, card.querySelector('[data-role="stock"]').value);
                setMessage('success', 'Product stock updated successfully.');
            } else if (action === 'status') {
                await AdminProductsApi.updateStatus(productId, card.querySelector('[data-role="status"]').value);
                setMessage('success', 'Product status updated successfully.');
            }

            await loadProducts();
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    loadProducts();
})();
