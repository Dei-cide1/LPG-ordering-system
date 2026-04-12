(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var logsTable = document.getElementById('logsTable');
    var loadLogsBtn = document.getElementById('loadLogsBtn');
    var logUserId = document.getElementById('logUserId');
    var logStartDate = document.getElementById('logStartDate');
    var logEndDate = document.getElementById('logEndDate');

    if (!logsTable) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function buildQuery() {
        var params = [];
        if (logUserId.value) {
            params.push('user_id=' + encodeURIComponent(logUserId.value));
        }
        if (logStartDate.value) {
            params.push('start_date=' + encodeURIComponent(logStartDate.value));
        }
        if (logEndDate.value) {
            params.push('end_date=' + encodeURIComponent(logEndDate.value));
        }
        return params.length ? ('?' + params.join('&')) : '';
    }

    function renderLogs(rows) {
        if (!rows.length) {
            UI.renderEmpty(logsTable, 'No activity logs', 'No records matched the current filters.');
            return;
        }

        var keys = Object.keys(rows[0]);
        logsTable.innerHTML =
            '<div class="table-responsive">' +
                '<table class="table table-sm align-middle">' +
                    '<thead><tr>' + keys.map(function (key) { return '<th>' + UI.escapeHtml(key) + '</th>'; }).join('') + '</tr></thead>' +
                    '<tbody>' +
                        rows.map(function (row) {
                            return '<tr>' + keys.map(function (key) {
                                return '<td>' + UI.escapeHtml(row[key] == null ? '' : row[key]) + '</td>';
                            }).join('') + '</tr>';
                        }).join('') +
                    '</tbody>' +
                '</table>' +
            '</div>';
    }

    async function loadLogs() {
        setMessage('', '');
        UI.setButtonLoading(loadLogsBtn, true, 'Loading...');

        try {
            var response = await API.get('admin/activity-logs' + buildQuery());
            renderLogs(UI.payloadOf(response).activity_logs || []);
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(loadLogsBtn, false);
        }
    }

    loadLogsBtn.addEventListener('click', loadLogs);
    loadLogs();
})();
