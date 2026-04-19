(function () {
    'use strict';

    Auth.requireAuth(['admin']);
    var RIDERS_POLL_INTERVAL_MS = 20000;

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
    var pollingHandle = null;
    var state = {
        status: 'init',
        error: null,
        requestInFlight: false,
        ridersSignature: ''
    };

    if (!pageMessage) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function ridersSignature(riders) {
        return JSON.stringify((Array.isArray(riders) ? riders : []).map(function (rider) {
            return [rider.id, rider.name, rider.email, rider.contact_number, rider.status, rider.availability];
        }));
    }

    async function loadRiders(isInitialLoad) {
        var runId;

        if (state.requestInFlight) {
            return false;
        }

        runId = guard.startRun();
        state.requestInFlight = true;
        if (isInitialLoad) {
            state.status = 'loading';
            state.error = null;
            UI.setRequestState(pageMessage, 'loading', 'Loading riders...');
        }

        try {
            var results = await Promise.all([
                AdminUsersApi.listUsers('staff'),
                AdminUsersApi.listStaff()
            ]);

            if (!guard.isRunActive(runId)) {
                return false;
            }

            var mergedRiders = AdminUsersUI.mergeRiders(results[0], results[1]);
            var nextSignature = ridersSignature(mergedRiders);

            if (isInitialLoad || nextSignature !== state.ridersSignature) {
                state.ridersSignature = nextSignature;
                AdminUsersUI.renderRiders(ridersPanel, mergedRiders);
            }

            if (isInitialLoad) {
                state.status = 'success';
                UI.setRequestState(pageMessage, 'success');
            }
            return true;
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return false;
            }

            if (isInitialLoad) {
                state.status = 'error';
                state.error = error;
                UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () {
                    loadRiders(true);
                });
            }
            return false;
        } finally {
            if (guard.isRunActive(runId)) {
                state.requestInFlight = false;
            }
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

    function startPolling() {
        if (pollingHandle !== null || view !== 'riders') {
            return;
        }

        pollingHandle = globalThis.setInterval(function () {
            if (document.hidden) {
                return;
            }

            loadRiders(false);
        }, RIDERS_POLL_INTERVAL_MS);
    }

    function stopPolling() {
        if (pollingHandle === null) {
            return;
        }

        globalThis.clearInterval(pollingHandle);
        pollingHandle = null;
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
                await loadRiders(false);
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
                    await loadRiders(false);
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

                await loadRiders(false);
            } catch (error) {
                setMessage('danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(button, false);
            }
        });

        loadRiders(true).then(function (didLoad) {
            if (didLoad) {
                startPolling();
            }
        });
        globalThis.addEventListener('beforeunload', stopPolling);
        globalThis.addEventListener('pagehide', stopPolling);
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
