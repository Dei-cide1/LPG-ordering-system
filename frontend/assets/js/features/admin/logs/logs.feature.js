// --- logs.api.js ---
(function (global) {
    'use strict';

    function buildQuery(filters) {
        var params = [];

        if (filters && filters.userId) {
            params.push('user_id=' + encodeURIComponent(String(filters.userId)));
        }

        if (filters && filters.startDate) {
            params.push('start_date=' + encodeURIComponent(String(filters.startDate)));
        }

        if (filters && filters.endDate) {
            params.push('end_date=' + encodeURIComponent(String(filters.endDate)));
        }

        if (filters && filters.action) {
            params.push('action=' + encodeURIComponent(String(filters.action)));
        }

        if (filters && filters.referenceType) {
            params.push('reference_type=' + encodeURIComponent(String(filters.referenceType)));
        }

        if (filters && filters.query) {
            params.push('q=' + encodeURIComponent(String(filters.query)));
        }

        if (filters && filters.page) {
            params.push('page=' + encodeURIComponent(String(filters.page)));
        }

        if (filters && filters.perPage) {
            params.push('per_page=' + encodeURIComponent(String(filters.perPage)));
        }

        return params.length ? ('?' + params.join('&')) : '';
    }

    function listLogs(filters, options) {
        return global.API.get('admin/activity-logs' + buildQuery(filters), options).then(function (response) {
            var payload = global.UI.payloadOf(response);
            return {
                rows: payload.rows || [],
                total: Number(payload.total || 0),
                page: Number(payload.page || (filters && filters.page) || 1),
                perPage: Number(payload.per_page || (filters && filters.perPage) || 10),
                totalPages: Number(payload.total_pages || 1)
            };
        });
    }

    global.AdminLogsApi = {
        listLogs: listLogs
    };
})(window);


// --- logs.ui.js ---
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

    function logTableSkeleton() {
        var skeletonRow = '<tr>' +
            '<td><div class="skeleton-line" style="width: 30px; height: 14px;"></div></td>' +
            '<td><div class="skeleton-line" style="width: 40px; height: 14px;"></div></td>' +
            '<td><div class="skeleton-line" style="width: 70px; height: 22px; border-radius: 10px;"></div></td>' +
            '<td><div class="skeleton-line" style="width: 120px; height: 14px;"></div></td>' +
            '<td><div class="skeleton-line" style="width: 80px; height: 14px;"></div></td>' +
            '<td><div class="skeleton-line" style="width: 100px; height: 14px;"></div></td>' +
        '</tr>';
        return '' +
            '<div class="table-responsive skeleton-loader">' +
                '<table class="table table-sm align-middle">' +
                    '<thead><tr><th>ID</th><th>User ID</th><th>Action</th><th>Description</th><th>Reference</th><th>Created</th></tr></thead>' +
                    '<tbody>' + skeletonRow + skeletonRow + skeletonRow + skeletonRow + skeletonRow + '</tbody>' +
                '</table>' +
            '</div>';
    }

    global.AdminLogsUI = {
        renderLogs: renderLogs,
        renderSummary: renderSummary,
        logTableSkeleton: logTableSkeleton
    };
})(window);


