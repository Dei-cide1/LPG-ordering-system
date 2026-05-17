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

    function deliveryCard(delivery) {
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
            '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="view">View Details</button>' +
            '</div>' +
            '</div>' +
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

    function deliveryModalBody(delivery, options) {
        var opts = options || {};
        var showReconcileInput = !!opts.showReconcileInput;
        var expectedEmptyQty  = Number(opts.expectedEmptyQty || 0);

        var orderLabel = delivery.order_number || ('ORD-' + delivery.order_id);
        var status     = String(delivery.order_status || '');
        var isFailed   = status === 'Failed';
        var isCancelled = status === 'Cancelled';

        // ── Header ───────────────────────────────────────────────
        // Exactly like customer: order# + status badge left, total right
        var headerHtml =
            '<div class="d-flex justify-content-between align-items-start gap-3 mb-3">' +
            '<div>' +
            '<h2 class="h4 mb-1">' + UI.escapeHtml(orderLabel) + '</h2>' +
            '<div class="text-secondary">' + AppUI.statusBadge(status) + '</div>' +
            '</div>' +
            '<div class="text-end">' +
            '<div class="small text-secondary">Total</div>' +
            '<div class="fw-semibold">' + UI.money(delivery.total_amount) + '</div>' +
            '</div>' +
            '</div>';

        // ── Timeline ──────────────────────────────────────────────
        // Rider steps: Assigned → Out for Delivery → Delivered
        var steps = ['Assigned', 'Out for Delivery', 'Delivered', 'Completed'];
        var currentIdx = steps.indexOf(status);
        var timelineHtml =
            '<div class="d-flex flex-wrap gap-2 align-items-center mb-3">' +
            steps.map(function (step, i) {
                var active = i <= currentIdx && !isFailed && !isCancelled;
                var cls = active
                    ? 'bg-success-subtle border-success text-success'
                    : 'bg-light text-secondary';
                return '<span class="badge border ' + cls + '">' + UI.escapeHtml(step) + '</span>';
            }).join('') +
            (isFailed    ? '<span class="badge text-bg-danger">Failed</span>'     : '') +
            (isCancelled ? '<span class="badge text-bg-secondary">Cancelled</span>' : '') +
            '</div>';

        // ── Delivery Details card ─────────────────────────────────
        // Matches customer: h6, name bold, phone small muted, address small muted
        var dName  = delivery.customer_name  || delivery.delivery_name  || '';
        var dPhone = delivery.customer_phone || delivery.delivery_phone || '';
        var dAddr  = delivery.full_address   || '';
        var detailsCardHtml =
            '<div class="card bg-light border-0 mb-3">' +
            '<div class="card-body">' +
            '<h3 class="h6 mb-2">Delivery Details</h3>' +
            '<div class="fw-semibold">'                          + UI.escapeHtml(dName)  + '</div>' +
            '<div class="text-secondary small mb-1">'            + UI.escapeHtml(dPhone) + '</div>' +
            '<div class="text-secondary small">'                 + UI.escapeHtml(dAddr)  + '</div>' +
            '</div></div>';

        // ── Info grid ─────────────────────────────────────────────
        // col-12 col-md-6 boxes with border rounded-3 p-3 h-100 — matches customer exactly
        var expectedQty = Number(delivery.expected_empty_qty || 0);
        var missingQty  = Number(delivery.missing_empty_qty  || 0);
        var returnStatus;
        if (expectedQty === 0) {
            returnStatus = 'No empty-cylinder return required';
        } else if (delivery.reconciliation_status === 'RECONCILED' && missingQty > 0) {
            returnStatus = 'Missing (' + missingQty + ' not returned)';
        } else if (delivery.reconciliation_status === 'RECONCILED') {
            returnStatus = 'Complete';
        } else if (delivery.delivered_at || delivery.order_status === 'Delivered') {
            // Delivered without explicit reconciliation recorded — all cylinders returned
            returnStatus = 'Complete';
        } else {
            returnStatus = 'Pending (' + expectedQty + ' expected)';
        }


        function infoBox(label, value) {
            return '<div class="col-12 col-md-6"><div class="border rounded-3 p-3 h-100">' +
                '<div class="small text-secondary">' + label + '</div>' +
                '<div class="fw-semibold">' + value + '</div>' +
                '</div></div>';
        }

        var infoGridHtml =
            '<div class="row g-3 mb-3">' +
            infoBox('Assigned',            UI.dateTime(delivery.assigned_at)) +
            infoBox('Started',             UI.dateTime(delivery.started_at)) +
            infoBox('Delivery Schedule',   UI.escapeHtml(scheduleText(delivery))) +
            infoBox('Payment',             UI.escapeHtml(paymentStatusText(delivery))) +
            infoBox('Purchase Type',       UI.escapeHtml(delivery.purchase_type || 'PURCHASE')) +
            '<div class="col-12"><div class="border rounded-3 p-3 h-100">' +
            '<div class="small text-secondary">Empty-cylinder return</div>' +
            '<div class="fw-semibold">' + UI.escapeHtml(returnStatus) + '</div>' +
            '</div></div>' +
            '</div>';

        // ── Items table ───────────────────────────────────────────
        // Matches customer: Product | Qty | Subtotal (3 cols, no Type)
        var items = Array.isArray(delivery.items) ? delivery.items : [];
        var itemsHtml = items.length
            ? '<div class="table-responsive"><table class="table table-sm align-middle">' +
              '<thead><tr><th>Product</th><th>Qty</th><th>Subtotal</th></tr></thead><tbody>' +
              items.map(function (item) {
                  return '<tr><td>' + UI.escapeHtml(item.product_name || ('Product #' + item.product_id)) +
                      '</td><td>' + Number(item.quantity || 0) +
                      '</td><td>' + UI.money(item.subtotal) + '</td></tr>';
              }).join('') + '</tbody></table></div>'
            : '<p class="text-secondary mb-0">No item breakdown available.</p>';

        // ── Reconciliation input ──────────────────────────────────
        // Queue only: EXCHANGE + Out for Delivery + expected_empty_qty > 0
        var reconcileInputHtml = showReconcileInput
            ? '<div class="alert alert-warning border border-warning p-3 mt-3 mb-0">' +
              '<div class="fw-semibold mb-2">Empty Cylinder Return</div>' +
              '<label class="form-label small mb-1" for="deliveryHistoryActualEmptyQty">' +
              'How many empty cylinders did the customer return?</label>' +
              '<div class="input-group">' +
              '<input type="number" class="form-control" id="deliveryHistoryActualEmptyQty"' +
              ' min="0" max="' + expectedEmptyQty + '" value="' + expectedEmptyQty + '" inputmode="numeric" />' +
              '<span class="input-group-text">of ' + expectedEmptyQty + ' expected</span>' +
              '</div>' +
              '<div class="form-text mt-1">Fewer returns = missing cylinder charge added to final amount.</div>' +
              '</div>'
            : '';

        // ── Reconciliation receipt ────────────────────────────────
        var addCharge = Number(delivery.additional_charge || 0);
        var baseAmt   = Number(delivery.total_amount || 0);
        var receiptHtml = (missingQty > 0 && addCharge > 0)
            ? '<div class="alert alert-warning border-0 p-3 mt-3 mb-0">' +
              '<div class="fw-semibold mb-2">Missing Empty Cylinder Charge</div>' +
              '<div class="d-flex justify-content-between mb-1">' +
              '<span class="small">Base Amount (' + UI.escapeHtml(String(delivery.purchase_type || '')) + ')</span>' +
              '<span class="fw-semibold">' + UI.money(baseAmt) + '</span></div>' +
              '<div class="d-flex justify-content-between mb-2">' +
              '<span class="small">' + missingQty + ' missing cylinder' + (missingQty !== 1 ? 's' : '') + ' &times; charge difference</span>' +
              '<span class="fw-semibold text-danger">+ ' + UI.money(addCharge) + '</span></div>' +
              '<hr class="my-2">' +
              '<div class="d-flex justify-content-between fw-bold">' +
              '<span>Final Total Collected</span><span>' + UI.money(baseAmt + addCharge) + '</span></div>' +
              '</div>'
            : '';

        // ── Failure section ───────────────────────────────────────
        var failureHtml = isFailed
            ? '<div class="border border-danger-subtle rounded-3 p-3 mt-3 bg-danger-subtle">' +
              '<div class="small text-secondary mb-1">Failure Reason</div>' +
              '<div class="fw-semibold">' + UI.escapeHtml(failureReasonText(delivery)) + '</div>' +
              (delivery.failure_notes ? '<div class="small text-secondary mt-1">' + UI.escapeHtml(delivery.failure_notes) + '</div>' : '') +
              '</div>'
            : '';

        return headerHtml +
            timelineHtml +
            detailsCardHtml +
            infoGridHtml +
            '<h3 class="h5 mb-3">Items</h3>' +
            itemsHtml +
            reconcileInputHtml +
            receiptHtml +
            failureHtml;
    }

    global.RiderDeliveryUI = {
        groupDeliveries: groupDeliveries,
        deliveryCard: deliveryCard,
        deliveryCardSkeleton: deliveryCardSkeleton,
        deliveryModalBody: deliveryModalBody
    };
})(window);
