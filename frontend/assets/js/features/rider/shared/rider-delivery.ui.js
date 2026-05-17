(function (global) {
    'use strict';

    function summarizeItems(delivery) {
        if (Array.isArray(delivery.items) && delivery.items.length) {
            return delivery.items.map(function (item) {
                return String(item.quantity) + 'x ' + String(item.product_name || 'Item');
            }).join(', ');
        }

        return 'Item summary is not available from the current rider deliveries feed.';
    }

    function customerName(delivery) {
        var name = delivery.customer_name || delivery.delivery_name || 'Customer information not available';
        var phone = delivery.customer_phone || delivery.delivery_phone || '';
        return name + (phone ? ' (' + phone + ')' : '');
    }

    function addressText(delivery) {
        if (delivery.full_address) {
            return String(delivery.full_address);
        }

        return 'Address details are not available from the current rider deliveries feed.';
    }

    function paymentStatusText(delivery) {
        if (delivery.payment_status) {
            return String(delivery.payment_status);
        }

        return 'Payment status not available';
    }

    function cancelReasonText(delivery) {
        if (delivery.cancel_reason) {
            return String(delivery.cancel_reason);
        }

        return 'Cancellation reason not available';
    }

    function failureReasonText(delivery) {
        var labels = {
            CUSTOMER_NOT_AVAILABLE: 'Customer not available',
            CUSTOMER_REFUSED: 'Customer refused delivery',
            NO_EMPTY_TANK_FOR_EXCHANGE: 'No empty tank for exchange',
            WRONG_ADDRESS: 'Wrong address',
            OTHER: 'Other'
        };
        var reason = String(delivery.failure_reason || '');
        return labels[reason] || 'Failure reason not available';
    }



    function scheduleText(delivery) {
        var date = delivery.delivery_date || 'No date';
        var slot = delivery.slot_label || delivery.time_slot || 'Not available';
        return date + ' | ' + slot;
    }

    function scheduleBadge(delivery) {
        var state = String(delivery.slot_state || '');
        if (state === 'OVERDUE') {
            return '<span class="badge text-bg-danger">Overdue</span>';
        }

        if (state === 'CURRENT') {
            return '<span class="badge text-bg-success">Current slot</span>';
        }

        if (state === 'UPCOMING') {
            return '<span class="badge text-bg-secondary">Upcoming</span>';
        }

        return '';
    }

    function groupDeliveries(deliveries) {
        var list = Array.isArray(deliveries) ? deliveries.slice() : [];
        var activeDeliveries = list.filter(function (delivery) {
            return delivery.order_status === 'Out for Delivery';
        });

        return {
            activeDeliveries: activeDeliveries,
            assigned: list.filter(function (delivery) {
                return delivery.order_status === 'Assigned';
            }),
            delivered: list.filter(function (delivery) {
                return delivery.order_status === 'Delivered';
            }),
            failed: list.filter(function (delivery) {
                return delivery.order_status === 'Failed';
            }),
            cancelled: list.filter(function (delivery) {
                return delivery.order_status === 'Cancelled';
            })
        };
    }

    function deliveryCard(delivery, options) {
        var config = options || {};
        var canStart = !!config.canStart;
        var canComplete = !!config.canComplete;
        var actionLabel = config.actionLabel || '';
        var action = config.action || '';
        var actionClass = action === 'complete' ? 'btn-success' : 'btn-aj';
        var disabledAttr = config.disabled ? 'disabled' : '';

        var orderLabel = delivery.order_number || ('#' + delivery.order_id);

        return '' +
            '<article class="customer-panel mb-3" data-order-id="' + UI.escapeHtml(delivery.order_id) + '">' +
            '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
            '<div>' +
            '<div class="customer-page-kicker mb-2">Order ' + UI.escapeHtml(orderLabel) + '</div>' +
            '<h3 class="h5 mb-2">' + UI.escapeHtml(customerName(delivery)) + '</h3>' +
            '<div class="mb-2">' + AppUI.statusBadge(delivery.order_status) + '</div>' +
            '<div class="small customer-muted mb-1">Address: ' + UI.escapeHtml(addressText(delivery)) + '</div>' +
            '<div class="small customer-muted mb-1">Schedule: ' + UI.escapeHtml(scheduleText(delivery)) + ' ' + scheduleBadge(delivery) + '</div>' +
            '</div>' +
            '<div class="d-flex flex-column gap-2 align-items-lg-end justify-content-between">' +
            '<div class="text-lg-end">' +
            '<div class="fw-semibold">' + UI.money(delivery.total_amount) + '</div>' +
            '<div class="small customer-muted">Created: ' + UI.dateTime(delivery.order_created_at) + '</div>' +
            '</div>' +
            '<div class="d-flex gap-2 flex-wrap justify-content-lg-end">' +
            '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="view">View</button>' +
            (action ? '<button type="button" class="btn ' + actionClass + ' btn-sm" data-action="' + action + '" ' + disabledAttr + '>' + UI.escapeHtml(actionLabel) + '</button>' : '') +
            '</div>' +
            '</div>' +
            '</div>' +
            ((canStart || canComplete) ? '<div class="d-none" data-role="action-flags" data-can-start="' + (canStart ? '1' : '0') + '" data-can-complete="' + (canComplete ? '1' : '0') + '"></div>' : '') +
            '</article>';
    }

    function deliveryCardSkeleton() {
        return '' +
            '<article class="customer-panel mb-3 skeleton-loader">' +
            '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
            '<div class="w-100" style="max-width: 400px;">' +
            '<div class="skeleton-line mb-2" style="width: 30%; height: 16px;"></div>' +
            '<div class="skeleton-line mb-3" style="width: 50%; height: 24px;"></div>' +
            '<div class="skeleton-line mb-3" style="width: 20%; height: 24px; border-radius: 12px;"></div>' +
            '<div class="skeleton-line mb-2" style="width: 80%; height: 14px;"></div>' +
            '<div class="skeleton-line mb-2" style="width: 70%; height: 14px;"></div>' +
            '<div class="skeleton-line mb-2" style="width: 60%; height: 14px;"></div>' +
            '<div class="skeleton-line mb-2" style="width: 75%; height: 14px;"></div>' +
            '<div class="skeleton-line mb-1" style="width: 40%; height: 14px;"></div>' +
            '</div>' +
            '<div class="d-flex flex-column gap-2 align-items-lg-end justify-content-between w-100" style="max-width: 200px;">' +
            '<div class="text-lg-end w-100 d-flex flex-column align-items-lg-end">' +
            '<div class="skeleton-line mb-2" style="width: 60%; height: 20px;"></div>' +
            '<div class="skeleton-line mb-1" style="width: 80%; height: 14px;"></div>' +
            '</div>' +
            '<div class="d-flex gap-2 flex-wrap justify-content-lg-end w-100">' +
            '<div class="skeleton-line" style="width: 70px; height: 32px; border-radius: 4px;"></div>' +
            '<div class="skeleton-line" style="width: 120px; height: 32px; border-radius: 4px;"></div>' +
            '</div>' +
            '</div>' +
            '</div>' +
            '</article>';
    }

    function deliveryModalBody(delivery) {
        var itemsMarkup = Array.isArray(delivery.items) && delivery.items.length
            ? '<div class="d-flex flex-column gap-2">' + delivery.items.map(function (item) {
                return '<div class="customer-soft-box"><div class="fw-semibold">' + UI.escapeHtml(item.product_name || 'Item') + '</div><div class="small customer-muted">' + UI.escapeHtml(String(item.quantity)) + ' qty | ' + UI.escapeHtml(item.purchase_type || delivery.purchase_type || 'PURCHASE') + '</div><div class="small customer-muted">' + UI.money(item.subtotal) + '</div></div>';
            }).join('') + '</div>'
            : '<div class="fw-semibold">No item details available</div>';

        var missingQty       = Number(delivery.missing_empty_qty || 0);
        var additionalCharge = Number(delivery.additional_charge || 0);
        var baseAmount       = Number(delivery.total_amount || 0);
        var isReconciled     = missingQty > 0 && additionalCharge > 0;

        var reconcileMarkup = isReconciled
            ? '<div class="col-12">' +
              '<div class="alert alert-warning border-0 p-3 mb-0" role="alert">' +
              '<div class="customer-page-kicker mb-2">Missing Empty Cylinder Charge</div>' +
              '<div class="d-flex justify-content-between mb-1">' +
              '<span class="small">Base Amount (' + UI.escapeHtml(String(delivery.purchase_type || '')) + ')</span>' +
              '<span class="fw-semibold">' + UI.money(baseAmount) + '</span>' +
              '</div>' +
              '<div class="d-flex justify-content-between mb-2">' +
              '<span class="small">' + UI.escapeHtml(String(missingQty)) + ' missing empty cylinder' + (missingQty !== 1 ? 's' : '') + ' &times; charge difference</span>' +
              '<span class="fw-semibold text-danger">+ ' + UI.money(additionalCharge) + '</span>' +
              '</div>' +
              '<hr class="my-2">' +
              '<div class="d-flex justify-content-between">' +
              '<span class="fw-bold">Final Total Collected</span>' +
              '<span class="fw-bold">' + UI.money(baseAmount + additionalCharge) + '</span>' +
              '</div>' +
              '</div>' +
              '</div>'
            : '';

        return '' +
            '<div class="row g-3">' +
            '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Customer</div><div class="fw-semibold">' + UI.escapeHtml(customerName(delivery)) + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Address</div><div class="fw-semibold">' + UI.escapeHtml(addressText(delivery)) + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Delivery Schedule</div><div class="fw-semibold">' + UI.escapeHtml(scheduleText(delivery)) + '</div><div class="mt-2">' + scheduleBadge(delivery) + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Payment Status</div><div class="fw-semibold">' + UI.escapeHtml(paymentStatusText(delivery)) + '</div></div></div>' +
            '<div class="col-12"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Items</div>' + itemsMarkup + '</div></div>' +
            '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Assigned</div><div class="fw-semibold">' + UI.dateTime(delivery.assigned_at) + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Started</div><div class="fw-semibold">' + UI.dateTime(delivery.started_at) + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Delivered</div><div class="fw-semibold">' + UI.dateTime(delivery.delivered_at) + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Failed</div><div class="fw-semibold">' + UI.dateTime(delivery.failed_at) + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Status</div><div class="fw-semibold">' + UI.escapeHtml(delivery.order_status || 'Not available') + '</div></div></div>' +
            (delivery.order_status === 'Failed'
                ? '<div class="col-12"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Failure</div><div class="fw-semibold">' + UI.escapeHtml(failureReasonText(delivery)) + '</div><div class="small customer-muted">' + UI.escapeHtml(delivery.failure_notes || '') + '</div></div></div>'
                : '') +
            (delivery.order_status === 'Cancelled'
                ? '<div class="col-12"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Cancellation</div><div class="fw-semibold">' + UI.escapeHtml(cancelReasonText(delivery)) + '</div></div></div>'
                : '') +
            reconcileMarkup +
            '</div>';
    }

    global.RiderDeliveryUI = {
        groupDeliveries: groupDeliveries,
        deliveryCard: deliveryCard,
        deliveryCardSkeleton: deliveryCardSkeleton,
        deliveryModalBody: deliveryModalBody
    };
})(window);
