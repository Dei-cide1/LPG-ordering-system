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
