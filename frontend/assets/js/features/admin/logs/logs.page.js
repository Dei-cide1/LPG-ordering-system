(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var logsTable = document.getElementById('logsTable');
    var loadLogsBtn = document.getElementById('loadLogsBtn');
    var logUserId = document.getElementById('logUserId');
    var logStartDate = document.getElementById('logStartDate');
    var logEndDate = document.getElementById('logEndDate');
    var guard = UI.createAsyncGuard();
    var state = {
        status: 'init',
        error: null
    };

    if (!logsTable) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function currentFilters() {
        return {
            userId: logUserId ? logUserId.value : '',
            startDate: logStartDate ? logStartDate.value : '',
            endDate: logEndDate ? logEndDate.value : ''
        };
    }

    async function loadLogs() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading logs...');
        UI.setButtonLoading(loadLogsBtn, true, 'Loading...');

        try {
            var rows = await AdminLogsApi.listLogs(currentFilters());
            if (!guard.isRunActive(runId)) {
                return;
            }
            AdminLogsUI.renderLogs(logsTable, rows);
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadLogs);
        } finally {
            UI.setButtonLoading(loadLogsBtn, false);
        }
    }

    loadLogsBtn.addEventListener('click', loadLogs);
    loadLogs();
})();
