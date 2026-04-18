(function (global) {
    'use strict';

    function renderSummary(container, cart, buyNowState) {
        if (!container) {
            return;
        }

        if (buyNowState && buyNowState.productId > 0 && buyNowState.quantity > 0) {
            container.innerHTML =
                '<div class="border rounded-3 p-3 bg-light">' +
                    '<div class="small text-secondary mb-2">Buy Now Summary</div>' +
                    '<div class="fw-semibold mb-2">Product #' + buyNowState.productId + ' x ' + buyNowState.quantity + '</div>' +
                    '<div class="small text-secondary">Return empty tank: ' + (buyNowState.returnEmpty ? 'Yes' : 'No') + '</div>' +
                '</div>';
            return;
        }

        var items = cart && Array.isArray(cart.items) ? cart.items : [];
        if (!items.length) {
            container.innerHTML = '<div class="border rounded-3 p-3 bg-light">Cart is empty.</div>';
            return;
        }

        container.innerHTML =
            '<div class="border rounded-3 p-3 bg-light">' +
                '<div class="small text-secondary mb-2">Cart Summary</div>' +
                '<ul class="mb-3">' +
                    items.map(function (item) {
                        return '<li>' + global.UI.escapeHtml(item.product_name) + ' x ' + Number(item.quantity || 0) + ' <span class="text-secondary">(' + global.UI.money(item.subtotal) + ')</span></li>';
                    }).join('') +
                '</ul>' +
                '<div class="fw-semibold">Total: ' + global.UI.money(cart.total) + '</div>' +
            '</div>';
    }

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

    function renderServiceAreaOptions(select, areas) {
        if (!select) {
            return;
        }

        select.innerHTML = '<option value="">Select service area</option>';
        (Array.isArray(areas) ? areas : []).forEach(function (area) {
            var option = document.createElement('option');
            option.value = area.id;
            option.textContent = area.barangay_name + ', ' + area.city;
            option.dataset.city = area.city;
            select.appendChild(option);
        });
    }

    function syncInlineCity(areaSelect, cityInput) {
        if (!areaSelect || !cityInput) {
            return;
        }

        var selectedOption = areaSelect.options[areaSelect.selectedIndex];
        cityInput.value = selectedOption && selectedOption.dataset ? (selectedOption.dataset.city || '') : '';
    }

    function selectAddress(select, addressId) {
        if (select) {
            select.value = String(addressId || '');
        }
    }

    function resetInlineAddressForm(form, areaSelect, cityInput) {
        if (form) {
            form.reset();
        }

        if (areaSelect) {
            areaSelect.value = '';
        }

        if (cityInput) {
            cityInput.value = '';
        }
    }

    global.CustomerCheckoutUI = {
        renderSummary: renderSummary,
        renderAddressOptions: renderAddressOptions,
        renderServiceAreaOptions: renderServiceAreaOptions,
        syncInlineCity: syncInlineCity,
        selectAddress: selectAddress,
        resetInlineAddressForm: resetInlineAddressForm
    };
})(window);
