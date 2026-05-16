// --- addresses.api.js ---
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

    function createAddress(payload, options) {
        return global.API.post('addresses', payload, options).then(function (response) {
            return global.UI.payloadOf(response).address || {};
        });
    }

    function updateAddress(addressId, payload, options) {
        return global.API.put('addresses/' + addressId, payload, options).then(function (response) {
            return global.UI.payloadOf(response).address || {};
        });
    }

    function setDefaultAddress(addressId, options) {
        return global.API.patch('addresses/' + addressId + '/default', {}, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function deleteAddress(addressId, options) {
        return global.API.del('addresses/' + addressId, {}, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.CustomerAddressesApi = {
        listAddresses: listAddresses,
        listServiceAreas: listServiceAreas,
        createAddress: createAddress,
        updateAddress: updateAddress,
        setDefaultAddress: setDefaultAddress,
        deleteAddress: deleteAddress
    };
})(window);


// --- addresses.ui.js ---
(function (global) {
    'use strict';

    function renderCityOptions(citySelect, areas) {
        if (!citySelect) {
            return;
        }
        var cities = [];
        (Array.isArray(areas) ? areas : []).forEach(function (area) {
            if (cities.indexOf(area.city) === -1) {
                cities.push(area.city);
            }
        });
        cities.sort();

        citySelect.innerHTML = '<option value="">Select city</option>';
        cities.forEach(function (city) {
            var option = document.createElement('option');
            option.value = city;
            option.textContent = city;
            citySelect.appendChild(option);
        });
    }

    function renderBarangayOptions(barangaySelect, city, areas) {
        if (!barangaySelect) {
            return;
        }

        barangaySelect.innerHTML = '<option value="">Select barangay</option>';
        if (!city) {
            barangaySelect.disabled = true;
            return;
        }

        barangaySelect.disabled = false;
        var filtered = (Array.isArray(areas) ? areas : []).filter(function (area) {
            return area.city === city;
        });

        filtered.forEach(function (area) {
            var option = document.createElement('option');
            option.value = area.id;
            option.textContent = area.barangay_name;
            barangaySelect.appendChild(option);
        });
    }

    function resetForm(form, hiddenId, areaSelect, cityInput) {
        if (form) {
            form.reset();
        }

        if (hiddenId) {
            hiddenId.value = '';
        }

        if (areaSelect) {
            areaSelect.innerHTML = '<option value="">Select barangay</option>';
            areaSelect.disabled = true;
        }

        if (cityInput) {
            cityInput.value = '';
        }
    }

    function fillForm(address, formFields, areas) {
        if (!address || !formFields) {
            return;
        }

        formFields.id.value = address.id;
        formFields.label.value = address.label || '';
        formFields.name.value = address.recipient_name || '';
        formFields.contact.value = address.contact_number || '';
        formFields.street.value = address.house_street || '';

        formFields.city.value = address.city || '';
        renderBarangayOptions(formFields.area, address.city, areas);
        formFields.area.value = String(address.barangay_id || '');

        formFields.isDefault.checked = Number(address.is_default) === 1;
    }

    function renderAddresses(container, paginationContainer, addresses, serviceAreas, pageState) {
        if (!container) {
            return;
        }

        container.innerHTML = '';

        if (!addresses.length) {
            global.UI.renderEmpty(container, 'No addresses saved', 'Add a delivery address to use checkout and buy-now actions.');
            global.UI.renderPagination(paginationContainer, { currentPage: 1, totalPages: 1 }, 'addresses_page');
            return;
        }

        var areaMap = {};
        (Array.isArray(serviceAreas) ? serviceAreas : []).forEach(function (area) {
            areaMap[String(area.id)] = area;
        });

        var pagination = global.UI.paginate(addresses, pageState.currentPage, pageState.pageSize);
        pageState.currentPage = pagination.currentPage;
        global.UI.setPageQuery('addresses_page', pageState.currentPage);
        global.UI.renderPagination(paginationContainer, pagination, 'addresses_page');

        pagination.items.forEach(function (address) {
            var area = areaMap[String(address.barangay_id)] || null;
            var areaLabel = area ? (area.barangay_name + ', ' + area.city) : ('Barangay ID: ' + address.barangay_id);
            var card = document.createElement('article');
            card.className = 'border rounded-3 p-3 mb-3';
            card.setAttribute('data-address-id', address.id);
            card.innerHTML =
                '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
                '<div>' +
                '<div class="d-flex align-items-center gap-2 mb-2"><h2 class="h5 mb-0">' + global.UI.escapeHtml(address.label) + '</h2>' + (Number(address.is_default) === 1 ? '<span class="badge text-bg-success">Default</span>' : '') + '</div>' +
                '<div class="text-secondary small mb-1">' + global.UI.escapeHtml(address.recipient_name || '') + ' &bull; ' + global.UI.escapeHtml(address.contact_number || '') + '</div>' +
                '<div class="text-secondary mb-1">' + global.UI.escapeHtml(address.house_street) + '</div>' +
                '<div class="text-secondary mb-1">' + global.UI.escapeHtml(areaLabel) + '</div>' +
                '<div class="small text-secondary">Stored city: ' + global.UI.escapeHtml(address.city) + '</div>' +
                '</div>' +
                '<div class="d-flex flex-wrap gap-2 align-items-start">' +
                '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="edit">Edit</button>' +
                '<button type="button" class="btn btn-outline-primary btn-sm" data-action="default"' + (Number(address.is_default) === 1 ? ' disabled' : '') + '>Set Default</button>' +
                '<button type="button" class="btn btn-outline-danger btn-sm" data-action="delete">Delete</button>' +
                '</div>' +
                '</div>';
            card.__address = address;
            container.appendChild(card);
        });
    }

    function addressCardSkeleton() {
        return '' +
            '<article class="border rounded-3 p-3 mb-3 skeleton-loader">' +
            '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
            '<div>' +
            '<div class="d-flex align-items-center gap-2 mb-2">' +
            '<div class="skeleton-line" style="width: 120px; height: 20px;"></div>' +
            '<div class="skeleton-line" style="width: 60px; height: 22px; border-radius: 10px;"></div>' +
            '</div>' +
            '<div class="skeleton-line mb-1" style="width: 50%; height: 14px;"></div>' +
            '<div class="skeleton-line mb-1" style="width: 60%; height: 16px;"></div>' +
            '<div class="skeleton-line mb-1" style="width: 70%; height: 16px;"></div>' +
            '<div class="skeleton-line" style="width: 50%; height: 14px;"></div>' +
            '</div>' +
            '<div class="d-flex flex-wrap gap-2 align-items-start">' +
            '<div class="skeleton-line" style="width: 60px; height: 31px; border-radius: 4px;"></div>' +
            '<div class="skeleton-line" style="width: 90px; height: 31px; border-radius: 4px;"></div>' +
            '<div class="skeleton-line" style="width: 70px; height: 31px; border-radius: 4px;"></div>' +
            '</div>' +
            '</div>' +
            '</article>';
    }

    global.CustomerAddressesUI = {
        renderCityOptions: renderCityOptions,
        renderBarangayOptions: renderBarangayOptions,
        resetForm: resetForm,
        fillForm: fillForm,
        renderAddresses: renderAddresses,
        addressCardSkeleton: addressCardSkeleton
    };
})(window);


// --- addresses.page.js ---
(async function () {
    'use strict';

    if (!await Auth.requireAuth(['customer'])) {
        return;
    }

    var pageMessage = document.getElementById('pageMessage');
    var addressesList = document.getElementById('addressesList');
    var addressForm = document.getElementById('addressForm');
    var saveAddressBtn = document.getElementById('saveAddressBtn');
    var openAddAddressModalBtn = document.getElementById('openAddAddressModalBtn');
    var addressEditModalEl = document.getElementById('addressEditModal');
    var addressEditModalTitle = document.getElementById('addressEditModalTitle');
    var addressEditModal = addressEditModalEl ? new bootstrap.Modal(addressEditModalEl) : null;
    var areaSelect = document.getElementById('addressBarangayId');
    var cityInput = document.getElementById('addressCity');
    var addressesPagination = document.getElementById('addressesPagination');
    var addressIdInput = document.getElementById('addressId');
    var formFields = {
        id: addressIdInput,
        label: document.getElementById('addressLabel'),
        name: document.getElementById('addressName'),
        contact: document.getElementById('addressContact'),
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
    var pageRequestController = new AbortController();

    if (!addressesList || !addressForm || !areaSelect || !cityInput || !addressIdInput) {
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

    function buildPayload() {
        return {
            label: formFields.label.value,
            recipient_name: formFields.name.value,
            contact_number: formFields.contact.value,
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
        UI.setAlert(pageMessage, '', '');
        if (addressesList) {
            addressesList.innerHTML = CustomerAddressesUI.addressCardSkeleton() + CustomerAddressesUI.addressCardSkeleton();
        }
        state.addresses = await CustomerAddressesApi.listAddresses(requestOptions());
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
        UI.setAlert(pageMessage, '', '');
        if (addressesList) {
            addressesList.innerHTML = CustomerAddressesUI.addressCardSkeleton() + CustomerAddressesUI.addressCardSkeleton();
        }

        var results = await Promise.all([
            CustomerAddressesApi.listServiceAreas(requestOptions()),
            CustomerAddressesApi.listAddresses(requestOptions())
        ]);

        if (!guard.isRunActive(runId)) {
            return;
        }

        state.serviceAreas = results[0];
        state.addresses = results[1];

        CustomerAddressesUI.renderCityOptions(cityInput, state.serviceAreas);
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
                await CustomerAddressesApi.updateAddress(addressId, buildPayload(), requestOptions());
                setMessage('success', 'Address updated successfully.');
            } else {
                await CustomerAddressesApi.createAddress(buildPayload(), requestOptions());
                setMessage('success', 'Address created successfully.');
            }

            CustomerAddressesUI.resetForm(addressForm, addressIdInput, areaSelect, cityInput);
            await loadAddresses();
            if (addressEditModal) {
                addressEditModal.hide();
            }
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(saveAddressBtn, false);
        }
    });

    if (openAddAddressModalBtn) {
        openAddAddressModalBtn.addEventListener('click', function () {
            CustomerAddressesUI.resetForm(addressForm, addressIdInput, areaSelect, cityInput);
            if (addressEditModalTitle) {
                addressEditModalTitle.textContent = 'Add New Address';
            }
            if (addressEditModal) {
                addressEditModal.show();
            }
            setMessage('', '');
        });
    }

    cityInput.addEventListener('change', function () {
        CustomerAddressesUI.renderBarangayOptions(areaSelect, cityInput.value, state.serviceAreas);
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
            CustomerAddressesUI.fillForm(address, formFields, state.serviceAreas);
            if (addressEditModalTitle) {
                addressEditModalTitle.textContent = 'Edit Saved Address';
            }
            if (addressEditModal) {
                addressEditModal.show();
            }
            return;
        }

        UI.setButtonLoading(button, true, 'Working...');

        try {
            if (action === 'default') {
                await CustomerAddressesApi.setDefaultAddress(address.id, requestOptions());
                setMessage('success', 'Default address updated successfully.');
                await loadAddresses();
                return;
            }

            await CustomerAddressesApi.deleteAddress(address.id, requestOptions());
            setMessage('success', 'Address deleted successfully.');
            await loadAddresses();
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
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
        if (API.isAbortError(error)) {
            return;
        }

        state.status = 'error';
        state.error = error;
        UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadPage);
    }).finally(function () {
        CustomerAddressesUI.resetForm(addressForm, addressIdInput, areaSelect, cityInput);
    });
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
