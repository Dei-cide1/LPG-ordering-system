(function (global) {
    'use strict';

    function templateHtml(id) {
        var template = document.getElementById(id);
        return template ? template.innerHTML : '';
    }

    function render() {
        var root = document.getElementById('riderLayoutRoot');
        if (!root || root.dataset.layoutReady === '1') {
            return;
        }

        var activeKey = document.body.dataset.riderActive || 'home';
        var brandSubtitle = document.body.dataset.riderBrandSubtitle || 'Rider operations';
        var profileIsActive = activeKey === 'profile';
        var content = templateHtml('riderPageContentTemplate');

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
                            '<span id="customerHeaderName" class="customer-user-name d-none d-lg-inline-block ms-1">Rider</span>' +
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
                                '<div class="customer-nav-kicker mb-3">Rider Nav</div>' +
                                '<div id="riderNav" class="d-grid gap-2"></div>' +
                            '</nav>' +
                        '</div>' +
                    '</aside>' +
                    '<section class="col-12 col-lg-9 col-xl-10">' + content + '</section>' +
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

        if (global.RiderShared && typeof global.RiderShared.applyNav === 'function') {
            global.RiderShared.applyNav(activeKey);
        }
    }

    render();

    global.RiderLayout = {
        render: render
    };
})(window);
