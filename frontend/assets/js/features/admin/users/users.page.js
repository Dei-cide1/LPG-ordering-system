(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var view = document.body.dataset.adminUsersView || 'riders';
    var pageMessage = document.getElementById('pageMessage');
    var addRiderForm = document.getElementById('addRiderForm');
    var ridersPanel = document.getElementById('ridersPanel');
    var customersPanel = document.getElementById('customersPanel');
    var createRiderBtn = document.getElementById('createRiderBtn');
    var refreshRidersBtn = document.getElementById('refreshRidersBtn');
    var refreshCustomersBtn = document.getElementById('refreshCustomersBtn');
    var openAddRiderModalBtn = document.getElementById('openAddRiderModalBtn');
    var addRiderModalElement = document.getElementById('addRiderModal');
    var addRiderModal = addRiderModalElement ? new bootstrap.Modal(addRiderModalElement) : null;
    var guard = UI.createAsyncGuard();
    var state = {
        status: 'init',
        error: null
    };

    if (!pageMessage) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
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

    if (view === 'riders') {
        if (!addRiderForm || !ridersPanel) {
            return;
        }

        if (openAddRiderModalBtn && addRiderModal) {
            openAddRiderModalBtn.addEventListener('click', function () {
                addRiderForm.reset();
                addRiderModal.show();
            });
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
                if (addRiderModal) {
                    addRiderModal.hide();
                }
                setMessage('success', 'Rider created successfully.');
                await loadRiders();
            } catch (error) {
                setMessage('danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(createRiderBtn, false);
            }
        });

        if (refreshRidersBtn) {
            refreshRidersBtn.addEventListener('click', async function () {
                setMessage('', '');
                UI.setButtonLoading(refreshRidersBtn, true, 'Refreshing...');

                try {
                    await loadRiders();
                } finally {
                    UI.setButtonLoading(refreshRidersBtn, false);
                }
            });
        }

        document.body.addEventListener('click', async function (event) {
            var button = event.target.closest('button[data-action]');
            if (!button) {
                return;
            }

            var row = button.closest('[data-rider-id]');
            if (!row) {
                return;
            }

            var action = button.getAttribute('data-action');
            var riderId = Number(row.getAttribute('data-rider-id'));

            setMessage('', '');
            UI.setButtonLoading(button, true, 'Saving...');

            try {
                if (action === 'status') {
                    await AdminUsersApi.updateUserStatus(riderId, button.getAttribute('data-status'));
                    setMessage('success', 'Rider status updated successfully.');
                } else if (action === 'availability') {
                    await AdminUsersApi.updateRiderAvailability(riderId, button.getAttribute('data-availability'));
                    setMessage('success', 'Rider availability updated successfully.');
                }

                await loadRiders();
            } catch (error) {
                setMessage('danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(button, false);
            }
        });

        loadRiders();
        return;
    }

    if (!customersPanel) {
        return;
    }

    if (refreshCustomersBtn) {
        refreshCustomersBtn.addEventListener('click', async function () {
            setMessage('', '');
            UI.setButtonLoading(refreshCustomersBtn, true, 'Refreshing...');

            try {
                await loadCustomers();
            } finally {
                UI.setButtonLoading(refreshCustomersBtn, false);
            }
        });
    }

    document.body.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action="customer-status"]');
        if (!button) {
            return;
        }

        var row = button.closest('[data-customer-id]');
        if (!row) {
            return;
        }

        var customerId = Number(row.getAttribute('data-customer-id'));
        setMessage('', '');
        UI.setButtonLoading(button, true, 'Saving...');

        try {
            await AdminUsersApi.updateUserStatus(customerId, button.getAttribute('data-status'));
            setMessage('success', 'Customer status updated successfully.');
            await loadCustomers();
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    loadCustomers();
})();
