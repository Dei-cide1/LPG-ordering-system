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

        node.innerHTML = '<strong>' + products.length + '</strong> products <span class="text-muted">|</span> <strong>' + availableCount + '</strong> available';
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

    global.AdminProductsUI = {
        renderContractWarning: renderContractWarning,
        renderProductsList: renderProductsList,
        renderEditPreview: renderEditPreview
    };
})(window);
