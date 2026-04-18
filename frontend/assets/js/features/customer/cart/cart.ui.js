(function (global) {
    'use strict';

    function renderAddressOptions(select, addresses) {
        if (!select) {
            return;
        }

        select.innerHTML = '<option value="">Select an address</option>';
        (Array.isArray(addresses) ? addresses : []).forEach(function (address) {
            var option = document.createElement('option');
            option.value = address.id;
            option.textContent = address.label + ' - ' + address.house_street + ', ' + address.city;
            if (Number(address.is_default) === 1) {
                option.selected = true;
            }
            select.appendChild(option);
        });
    }

    function renderCartItems(container, totalNode, cart) {
        var items = cart && Array.isArray(cart.items) ? cart.items : [];

        if (totalNode) {
            totalNode.textContent = global.UI.money(cart && typeof cart.total !== 'undefined' ? cart.total : 0);
        }

        if (!container) {
            return;
        }

        container.innerHTML = '';

        if (!items.length) {
            global.UI.renderEmpty(container, 'Cart is empty', 'Add products from the products page before checkout.');
            return;
        }

        items.forEach(function (item) {
            var row = document.createElement('div');
            row.className = 'border rounded-3 p-3 mb-3';
            row.setAttribute('data-product-id', item.product_id);
            row.innerHTML =
                '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
                    '<div>' +
                        '<h2 class="h5 mb-1">' + global.UI.escapeHtml(item.product_name) + '</h2>' +
                        '<div class="text-secondary small mb-1">' + global.UI.escapeHtml(item.size || 'Standard') + '</div>' +
                        '<div class="small text-secondary">Unit price: ' + global.UI.money(item.unit_price) + '</div>' +
                        '<div class="fw-semibold">Subtotal: ' + global.UI.money(item.subtotal) + '</div>' +
                    '</div>' +
                    '<div class="row g-2 align-items-end" style="min-width:280px">' +
                        '<div class="col-5"><label class="form-label small">Quantity</label><input data-role="quantity" type="number" min="1" class="form-control" value="' + Number(item.quantity || 1) + '"></div>' +
                        '<div class="col-7"><div class="form-check mt-4"><input data-role="return-empty" type="checkbox" class="form-check-input" ' + (item.return_empty ? 'checked' : '') + ' id="return-empty-' + item.product_id + '"><label class="form-check-label small" for="return-empty-' + item.product_id + '">Returning empty tank</label></div></div>' +
                        '<div class="col-6 d-grid"><button type="button" class="btn btn-outline-secondary btn-sm" data-action="update">Update</button></div>' +
                        '<div class="col-6 d-grid"><button type="button" class="btn btn-outline-danger btn-sm" data-action="remove">Remove</button></div>' +
                    '</div>' +
                '</div>';
            container.appendChild(row);
        });
    }

    global.CustomerCartUI = {
        renderAddressOptions: renderAddressOptions,
        renderCartItems: renderCartItems
    };
})(window);
