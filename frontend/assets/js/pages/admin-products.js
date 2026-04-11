(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var productsList = document.getElementById('productsList');
    var productForm = document.getElementById('productForm');
    var contractWarning = document.getElementById('contractWarning');

    if (!productsList || !productForm) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    contractWarning.textContent = 'Backend mismatch: locked admin product API supports POST and PATCH only. PUT /admin/products/{id} and DELETE /admin/products/{id} are not available.';

    async function loadProducts() {
        try {
            var response = await API.get('admin/products');
            var products = UI.payloadOf(response).products || [];
            productsList.innerHTML = '';

            if (!products.length) {
                UI.renderEmpty(productsList, 'No products found', 'Create a product to populate this list.');
                return;
            }

            products.forEach(function (product) {
                var card = document.createElement('article');
                card.className = 'border rounded-3 p-3 mb-3';
                card.setAttribute('data-product-id', product.id);
                card.innerHTML =
                    '<div class="d-flex flex-column flex-xl-row justify-content-between gap-3">' +
                        '<div>' +
                            '<h2 class="h5 mb-1">' + product.name + '</h2>' +
                            '<div class="text-secondary small mb-2">' + (product.size || 'Standard') + '</div>' +
                            '<div class="mb-2"><span class="badge text-bg-light border">' + product.status + '</span></div>' +
                            '<div class="small text-secondary">Stock: ' + product.stock_quantity + '</div>' +
                            '<div class="small text-secondary">With empty: ' + UI.money(product.price_with_return) + '</div>' +
                            '<div class="small text-secondary">Without return: ' + UI.money(product.price_without_return) + '</div>' +
                        '</div>' +
                        '<div class="row g-2 align-items-end" style="min-width:300px">' +
                            '<div class="col-6"><label class="form-label small">Stock</label><input data-role="stock" type="number" min="0" class="form-control form-control-sm" value="' + product.stock_quantity + '"></div>' +
                            '<div class="col-6"><label class="form-label small">Status</label><select data-role="status" class="form-select form-select-sm"><option value="available"' + (product.status === 'available' ? ' selected' : '') + '>available</option><option value="unavailable"' + (product.status === 'unavailable' ? ' selected' : '') + '>unavailable</option></select></div>' +
                            '<div class="col-6 d-grid"><button type="button" data-action="stock" class="btn btn-outline-primary btn-sm">Update Stock</button></div>' +
                            '<div class="col-6 d-grid"><button type="button" data-action="status" class="btn btn-outline-secondary btn-sm">Update Status</button></div>' +
                        '</div>' +
                    '</div>';
                productsList.appendChild(card);
            });
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    productForm.addEventListener('submit', async function (event) {
        event.preventDefault();

        var formData = new FormData(productForm);

        try {
            await API.post('admin/products', {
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
            setMessage('danger', UI.getErrorMessage(error));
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

        try {
            if (action === 'stock') {
                await API.patch('admin/products', {
                    action: 'stock',
                    product_id: productId,
                    stock_quantity: Number(card.querySelector('[data-role="stock"]').value || 0)
                });
                setMessage('success', 'Product stock updated successfully.');
            } else {
                await API.patch('admin/products', {
                    action: 'status',
                    product_id: productId,
                    status: card.querySelector('[data-role="status"]').value
                });
                setMessage('success', 'Product status updated successfully.');
            }

            await loadProducts();
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    });

    loadProducts();
})();
