(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var addRiderForm = document.getElementById('addRiderForm');
    var ridersPanel = document.getElementById('ridersPanel');
    var customersPanel = document.getElementById('customersPanel');
    var createRiderBtn = document.getElementById('createRiderBtn');
    var refreshRidersBtn = document.getElementById('refreshRidersBtn');
    var refreshCustomersBtn = document.getElementById('refreshCustomersBtn');

    if (!addRiderForm || !ridersPanel || !customersPanel) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function mergeRiders(users, staff) {
        var staffMap = {};

        (staff || []).forEach(function (member) {
            staffMap[member.id] = member;
        });

        return (users || []).map(function (user) {
            return Object.assign({}, user, staffMap[user.id] || {});
        });
    }

    function renderRiders(riders) {
        if (!riders.length) {
            UI.renderEmpty(ridersPanel, 'No riders found', 'Create a rider to populate this list.');
            return;
        }

        ridersPanel.innerHTML =
            '<div class="table-responsive"><table class="table align-middle table-sm">' +
                '<thead><tr><th>Rider</th><th>Contact</th><th>Status</th><th>Availability</th><th class="text-end">Actions</th></tr></thead>' +
                '<tbody>' +
                riders.map(function (rider) {
                    var nextStatus = rider.status === 'active' ? 'inactive' : 'active';
                    var nextAvailability = rider.availability === 'Available' ? 'Unavailable' : 'Available';

                    return '' +
                        '<tr data-rider-id="' + rider.id + '">' +
                            '<td>' +
                                '<div class="fw-semibold">' + UI.escapeHtml(rider.name || 'Unknown rider') + '</div>' +
                                '<div class="small text-secondary">' + UI.escapeHtml(rider.email || 'No email') + '</div>' +
                            '</td>' +
                            '<td>' + UI.escapeHtml(rider.contact_number || 'Not set') + '</td>' +
                            '<td>' + UI.statusBadge(rider.status || 'inactive') + '</td>' +
                            '<td>' + UI.statusBadge(rider.availability || 'Unavailable') + '</td>' +
                            '<td class="text-end">' +
                                '<div class="d-inline-flex flex-wrap justify-content-end gap-2">' +
                                    '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="status" data-status="' + nextStatus + '">Set ' + nextStatus + '</button>' +
                                    '<button type="button" class="btn btn-outline-primary btn-sm" data-action="availability" data-availability="' + nextAvailability + '">Set ' + nextAvailability + '</button>' +
                                '</div>' +
                            '</td>' +
                        '</tr>';
                }).join('') +
                '</tbody>' +
            '</table></div>';
    }

    function renderCustomers(customers) {
        if (!customers.length) {
            UI.renderEmpty(customersPanel, 'No customers found', 'Registered customer accounts will appear here.');
            return;
        }

        customersPanel.innerHTML =
            '<div class="table-responsive"><table class="table align-middle table-sm">' +
                '<thead><tr><th>Customer</th><th>Contact</th><th>Status</th><th class="text-end">Actions</th></tr></thead>' +
                '<tbody>' +
                customers.map(function (customer) {
                    var nextStatus = customer.status === 'active' ? 'inactive' : 'active';

                    return '' +
                        '<tr data-customer-id="' + customer.id + '">' +
                            '<td>' +
                                '<div class="fw-semibold">' + UI.escapeHtml(customer.name || 'Unknown customer') + '</div>' +
                                '<div class="small text-secondary">' + UI.escapeHtml(customer.email || 'No email') + '</div>' +
                            '</td>' +
                            '<td>' + UI.escapeHtml(customer.contact_number || 'Not set') + '</td>' +
                            '<td>' + UI.statusBadge(customer.status || 'inactive') + '</td>' +
                            '<td class="text-end">' +
                                '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="customer-status" data-status="' + nextStatus + '">Set ' + nextStatus + '</button>' +
                            '</td>' +
                        '</tr>';
                }).join('') +
                '</tbody>' +
            '</table></div>';
    }

    async function loadRiders() {
        try {
            var responses = await Promise.all([
                API.get('admin/users?role=staff'),
                API.get('admin/staff')
            ]);

            var users = UI.payloadOf(responses[0]).users || [];
            var staff = UI.payloadOf(responses[1]).staff || [];
            renderRiders(mergeRiders(users, staff));
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    async function loadCustomers() {
        try {
            var response = await API.get('admin/users?role=customer');
            var customers = UI.payloadOf(response).users || [];
            renderCustomers(customers);
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    addRiderForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMessage('', '');

        var formData = new FormData(addRiderForm);
        var payload = {
            name: String(formData.get('name') || '').trim(),
            email: String(formData.get('email') || '').trim(),
            password: String(formData.get('password') || ''),
            contact_number: String(formData.get('contact_number') || '').trim(),
            role: 'staff'
        };

        if (!payload.name || !payload.email || !payload.password) {
            setMessage('danger', 'Name, email, and password are required.');
            return;
        }

        if (payload.password.length < 8) {
            setMessage('danger', 'Password must be at least 8 characters.');
            return;
        }

        UI.setButtonLoading(createRiderBtn, true, 'Creating...');

        try {
            await API.post('auth/register', payload, {
                skipAuth: true
            });
            addRiderForm.reset();
            setMessage('success', 'Rider created successfully.');
            await loadRiders();
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(createRiderBtn, false);
        }
    });

    refreshRidersBtn.addEventListener('click', async function () {
        setMessage('', '');
        UI.setButtonLoading(refreshRidersBtn, true, 'Refreshing...');

        try {
            await loadRiders();
        } finally {
            UI.setButtonLoading(refreshRidersBtn, false);
        }
    });

    refreshCustomersBtn.addEventListener('click', async function () {
        setMessage('', '');
        UI.setButtonLoading(refreshCustomersBtn, true, 'Refreshing...');

        try {
            await loadCustomers();
        } finally {
            UI.setButtonLoading(refreshCustomersBtn, false);
        }
    });

    document.body.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action]');
        if (!button) {
            return;
        }

        var action = button.getAttribute('data-action');

        setMessage('', '');
        UI.setButtonLoading(button, true, 'Saving...');

        try {
            if (action === 'customer-status') {
                var customerRow = button.closest('[data-customer-id]');
                var customerId = Number(customerRow.getAttribute('data-customer-id'));
                await API.patch('admin/users', {
                    user_id: customerId,
                    status: button.getAttribute('data-status')
                });
                setMessage('success', 'Customer status updated successfully.');
                await loadCustomers();
            } else {
                var row = button.closest('[data-rider-id]');
                var riderId = Number(row.getAttribute('data-rider-id'));

                if (action === 'status') {
                    await API.patch('admin/users', {
                        user_id: riderId,
                        status: button.getAttribute('data-status')
                    });
                    setMessage('success', 'Rider status updated successfully.');
                } else {
                    await API.patch('admin/staff', {
                        staff_id: riderId,
                        availability: button.getAttribute('data-availability')
                    });
                    setMessage('success', 'Rider availability updated successfully.');
                }

                await loadRiders();
            }
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    loadRiders();
    loadCustomers();
})();
