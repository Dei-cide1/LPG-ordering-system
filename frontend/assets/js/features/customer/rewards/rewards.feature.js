// --- rewards.api.js ---
(function (global) {
    'use strict';

    function getProgress(options) {
        return global.API.get('customer/rewards/progress', options).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function getHistory(options) {
        return global.API.get('customer/rewards/history', options).then(function (response) {
            return global.UI.payloadOf(response).history || [];
        });
    }

    global.CustomerRewardsApi = {
        getProgress: getProgress,
        getHistory: getHistory
    };
})(window);


// --- rewards.ui.js ---
(function (global) {
    'use strict';

    function renderProgress(container, progress) {
        if (!container) {
            return;
        }

        var completed = Number(progress.completed_orders || 0);
        var cycleTarget = 5;

        container.innerHTML =
            '<p class="text-uppercase small text-secondary fw-semibold mb-2">Progress</p>' +
            '<h2 class="h4 mb-2">' + completed + ' / ' + cycleTarget + '</h2>' +
            '<div class="progress mb-3" role="progressbar" aria-valuemin="0" aria-valuemax="' + cycleTarget + '" aria-valuenow="' + completed + '">' +
                '<div class="progress-bar bg-success" style="width:' + Math.min((completed / cycleTarget) * 100, 100) + '%"></div>' +
            '</div>' +
            '<div class="mb-2">Next reward at: <span class="fw-semibold">' + global.UI.escapeHtml(progress.next_reward_at || 'Not available') + '</span></div>' +
            '<div class="mb-2">Orders left: <span class="fw-semibold">' + global.UI.escapeHtml(progress.orders_left || 0) + '</span></div>' +
            '<div>Last reward trigger: <span class="fw-semibold">' + global.UI.escapeHtml(progress.last_reward_at || 'None yet') + '</span></div>';
    }

    function renderHistory(container, paginationContainer, history, pageState) {
        if (!container) {
            return;
        }

        if (!history.length) {
            global.UI.renderEmpty(container, 'No rewards yet', 'Reward history will appear here after milestone deliveries.');
            global.UI.renderPagination(paginationContainer, { currentPage: 1, totalPages: 1 }, 'rewards_page');
            return;
        }

        var pagination = global.UI.paginate(history, pageState.currentPage, pageState.pageSize);
        pageState.currentPage = pagination.currentPage;
        global.UI.setPageQuery('rewards_page', pageState.currentPage);
        global.UI.renderPagination(paginationContainer, pagination, 'rewards_page');

        container.innerHTML = pagination.items.map(function (entry) {
            return '' +
                '<div class="border rounded-3 p-3 mb-3">' +
                    '<h2 class="h5 mb-2">Reward order #' + entry.reward_order + '</h2>' +
                    '<div class="text-secondary small mb-2">Created: ' + global.UI.dateTime(entry.created_at) + '</div>' +
                    '<div>Trigger order: <span class="fw-semibold">' + global.UI.escapeHtml(entry.trigger_order) + '</span></div>' +
                    '<div>Order id: <span class="fw-semibold">' + global.UI.escapeHtml(entry.order_id) + '</span></div>' +
                '</div>';
        }).join('');
    }

    global.CustomerRewardsUI = {
        renderProgress: renderProgress,
        renderHistory: renderHistory
    };
})(window);


// --- rewards.page.js ---
(async function () {
    'use strict';

    if (!await Auth.requireAuth(['customer'])) {
        return;
    }

    var pageMessage = document.getElementById('pageMessage');
    var progressCard = document.getElementById('progressCard');
    var historyList = document.getElementById('historyList');
    var rewardsPagination = document.getElementById('rewardsPagination');
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var rewardsPageState = {
        status: 'init',
        error: null,
        currentPage: UI.getPageFromQuery('rewards_page', 1),
        pageSize: 5
    };

    if (!progressCard || !historyList) {
        return;
    }

    UI.bindLogout('logoutBtn');
    CustomerShellUI.bindHeaderName();

    function requestOptions() {
        return { signal: pageRequestController.signal };
    }

    function cleanupPage() {
        guard.startRun();
        pageRequestController.abort();
    }

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    async function loadRewards() {
        var runId = guard.startRun();
        rewardsPageState.status = 'loading';
        rewardsPageState.error = null;
        UI.setRequestState(pageMessage, 'loading', 'Loading rewards...');

        try {
            var results = await Promise.all([
                CustomerRewardsApi.getProgress(requestOptions()),
                CustomerRewardsApi.getHistory(requestOptions())
            ]);

            if (!guard.isRunActive(runId)) {
                return;
            }

            CustomerRewardsUI.renderProgress(progressCard, results[0]);
            CustomerRewardsUI.renderHistory(historyList, rewardsPagination, results[1], rewardsPageState);
            rewardsPageState.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            if (API.isAbortError(error)) {
                return;
            }

            rewardsPageState.status = 'error';
            rewardsPageState.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadRewards);
        }
    }

    if (rewardsPagination) {
        rewardsPagination.addEventListener('click', function (event) {
            var button = event.target.closest('button[data-page-target]');
            if (!button || button.closest('.disabled, .active')) {
                return;
            }

            rewardsPageState.currentPage = Number(button.getAttribute('data-page-target') || 1);
            loadRewards();
        });
    }

    loadRewards();
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
