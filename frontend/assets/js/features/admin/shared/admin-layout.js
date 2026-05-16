(function (global) {
    'use strict';

    function navItems() {
        return [
            { key: 'dashboard', href: '/pages/admin/dashboard.html', primary: 'Dashboard' },
            { key: 'orders', href: '/pages/admin/orders.html', primary: 'Order Management' },
            { key: 'users', href: '/pages/admin/users.html', primary: 'Riders' },
            { key: 'customers', href: '/pages/admin/customer-accounts.html', primary: 'Customers' },
            { key: 'products', href: '/pages/admin/products.html', primary: 'LPG Inventory' },
            { key: 'service-areas', href: '/pages/admin/service-areas.html', primary: 'Delivery Zones' },
            { key: 'logs', href: '/pages/admin/logs.html', primary: 'System Logs' },
            { key: 'settings', href: '/pages/admin/settings.html', primary: 'Settings' }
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
                '</span>';
            }

            return '<a href="' + item.href + '" class="' + classes + '">' +
                '<span>' + UI.escapeHtml(item.primary) + '</span>' +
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

        return '<a href="/pages/admin/profile.html" class="customer-icon-link" aria-label="Profile">' + icon + '</a>';
    }

    function offcanvasId() {
        return 'adminShellNav';
    }

    function offcanvasHtml(activeKey) {
        return '' +
            '<div class="offcanvas offcanvas-start customer-shell-offcanvas" tabindex="-1" id="' + offcanvasId() + '" aria-labelledby="' + offcanvasId() + 'Label">' +
                '<div class="offcanvas-header">' +
                    '<div class="customer-offcanvas-meta">' +
                        '<div class="customer-nav-kicker mb-1">Admin Panel</div>' +
                        '<h2 id="' + offcanvasId() + 'Label" class="offcanvas-title h5 mb-0">AJ Tradings</h2>' +
                    '</div>' +
                    '<button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>' +
                '</div>' +
                '<div class="offcanvas-body">' +
                    '<div class="customer-offcanvas-stack">' +
                        '<nav class="customer-sidebar-card">' +
                            '<div class="customer-nav-kicker mb-3">Admin Nav</div>' +
                            '<div class="d-grid gap-2">' + renderNav(activeKey) + '</div>' +
                        '</nav>' +
                        '<div class="customer-helper-card d-grid">' +
                            '<button type="button" class="btn btn-outline-dark w-100" data-logout-trigger>Logout</button>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</div>';
    }

    function render() {
        document.body.classList.add('d-flex', 'flex-column', 'min-vh-100');

        var root = document.getElementById('adminLayoutRoot');
        if (!root || root.dataset.layoutReady === '1') {
            return;
        }
        
        root.classList.add('d-flex', 'flex-column', 'flex-grow-1');

        var activeKey = document.body.dataset.adminActive || '';
        var title = document.body.dataset.adminTitle || 'Admin';
        var subtitle = document.body.dataset.adminSubtitle || '';
        var content = templateHtml('adminPageContentTemplate');
        var user = global.Auth && typeof global.Auth.getUser === 'function' ? (global.Auth.getUser() || {}) : {};
        var displayName = user.name || user.email || 'Admin';
        var roleLabel = user.role ? titleCase(global.AppUI.roleLabel(user.role)) : 'Admin';

        var headerHTML = '' +
            '<header class="customer-header sticky-top">' +
                '<div class="container-fluid">' +
                    '<div class="customer-header-bar">' +
                        '<div class="customer-header-brand">' +
                            '<button type="button" class="btn btn-outline-secondary customer-mobile-nav-toggle d-lg-none" data-bs-toggle="offcanvas" data-bs-target="#' + offcanvasId() + '" aria-controls="' + offcanvasId() + '" aria-label="Open navigation">' +
                                '<span class="navbar-toggler-icon"></span>' +
                            '</button>' +
                            '<div class="customer-brand-mark d-none d-sm-inline-flex" aria-hidden="true">' +
                                '<svg width="24" height="24" viewBox="0 0 24 24" fill="none">' +
                                    '<path d="M6 6h12v12H6z" fill="currentColor"/>' +
                                    '<path d="M9 9h6v6H9z" fill="#fff"/>' +
                                '</svg>' +
                            '</div>' +
                            '<div class="customer-header-brandcopy">' +
                                '<div class="fw-bold lh-1 mb-1">AJ Tradings</div>' +
                                '<div class="customer-brand-subtitle small">Admin Panel</div>' +
                            '</div>' +
                        '</div>' +
                        '<div id="headerSearchContainer" class="header-search-box d-flex gap-2 align-items-center"></div>' +
                        '<div class="customer-header-actions">' +
                            '<div class="customer-header-meta d-none d-xl-block me-1">' +
                                '<div class="customer-user-name">' + UI.escapeHtml(displayName) + '</div>' +
                                '<div class="customer-muted small">' + UI.escapeHtml(roleLabel) + '</div>' +
                            '</div>' +
                            renderProfileLink(activeKey) +
                            '<button id="logoutBtn" type="button" class="btn btn-outline-dark btn-sm ms-1 d-none d-lg-inline-flex">Logout</button>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</header>' +
            offcanvasHtml(activeKey);

        var contentHTML = '' +
            '<div class="customer-shell-main flex-grow-1">' +
                '<div class="row g-3 g-lg-4 customer-shell-grid">' +
                    '<aside class="col-lg-3 col-xl-2 customer-shell-sidebar">' +
                        '<div class="customer-sidebar-stack">' +
                            '<nav class="customer-sidebar-card">' +
                                '<div class="customer-nav-kicker mb-3">Admin Nav</div>' +
                                '<div class="d-grid gap-2">' + renderNav(activeKey) + '</div>' +
                            '</nav>' +
                        '</div>' +
                    '</aside>' +
                    '<section class="col-12 col-lg-9 col-xl-10 customer-shell-content">' +
                        '<div class="customer-panel mb-1 mb-lg-2">' +
                            '<div class="admin-shell-kicker mb-2">Admin Workspace</div>' +
                            '<h1 class="customer-page-heading mb-2">' + UI.escapeHtml(title) + '</h1>' +
                            '<p class="customer-page-subtitle mb-0">' + UI.escapeHtml(subtitle) + '</p>' +
                        '</div>' +
                        content +
                    '</section>' +
                '</div>' +
            '</div>';

        if (!document.querySelector('.customer-header')) {
            root.insertAdjacentHTML('beforebegin', headerHTML);
        }
        root.innerHTML = contentHTML;

        if (!document.querySelector('.app-footer')) {
            document.body.insertAdjacentHTML('beforeend', global.AppUI && typeof global.AppUI.appFooter === 'function' ? global.AppUI.appFooter('admin') : '');
        }

        root.dataset.layoutReady = '1';

        var header = document.querySelector('.customer-header');
        if (header && !header.dataset.scrollBound) {
            header.dataset.scrollBound = '1';
            var isScrolled = false;
            var handleScroll = function () {
                if (window.scrollY > 40 && !isScrolled) {
                    isScrolled = true;
                    header.classList.add('header-scrolled');
                } else if (window.scrollY <= 10 && isScrolled) {
                    isScrolled = false;
                    header.classList.remove('header-scrolled');
                }
            };
            window.addEventListener('scroll', handleScroll);
            if (window.scrollY > 10) {
                isScrolled = true;
                header.classList.add('header-scrolled');
            }
        }
    }

    render();

    global.AdminLayout = {
        render: render
    };
})(window);
