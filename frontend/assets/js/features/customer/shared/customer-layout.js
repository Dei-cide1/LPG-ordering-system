(function (global) {
    'use strict';

    function buildNav(activeKey) {
        var links = [
            { key: 'products', href: '/pages/customer/products.html', primary: 'Shop LPG' },
            { key: 'cart', href: '/pages/customer/cart.html', primary: 'My Cart' },
            { key: 'orders', href: '/pages/customer/orders.html', primary: 'Order History' },
            { key: 'rewards', href: '/pages/customer/rewards.html', primary: 'My Rewards' },
            { key: 'addresses', href: '/pages/customer/addresses.html', primary: 'My Addresses' },
            { key: 'profile', href: '/pages/customer/profile.html', primary: 'Account Settings' }
        ];

        return links.map(function (link) {
            var classes = 'customer-nav-link' + (link.key === activeKey ? ' active' : '');
            // The rewards link starts hidden and is only revealed after the
            // async settings check confirms reward_enabled is true.
            var extraAttrs = link.key === 'rewards' ? ' data-reward-nav="1" style="display:none;"' : '';

            if (link.key === activeKey) {
                return '<span class="' + classes + '" aria-current="page"' + extraAttrs + '>' +
                    '<span>' + UI.escapeHtml(link.primary) + '</span>' +
                    '</span>';
            }

            return '<a href="' + link.href + '" class="' + classes + '"' + extraAttrs + '>' +
                '<span>' + UI.escapeHtml(link.primary) + '</span>' +
                '</a>';
        }).join('');
    }

    function templateHtml(id) {
        var template = document.getElementById(id);
        return template ? template.innerHTML : '';
    }



    function offcanvasId() {
        return 'customerShellNav';
    }

    function offcanvasHtml(activeKey, sidebarExtra) {
        return '' +
            '<div class="offcanvas offcanvas-start customer-shell-offcanvas" tabindex="-1" id="' + offcanvasId() + '" aria-labelledby="' + offcanvasId() + 'Label">' +
            '<div class="offcanvas-header">' +
            '<div class="customer-offcanvas-meta">' +
            '<div class="customer-nav-kicker mb-1">Navigation</div>' +
            '<h2 id="' + offcanvasId() + 'Label" class="offcanvas-title h5 mb-0">AJ Tradings</h2>' +
            '</div>' +
            '<button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>' +
            '</div>' +
            '<div class="offcanvas-body">' +
            '<div class="customer-offcanvas-stack">' +
            '<nav class="customer-sidebar-card">' +
            '<div class="customer-nav-kicker mb-3">Customer Nav</div>' +
            '<div class="d-grid gap-2">' + buildNav(activeKey) + '</div>' +
            '</nav>' +
            '<div class="customer-helper-card d-grid">' +
            '<button type="button" class="btn btn-outline-dark w-100" data-logout-trigger>Logout</button>' +
            '</div>' +
            sidebarExtra +
            '</div>' +
            '</div>' +
            '</div>';
    }

    function render() {
        document.body.classList.add('d-flex', 'flex-column', 'min-vh-100');

        var root = document.getElementById('customerLayoutRoot');
        if (!root || root.dataset.layoutReady === '1') {
            return;
        }

        root.classList.add('d-flex', 'flex-column', 'flex-grow-1');

        var activeKey = document.body.dataset.customerActive || '';
        var brandSubtitle = document.body.dataset.customerBrandSubtitle || 'ALBERT T. MERCADO - PROP.';
        var showCartBadge = document.body.dataset.customerShowCartBadge === '1';
        var sidebarExtra = templateHtml('customerSidebarTemplate');
        var pageContent = templateHtml('customerPageContentTemplate');
        var profileActiveClass = activeKey === 'profile' ? ' active' : '';
        var cartBadgeClass = showCartBadge ? 'customer-icon-badge' : 'customer-icon-badge d-none';

        var headerHTML = '' +
            '<header class="customer-header sticky-top">' +
            '<div class="container-fluid">' +
            '<div class="customer-header-bar">' +
            '<div class="customer-header-brand">' +
            '<button type="button" class="btn btn-outline-secondary customer-mobile-nav-toggle d-lg-none" data-bs-toggle="offcanvas" data-bs-target="#' + offcanvasId() + '" aria-controls="' + offcanvasId() + '" aria-label="Open navigation">' +
            '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M2.5 12a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5"/></svg>' +
            '</button>' +
            '<div class="customer-brand-mark d-none d-sm-inline-flex" aria-hidden="true">' +
            '<img src="/assets/images/logo.png" alt="AJ Tradings Logo" style="width:100%;height:100%;object-fit:contain;border-radius:8px;">' +
            '</div>' +
            '<div class="customer-header-brandcopy">' +
            '<div class="fw-bold lh-1 mb-1">AJ Tradings</div>' +
            '<div class="customer-brand-subtitle small">' + UI.escapeHtml(brandSubtitle) + '</div>' +
            '</div>' +
            '</div>' +
            '<div id="headerSearchContainer" class="header-search-box d-flex gap-2 align-items-center"></div>' +
            '<div class="customer-header-actions">' +
            '<a href="/pages/customer/cart.html" class="customer-icon-link" aria-label="Cart">' +
            '<span id="cartCountBadge" class="' + cartBadgeClass + '">0</span>' +
            '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
            '<path d="M0 1.5A.5.5 0 0 1 .5 1H2a.5.5 0 0 1 .49.402L2.89 3H14.5a.5.5 0 0 1 .49.598l-1.5 7A.5.5 0 0 1 13 11H4a.5.5 0 0 1-.49-.402L1.61 2H.5A.5.5 0 0 1 0 1.5ZM5 12a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm6 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/>' +
            '</svg>' +
            '</a>' +
            '<a href="/pages/customer/profile.html" class="customer-icon-link' + profileActiveClass + '" aria-label="Profile">' +
            '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
            '<path d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 6a5 5 0 0 1 10 0H3Z"/>' +
            '</svg>' +
            '</a>' +
            '<div class="customer-header-meta d-none d-xl-block ms-1">' +
            '<div id="customerHeaderName" class="customer-user-name">Customer</div>' +
            '</div>' +
            '<button id="logoutBtn" type="button" class="btn btn-outline-dark btn-sm ms-1 d-none d-lg-inline-flex">Logout</button>' +
            '</div>' +
            '</div>' +
            '</div>' +
            '</header>' +
            offcanvasHtml(activeKey, sidebarExtra);

        var contentHTML = '' +
            '<div class="customer-shell-main flex-grow-1 container-fluid">' +
            '<div class="row customer-shell-grid">' +
            '<aside class="d-none d-lg-block col-lg-3 col-xl-2 customer-shell-sidebar">' +
            '<div class="customer-sidebar-stack">' +
            '<nav class="customer-sidebar-card">' +
            '<div class="customer-nav-kicker mb-3">Customer Nav</div>' +
            '<div class="d-grid gap-2">' + buildNav(activeKey) + '</div>' +
            '</nav>' +
            sidebarExtra +
            '</div>' +
            '</aside>' +
            '<section class="col-12 col-lg-9 col-xl-10 customer-shell-content">' + pageContent + '</section>' +
            '</div>' +
            '</div>';

        if (!document.querySelector('.customer-header')) {
            root.insertAdjacentHTML('beforebegin', headerHTML);
        }
        root.innerHTML = contentHTML;

        if (!document.querySelector('.app-footer')) {
            document.body.insertAdjacentHTML('beforeend', global.AppUI && typeof global.AppUI.appFooter === 'function' ? global.AppUI.appFooter('customer') : '');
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

    // After render, check reward_enabled from settings.
    // Rewards nav links start hidden; show them only if enabled.
    (function applyRewardNavVisibility() {
        if (!global.CustomerShellUI || typeof global.CustomerShellUI.getCustomerSettings !== 'function') {
            return;
        }

        global.CustomerShellUI.getCustomerSettings().then(function (settings) {
            var val = String(settings.reward_enabled).toLowerCase();
            var enabled = val === '1' || val === 'true';
            document.querySelectorAll('[data-reward-nav="1"]').forEach(function (el) {
                el.style.display = enabled ? '' : 'none';
            });
        }).catch(function () {
            // On failure, show the link (fail open).
            document.querySelectorAll('[data-reward-nav="1"]').forEach(function (el) {
                el.style.display = '';
            });
        });
    })();

    global.CustomerLayout = {
        render: render
    };
})(window);
