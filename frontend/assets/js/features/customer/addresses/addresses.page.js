(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var addressesList = document.getElementById('addressesList');
    var addressForm = document.getElementById('addressForm');
    var saveAddressBtn = document.getElementById('saveAddressBtn');
    var resetAddressBtn = document.getElementById('resetAddressBtn');
    var areaSelect = document.getElementById('addressBarangayId');
    var cityInput = document.getElementById('addressCity');
    var addressesPagination = document.getElementById('addressesPagination');
    var addressIdInput = document.getElementById('addressId');
    var formFields = {
        id: addressIdInput,
        label: document.getElementById('addressLabel'),
        street: document.getElementById('addressStreet'),
        area: areaSelect,
        city: cityInput,
        isDefault: document.getElementById('addressDefault')
    };
    var state = {
        status: 'init',
        error: null,
        serviceAreas: [],
        addresses: [],
        page: {
            currentPage: UI.getPageFromQuery('addresses_page', 1),
            pageSize: 5
        }
    };
    var guard = UI.createAsyncGuard();

    if (!addressesList || !addressForm || !areaSelect || !cityInput || !addressIdInput) {
        return;
    }

    UI.bindLogout('logoutBtn');
    CustomerShellUI.bindHeaderName();

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function scrollFormIntoView() {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function buildPayload() {
        return {
            label: formFields.label.value,
            house_street: formFields.street.value,
            barangay_id: Number(formFields.area.value || 0),
            city: formFields.city.value,
            is_default: formFields.isDefault.checked
        };
    }

    function renderAddresses() {
        CustomerAddressesUI.renderAddresses(
            addressesList,
            addressesPagination,
            state.addresses.slice(),
            state.serviceAreas.slice(),
            state.page
        );
    }

    async function loadAddresses() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Refreshing addresses...');
        state.addresses = await CustomerAddressesApi.listAddresses();
        if (!guard.isRunActive(runId)) {
            return;
        }
        renderAddresses();
        state.status = 'success';
        UI.setRequestState(pageMessage, 'success');
    }

    async function loadPage() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading addresses...');

        var results = await Promise.all([
            CustomerAddressesApi.listServiceAreas(),
            CustomerAddressesApi.listAddresses()
        ]);

        if (!guard.isRunActive(runId)) {
            return;
        }

        state.serviceAreas = results[0];
        state.addresses = results[1];

        CustomerAddressesUI.renderServiceAreaOptions(areaSelect, state.serviceAreas);
        CustomerAddressesUI.syncCityFromArea(areaSelect, cityInput);
        renderAddresses();
        state.status = 'success';
        UI.setRequestState(pageMessage, 'success');
    }

    addressForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMessage('', '');
        UI.setButtonLoading(saveAddressBtn, true, 'Saving...');

        try {
            var addressId = Number(addressIdInput.value || 0);
            if (addressId > 0) {
                await CustomerAddressesApi.updateAddress(addressId, buildPayload());
                setMessage('success', 'Address updated successfully.');
            } else {
                await CustomerAddressesApi.createAddress(buildPayload());
                setMessage('success', 'Address created successfully.');
            }

            CustomerAddressesUI.resetForm(addressForm, addressIdInput, areaSelect, cityInput);
            await loadAddresses();
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(saveAddressBtn, false);
        }
    });

    resetAddressBtn.addEventListener('click', function () {
        CustomerAddressesUI.resetForm(addressForm, addressIdInput, areaSelect, cityInput);
        setMessage('', '');
    });

    areaSelect.addEventListener('change', function () {
        CustomerAddressesUI.syncCityFromArea(areaSelect, cityInput);
    });

    addressesList.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action]');
        if (!button) {
            return;
        }

        var card = button.closest('[data-address-id]');
        var address = card && card.__address;
        var action = button.getAttribute('data-action');
        if (!address) {
            return;
        }

        setMessage('', '');
        if (action === 'edit') {
            CustomerAddressesUI.fillForm(address, formFields);
            scrollFormIntoView();
            return;
        }

        UI.setButtonLoading(button, true, 'Working...');

        try {
            if (action === 'default') {
                await CustomerAddressesApi.setDefaultAddress(address.id);
                setMessage('success', 'Default address updated successfully.');
                await loadAddresses();
                return;
            }

            await CustomerAddressesApi.deleteAddress(address.id);
            setMessage('success', 'Address deleted successfully.');
            await loadAddresses();
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    if (addressesPagination) {
        addressesPagination.addEventListener('click', function (event) {
            var button = event.target.closest('button[data-page-target]');
            if (!button || button.closest('.disabled, .active')) {
                return;
            }

            state.page.currentPage = Number(button.getAttribute('data-page-target') || 1);
            renderAddresses();
        });
    }

    loadPage().catch(function (error) {
        state.status = 'error';
        state.error = error;
        UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadPage);
    }).finally(function () {
        CustomerAddressesUI.resetForm(addressForm, addressIdInput, areaSelect, cityInput);
    });
})();
