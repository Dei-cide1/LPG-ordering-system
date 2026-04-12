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
    var serviceAreas = [];
    var addressesPageState = {
        currentPage: UI.getPageFromQuery('addresses_page', 1),
        pageSize: 5
    };

    if (!addressesList || !addressForm || !areaSelect || !cityInput) {
        return;
    }

    UI.bindLogout('logoutBtn');
    UI.bindCustomerHeader();

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function syncCityFromArea() {
        var selectedOption = areaSelect.options[areaSelect.selectedIndex];
        cityInput.value = selectedOption && selectedOption.dataset ? (selectedOption.dataset.city || '') : '';
    }

    function findAreaById(areaId) {
        return serviceAreas.find(function (area) {
            return Number(area.id) === Number(areaId);
        }) || null;
    }

    function resetForm() {
        addressForm.reset();
        document.getElementById('addressId').value = '';
        areaSelect.value = '';
        cityInput.value = '';
    }

    function fillForm(address) {
        document.getElementById('addressId').value = address.id;
        document.getElementById('addressLabel').value = address.label || '';
        document.getElementById('addressStreet').value = address.house_street || '';
        areaSelect.value = String(address.barangay_id || '');
        syncCityFromArea();
        if (!cityInput.value) {
            cityInput.value = address.city || '';
        }
        document.getElementById('addressDefault').checked = Number(address.is_default) === 1;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function renderAddresses(addresses) {
        addressesList.innerHTML = '';

        if (!addresses.length) {
            UI.renderEmpty(addressesList, 'No addresses saved', 'Add a delivery address to use checkout and buy-now actions.');
            UI.renderPagination(addressesPagination, { currentPage: 1, totalPages: 1 }, 'addresses_page');
            return;
        }

        var pagination = UI.paginate(addresses, addressesPageState.currentPage, addressesPageState.pageSize);
        addressesPageState.currentPage = pagination.currentPage;
        UI.setPageQuery('addresses_page', addressesPageState.currentPage);
        UI.renderPagination(addressesPagination, pagination, 'addresses_page');

        pagination.items.forEach(function (address) {
            var area = findAreaById(address.barangay_id);
            var areaLabel = area ? (area.barangay_name + ', ' + area.city) : ('Barangay ID: ' + address.barangay_id);
            var card = document.createElement('article');
            card.className = 'border rounded-3 p-3 mb-3';
            card.setAttribute('data-address-id', address.id);
            card.innerHTML =
                '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
                    '<div>' +
                        '<div class="d-flex align-items-center gap-2 mb-2"><h2 class="h5 mb-0">' + UI.escapeHtml(address.label) + '</h2>' + (Number(address.is_default) === 1 ? '<span class="badge text-bg-success">Default</span>' : '') + '</div>' +
                        '<div class="text-secondary mb-1">' + UI.escapeHtml(address.house_street) + '</div>' +
                        '<div class="text-secondary mb-1">' + UI.escapeHtml(areaLabel) + '</div>' +
                        '<div class="small text-secondary">Stored city: ' + UI.escapeHtml(address.city) + '</div>' +
                    '</div>' +
                    '<div class="d-flex flex-wrap gap-2 align-items-start">' +
                        '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="edit">Edit</button>' +
                        '<button type="button" class="btn btn-outline-primary btn-sm" data-action="default"' + (Number(address.is_default) === 1 ? ' disabled' : '') + '>Set Default</button>' +
                        '<button type="button" class="btn btn-outline-danger btn-sm" data-action="delete">Delete</button>' +
                    '</div>' +
                '</div>';
            card.__address = address;
            addressesList.appendChild(card);
        });
    }

    async function loadServiceAreas() {
        serviceAreas = await UI.loadServiceAreas('addressBarangayId', true);
    }

    async function loadAddresses() {
        try {
            var response = await API.get('addresses');
            renderAddresses((UI.payloadOf(response).addresses || []).slice());
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    addressForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMessage('', '');
        UI.setButtonLoading(saveAddressBtn, true, 'Saving...');

        var payload = {
            label: document.getElementById('addressLabel').value,
            house_street: document.getElementById('addressStreet').value,
            barangay_id: Number(areaSelect.value || 0),
            city: cityInput.value,
            is_default: document.getElementById('addressDefault').checked
        };

        try {
            var addressId = Number(document.getElementById('addressId').value || 0);
            if (addressId > 0) {
                await API.put('addresses/' + addressId, payload);
                setMessage('success', 'Address updated successfully.');
            } else {
                await API.post('addresses', payload);
                setMessage('success', 'Address created successfully.');
            }

            resetForm();
            await loadAddresses();
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(saveAddressBtn, false);
        }
    });

    resetAddressBtn.addEventListener('click', function () {
        resetForm();
        setMessage('', '');
    });

    areaSelect.addEventListener('change', syncCityFromArea);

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
            fillForm(address);
            return;
        }

        UI.setButtonLoading(button, true, 'Working...');

        try {
            if (action === 'default') {
                await API.patch('addresses/' + address.id + '/default', {});
                setMessage('success', 'Default address updated successfully.');
                await loadAddresses();
                return;
            }

            await API.del('addresses/' + address.id, {});
            setMessage('success', 'Address deleted successfully.');
            await loadAddresses();
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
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

            addressesPageState.currentPage = Number(button.getAttribute('data-page-target') || 1);
            loadAddresses();
        });
    }

    Promise.all([loadServiceAreas(), loadAddresses()]).catch(function (error) {
        setMessage('danger', UI.getErrorMessage(error));
    }).finally(function () {
        resetForm();
    });
})();
