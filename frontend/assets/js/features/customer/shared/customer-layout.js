(function (global) {
    'use strict';

    function buildNav(activeKey) {
        var links = [
            { key: 'products', href: '/pages/customer/products.html', primary: 'Products', secondary: 'Browse' },
            { key: 'cart', href: '/pages/customer/cart.html', primary: 'Cart', secondary: 'Review' },
            { key: 'checkout', href: '/pages/customer/checkout.html', primary: 'Checkout', secondary: 'Confirm' },
            { key: 'orders', href: '/pages/customer/orders.html', primary: 'Orders', secondary: 'Track' },
            { key: 'rewards', href: '/pages/customer/rewards.html', primary: 'Rewards', secondary: 'Earn' },
            { key: 'addresses', href: '/pages/customer/addresses.html', primary: 'Addresses', secondary: 'Manage' },
            { key: 'profile', href: '/pages/customer/profile.html', primary: 'Profile', secondary: 'Account' }
        ];

        return links.map(function (link) {
            var classes = 'customer-nav-link' + (link.key === activeKey ? ' active' : '');
            if (link.key === activeKey) {
                return '<span class="' + classes + '" aria-current="page">' +
                    '<span>' + UI.escapeHtml(link.primary) + '</span>' +
                    '<span>' + UI.escapeHtml(link.secondary) + '</span>' +
                '</span>';
            }

            return '<a href="' + link.href + '" class="' + classes + '">' +
                '<span>' + UI.escapeHtml(link.primary) + '</span>' +
                '<span>' + UI.escapeHtml(link.secondary) + '</span>' +
            '</a>';
        }).join('');
    }

    function templateHtml(id) {
        var template = document.getElementById(id);
        return template ? template.innerHTML : '';
    }

    function render() {
        var root = document.getElementById('customerLayoutRoot');
        if (!root || root.dataset.layoutReady === '1') {
            return;
        }

        var activeKey = document.body.dataset.customerActive || '';
        var brandSubtitle = document.body.dataset.customerBrandSubtitle || 'Customer ordering and LPG cylinder catalog';
        var showCartBadge = document.body.dataset.customerShowCartBadge === '1';
        var sidebarExtra = templateHtml('customerSidebarTemplate');
        var pageContent = templateHtml('customerPageContentTemplate');
        var profileActiveClass = activeKey === 'profile' ? ' active' : '';
        var cartBadgeClass = showCartBadge ? 'customer-icon-badge' : 'customer-icon-badge d-none';

        var headerHTML = '' +
            '<header class="customer-header sticky-top mb-4">' +
                '<div class="container-fluid">' +
                    '<div class="d-flex align-items-center justify-content-between gap-3">' +
                        '<div class="d-flex align-items-center gap-3">' +
                            '<div class="customer-brand-mark d-none d-md-inline-flex" aria-hidden="true">' +
                                '<svg width="24" height="24" viewBox="0 0 24 24" fill="none">' +
                                    '<path d="M9 3h6v4H9zM7 9h10v11H7z" fill="currentColor"/>' +
                                '</svg>' +
                            '</div>' +
                            '<div class="d-none d-sm-block">' +
                                '<div class="fw-bold lh-1 mb-1">AJ Tradings</div>' +
                                '<div class="customer-brand-subtitle small">' + UI.escapeHtml(brandSubtitle) + '</div>' +
                            '</div>' +
                        '</div>' +

                        '<div id="headerSearchContainer" class="header-search-box mx-auto d-flex gap-2 align-items-center"></div>' +

                        '<div class="d-flex align-items-center gap-2">' +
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
                            '<span id="customerHeaderName" class="customer-user-name d-none d-lg-inline-block ms-1">Customer</span>' +
                            '<button id="logoutBtn" type="button" class="btn btn-outline-dark btn-sm ms-1">Logout</button>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</header>';

        var contentHTML = '' +
            '<div class="container-fluid">' +
                '<div class="row g-4">' +
                    '<aside class="col-12 col-lg-3 col-xl-2">' +
                        '<div class="customer-sidebar-stack d-flex flex-column gap-4">' +
                            '<nav class="customer-sidebar-card">' +
                                '<div class="customer-nav-kicker mb-3">Customer Nav</div>' +
                                '<div class="d-grid gap-2">' + buildNav(activeKey) + '</div>' +
                            '</nav>' +
                            '<section class="customer-sidebar-card d-none d-lg-block">' +
                                '<div class="customer-nav-kicker mb-3">Need Help?</div>' +
                                '<div class="d-grid gap-3">' +
                                    '<div>' +
                                        '<div class="small text-secondary">Email</div>' +
                                        '<div id="customerSupportEmail" class="fw-semibold">Loading...</div>' +
                                    '</div>' +
                                    '<div>' +
                                        '<div class="small text-secondary">Phone</div>' +
                                        '<div id="customerSupportPhone" class="fw-semibold">Loading...</div>' +
                                    '</div>' +
                                    '<div>' +
                                        '<div class="small text-secondary">Operating Hours</div>' +
                                        '<div id="customerSupportHours" class="fw-semibold">Loading...</div>' +
                                    '</div>' +
                                '</div>' +
                            '</section>' +
                            sidebarExtra +
                        '</div>' +
                    '</aside>' +
                    '<section class="col-12 col-lg-9 col-xl-10">' + pageContent + '</section>' +
                '</div>' +
            '</div>';

        if (!document.querySelector('.customer-header')) {
            root.insertAdjacentHTML('beforebegin', headerHTML);
        }
        root.innerHTML = contentHTML;

        root.dataset.layoutReady = '1';

        var header = document.querySelector('.customer-header');
        if (header && !header.dataset.scrollBound) {
            header.dataset.scrollBound = '1';
            var isScrolled = false;
            var handleScroll = function() {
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

    global.CustomerLayout = {
        render: render
    };
})(window);
