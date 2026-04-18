(function (global) {
    'use strict';

    function listProducts() {
        return global.API.get('products').then(function (response) {
            var payload = global.UI.payloadOf(response);
            return Array.isArray(payload.products) ? payload.products : [];
        });
    }

    function getCartSummary() {
        return global.API.get('cart').then(function (response) {
            return global.UI.payloadOf(response) || { items: [], total: 0 };
        });
    }

    function getRewardsProgress() {
        return global.API.get('customer/rewards/progress').then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function addToCart(payload) {
        return global.API.post('cart', payload).then(function (response) {
            return global.UI.payloadOf(response) || { items: [], total: 0 };
        });
    }

    global.CustomerProductsApi = {
        listProducts: listProducts,
        getCartSummary: getCartSummary,
        getRewardsProgress: getRewardsProgress,
        addToCart: addToCart
    };
})(window);
