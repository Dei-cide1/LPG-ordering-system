(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var logsTable = document.getElementById('logsTable');
    var logsSummary = document.getElementById('logsSummary');
    var logsPagination = document.getElementById('logsPagination');
    var loadLogsBtn = document.getElementById('loadLogsBtn');
    var resetLogsBtn = document.getElementById('resetLogsBtn');
    var logUserId = document.getElementById('logUserId');
    var logAction = document.getElementById('logAction');
    var logReferenceType = document.getElementById('logReferenceType');
    var logSearch = document.getElementById('logSearch');
    var logStartDate = document.getElementById('logStartDate');
    var logEndDate = document.getElementById('logEndDate');
    var logPerPage = document.getElementById('logPerPage');
    var guard = UI.createAsyncGuard();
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
        UI.setRequestState(pageMessage, 'loading', 'Loading logs...');
        UI.setButtonLoading(loadLogsBtn, true, 'Loading...');

        try {
            var result = await AdminLogsApi.listLogs(currentFilters());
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

    if (resetLogsBtn) {
        resetLogsBtn.addEventListener('click', function () {
            resetFilters();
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
})();
