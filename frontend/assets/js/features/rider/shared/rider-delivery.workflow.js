(function (global) {
    'use strict';

    function startDelivery(orderId, options) {
        return global.API.post('staff/start', {
            order_id: Number(orderId)
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function completeDelivery(orderId, options) {
        var payload = {
            order_id: Number(orderId)
        };

        return global.API.post('staff/complete', payload, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function failDelivery(orderId, failureReason, failureNotes, options) {
        return global.API.post('staff/fail', {
            order_id: Number(orderId),
            failure_reason: failureReason,
            failure_notes: failureNotes || ''
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }



    function buildFailurePayload(failureReason, failureNotes) {
        var normalizedReason = String(failureReason || '').trim();
        var normalizedNotes = String(failureNotes || '').trim();

        if (!normalizedReason) {
            throw new Error('Choose a failure reason.');
        }

        if (normalizedReason === 'OTHER' && !normalizedNotes) {
            throw new Error('Enter failure notes when reason is Other.');
        }

        return {
            failureReason: normalizedReason,
            failureNotes: normalizedNotes
        };
    }

    global.RiderDeliveryWorkflow = {
        startDelivery: startDelivery,
        completeDelivery: completeDelivery,
        failDelivery: failDelivery,
        buildFailurePayload: buildFailurePayload
    };
})(window);
