(function (global) {
    'use strict';

    function renderContractWarning(node) {
        if (!node) {
            return;
        }

        node.textContent = 'Admin products now supports create, full update, soft delete, and controlled image upload. Stock/status quick actions remain available.';
    }

    function renderProductCard(product) {
        var imageMarkup = product.image
            ? '<img src="' + global.UI.escapeHtml(product.image) + '" alt="' + global.UI.escapeHtml(product.name) + '" class="img-fluid rounded border mb-3" style="max-height:160px;object-fit:cover;">'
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
                            '<div class="col-12 col-md-6"><label class="form-label small">Name</label><input data-role="name" class="form-control form-control-sm" value="' + global.UI.escapeHtml(product.name) + '"></div>' +
                            '<div class="col-12 col-md-6"><label class="form-label small">Size</label><input data-role="size" class="form-control form-control-sm" value="' + global.UI.escapeHtml(product.size || '') + '"></div>' +
                            '<div class="col-12"><label class="form-label small">Description</label><textarea data-role="description" class="form-control form-control-sm" rows="2">' + global.UI.escapeHtml(product.description || '') + '</textarea></div>' +
                            '<div class="col-6"><label class="form-label small">With Return</label><input data-role="price-with-return" type="number" min="0" step="0.01" class="form-control form-control-sm" value="' + global.UI.escapeHtml(product.price_with_return) + '"></div>' +
                            '<div class="col-6"><label class="form-label small">Without Return</label><input data-role="price-without-return" type="number" min="0" step="0.01" class="form-control form-control-sm" value="' + global.UI.escapeHtml(product.price_without_return) + '"></div>' +
                            '<div class="col-6"><label class="form-label small">Stock</label><input data-role="stock" type="number" min="0" class="form-control form-control-sm" value="' + global.UI.escapeHtml(product.stock_quantity) + '"></div>' +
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

    function renderProductsList(container, products) {
        if (!container) {
            return;
        }

        container.innerHTML = '';

        if (!products.length) {
            global.UI.renderEmpty(container, 'No products found', 'Create a product to populate this list.');
            return;
        }

        container.innerHTML = products.map(renderProductCard).join('');
    }

    global.AdminProductsUI = {
        renderContractWarning: renderContractWarning,
        renderProductsList: renderProductsList
    };
})(window);
