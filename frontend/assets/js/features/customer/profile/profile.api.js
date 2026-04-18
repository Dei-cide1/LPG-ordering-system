(function (global) {
    'use strict';

    function getAuthUser() {
        return global.API.get('auth/me').then(function (response) {
            return global.UI.payloadOf(response).user || {};
        });
    }

    function getProfile() {
        return global.API.get('profile').then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function updateProfile(payload) {
        return global.API.put('profile', payload).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function changePassword(payload) {
        return global.API.put('profile/password', payload).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    global.CustomerProfileApi = {
        getAuthUser: getAuthUser,
        getProfile: getProfile,
        updateProfile: updateProfile,
        changePassword: changePassword
    };
})(window);
