(function (global) {
    'use strict';

    function listOrders() {
        return global.API.get('orders').then(function (response) {
            return global.UI.payloadOf(response).orders || [];
        });
    }

    function getOrderDetail(orderId) {
        return global.API.get('orders/' + orderId).then(function (response) {
            return global.UI.payloadOf(response).order || {};
        });
    }

    function cancelOrder(orderId) {
        return global.API.post('orders/' + orderId + '/cancel', {});
    }

    function reorderOrder(orderId, payload) {
        return global.API.post('orders/' + orderId + '/reorder', payload).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function listAddresses() {
        return global.API.get('addresses').then(function (response) {
            return global.UI.payloadOf(response).addresses || [];
        });
    }

    global.CustomerOrdersApi = {
        listOrders: listOrders,
        getOrderDetail: getOrderDetail,
        cancelOrder: cancelOrder,
        reorderOrder: reorderOrder,
        listAddresses: listAddresses
    };
})(window);
