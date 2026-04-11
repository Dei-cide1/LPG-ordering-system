(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var ordersList = document.getElementById('ordersList');

    if (!ordersList) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    async function loadPage() {
        try {
            var ordersResponse = await API.get('admin/orders');
            var staffResponse = await API.get('admin/staff');
            var orders = UI.payloadOf(ordersResponse).orders || [];
            var staff = UI.payloadOf(staffResponse).staff || [];

            ordersList.innerHTML = '';

            if (!orders.length) {
                UI.renderEmpty(ordersList, 'No orders available', 'Orders will appear here when customers place them.');
                return;
            }

            orders.forEach(function (order) {
                var card = document.createElement('article');
                var options = '<option value="">Select staff</option>' + staff.map(function (member) {
                    return '<option value="' + member.id + '">' + member.name + ' (' + member.availability + ')</option>';
                }).join('');

                card.className = 'border rounded-3 p-3 mb-3';
                card.setAttribute('data-order-id', order.id);
                card.innerHTML =
                    '<div class="d-flex flex-column flex-xl-row justify-content-between gap-3">' +
                        '<div>' +
                            '<h2 class="h5 mb-1">Order #' + order.id + '</h2>' +
                            '<div class="text-secondary small mb-2">Customer #' + order.customer_id + ' • ' + UI.dateTime(order.created_at) + '</div>' +
                            '<div class="mb-2"><span class="badge text-bg-light border">' + order.status + '</span></div>' +
                            '<div class="small text-secondary">Time slot: ' + order.time_slot + '</div>' +
                            '<div class="fw-semibold">Total: ' + UI.money(order.total_amount) + '</div>' +
                        '</div>' +
                        '<div class="row g-2 align-items-end" style="min-width:320px">' +
                            '<div class="col-12"><label class="form-label small">Assign staff</label><select data-role="staff" class="form-select form-select-sm">' + options + '</select></div>' +
                            '<div class="col-12"><input data-role="notes" type="text" class="form-control form-control-sm" placeholder="Assignment notes"></div>' +
                            '<div class="col-12 d-grid"><button type="button" class="btn btn-primary btn-sm" data-action="assign" ' + (order.status === 'Pending' ? '' : 'disabled') + '>Assign Order</button></div>' +
                        '</div>' +
                    '</div>';
                ordersList.appendChild(card);
            });
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    ordersList.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action="assign"]');
        if (!button) {
            return;
        }

        var card = button.closest('[data-order-id]');
        var orderId = Number(card.getAttribute('data-order-id'));
        var staffId = Number(card.querySelector('[data-role="staff"]').value || 0);
        var notes = card.querySelector('[data-role="notes"]').value;

        try {
            if (!staffId) {
                throw new Error('Select a staff member first.');
            }

            await API.post('admin/assign-order', {
                order_id: orderId,
                staff_id: staffId,
                notes: notes
            });

            setMessage('success', 'Order assigned successfully.');
            await loadPage();
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    });

    loadPage();
})();
