(function (global) {
    'use strict';

    function listAddresses() {
        return global.API.get('addresses').then(function (response) {
            return global.UI.payloadOf(response).addresses || [];
        });
    }

    function listServiceAreas() {
        return global.API.get('service-areas').then(function (response) {
            return global.UI.payloadOf(response).service_areas || [];
        });
    }

    function createAddress(payload) {
        return global.API.post('addresses', payload).then(function (response) {
            return global.UI.payloadOf(response).address || {};
        });
    }

    function updateAddress(addressId, payload) {
        return global.API.put('addresses/' + addressId, payload).then(function (response) {
            return global.UI.payloadOf(response).address || {};
        });
    }

    function setDefaultAddress(addressId) {
        return global.API.patch('addresses/' + addressId + '/default', {}).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function deleteAddress(addressId) {
        return global.API.del('addresses/' + addressId, {}).then(function (response) {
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
