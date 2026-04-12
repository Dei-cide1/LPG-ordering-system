(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var ordersList = document.getElementById('ordersList');
    var statusFilter = document.getElementById('statusFilter');
    var searchFilter = document.getElementById('searchFilter');
    var refreshOrdersBtn = document.getElementById('refreshOrdersBtn');
    var orderCache = [];
    var staffCache = [];

    if (!ordersList) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function filteredOrders() {
        var status = statusFilter ? statusFilter.value : '';
        var search = (searchFilter ? searchFilter.value : '').trim().toLowerCase();

        return orderCache.filter(function (order) {
            var matchesStatus = !status || order.status === status;
            var haystack = String(order.id) + ' ' + String(order.customer_id);
            var matchesSearch = !search || haystack.toLowerCase().indexOf(search) !== -1;
            return matchesStatus && matchesSearch;
        });
    }

    function renderOrders() {
        var orders = filteredOrders();
        ordersList.innerHTML = '';

        if (!orders.length) {
            UI.renderEmpty(ordersList, 'No orders available', 'No orders matched the current filters.');
            return;
        }

        orders.forEach(function (order) {
            var options = '<option value="">Select staff</option>' + staffCache.map(function (member) {
                return '<option value="' + member.id + '">' + UI.escapeHtml(member.name) + ' (' + UI.escapeHtml(member.availability) + ')</option>';
            }).join('');

            var card = document.createElement('article');
            card.className = 'border rounded-3 p-3 mb-3';
            card.setAttribute('data-order-id', order.id);
            card.innerHTML =
                '<div class="d-flex flex-column flex-xl-row justify-content-between gap-3">' +
                    '<div>' +
                        '<h2 class="h5 mb-1">Order #' + order.id + '</h2>' +
                        '<div class="text-secondary small mb-2">Customer #' + order.customer_id + ' | ' + UI.dateTime(order.created_at) + '</div>' +
                        '<div class="mb-2">' + UI.statusBadge(order.status) + '</div>' +
                        '<div class="small text-secondary">Time slot: ' + UI.escapeHtml(order.time_slot || 'Not available') + '</div>' +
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
    }

    async function loadPage() {
        try {
            var responses = await Promise.all([
                API.get('admin/orders'),
                API.get('admin/staff')
            ]);
            orderCache = UI.payloadOf(responses[0]).orders || [];
            staffCache = UI.payloadOf(responses[1]).staff || [];
            renderOrders();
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

        setMessage('', '');
        UI.setButtonLoading(button, true, 'Assigning...');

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
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    if (statusFilter) {
        statusFilter.addEventListener('change', renderOrders);
    }
    if (searchFilter) {
        searchFilter.addEventListener('input', renderOrders);
    }
    if (refreshOrdersBtn) {
        refreshOrdersBtn.addEventListener('click', loadPage);
    }

    loadPage();
})();
