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

    contractWarning.textContent = 'Admin products now supports create, full update, soft delete, and controlled image upload. Stock/status quick actions remain available.';

    function renderProductCard(product) {
        var imageMarkup = product.image
            ? '<img src="' + UI.escapeHtml(product.image) + '" alt="' + UI.escapeHtml(product.name) + '" class="img-fluid rounded border mb-3" style="max-height:160px;object-fit:cover;">'
            : '<div class="border rounded bg-light p-4 text-center text-secondary mb-3">No image</div>';

        return '' +
            '<article class="border rounded-3 p-3 mb-3" data-product-id="' + product.id + '">' +
                '<div class="row g-3">' +
                    '<div class="col-12 col-lg-4">' +
                        imageMarkup +
                        '<div class="input-group input-group-sm">' +
                            '<input data-role="image-file" type="file" class="form-control" accept=".jpg,.jpeg,.png,image/jpeg,image/png">' +
                            '<button type="button" data-action="upload-image" class="btn btn-outline-primary">Upload</button>' +
                        '</div>' +
                        '<div class="form-text">JPG or PNG, max 2MB.</div>' +
                    '</div>' +
                    '<div class="col-12 col-lg-8">' +
                        '<div class="row g-2 align-items-end">' +
                            '<div class="col-12 col-md-6"><label class="form-label small">Name</label><input data-role="name" class="form-control form-control-sm" value="' + UI.escapeHtml(product.name) + '"></div>' +
                            '<div class="col-12 col-md-6"><label class="form-label small">Size</label><input data-role="size" class="form-control form-control-sm" value="' + UI.escapeHtml(product.size || '') + '"></div>' +
                            '<div class="col-12"><label class="form-label small">Description</label><textarea data-role="description" class="form-control form-control-sm" rows="2">' + UI.escapeHtml(product.description || '') + '</textarea></div>' +
                            '<div class="col-6"><label class="form-label small">With Return</label><input data-role="price-with-return" type="number" min="0" step="0.01" class="form-control form-control-sm" value="' + UI.escapeHtml(product.price_with_return) + '"></div>' +
                            '<div class="col-6"><label class="form-label small">Without Return</label><input data-role="price-without-return" type="number" min="0" step="0.01" class="form-control form-control-sm" value="' + UI.escapeHtml(product.price_without_return) + '"></div>' +
                            '<div class="col-6"><label class="form-label small">Stock</label><input data-role="stock" type="number" min="0" class="form-control form-control-sm" value="' + UI.escapeHtml(product.stock_quantity) + '"></div>' +
                            '<div class="col-6"><label class="form-label small">Status</label><select data-role="status" class="form-select form-select-sm"><option value="available"' + (product.status === 'available' ? ' selected' : '') + '>available</option><option value="unavailable"' + (product.status === 'unavailable' ? ' selected' : '') + '>unavailable</option></select></div>' +
                            '<div class="col-12 d-flex flex-wrap gap-2 pt-2">' +
                                '<button type="button" data-action="save-details" class="btn btn-primary btn-sm">Save Details</button>' +
                                '<button type="button" data-action="stock" class="btn btn-outline-primary btn-sm">Quick Stock</button>' +
                                '<button type="button" data-action="status" class="btn btn-outline-secondary btn-sm">Quick Status</button>' +
                                '<button type="button" data-action="delete" class="btn btn-outline-danger btn-sm">Soft Delete</button>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</article>';
    }

    async function loadProducts() {
        try {
            var response = await API.get('admin/products');
            var products = UI.payloadOf(response).products || [];
            productsList.innerHTML = '';

            if (!products.length) {
                UI.renderEmpty(productsList, 'No products found', 'Create a product to populate this list.');
                return;
            }

            productsList.innerHTML = products.map(renderProductCard).join('');
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    productForm.addEventListener('submit', async function (event) {
        event.preventDefault();

        var formData = new FormData(productForm);
        var submitButton = productForm.querySelector('button[type="submit"]');
        UI.setButtonLoading(submitButton, true, 'Creating...');
        setMessage('', '');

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
                await API.put('admin/products/' + productId, {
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
                await API.del('admin/products/' + productId, {});
                setMessage('success', 'Product marked as unavailable successfully.');
            } else if (action === 'upload-image') {
                var fileInput = card.querySelector('[data-role="image-file"]');
                if (!fileInput.files || !fileInput.files.length) {
                    throw new Error('Choose an image file first.');
                }

                var uploadData = new FormData();
                uploadData.append('image', fileInput.files[0]);
                await API.request('admin/products/' + productId + '/image', {
                    method: 'POST',
                    body: uploadData
                });
                setMessage('success', 'Product image updated successfully.');
            } else if (action === 'stock') {
                await API.patch('admin/products', {
                    action: 'stock',
                    product_id: productId,
                    stock_quantity: Number(card.querySelector('[data-role="stock"]').value || 0)
                });
                setMessage('success', 'Product stock updated successfully.');
            } else if (action === 'status') {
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
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    loadProducts();
})();
