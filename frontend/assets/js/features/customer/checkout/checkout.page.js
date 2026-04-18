(function () {
    'use strict';

    Auth.requireAuth(['customer']);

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
                CustomerCheckoutApi.listAddresses(),
                CustomerCheckoutApi.listServiceAreas()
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

            var cart = await CustomerCheckoutApi.getCartSummary();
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
                });
            } else {
                payload = await CustomerCheckoutApi.checkout({
                    address_id: addressId,
                    time_slot: timeSlotSelect.value
                });
            }

            setMessage('success', 'Order created successfully as order #' + payload.order_id + '.');
            await loadPage();
        } catch (error) {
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
                });

                var addresses = await CustomerCheckoutApi.listAddresses();
                CustomerCheckoutUI.renderAddressOptions(addressSelect, addresses);
                CustomerCheckoutUI.selectAddress(addressSelect, address.id || '');
                CustomerCheckoutUI.resetInlineAddressForm(inlineAddressForm, inlineAreaSelect, inlineCity);
                setMessage('success', 'Address created successfully.');
            } catch (error) {
                setMessage('danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(saveInlineAddressBtn, false);
            }
        });
    }

    loadPage();
})();
