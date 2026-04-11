(function (global) {
    'use strict';

    function payloadOf(response) {
        return response && response.data ? response.data : (response || {});
    }

    function money(value) {
        return 'PHP ' + Number(value || 0).toLocaleString('en-PH', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function dateTime(value) {
        if (!value) {
            return 'Not available';
        }

        var parsed = new Date(value);
        if (isNaN(parsed.getTime())) {
            return String(value);
        }

        return parsed.toLocaleString('en-PH', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        });
    }

    function setAlert(node, type, message) {
        if (!node) {
            return;
        }

        if (!message) {
            node.className = 'alert d-none';
            node.textContent = '';
            return;
        }

        node.className = 'alert alert-' + type;
        node.textContent = message;
    }

    function getErrorMessage(error) {
        if (!error) {
            return 'Request failed.';
        }

        if (error.errors && Array.isArray(error.errors.missing) && error.errors.missing.length) {
            return (error.message || 'Validation failed.') + ' Missing: ' + error.errors.missing.join(', ');
        }

        return error.message || 'Request failed.';
    }

    function renderEmpty(container, title, text) {
        container.innerHTML = '' +
            '<div class="border rounded-4 bg-light p-4 text-center">' +
                '<h2 class="h5 mb-2">' + title + '</h2>' +
                '<p class="text-secondary mb-0">' + text + '</p>' +
            '</div>';
    }

    function bindLogout(buttonId) {
        var button = document.getElementById(buttonId);
        if (!button) {
            return;
        }

        button.addEventListener('click', function () {
            global.Auth.logout(true);
        });
    }

    function loadAddresses(selectId, includePlaceholder) {
        var select = document.getElementById(selectId);
        if (!select) {
            return Promise.resolve([]);
        }

        return global.API.get('addresses').then(function (response) {
            var addresses = payloadOf(response).addresses || [];
            select.innerHTML = includePlaceholder === false ? '' : '<option value="">Select an address</option>';

            addresses.forEach(function (address) {
                var option = document.createElement('option');
                option.value = address.id;
                option.textContent = address.label + ' - ' + address.house_street + ', ' + address.city;

                if (Number(address.is_default) === 1) {
                    option.selected = true;
                }

                select.appendChild(option);
            });

            return addresses;
        });
    }

    global.UI = {
        payloadOf: payloadOf,
        money: money,
        dateTime: dateTime,
        setAlert: setAlert,
        getErrorMessage: getErrorMessage,
        renderEmpty: renderEmpty,
        bindLogout: bindLogout,
        loadAddresses: loadAddresses
    };
})(window);
