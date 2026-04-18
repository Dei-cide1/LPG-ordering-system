(function (global) {
    'use strict';

    function listOrders() {
        return global.API.get('admin/orders').then(function (response) {
            return global.UI.payloadOf(response).orders || [];
        });
    }

    function listStaff() {
        return global.API.get('admin/staff').then(function (response) {
            return global.UI.payloadOf(response).staff || [];
        });
    }

    function assignOrder(payload) {
        return global.API.post('admin/assign-order', {
            order_id: Number(payload.order_id),
            staff_id: Number(payload.staff_id),
            notes: payload.notes || ''
        }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.AdminOrdersApi = {
        listOrders: listOrders,
        listStaff: listStaff,
        assignOrder: assignOrder
    };
})(window);