// --- logs.page.js ---
(async function () {
    'use strict';

    if (!await Auth.requireAuth(['admin'])) {
        return;
    }

    var pageMessage = document.getElementById('pageMessage');
    var logsTable = document.getElementById('logsTable');
    var logsSummary = document.getElementById('logsSummary');
    var logsPagination = document.getElementById('logsPagination');

    // Header Search Setup
    var headerControls = UI.setupHeaderSearch({
        placeholder: 'Search logs...',
        searchId: 'logSearch',
        filterTarget: '#logsFilterModal'
    });

    var logSearch = headerControls ? headerControls.searchInput : null;
    var loadLogsBtn = document.getElementById('loadLogsBtn');
    var refreshLogsBtn = document.getElementById('refreshLogsBtn');
    var resetLogsBtn = document.getElementById('resetLogsBtn');
    var logUserId = document.getElementById('logUserId');
    var logAction = document.getElementById('logAction');
    var logReferenceType = document.getElementById('logReferenceType');
    var logStartDate = document.getElementById('logStartDate');
    var logEndDate = document.getElementById('logEndDate');
    var logPerPage = document.getElementById('logPerPage');
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var state = {
        status: 'init',
        error: null,
        page: UI.getPageFromQuery('logsPage', 1),
        perPage: 10
    };

    if (!logsTable || !loadLogsBtn) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function requestOptions() {
        return { signal: pageRequestController.signal };
    }

    function cleanupPage() {
        guard.startRun();
        pageRequestController.abort();
    }

    if (logPerPage) {
        logPerPage.value = String(state.perPage);
    }

    function currentFilters() {
        return {
            userId: logUserId ? String(logUserId.value || '').trim() : '',
            action: logAction ? String(logAction.value || '').trim() : '',
            referenceType: logReferenceType ? String(logReferenceType.value || '').trim() : '',
            query: logSearch ? String(logSearch.value || '').trim() : '',
            startDate: logStartDate ? logStartDate.value : '',
            endDate: logEndDate ? logEndDate.value : '',
            page: state.page,
            perPage: state.perPage
        };
    }

    function resetFilters() {
        if (logUserId) {
            logUserId.value = '';
        }
        if (logAction) {
            logAction.value = '';
        }
        if (logReferenceType) {
            logReferenceType.value = '';
        }
        if (logSearch) {
            logSearch.value = '';
        }
        if (logStartDate) {
            logStartDate.value = '';
        }
        if (logEndDate) {
            logEndDate.value = '';
        }
        if (logPerPage) {
            logPerPage.value = '10';
        }

        state.page = 1;
        state.perPage = 10;
        UI.setPageQuery('logsPage', state.page);
    }

    async function loadLogs() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setAlert(pageMessage, '', '');
        if (logsTable) { logsTable.innerHTML = AdminLogsUI.logTableSkeleton(); }
        UI.setButtonLoading(loadLogsBtn, true, 'Loading...');

        try {
            var result = await AdminLogsApi.listLogs(currentFilters(), requestOptions());
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.page = Number(result.page || 1);
            state.perPage = Number(result.perPage || state.perPage);
            UI.setPageQuery('logsPage', state.page);
            AdminLogsUI.renderSummary(logsSummary, {
                page: result.page,
                perPage: result.perPage,
                total: result.total
            });
            AdminLogsUI.renderLogs(logsTable, result.rows);
            UI.renderPagination(logsPagination, {
                currentPage: result.page,
                totalPages: result.totalPages
            }, 'admin-logs-page');
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            if (API.isAbortError(error)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadLogs);
        } finally {
            UI.setButtonLoading(loadLogsBtn, false);
        }
    }

    loadLogsBtn.addEventListener('click', function () {
        state.page = 1;
        state.perPage = Number(logPerPage && logPerPage.value || 10);
        loadLogs();
    });

    if (refreshLogsBtn) {
        refreshLogsBtn.addEventListener('click', async function () {
            state.page = 1;
            state.perPage = Number(logPerPage && logPerPage.value || state.perPage || 10);
            UI.setButtonLoading(refreshLogsBtn, true, 'Refreshing...');
            try {
                await loadLogs();
            } finally {
                UI.setButtonLoading(refreshLogsBtn, false);
            }
        });
    }

    if (resetLogsBtn) {
        resetLogsBtn.addEventListener('click', function () {
            resetFilters();
            loadLogs();
        });
    }

    if (logSearch) {
        logSearch.addEventListener('keydown', function (event) {
            if (event.key !== 'Enter') {
                return;
            }

            event.preventDefault();
            state.page = 1;
            loadLogs();
        });
    }

    if (logPerPage) {
        logPerPage.addEventListener('change', function () {
            state.page = 1;
            state.perPage = Number(logPerPage.value || 10);
            loadLogs();
        });
    }

    document.body.addEventListener('click', function (event) {
        var button = event.target.closest('button[data-page-key="admin-logs-page"]');
        if (!button || button.closest('.page-item.disabled') || button.closest('.page-item.active')) {
            return;
        }

        var nextPage = Number(button.getAttribute('data-page-target') || 1);
        if (!nextPage || nextPage === state.page) {
            return;
        }

        state.page = nextPage;
        loadLogs();
    });

    loadLogs();
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
