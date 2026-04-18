(function (global) {
    'use strict';

    function renderServiceAreaOptions(select, areas) {
        if (!select) {
            return;
        }

        select.innerHTML = '<option value="">Select a service area</option>';
        (Array.isArray(areas) ? areas : []).forEach(function (area) {
            var option = document.createElement('option');
            option.value = area.id;
            option.textContent = area.barangay_name + ', ' + area.city;
            option.dataset.city = area.city;
            option.dataset.barangayName = area.barangay_name;
            select.appendChild(option);
        });
    }

    function syncCityFromArea(areaSelect, cityInput) {
        if (!areaSelect || !cityInput) {
            return;
        }

        var selectedOption = areaSelect.options[areaSelect.selectedIndex];
        cityInput.value = selectedOption && selectedOption.dataset ? (selectedOption.dataset.city || '') : '';
    }

    function resetForm(form, hiddenId, areaSelect, cityInput) {
        if (form) {
            form.reset();
        }

        if (hiddenId) {
            hiddenId.value = '';
        }

        if (areaSelect) {
            areaSelect.value = '';
        }

        if (cityInput) {
            cityInput.value = '';
        }
    }

    function fillForm(address, formFields) {
        if (!address || !formFields) {
            return;
        }

        formFields.id.value = address.id;
        formFields.label.value = address.label || '';
        formFields.street.value = address.house_street || '';
        formFields.area.value = String(address.barangay_id || '');
        syncCityFromArea(formFields.area, formFields.city);

        if (!formFields.city.value) {
            formFields.city.value = address.city || '';
        }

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

    global.CustomerAddressesUI = {
        renderServiceAreaOptions: renderServiceAreaOptions,
        syncCityFromArea: syncCityFromArea,
        resetForm: resetForm,
        fillForm: fillForm,
        renderAddresses: renderAddresses
    };
})(window);
