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
        var currentCycleProgress = completed % cycleTarget;

        container.innerHTML =
            '<div class="d-flex justify-content-between align-items-center mb-3">' +
            '<h2 class="h5 fw-bold mb-0" style="color: var(--aj-primary)">Reward Progress</h2>' +
            '<span class="badge rounded-pill px-3 py-2 fs-6" style="background: var(--aj-primary)">' + currentCycleProgress + ' / ' + cycleTarget + ' Orders</span>' +
            '</div>' +
            '<div class="progress mb-4" style="height: 12px; background: var(--aj-border);" role="progressbar" aria-valuemin="0" aria-valuemax="' + cycleTarget + '" aria-valuenow="' + Math.min(currentCycleProgress, cycleTarget) + '">' +
            '<div class="progress-bar progress-bar-striped progress-bar-animated" style="background: var(--aj-primary); width:' + Math.min((currentCycleProgress / cycleTarget) * 100, 100) + '%"></div>' +
            '</div>' +
            '<div class="row g-3">' +
            '<div class="col-6 col-md-4"><div class="small customer-muted mb-1">Available Ledger Balance</div><div class="h5 fw-bold text-dark mb-0">' + global.UI.escapeHtml(progress.available_redemptions || 0) + ' <span class="fs-6 fw-normal customer-muted">Items</span></div></div>' +
            '<div class="col-6 col-md-4"><div class="small customer-muted mb-1">Orders Until Next Reward</div><div class="h5 fw-bold text-dark mb-0">' + global.UI.escapeHtml(progress.orders_left || 0) + ' <span class="fs-6 fw-normal customer-muted">Orders</span></div></div>' +
            '<div class="col-12 col-md-4"><div class="small customer-muted mb-1">Next Reward At</div><div class="h6 fw-semibold text-dark mb-0">' + global.UI.escapeHtml(progress.next_reward_at || 'Not available') + '</div></div>' +
            '</div>';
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
            '<div class="d-flex justify-content-between align-items-center mb-4">' +
            '<div>' +
            '<h2 class="h5 fw-bold mb-1">Reward Inventory</h2>' +
            '<div class="small customer-muted">Items available for redemption</div>' +
            '</div>' +
            '<a href="/pages/customer/checkout.html" class="btn btn-sm rounded-pill px-3 text-white" style="background: var(--aj-primary-dark)">Redeem Now</a>' +
            '</div>' +
            '<div class="d-flex flex-column gap-3">' +
            products.map(function (product) {
                var availableQuantity = Number(product.available_quantity || 0);
                return '' +
                    '<div class="customer-soft-box">' +
                    '<div class="d-flex align-items-center gap-3">' +
                    '<div class="bg-white rounded-3 p-2 shadow-sm d-flex align-items-center justify-content-center" style="width: 60px; height: 60px;">' +
                    '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" fill="var(--aj-primary)" class="bi bi-gift" viewBox="0 0 16 16"><path d="M3 2.5a2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0v.006c0 .07 0 .27-.038.494H15a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1v7.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 14.5V7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h2.038A2.968 2.968 0 0 1 3 2.506V2.5zm1.068.5H7v-.5a1.5 1.5 0 1 0-3 0c0 .085.002.274.045.43a.522.522 0 0 0 .023.07zM9 3h2.932a.56.56 0 0 0 .023-.07c.043-.156.045-.345.045-.43a1.5 1.5 0 0 0-3 0v.5zM1 4v2h6V4H1zm8 0v2h6V4H9zm5 3H9v8h4.5a.5.5 0 0 0 .5-.5V7zm-7 8V7H2v7.5a.5.5 0 0 0 .5.5H7z"/></svg>' +
                    '</div>' +
                    '<div class="flex-grow-1">' +
                    '<div class="fw-bold text-dark">' + global.UI.escapeHtml(product.name || 'Reward Item') + '</div>' +
                    '<div class="small customer-muted mb-1">' + global.UI.escapeHtml(product.size || 'Reward item') + '</div>' +
                    '<span class="badge rounded-pill" style="background: var(--aj-soft); color: var(--aj-primary); border: 1px solid var(--aj-primary)">In Stock: ' + availableQuantity + '</span>' +
                    '</div>' +
                    '</div>' +
                    '</div>';
            }).join('') +
            '</div>';
    }

    function renderGuide(container, catalog) {
        if (!container) {
            return;
        }

        var availableRedemptions = Number(catalog && catalog.available_redemptions || 0);
        container.innerHTML =
            '<div class="customer-soft-box d-flex align-items-start gap-3 m-0" style="border-left: 4px solid var(--aj-primary);">' +
            '<div class="bg-white rounded-circle p-2 shadow-sm d-none d-md-flex align-items-center justify-content-center" style="color: var(--aj-primary)">' +
            '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" class="bi bi-info-circle-fill" viewBox="0 0 16 16"><path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16zm.93-9.412-1 4.705c-.07.34.029.533.304.533.194 0 .487-.07.686-.246l-.088.416c-.287.346-.92.598-1.465.598-.703 0-1.002-.422-.808-1.319l.738-3.468c.064-.293.006-.399-.287-.47l-.451-.081.082-.381 2.29-.287zM8 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/></svg>' +
            '</div>' +
            '<div>' +
            '<h2 class="h5 fw-bold mb-2 text-dark">How Redemption Works</h2>' +
            '<p class="customer-muted mb-2">Rewards are no longer processed as separate orders. Instead, they are added directly to your standard LPG orders.</p>' +
            '<p class="fw-semibold mb-0" style="color: var(--aj-primary-dark)">' +
            (availableRedemptions > 0
                ? 'You currently have rewards available! When placing your next order, simply turn on the "Redeem rewards" switch at checkout.'
                : 'Keep ordering to unlock your next reward. Once unlocked, you can redeem it instantly during checkout.') +
            '</p>' +
            '</div>' +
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
            '<h2 class="h5 fw-bold mb-4">Claim History</h2>' +
            '<div class="timeline-container ms-2">' +
            historyItems.map(function (item) {
                var orderLabel = item.order_number || ('#' + item.id);
                return '' +
                    '<div class="ps-4 pb-4 position-relative" style="border-left: 2px solid var(--aj-border)">' +
                    '<div class="position-absolute rounded-circle" style="background: var(--aj-primary); width: 14px; height: 14px; left: -8px; top: 0;"></div>' +
                    '<div class="customer-soft-box p-3">' +
                    '<div class="d-flex justify-content-between align-items-center mb-2">' +
                    '<span class="fw-bold" style="color: var(--aj-primary-dark)">Order ' + global.UI.escapeHtml(orderLabel) + '</span>' +
                    '<span class="badge bg-white text-dark border">' + global.UI.dateTime(item.delivery_date) + '</span>' +
                    '</div>' +
                    '<div class="d-flex align-items-center gap-2">' +
                    '<span class="fw-semibold text-dark">' + global.UI.escapeHtml(item.reward_items) + '</span>' +
                    '<span class="customer-muted small">&times; ' + item.reward_quantity + '</span>' +
                    '</div>' +
                    '</div>' +
                    '</div>';
            }).join('') +
            '</div>';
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

    // Guard: if the admin has disabled the reward feature, redirect to products.
    try {
        var settingsCheck = await API.get('customer/settings');
        var publicSettings = UI.payloadOf(settingsCheck).settings || {};
        var val = String(publicSettings.reward_enabled).toLowerCase();
        if (val === '0' || val === 'false') {
            window.location.replace('/pages/customer/products.html');
            return;
        }
    } catch (e) {
        // If settings can't be fetched, allow access (fail open so a network
        // hiccup doesn't lock customers out of their own reward history).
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
