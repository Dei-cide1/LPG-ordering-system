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
    var guard = UI.createAsyncGuard();
    var state = {
        status: 'init',
        error: null
    };

    if (!addRiderForm || !ridersPanel || !customersPanel) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    async function loadPage() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading users...');

        try {
            var results = await Promise.all([
                AdminUsersApi.listUsers('staff'),
                AdminUsersApi.listStaff(),
                AdminUsersApi.listUsers('customer')
            ]);

            if (!guard.isRunActive(runId)) {
                return;
            }

            AdminUsersUI.renderRiders(ridersPanel, AdminUsersUI.mergeRiders(results[0], results[1]));
            AdminUsersUI.renderCustomers(customersPanel, results[2]);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadPage);
        }
    }

    async function loadRiders() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading riders...');

        try {
            var results = await Promise.all([
                AdminUsersApi.listUsers('staff'),
                AdminUsersApi.listStaff()
            ]);

            if (!guard.isRunActive(runId)) {
                return;
            }

            AdminUsersUI.renderRiders(ridersPanel, AdminUsersUI.mergeRiders(results[0], results[1]));
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadRiders);
        }
    }

    async function loadCustomers() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading customers...');

        try {
            var customers = await AdminUsersApi.listUsers('customer');
            if (!guard.isRunActive(runId)) {
                return;
            }
            AdminUsersUI.renderCustomers(customersPanel, customers);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadCustomers);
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
            contact_number: String(formData.get('contact_number') || '').trim()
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
            await AdminUsersApi.createRider(payload);
            addRiderForm.reset();
            setMessage('success', 'Rider created successfully.');
            await loadRiders();
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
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
                await AdminUsersApi.updateUserStatus(customerId, button.getAttribute('data-status'));
                setMessage('success', 'Customer status updated successfully.');
                await loadCustomers();
            } else {
                var row = button.closest('[data-rider-id]');
                var riderId = Number(row.getAttribute('data-rider-id'));

                if (action === 'status') {
                    await AdminUsersApi.updateUserStatus(riderId, button.getAttribute('data-status'));
                    setMessage('success', 'Rider status updated successfully.');
                } else {
                    await AdminUsersApi.updateRiderAvailability(riderId, button.getAttribute('data-availability'));
                    setMessage('success', 'Rider availability updated successfully.');
                }

                await loadRiders();
            }
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    loadPage();
})();
