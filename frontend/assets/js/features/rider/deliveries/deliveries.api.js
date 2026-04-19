(function (global) {
    'use strict';

    function buildListPath(status, page, pageSize) {
        return 'staff/deliveries?status=' + encodeURIComponent(String(status || 'active')) +
            '&page=' + encodeURIComponent(String(page || 1)) +
            '&per_page=' + encodeURIComponent(String(pageSize || 5));
    }

    function getAvailability() {
        return global.API.get('staff/availability').then(function (response) {
            return global.UI.payloadOf(response).availability || null;
        });
    }

    function listSummaryDeliveries() {
        return global.API.get('staff/deliveries?page=1&per_page=100').then(function (response) {
            return global.UI.payloadOf(response).deliveries || [];
        });
    }

    function listDeliveries(status, page, pageSize) {
        return global.API.get(buildListPath(status, page, pageSize)).then(function (response) {
            return global.UI.payloadOf(response).deliveries || [];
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

    global.RiderDeliveriesApi = {
        getAvailability: getAvailability,
        listSummaryDeliveries: listSummaryDeliveries,
        listDeliveries: listDeliveries,
        startDelivery: startDelivery,
        completeDelivery: completeDelivery
    };
})(window);
