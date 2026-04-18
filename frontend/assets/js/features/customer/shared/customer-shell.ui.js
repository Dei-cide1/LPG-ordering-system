(function (global) {
    'use strict';

    function bindHeaderName() {
        var nameNode = document.getElementById('customerHeaderName');
        if (!nameNode || !global.Auth || typeof global.Auth.getUser !== 'function') {
            return;
        }

        var user = global.Auth.getUser() || {};
        var displayName = user.name || user.email || AppUI.roleLabel(user.role || 'Customer') || 'Customer';
        nameNode.textContent = AppUI.presentationText(displayName);
    }

    global.CustomerShellUI = {
        bindHeaderName: bindHeaderName
    };
})(window);
