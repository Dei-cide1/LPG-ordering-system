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

    function getCartSummary() {
        return global.API.get('cart').then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function checkout(payload) {
        return global.API.post('orders/checkout', payload).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function buyNow(payload) {
        return global.API.post('orders/buy-now', payload).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function createAddress(payload) {
        return global.API.post('addresses', payload).then(function (response) {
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
