(function (global) {
    'use strict';

    function navItems() {
        return [
            { key: 'dashboard', href: '/frontend/pages/admin/dashboard.html', primary: 'Dashboard', secondary: 'Snapshot' },
            { key: 'orders', href: '/frontend/pages/admin/orders.html', primary: 'Orders', secondary: 'Assign' },
            { key: 'products', href: '/frontend/pages/admin/products.html', primary: 'Products', secondary: 'Inventory' },
            { key: 'service-areas', href: '/frontend/pages/admin/service-areas.html', primary: 'Service Areas', secondary: 'Coverage' },
            { key: 'settings', href: '/frontend/pages/admin/settings.html', primary: 'Settings', secondary: 'Control' },
            { key: 'users', href: '/frontend/pages/admin/users.html', primary: 'Riders', secondary: 'Operations' },
            { key: 'customers', href: '/frontend/pages/admin/customer-accounts.html', primary: 'Customers', secondary: 'Accounts' },
            { key: 'logs', href: '/frontend/pages/admin/logs.html', primary: 'Logs', secondary: 'Audit' }
        ];
    }

    function templateHtml(id) {
        var template = document.getElementById(id);
        return template ? template.innerHTML : '';
    }

    function titleCase(value) {
        var text = String(value == null ? '' : value).trim();
        if (!text) {
            return '';
        }

        return text.charAt(0).toUpperCase() + text.slice(1);
    }

    function renderNav(activeKey) {
        return navItems().map(function (item) {
            var classes = 'customer-nav-link' + (item.key === activeKey ? ' active' : '');

            if (item.key === activeKey) {
                return '<span class="' + classes + '" aria-current="page">' +
                    '<span>' + UI.escapeHtml(item.primary) + '</span>' +
                    '<span>' + UI.escapeHtml(item.secondary) + '</span>' +
                '</span>';
            }

            return '<a href="' + item.href + '" class="' + classes + '">' +
                '<span>' + UI.escapeHtml(item.primary) + '</span>' +
                '<span>' + UI.escapeHtml(item.secondary) + '</span>' +
            '</a>';
        }).join('');
    }

    function renderProfileLink(activeKey) {
        var icon = '' +
            '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
                '<path d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 6a5 5 0 0 1 10 0H3Z"/>' +
            '</svg>';

        if (activeKey === 'profile') {
            return '<span class="customer-icon-link active" aria-current="page" aria-label="Profile">' + icon + '</span>';
        }

        return '<a href="/frontend/pages/admin/profile.html" class="customer-icon-link" aria-label="Profile">' + icon + '</a>';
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
        var user = global.Auth && typeof global.Auth.getUser === 'function' ? (global.Auth.getUser() || {}) : {};
        var displayName = user.name || user.email || 'Admin';
        var roleLabel = user.role ? titleCase(global.AppUI.roleLabel(user.role)) : 'Admin';

        root.innerHTML = '' +
            '<header class="customer-header mb-4">' +
                '<div class="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">' +
                    '<div class="d-flex align-items-center gap-3">' +
                        '<div class="customer-brand-mark" aria-hidden="true">' +
                            '<svg width="24" height="24" viewBox="0 0 24 24" fill="none">' +
                                '<path d="M6 6h12v12H6z" fill="currentColor"/>' +
                                '<path d="M9 9h6v6H9z" fill="#fff"/>' +
                            '</svg>' +
                        '</div>' +
                        '<div>' +
                            '<div class="fw-bold fs-5">AJ Tradings</div>' +
                            '<div class="customer-brand-subtitle">Admin operations and system control</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="d-flex align-items-center gap-2 flex-wrap justify-content-lg-end">' +
                        renderProfileLink(activeKey) +
                        '<div class="admin-header-meta text-lg-end">' +
                            '<div class="customer-user-name">' + UI.escapeHtml(displayName) + '</div>' +
                            '<div class="customer-muted small">' + UI.escapeHtml(roleLabel) + '</div>' +
                        '</div>' +
                        '<button id="logoutBtn" type="button" class="btn btn-outline-dark btn-sm">Logout</button>' +
                    '</div>' +
                '</div>' +
            '</header>' +
            '<div class="row g-4">' +
                '<aside class="col-12 col-lg-3 col-xl-2">' +
                    '<div class="customer-sidebar-stack d-flex flex-column gap-4">' +
                        '<nav class="customer-sidebar-card">' +
                            '<div class="customer-nav-kicker mb-3">Admin Nav</div>' +
                            '<div class="d-grid gap-2">' + renderNav(activeKey) + '</div>' +
                        '</nav>' +
                    '</div>' +
                '</aside>' +
                '<section class="col-12 col-lg-9 col-xl-10">' +
                    '<div class="customer-panel mb-4">' +
                        '<div class="admin-shell-kicker mb-2">Admin Workspace</div>' +
                        '<h1 class="h3 customer-page-heading mb-2">' + UI.escapeHtml(title) + '</h1>' +
                        '<p class="customer-page-subtitle mb-0">' + UI.escapeHtml(subtitle) + '</p>' +
                    '</div>' +
                    content +
                '</section>' +
            '</div>';

        root.dataset.layoutReady = '1';
    }

    render();

    global.AdminLayout = {
        render: render
    };
})(window);
