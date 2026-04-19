// --- checkout.api.js ---
(function (global) {
    'use strict';

    function listAddresses(options) {
        return global.API.get('addresses', options).then(function (response) {
            return global.UI.payloadOf(response).addresses || [];
        });
    }

    function listServiceAreas(options) {
        return global.API.get('service-areas', options).then(function (response) {
            return global.UI.payloadOf(response).service_areas || [];
        });
    }

    function getCartSummary(options) {
        return global.API.get('cart', options).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function checkout(payload, options) {
        return global.API.post('orders/checkout', payload, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function buyNow(payload, options) {
        return global.API.post('orders/buy-now', payload, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function createAddress(payload, options) {
        return global.API.post('addresses', payload, options).then(function (response) {
            return global.UI.payloadOf(response).address || {};
        });
    }

    global.CustomerCheckoutApi = {
        listAddresses: listAddresses,
        listServiceAreas: listServiceAreas,
        getCartSummary: getCartSummary,
        checkout: checkout,
        buyNow: buyNow,
        createAddress: createAddress
    };
})(window);


// --- checkout.ui.js ---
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


// --- checkout.page.js ---
(async function () {
    'use strict';

    if (!await Auth.requireAuth(['customer'])) {
        return;
    }

    var pageMessage = document.getElementById('pageMessage');
    var summary = document.getElementById('checkoutSummary');
    var submitBtn = document.getElementById('submitBtn');
    var addressSelect = document.getElementById('addressSelect');
    var timeSlotSelect = document.getElementById('timeSlotSelect');
    var inlineAddressForm = document.getElementById('inlineAddressForm');
    var saveInlineAddressBtn = document.getElementById('saveInlineAddressBtn');
    var inlineAreaSelect = document.getElementById('inlineBarangayId');
    var inlineCity = document.getElementById('inlineCity');
    var params = new URLSearchParams(window.location.search);
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var state = {
        status: 'init',
        error: null
    };
    var buyNowState = {
        productId: Number(params.get('product_id') || 0),
        quantity: Number(params.get('quantity') || 0),
        returnEmpty: params.get('return_empty') === 'true'
    };

    if (!summary || !submitBtn || !addressSelect || !timeSlotSelect) {
        return;
    }

    UI.bindLogout('logoutBtn');
    CustomerShellUI.bindHeaderName();

    function requestOptions() {
        return { signal: pageRequestController.signal };
    }

    function cleanupPage() {
        guard.startRun();
        pageRequestController.abort();
    }

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    async function loadPage() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading checkout...');

        try {
            var results = await Promise.all([
                CustomerCheckoutApi.listAddresses(requestOptions()),
                CustomerCheckoutApi.listServiceAreas(requestOptions())
            ]);

            if (!guard.isRunActive(runId)) {
                return;
            }

            CustomerCheckoutUI.renderAddressOptions(addressSelect, results[0]);
            CustomerCheckoutUI.renderServiceAreaOptions(inlineAreaSelect, results[1]);
            CustomerCheckoutUI.syncInlineCity(inlineAreaSelect, inlineCity);

            if (buyNowState.productId > 0 && buyNowState.quantity > 0) {
                CustomerCheckoutUI.renderSummary(summary, null, buyNowState);
                state.status = 'success';
                UI.setRequestState(pageMessage, 'success');
                return;
            }

            var cart = await CustomerCheckoutApi.getCartSummary(requestOptions());
            if (!guard.isRunActive(runId)) {
                return;
            }
            CustomerCheckoutUI.renderSummary(summary, cart, buyNowState);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            if (API.isAbortError(error)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadPage);
        }
    }

    submitBtn.addEventListener('click', async function () {
        setMessage('', '');
        UI.setButtonLoading(submitBtn, true, 'Submitting...');

        try {
            var addressId = Number(addressSelect.value || 0);
            if (!addressId) {
                throw new Error('Select an address first.');
            }

            var payload;
            if (buyNowState.productId > 0 && buyNowState.quantity > 0) {
                payload = await CustomerCheckoutApi.buyNow({
                    product_id: buyNowState.productId,
                    quantity: buyNowState.quantity,
                    return_empty: buyNowState.returnEmpty,
                    address_id: addressId,
                    time_slot: timeSlotSelect.value,
                    payment_method: 'COD'
                }, requestOptions());
            } else {
                payload = await CustomerCheckoutApi.checkout({
                    address_id: addressId,
                    time_slot: timeSlotSelect.value
                }, requestOptions());
            }

            setMessage('success', 'Order created successfully as order #' + payload.order_id + '.');
            await loadPage();
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(submitBtn, false);
        }
    });

    if (inlineAreaSelect) {
        inlineAreaSelect.addEventListener('change', function () {
            CustomerCheckoutUI.syncInlineCity(inlineAreaSelect, inlineCity);
        });
    }

    if (inlineAddressForm) {
        inlineAddressForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            setMessage('', '');
            UI.setButtonLoading(saveInlineAddressBtn, true, 'Saving...');

            try {
                var formData = new FormData(inlineAddressForm);
                var address = await CustomerCheckoutApi.createAddress({
                    label: formData.get('label'),
                    house_street: formData.get('house_street'),
                    barangay_id: Number(formData.get('barangay_id') || 0),
                    city: inlineCity.value,
                    is_default: formData.get('is_default') === 'on'
                }, requestOptions());

                var addresses = await CustomerCheckoutApi.listAddresses(requestOptions());
                CustomerCheckoutUI.renderAddressOptions(addressSelect, addresses);
                CustomerCheckoutUI.selectAddress(addressSelect, address.id || '');
                CustomerCheckoutUI.resetInlineAddressForm(inlineAddressForm, inlineAreaSelect, inlineCity);
                setMessage('success', 'Address created successfully.');
            } catch (error) {
                if (API.isAbortError(error)) {
                    return;
                }
                setMessage('danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(saveInlineAddressBtn, false);
            }
        });
    }

    loadPage();
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
