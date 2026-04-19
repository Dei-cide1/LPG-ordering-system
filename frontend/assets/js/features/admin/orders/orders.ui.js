(function (global) {
    'use strict';

    function filterOrders(orderCache, filters) {
        var status = filters.status || '';
        var timeSlot = filters.timeSlot || '';
        var search = String(filters.search || '').trim().toLowerCase();

        return (Array.isArray(orderCache) ? orderCache : []).filter(function (order) {
            var matchesStatus = !status || order.status === status;
            var matchesTimeSlot = !timeSlot || String(order.time_slot || '') === timeSlot;
            var haystack = String(order.id) + ' ' + String(order.customer_id);
            var matchesSearch = !search || haystack.toLowerCase().indexOf(search) !== -1;
            return matchesStatus && matchesTimeSlot && matchesSearch;
        });
    }

    function getTimeSlotOptions(orderCache) {
        var seen = {};

        return (Array.isArray(orderCache) ? orderCache : []).reduce(function (slots, order) {
            var slot = String(order && order.time_slot || '').trim();
            if (!slot || seen[slot]) {
                return slots;
            }

            seen[slot] = true;
            slots.push(slot);
            return slots;
        }, []).sort();
    }

    function buildStaffOptions(staffCache) {
        return '<option value="">Select rider</option>' + (Array.isArray(staffCache) ? staffCache : []).map(function (member) {
            return '<option value="' + member.id + '">' +
                global.UI.escapeHtml(member.name) + ' (' + global.UI.escapeHtml(member.availability) + ')' +
            '</option>';
        }).join('');
    }

    function renderOrdersList(container, orders, staffCache) {
        if (!container) {
            return;
        }

        container.innerHTML = '';

        if (!orders.length) {
            global.UI.renderEmpty(container, 'No orders available', 'No orders matched the current filters.');
            return;
        }

        var options = buildStaffOptions(staffCache);

        orders.forEach(function (order) {
            var card = document.createElement('article');
            card.className = 'border rounded-3 p-3 mb-3';
            card.setAttribute('data-order-id', order.id);
            card.innerHTML =
                '<div class="d-flex flex-column flex-xl-row justify-content-between gap-3">' +
                    '<div>' +
                        '<h2 class="h5 mb-1">Order #' + order.id + '</h2>' +
                        '<div class="text-secondary small mb-2">Customer #' + order.customer_id + ' | ' + global.UI.dateTime(order.created_at) + '</div>' +
                        '<div class="mb-2">' + global.AppUI.statusBadge(order.status) + '</div>' +
                        '<div class="small text-secondary">Time slot: ' + global.UI.escapeHtml(order.time_slot || 'Not available') + '</div>' +
                        '<div class="fw-semibold">Total: ' + global.UI.money(order.total_amount) + '</div>' +
                    '</div>' +
                    '<div class="row g-2 align-items-end" style="min-width:320px">' +
                        '<div class="col-12"><label class="form-label small">Assign rider</label><select data-role="staff" class="form-select form-select-sm">' + options + '</select></div>' +
                        '<div class="col-12"><input data-role="notes" type="text" class="form-control form-control-sm" placeholder="Assignment notes"></div>' +
                        '<div class="col-12 d-grid"><button type="button" class="btn btn-primary btn-sm" data-action="assign" ' + (order.status === 'Pending' ? '' : 'disabled') + '>Assign Order</button></div>' +
                    '</div>' +
                '</div>';
            container.appendChild(card);
        });
    }

    global.AdminOrdersUI = {
        filterOrders: filterOrders,
        getTimeSlotOptions: getTimeSlotOptions,
        renderOrdersList: renderOrdersList
    };
})(window);
