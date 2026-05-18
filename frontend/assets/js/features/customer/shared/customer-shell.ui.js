(function (global) {
    'use strict';

    function bindHeaderName() {
        var nameNode = document.getElementById('customerHeaderName');
        if (!nameNode || !global.Auth || typeof global.Auth.getUser !== 'function') {
            if (global.AppUI && typeof global.AppUI.bindFooterSupportInfo === 'function') {
                global.AppUI.bindFooterSupportInfo();
            }
            return;
        }

        var user = global.Auth.getUser() || {};
        var displayName = user.name || user.email || AppUI.roleLabel(user.role || 'Customer') || 'Customer';
        nameNode.textContent = AppUI.presentationText(displayName);
        
        if (global.AppUI && typeof global.AppUI.bindFooterSupportInfo === 'function') {
            global.AppUI.bindFooterSupportInfo();
        }
    }

    // Proxy getCustomerSettings to AppUI for backwards compatibility
    function getCustomerSettings() {
        if (global.AppUI && typeof global.AppUI.getPublicSettings === 'function') {
            return global.AppUI.getPublicSettings();
        }
        return Promise.resolve({});
    }

    global.CustomerShellUI = {
        bindHeaderName: bindHeaderName,
        bindSupportInfo: function() {
            if (global.AppUI && typeof global.AppUI.bindFooterSupportInfo === 'function') {
                global.AppUI.bindFooterSupportInfo();
            }
        },
        getCustomerSettings: getCustomerSettings
    };
})(window);
