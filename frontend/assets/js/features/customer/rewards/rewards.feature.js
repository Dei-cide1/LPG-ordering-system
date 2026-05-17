// --- rewards.api.js ---
(function (global) {
    'use strict';

    function getProgress(options) {
        return global.API.get('customer/rewards/progress', options).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function getCatalog(options) {
        return global.API.get('customer/rewards/catalog', options).then(function (response) {
            return global.UI.payloadOf(response) || { products: [], available_redemptions: 0 };
        });
    }

    function getHistory(options) {
        return global.API.get('customer/rewards/history', options).then(function (response) {
            return global.UI.payloadOf(response) || { history: [] };
        });
    }

    global.CustomerRewardsApi = {
        getProgress: getProgress,
        getCatalog: getCatalog,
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
            '<div class="progress mb-3" role="progressbar" aria-valuemin="0" aria-valuemax="' + cycleTarget + '" aria-valuenow="' + Math.min(completed, cycleTarget) + '">' +
            '<div class="progress-bar bg-success" style="width:' + Math.min((completed / cycleTarget) * 100, 100) + '%"></div>' +
            '</div>' +
            '<div class="mb-2">Available ledger balance: <span class="fw-semibold">' + global.UI.escapeHtml(progress.available_redemptions || 0) + '</span></div>' +
            '<div class="mb-2">Next reward at: <span class="fw-semibold">' + global.UI.escapeHtml(progress.next_reward_at || 'Not available') + '</span></div>' +
            '<div>Orders left: <span class="fw-semibold">' + global.UI.escapeHtml(progress.orders_left || 0) + '</span></div>';
    }

    function renderCatalog(container, catalog) {
        if (!container) {
            return;
        }

        var products = Array.isArray(catalog && catalog.products) ? catalog.products : [];
        if (!products.length) {
            global.UI.renderEmpty(container, 'No reward items available', 'Ask an admin to add reward inventory to the reward catalog.');
            return;
        }

        container.innerHTML =
            '<div class="d-flex justify-content-between align-items-start gap-3 mb-3">' +
            '<div>' +
            '<p class="text-uppercase small text-secondary fw-semibold mb-2">Reward Ledger</p>' +
            '<h2 class="h5 mb-1">Available Balances</h2>' +
            '<div class="small text-secondary">Rewards stay here until you explicitly attach them during checkout.</div>' +
            '</div>' +
            '<a href="/pages/customer/checkout.html" class="btn btn-outline-secondary btn-sm">Open Checkout</a>' +
            '</div>' +
            products.map(function (product) {
                var availableQuantity = Number(product.available_quantity || 0);
                return '' +
                    '<div class="border rounded-3 p-3 mb-3">' +
                    '<div class="d-flex justify-content-between gap-3">' +
                    '<div>' +
                    '<div class="fw-semibold">' + global.UI.escapeHtml(product.name || 'Reward Item') + '</div>' +
                    '<div class="small text-secondary">' + global.UI.escapeHtml(product.size || 'Reward item') + '</div>' +
                    '<div class="small text-secondary mt-1">Available quantity: ' + availableQuantity + '</div>' +
                    '</div>' +
                    '<div class="text-end">' +
                    '<div class="small text-secondary">Checkout price</div>' +
                    '<div class="fw-semibold">PHP 0.00</div>' +
                    '</div>' +
                    '</div>' +
                    '</div>';
            }).join('');
    }

    function renderGuide(container, catalog) {
        if (!container) {
            return;
        }

        var availableRedemptions = Number(catalog && catalog.available_redemptions || 0);
        container.innerHTML =
            '<div class="border rounded-3 p-3 bg-white shadow-sm">' +
            '<h2 class="h5 mb-2">How Redemption Works</h2>' +
            '<p class="text-secondary mb-2">Rewards no longer create separate orders. Checkout is now the only place where reward items can be attached.</p>' +
            '<p class="text-secondary mb-0">' +
            (availableRedemptions > 0
                ? 'When you are ready, open checkout, switch on Redeem rewards, and place one combined order. Checkout attaches the available ledger balance automatically.'
                : 'Complete more delivered orders to build reward balance, then redeem it during checkout when available.') +
            '</p>' +
            '</div>';
    }

    function renderHistory(container, data) {
        if (!container) {
            return;
        }

        var history = Array.isArray(data && data.history) ? data.history : [];
        var historyItems = Array.isArray(data && data.history) ? data.history : [];
        if (!historyItems.length) {
            global.UI.renderEmpty(container, 'No reward history', 'Delivered orders containing rewards will appear here.');
            return;
        }

        container.innerHTML =
            '<h2 class="h5 mb-3">Reward History</h2>' +
            historyItems.map(function (item) {
                var orderLabel = item.order_number || ('#' + item.id);
                return '' +
                    '<div class="border rounded-3 p-3 mb-3">' +
                    '<div class="d-flex justify-content-between align-items-center">' +
                    '<div>' +
                    '<div class="fw-semibold">Order ' + global.UI.escapeHtml(orderLabel) + '</div>' +
                    '<div class="small text-secondary">Delivered: ' + global.UI.formatDate(item.delivery_date) + '</div>' +
                    '</div>' +
                    '<div class="text-end">' +
                    '<div class="fw-semibold">' + global.UI.escapeHtml(item.reward_items) + '</div>' +
                    '<div class="small text-secondary">Qty: ' + item.reward_quantity + '</div>' +
                    '</div>' +
                    '</div>' +
                    '</div>';
            }).join('');
    }

    function rewardProgressSkeleton() {
        return '' +
            '<div class="skeleton-loader">' +
            '<div class="skeleton-line mb-2" style="width: 30%; height: 14px;"></div>' +
            '<div class="skeleton-line mb-2" style="width: 50%; height: 32px;"></div>' +
            '<div class="skeleton-line mb-3" style="width: 100%; height: 12px; border-radius: 6px;"></div>' +
            '<div class="skeleton-line mb-2" style="width: 70%; height: 16px;"></div>' +
            '<div class="skeleton-line mb-2" style="width: 60%; height: 16px;"></div>' +
            '<div class="skeleton-line" style="width: 50%; height: 16px;"></div>' +
            '</div>';
    }

    function rewardCatalogSkeleton() {
        var row = '' +
            '<div class="border rounded-3 p-3 mb-3 skeleton-loader">' +
            '<div class="d-flex justify-content-between gap-3">' +
            '<div class="w-100">' +
            '<div class="skeleton-line mb-1" style="width: 50%; height: 20px;"></div>' +
            '<div class="skeleton-line mb-1" style="width: 40%; height: 14px;"></div>' +
            '<div class="skeleton-line" style="width: 55%; height: 14px;"></div>' +
            '</div>' +
            '<div class="text-end d-flex flex-column align-items-end flex-shrink-0">' +
            '<div class="skeleton-line mb-1" style="width: 80px; height: 14px;"></div>' +
            '<div class="skeleton-line" style="width: 60px; height: 20px;"></div>' +
            '</div>' +
            '</div>' +
            '</div>';
        return row + row;
    }

    global.CustomerRewardsUI = {
        renderProgress: renderProgress,
        renderCatalog: renderCatalog,
        renderGuide: renderGuide,
        renderHistory: renderHistory,
        rewardProgressSkeleton: rewardProgressSkeleton,
        rewardCatalogSkeleton: rewardCatalogSkeleton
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
    var redeemCatalog = document.getElementById('redeemCatalog');
    var guideCard = document.getElementById('guideCard');
    var historyList = document.getElementById('historyList');
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();

    if (!progressCard || !historyList || !redeemCatalog) {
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

    async function loadRewards() {
        var runId = guard.startRun();
        UI.setAlert(pageMessage, '', '');
        if (progressCard) { progressCard.innerHTML = CustomerRewardsUI.rewardProgressSkeleton(); }
        if (redeemCatalog) { redeemCatalog.innerHTML = CustomerRewardsUI.rewardCatalogSkeleton(); }

        try {
            var results = await Promise.all([
                CustomerRewardsApi.getProgress(requestOptions()),
                CustomerRewardsApi.getCatalog(requestOptions()),
                CustomerRewardsApi.getHistory(requestOptions())
            ]);

            if (!guard.isRunActive(runId)) {
                return;
            }

            CustomerRewardsUI.renderProgress(progressCard, results[0]);
            CustomerRewardsUI.renderCatalog(redeemCatalog, results[1]);
            CustomerRewardsUI.renderGuide(guideCard, results[1]);
            CustomerRewardsUI.renderHistory(historyList, results[2]);
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId) || API.isAbortError(error)) {
                return;
            }

            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadRewards);
        }
    }

    loadRewards();
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
