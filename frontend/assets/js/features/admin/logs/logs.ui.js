(function (global) {
    'use strict';

    function renderLogs(container, rows) {
        if (!container) {
            return;
        }

        if (!rows.length) {
            global.UI.renderEmpty(container, 'No activity logs', 'No records matched the current filters.');
            return;
        }

        var keys = Object.keys(rows[0]);
        container.innerHTML =
            '<div class="table-responsive">' +
                '<table class="table table-sm align-middle">' +
                    '<thead><tr>' + keys.map(function (key) {
                        return '<th>' + global.UI.escapeHtml(key) + '</th>';
                    }).join('') + '</tr></thead>' +
                    '<tbody>' +
                        rows.map(function (row) {
                            return '<tr>' + keys.map(function (key) {
                                return '<td>' + global.UI.escapeHtml(row[key] == null ? '' : row[key]) + '</td>';
                            }).join('') + '</tr>';
                        }).join('') +
                    '</tbody>' +
                '</table>' +
            '</div>';
    }

    global.AdminLogsUI = {
        renderLogs: renderLogs
    };
})(window);
