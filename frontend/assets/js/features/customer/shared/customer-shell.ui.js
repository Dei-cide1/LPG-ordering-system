(function (global) {
    'use strict';

    var settingsPromise = null;

    function getCustomerSettings() {
        if (settingsPromise) {
            return settingsPromise;
        }

        settingsPromise = global.API.get('customer/settings').then(function (response) {
            return global.UI.payloadOf(response).settings || {};
        }).catch(function () {
            return {};
        });

        return settingsPromise;
    }

    function bindHeaderName() {
        var nameNode = document.getElementById('customerHeaderName');
        if (!nameNode || !global.Auth || typeof global.Auth.getUser !== 'function') {
            bindSupportInfo();
            return;
        }

        var user = global.Auth.getUser() || {};
        var displayName = user.name || user.email || AppUI.roleLabel(user.role || 'Customer') || 'Customer';
        nameNode.textContent = AppUI.presentationText(displayName);
        bindSupportInfo();
    }

    function bindSupportInfo() {
        var emailNode = document.getElementById('customerSupportEmail');
        var phoneNode = document.getElementById('customerSupportPhone');
        var hoursNode = document.getElementById('customerSupportHours');

        if (!emailNode || !phoneNode || !hoursNode) {
            return;
        }

        getCustomerSettings().then(function (settings) {
            emailNode.textContent = settings.contact_email || 'Not available';
            phoneNode.textContent = settings.contact_phone || 'Not available';
            hoursNode.textContent = (settings.opening_time || '-') + ' - ' + (settings.closing_time || '-');
        });
    }

    global.CustomerShellUI = {
        bindHeaderName: bindHeaderName,
        bindSupportInfo: bindSupportInfo,
        getCustomerSettings: getCustomerSettings
    };
})(window);
