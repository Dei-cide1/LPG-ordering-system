(function (global) {
    'use strict';

    function getProgress() {
        return global.API.get('customer/rewards/progress').then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function getHistory() {
        return global.API.get('customer/rewards/history').then(function (response) {
            return global.UI.payloadOf(response).history || [];
        });
    }

    global.CustomerRewardsApi = {
        getProgress: getProgress,
        getHistory: getHistory
    };
})(window);
