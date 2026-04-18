(function (global) {
    'use strict';

    function listDeliveries() {
        return global.API.get('staff/deliveries').then(function (response) {
            return global.UI.payloadOf(response).deliveries || [];
        });
    }

    function getAvailability() {
        return global.API.get('staff/availability').then(function (response) {
            return global.UI.payloadOf(response).availability || null;
        });
    }

    function updateAvailability(availability) {
        return global.API.patch('staff/availability', {
            availability: availability
        }).then(function (response) {
            return global.UI.payloadOf(response).availability || availability;
        });
    }

    function startDelivery(orderId) {
        return global.API.post('staff/start', {
            order_id: Number(orderId)
        }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function completeDelivery(orderId, emptyReceived) {
        return global.API.post('staff/complete', {
            order_id: Number(orderId),
            empty_received: !!emptyReceived
        }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.RiderDashboardApi = {
        getAvailability: getAvailability,
        listDeliveries: listDeliveries,
        updateAvailability: updateAvailability,
        startDelivery: startDelivery,
        completeDelivery: completeDelivery
    };
})(window);
