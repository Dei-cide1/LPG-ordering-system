(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var progressCard = document.getElementById('progressCard');
    var historyList = document.getElementById('historyList');

    if (!progressCard || !historyList) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    async function loadRewards() {
        try {
            var progressResponse = await API.get('customer/rewards/progress');
            var historyResponse = await API.get('customer/rewards/history');
            var progress = UI.payloadOf(progressResponse);
            var history = UI.payloadOf(historyResponse).history || [];

            progressCard.innerHTML =
                '<p class="text-uppercase small text-secondary fw-semibold mb-2">Progress</p>' +
                '<h2 class="h4 mb-3">' + progress.completed_orders + ' delivered orders</h2>' +
                '<div class="mb-2">Next reward at: <span class="fw-semibold">' + progress.next_reward_at + '</span></div>' +
                '<div class="mb-2">Orders left: <span class="fw-semibold">' + progress.orders_left + '</span></div>' +
                '<div>Last reward trigger: <span class="fw-semibold">' + (progress.last_reward_at || 'None yet') + '</span></div>';

            if (!history.length) {
                UI.renderEmpty(historyList, 'No rewards yet', 'Reward history will appear here after milestone deliveries.');
                return;
            }

            historyList.innerHTML = history.map(function (entry) {
                return '' +
                    '<div class="border rounded-3 p-3 mb-3">' +
                        '<h2 class="h5 mb-2">Reward order #' + entry.reward_order + '</h2>' +
                        '<div class="text-secondary small mb-2">Created: ' + UI.dateTime(entry.created_at) + '</div>' +
                        '<div>Trigger order: <span class="fw-semibold">' + entry.trigger_order + '</span></div>' +
                        '<div>Order id: <span class="fw-semibold">' + entry.order_id + '</span></div>' +
                    '</div>';
            }).join('');
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    loadRewards();
})();
