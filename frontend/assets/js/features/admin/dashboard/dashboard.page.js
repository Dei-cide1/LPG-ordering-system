(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var usersPanel = document.getElementById('usersPanel');
    var staffPanel = document.getElementById('staffPanel');
    var deliveriesPanel = document.getElementById('deliveriesPanel');
    var monitoringPanel = document.getElementById('monitoringPanel');
    var reportsContent = document.getElementById('reportsContent');
    var runReportsBtn = document.getElementById('runReportsBtn');
    var startDate = document.getElementById('startDate');
    var endDate = document.getElementById('endDate');
    var guard = UI.createAsyncGuard();
    var state = {
        status: 'init',
        error: null
    };

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    async function loadDashboard() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading dashboard...');

        try {
            var responses = await Promise.all([
                AdminDashboardApi.listUsers(),
                AdminDashboardApi.listStaff(),
                AdminDashboardApi.listDeliveries(),
                AdminDashboardApi.getEmptyTankMonitoring(),
                AdminDashboardApi.getMissingTanks()
            ]);

            if (!guard.isRunActive(runId)) {
                return;
            }

            AdminDashboardUI.renderUsers(usersPanel, responses[0]);
            AdminDashboardUI.renderStaff(staffPanel, responses[1]);
            AdminDashboardUI.renderDeliveries(deliveriesPanel, responses[2]);
            AdminDashboardUI.renderMonitoring(monitoringPanel, responses[3], responses[4]);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadDashboard);
        }
    }

    async function loadReports() {
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Running report...');
        UI.setButtonLoading(runReportsBtn, true, 'Running...');

        try {
            var reports = await AdminDashboardApi.getReports(
                startDate ? startDate.value : '',
                endDate ? endDate.value : ''
            );
            AdminDashboardUI.renderReports(reportsContent, reports);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadReports);
        } finally {
            UI.setButtonLoading(runReportsBtn, false);
        }
    }

    if (usersPanel && staffPanel && deliveriesPanel && monitoringPanel) {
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
                    await AdminDashboardApi.updateUserStatus(
                        Number(userRow.getAttribute('data-user-id')),
                        button.getAttribute('data-status')
                    );
                    setMessage('success', 'User status updated successfully.');
                } else {
                    var staffRow = button.closest('[data-staff-id]');
                    await AdminDashboardApi.updateStaffAvailability(
                        Number(staffRow.getAttribute('data-staff-id')),
                        button.getAttribute('data-availability')
                    );
                    setMessage('success', 'Rider availability updated successfully.');
                }

                await loadDashboard();
            } catch (error) {
                setMessage('danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(button, false);
            }
        });

        loadDashboard();
        return;
    }

    if (reportsContent && runReportsBtn) {
        runReportsBtn.addEventListener('click', loadReports);
        loadReports();
    }
})();
