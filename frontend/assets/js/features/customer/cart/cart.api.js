(function (global) {
    'use strict';

    function getCart() {
        return global.API.get('cart').then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateCartItem(payload) {
        return global.API.put('cart', payload).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function removeCartItem(productId) {
        return global.API.del('cart', { product_id: productId }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function checkout(payload) {
        return global.API.post('orders/checkout', payload).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function listAddresses() {
        return global.API.get('addresses').then(function (response) {
            return global.UI.payloadOf(response).addresses || [];
        });
    }

    global.CustomerCartApi = {
        getCart: getCart,
        updateCartItem: updateCartItem,
        removeCartItem: removeCartItem,
        checkout: checkout,
        listAddresses: listAddresses
    };
})(window);
