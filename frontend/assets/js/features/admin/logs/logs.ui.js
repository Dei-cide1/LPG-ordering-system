(function (global) {
    'use strict';

    function renderSummary(node, summary) {
        if (!node) {
            return;
        }

        var currentPage = Number(summary && summary.page || 1);
        var perPage = Number(summary && summary.perPage || 10);
        var totalItems = Number(summary && summary.total || 0);
        var start = totalItems === 0 ? 0 : ((currentPage - 1) * perPage) + 1;
        var end = Math.min(currentPage * perPage, totalItems);

        node.textContent = totalItems === 0
            ? 'No logs matched the current filters.'
            : ('Showing ' + start + ' to ' + end + ' of ' + totalItems + ' logs');
    }

    function renderLogs(container, rows) {
        if (!container) {
            return;
        }

        if (!rows.length) {
            global.UI.renderEmpty(container, 'No activity logs', 'No records matched the current filters.');
            return;
        }

        container.innerHTML =
            '<div class="table-responsive">' +
                '<table class="table table-sm align-middle">' +
                    '<thead><tr><th>ID</th><th>User ID</th><th>Action</th><th>Description</th><th>Reference</th><th>Created</th></tr></thead>' +
                    '<tbody>' +
                        rows.map(function (row) {
                            var referenceText = row.reference_type
                                ? String(row.reference_type) + (row.reference_id ? ' #' + String(row.reference_id) : '')
                                : 'Not set';

                            return '' +
                                '<tr>' +
                                    '<td>' + global.UI.escapeHtml(row.id) + '</td>' +
                                    '<td>' + global.UI.escapeHtml(row.user_id) + '</td>' +
                                    '<td><span class="badge text-bg-light border">' + global.UI.escapeHtml(row.action || 'Unknown') + '</span></td>' +
                                    '<td>' + global.UI.escapeHtml(row.description || '') + '</td>' +
                                    '<td>' + global.UI.escapeHtml(referenceText) + '</td>' +
                                    '<td>' + global.UI.escapeHtml(global.UI.dateTime(row.created_at)) + '</td>' +
                                '</tr>';
                        }).join('') +
                    '</tbody>' +
                '</table>' +
            '</div>';
    }

    global.AdminLogsUI = {
        renderLogs: renderLogs,
        renderSummary: renderSummary
    };
})(window);
