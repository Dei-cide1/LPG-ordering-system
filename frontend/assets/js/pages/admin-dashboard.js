(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var usersPanel = document.getElementById('usersPanel');
    var staffPanel = document.getElementById('staffPanel');
    var deliveriesPanel = document.getElementById('deliveriesPanel');
    var monitoringPanel = document.getElementById('monitoringPanel');

    if (!usersPanel || !staffPanel || !deliveriesPanel || !monitoringPanel) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderUsers(users) {
        if (!users.length) {
            UI.renderEmpty(usersPanel, 'No users', 'User records will appear here.');
            return;
        }

        usersPanel.innerHTML =
            '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>ID</th><th>Name</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>' +
            users.map(function (user) {
                var nextStatus = user.status === 'active' ? 'inactive' : 'active';
                return '<tr data-user-id="' + user.id + '"><td>' + user.id + '</td><td>' + UI.escapeHtml(user.name) + '</td><td>' + UI.escapeHtml(UI.roleLabel(user.role)) + '</td><td>' + UI.statusBadge(user.status) + '</td><td><button type="button" class="btn btn-outline-secondary btn-sm" data-action="user-status" data-status="' + nextStatus + '">Set ' + nextStatus + '</button></td></tr>';
            }).join('') +
            '</tbody></table></div>';
    }

    function renderStaff(staff) {
        if (!staff.length) {
            UI.renderEmpty(staffPanel, 'No riders', 'Rider records will appear here.');
            return;
        }

        staffPanel.innerHTML =
            '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>ID</th><th>Name</th><th>Availability</th><th></th></tr></thead><tbody>' +
            staff.map(function (member) {
                var nextAvailability = member.availability === 'Available' ? 'Unavailable' : 'Available';
                return '<tr data-staff-id="' + member.id + '"><td>' + member.id + '</td><td>' + UI.escapeHtml(member.name) + '</td><td>' + UI.statusBadge(member.availability) + '</td><td><button type="button" class="btn btn-outline-primary btn-sm" data-action="staff-availability" data-availability="' + nextAvailability + '">Set ' + nextAvailability + '</button></td></tr>';
            }).join('') +
            '</tbody></table></div>';
    }

    function renderDeliveries(deliveries) {
        if (!deliveries.length) {
            UI.renderEmpty(deliveriesPanel, 'No deliveries', 'Assigned and completed deliveries will appear here.');
            return;
        }

        deliveriesPanel.innerHTML =
            '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>Order</th><th>Assigned Rider</th><th>Status</th><th>Assigned</th><th>Delivered</th></tr></thead><tbody>' +
            deliveries.map(function (delivery) {
                return '<tr><td>#' + UI.escapeHtml(delivery.order_id) + '</td><td>' + UI.escapeHtml(delivery.staff_name || delivery.staff_id) + '</td><td>' + UI.statusBadge(delivery.order_status) + '</td><td>' + UI.dateTime(delivery.assigned_at) + '</td><td>' + UI.dateTime(delivery.delivered_at) + '</td></tr>';
            }).join('') +
            '</tbody></table></div>';
    }

    function renderMonitoring(emptyMonitoring, missingTanks) {
        monitoringPanel.innerHTML =
            '<div class="row g-3">' +
                '<div class="col-12"><div class="border rounded-3 p-3 bg-light"><h3 class="h6 mb-2">Empty Tank Monitoring</h3><pre class="mb-0 small">' + UI.escapeHtml(JSON.stringify(emptyMonitoring || {}, null, 2)) + '</pre></div></div>' +
                '<div class="col-12"><div class="border rounded-3 p-3 bg-light"><h3 class="h6 mb-2">Missing Tanks</h3><pre class="mb-0 small">' + UI.escapeHtml(JSON.stringify(missingTanks || {}, null, 2)) + '</pre></div></div>' +
            '</div>';
    }

    async function loadPage() {
        try {
            var responses = await Promise.all([
                API.get('admin/users'),
                API.get('admin/staff'),
                API.get('admin/deliveries'),
                API.get('admin/empty-tanks'),
                API.get('admin/tanks/missing')
            ]);

            renderUsers(UI.payloadOf(responses[0]).users || []);
            renderStaff(UI.payloadOf(responses[1]).staff || []);
            renderDeliveries(UI.payloadOf(responses[2]).deliveries || []);
            renderMonitoring(UI.payloadOf(responses[3]).monitoring || {}, UI.payloadOf(responses[4]) || {});
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    document.body.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action]');
        if (!button) {
            return;
        }

        setMessage('', '');
        UI.setButtonLoading(button, true, 'Saving...');

        try {
            if (button.getAttribute('data-action') === 'user-status') {
                var userRow = button.closest('[data-user-id]');
                await API.patch('admin/users', {
                    user_id: Number(userRow.getAttribute('data-user-id')),
                    status: button.getAttribute('data-status')
                });
                setMessage('success', 'User status updated successfully.');
            } else {
                var staffRow = button.closest('[data-staff-id]');
                await API.patch('admin/staff', {
                    staff_id: Number(staffRow.getAttribute('data-staff-id')),
                    availability: button.getAttribute('data-availability')
                });
                setMessage('success', 'Rider availability updated successfully.');
            }

            await loadPage();
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    loadPage();
})();
