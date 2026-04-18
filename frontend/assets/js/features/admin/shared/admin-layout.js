(function (global) {
    'use strict';

    function usersLabel(activeKey) {
        return activeKey === 'users' ? 'Manage Users' : 'Manage Riders';
    }

    function navItems(activeKey) {
        return [
            { key: 'dashboard', href: '/frontend/pages/admin/dashboard.html', label: 'Dashboard' },
            { key: 'orders', href: '/frontend/pages/admin/orders.html', label: 'Orders' },
            { key: 'users', href: '/frontend/pages/admin/users.html', label: usersLabel(activeKey) },
            { key: 'products', href: '/frontend/pages/admin/products.html', label: 'Products' },
            { key: 'logs', href: '/frontend/pages/admin/logs.html', label: 'Logs' },
            { key: 'reports', href: '/frontend/pages/admin/reports.html', label: 'Reports' },
            { key: 'profile', href: '/frontend/pages/admin/profile.html', label: 'Profile' }
        ];
    }

    function renderActionLinks(activeKey) {
        return navItems(activeKey).filter(function (item) {
            return item.key !== activeKey;
        }).map(function (item) {
            return '<a href="' + item.href + '" class="btn btn-outline-primary btn-sm">' + UI.escapeHtml(item.label) + '</a>';
        }).join('');
    }

    function renderNav(activeKey) {
        return navItems(activeKey).map(function (item) {
            var classes = item.key === activeKey ? 'btn btn-primary btn-sm' : 'btn btn-outline-primary btn-sm';
            if (item.key === activeKey) {
                return '<span class="' + classes + '" aria-current="page">' + UI.escapeHtml(item.label) + '</span>';
            }

            return '<a href="' + item.href + '" class="' + classes + '">' + UI.escapeHtml(item.label) + '</a>';
        }).join('');
    }

    function templateHtml(id) {
        var template = document.getElementById(id);
        return template ? template.innerHTML : '';
    }

    function render() {
        var root = document.getElementById('adminLayoutRoot');
        if (!root || root.dataset.layoutReady === '1') {
            return;
        }

        var activeKey = document.body.dataset.adminActive || '';
        var title = document.body.dataset.adminTitle || 'Admin';
        var subtitle = document.body.dataset.adminSubtitle || '';
        var content = templateHtml('adminPageContentTemplate');

        root.innerHTML = '' +
            '<section class="card border-0 shadow-sm mb-4">' +
                '<div class="card-body d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">' +
                    '<div>' +
                        '<p class="small text-uppercase text-secondary fw-semibold mb-2">Admin</p>' +
                        '<h1 class="h3 mb-2">' + UI.escapeHtml(title) + '</h1>' +
                        '<p class="text-secondary mb-0">' + UI.escapeHtml(subtitle) + '</p>' +
                    '</div>' +
                    '<div class="d-flex gap-2 flex-wrap">' +
                        renderActionLinks(activeKey) +
                        '<button id="logoutBtn" type="button" class="btn btn-outline-dark btn-sm">Logout</button>' +
                    '</div>' +
                '</div>' +
            '</section>' +
            '<nav class="card border-0 shadow-sm mb-4">' +
                '<div class="card-body d-flex flex-wrap gap-2">' + renderNav(activeKey) + '</div>' +
            '</nav>' +
            content;

        root.dataset.layoutReady = '1';
    }

    render();

    global.AdminLayout = {
        render: render
    };
})(window);
