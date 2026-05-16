(function (global) {
    'use strict';

    function templateHtml(id) {
        var template = document.getElementById(id);
        return template ? template.innerHTML : '';
    }

    function offcanvasId() {
        return 'riderShellNav';
    }

    function offcanvasHtml() {
        return '' +
            '<div class="offcanvas offcanvas-start customer-shell-offcanvas" tabindex="-1" id="' + offcanvasId() + '" aria-labelledby="' + offcanvasId() + 'Label">' +
                '<div class="offcanvas-header">' +
                    '<div class="customer-offcanvas-meta">' +
                        '<div class="customer-nav-kicker mb-1">Rider Panel</div>' +
                        '<h2 id="' + offcanvasId() + 'Label" class="offcanvas-title h5 mb-0">AJ Tradings</h2>' +
                    '</div>' +
                    '<button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>' +
                '</div>' +
                '<div class="offcanvas-body">' +
                    '<div class="customer-offcanvas-stack">' +
                        '<nav class="customer-sidebar-card">' +
                            '<div class="customer-nav-kicker mb-3">Rider Nav</div>' +
                            '<div id="riderNavMobile" class="d-grid gap-2"></div>' +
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

        var root = document.getElementById('riderLayoutRoot');
        if (!root || root.dataset.layoutReady === '1') {
            return;
        }
        
        root.classList.add('d-flex', 'flex-column', 'flex-grow-1');

        var activeKey = document.body.dataset.riderActive || 'home';
        var brandSubtitle = document.body.dataset.riderBrandSubtitle || 'Rider operations';
        var profileIsActive = activeKey === 'profile';
        var content = templateHtml('riderPageContentTemplate');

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
                                    '<path d="M9 3h6v4H9zM7 9h10v11H7z" fill="currentColor"/>' +
                                '</svg>' +
                            '</div>' +
                            '<div class="customer-header-brandcopy">' +
                                '<div class="fw-bold lh-1 mb-1">AJ Tradings</div>' +
                                '<div class="customer-brand-subtitle small">' + UI.escapeHtml(brandSubtitle) + '</div>' +
                            '</div>' +
                        '</div>' +
                        '<div id="headerSearchContainer" class="header-search-box d-flex gap-2 align-items-center"></div>' +
                        '<div class="customer-header-actions">' +
                            (profileIsActive
                                ? '<span class="customer-icon-link active" aria-current="page" aria-label="Profile">' +
                                    '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
                                        '<path d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 6a5 5 0 0 1 10 0H3Z"/>' +
                                    '</svg>' +
                                '</span>'
                                : '<a href="/pages/staff/profile.html" class="customer-icon-link" aria-label="Profile">' +
                                    '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
                                        '<path d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 6a5 5 0 0 1 10 0H3Z"/>' +
                                    '</svg>' +
                                '</a>') +
                            '<div class="customer-header-meta d-none d-xl-block ms-1">' +
                                '<div id="customerHeaderName" class="customer-user-name">Rider</div>' +
                            '</div>' +
                            '<button id="logoutBtn" type="button" class="btn btn-outline-dark btn-sm ms-1 d-none d-lg-inline-flex">Logout</button>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</header>' +
            offcanvasHtml();

        var contentHTML = '' +
            '<div class="customer-shell-main flex-grow-1">' +
                '<div class="row g-3 g-lg-4 customer-shell-grid">' +
                    '<aside class="col-lg-3 col-xl-2 customer-shell-sidebar">' +
                        '<div class="customer-sidebar-stack">' +
                            '<nav class="customer-sidebar-card">' +
                                '<div class="customer-nav-kicker mb-3">Rider Nav</div>' +
                                '<div id="riderNav" class="d-grid gap-2"></div>' +
                            '</nav>' +
                        '</div>' +
                    '</aside>' +
                    '<section class="col-12 col-lg-9 col-xl-10 customer-shell-content">' + content + '</section>' +
                '</div>' +
            '</div>';

        if (!document.querySelector('.customer-header')) {
            root.insertAdjacentHTML('beforebegin', headerHTML);
        }
        root.innerHTML = contentHTML;

        if (!document.querySelector('.app-footer')) {
            document.body.insertAdjacentHTML('beforeend', global.AppUI && typeof global.AppUI.appFooter === 'function' ? global.AppUI.appFooter('rider') : '');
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

        if (global.RiderShared && typeof global.RiderShared.applyNav === 'function') {
            global.RiderShared.applyNav(activeKey);
        }
    }

    render();

    global.RiderLayout = {
        render: render
    };
})(window);
