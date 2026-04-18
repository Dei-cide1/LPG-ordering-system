(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var progressCard = document.getElementById('progressCard');
    var historyList = document.getElementById('historyList');
    var rewardsPagination = document.getElementById('rewardsPagination');
    var guard = UI.createAsyncGuard();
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
                CustomerRewardsApi.getProgress(),
                CustomerRewardsApi.getHistory()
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
})();
