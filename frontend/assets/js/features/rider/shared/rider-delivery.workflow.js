(function (global) {
    'use strict';

    function startDelivery(orderId, options) {
        return global.API.post('staff/start', {
            order_id: Number(orderId)
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function completeDelivery(orderId, returnedQty, options) {
        var payload = {
            order_id: Number(orderId)
        };

        if (returnedQty !== null && typeof returnedQty !== 'undefined') {
            payload.returned_qty = Number(returnedQty);
        }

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

    function validateReturnedQty(delivery, returnedQty) {
        var expectedReturn = Number(delivery && delivery.expected_return || 0);

        if (!Number.isInteger(returnedQty) || returnedQty < 0) {
            return {
                isValid: false,
                message: 'Returned quantity must be zero or more.'
            };
        }

        if (expectedReturn > 0 && returnedQty > expectedReturn) {
            return {
                isValid: false,
                message: 'Returned quantity cannot exceed the expected return.'
            };
        }

        return {
            isValid: true,
            returnedQty: returnedQty
        };
    }

    function applyReturnedQtyDraft(deliveries, selectedDelivery, rawValue) {
        var returnedQty = Number(rawValue || 0);
        var validation = validateReturnedQty(selectedDelivery, returnedQty);

        if (!validation.isValid) {
            throw new Error(validation.message);
        }

        return {
            returnedQty: returnedQty,
            deliveries: (Array.isArray(deliveries) ? deliveries : []).map(function (item) {
                if (Number(item.order_id) !== Number(selectedDelivery.order_id)) {
                    return item;
                }

                return Object.assign({}, item, {
                    draft_returned_qty: returnedQty
                });
            }),
            selectedDelivery: Object.assign({}, selectedDelivery, {
                draft_returned_qty: returnedQty
            })
        };
    }

    function getReturnedQtyForCompletion(delivery, rawValue) {
        var requiresReturn = Number(delivery.requires_return || 0) === 1;
        var returnIsPending = requiresReturn && String(delivery.return_status || 'PENDING') === 'PENDING';

        if (!returnIsPending) {
            return null;
        }

        var returnedQty = Number(
            typeof rawValue !== 'undefined' && rawValue !== null
                ? rawValue
                : delivery.draft_returned_qty || 0
        );
        var validation = validateReturnedQty(delivery, returnedQty);

        if (!validation.isValid) {
            throw new Error(validation.message);
        }

        return returnedQty;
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
        validateReturnedQty: validateReturnedQty,
        applyReturnedQtyDraft: applyReturnedQtyDraft,
        getReturnedQtyForCompletion: getReturnedQtyForCompletion,
        buildFailurePayload: buildFailurePayload
    };
})(window);
