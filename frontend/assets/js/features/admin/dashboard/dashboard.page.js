(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var dashboardContent = document.getElementById('dashboardContent');
    var reportsContent = document.getElementById('reportsContent');
    var runReportsBtn = document.getElementById('runReportsBtn');
    var startDate = document.getElementById('startDate');
    var endDate = document.getElementById('endDate');
    var guard = UI.createAsyncGuard();
    var state = {
        status: 'init',
        error: null,
        snapshot: null,
        staffStatusPage: 1,
        staffStatusPageSize: 5
    };

    UI.bindLogout('logoutBtn');

    function renderDashboard() {
        AdminDashboardUI.renderDashboard(dashboardContent, state.snapshot, {
            staffStatusPage: state.staffStatusPage,
            staffStatusPageSize: state.staffStatusPageSize
        });
    }

    async function loadDashboard() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        state.snapshot = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading dashboard...');

        try {
            var snapshot = await AdminDashboardApi.getDashboardSnapshot();

            if (!guard.isRunActive(runId)) {
                return;
            }

            state.snapshot = snapshot;
            state.staffStatusPage = 1;
            renderDashboard();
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

    if (dashboardContent) {
        dashboardContent.addEventListener('click', function (event) {
            var button = event.target.closest('button[data-page-key="staff-status-page"]');
            if (!button || !state.snapshot) {
                return;
            }

            var targetPage = Number(button.getAttribute('data-page-target'));
            if (targetPage > 0 && targetPage !== state.staffStatusPage) {
                state.staffStatusPage = targetPage;
                renderDashboard();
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
