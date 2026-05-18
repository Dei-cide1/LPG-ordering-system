(function (global) {
    'use strict';

    // 1. Navigation Slider Animation (now handled by Bootstrap and CSS)
    var navLinks = document.querySelectorAll('.landing-nav-link');
    
    navLinks.forEach(function (link) {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            navLinks.forEach(function (l) { l.classList.remove('active'); });
            this.classList.add('active');
            
            // Bootstrap handles the actual pane switching due to data-bs-toggle="pill"
            // We just need to scroll window to top so the new tab starts fresh
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });

    // Header scroll animation
    var header = document.querySelector('.customer-header');
    if (header) {
        window.addEventListener('scroll', function () {
            if (window.scrollY > 15) {
                header.classList.add('header-scrolled');
            } else {
                header.classList.remove('header-scrolled');
            }
        });
    }

    // 2. Fetch Settings and Service Areas
    async function loadDynamicContent() {
        try {
            var response = await global.API.get('settings');
            var payload = global.UI.payloadOf(response);
            if (payload && payload.settings) {
                var s = payload.settings;
                document.getElementById('landingOpHours').innerHTML = '<li>' + (s.opening_time || '08:00') + ' - ' + (s.closing_time || '17:00') + '</li>';
                document.getElementById('landingContactInfo').innerHTML = '<li>Email: ' + (s.contact_email || 'support@ajtrading.com') + '</li><li>Phone: ' + (s.contact_phone || 'N/A') + '</li>';
                
                // Update footer details
                var fHours = document.getElementById('footerSupportHours');
                if (fHours) fHours.textContent = (s.opening_time || '08:00') + ' - ' + (s.closing_time || '17:00');
                
                var fEmail = document.getElementById('footerSupportEmail');
                if (fEmail) fEmail.textContent = s.contact_email || 'support@ajtradings.com';
                
                var fPhone = document.getElementById('footerSupportPhone');
                if (fPhone) fPhone.textContent = s.contact_phone || 'N/A';
            }
        } catch (e) {
            console.error('Failed to load settings', e);
        }

        try {
            var saResponse = await global.API.get('service-areas');
            var saPayload = global.UI.payloadOf(saResponse);
            if (saPayload && saPayload.service_areas) {
                var ul = document.getElementById('landingCoverage');
                ul.innerHTML = '';
                saPayload.service_areas.forEach(function (area) {
                    ul.innerHTML += '<li>' + global.UI.escapeHtml(area.barangay_name) + ', ' + global.UI.escapeHtml(area.city) + '</li>';
                });
            }
        } catch (e) {
            console.error('Failed to load service areas', e);
        }
    }

    // 3. Products Catalog Logic
    var state = {
        products: [],
        filters: { category: '' }
    };

    var productMap = {};
    var activeProductId = null;
    var productsGrid = document.getElementById('landingProductsGrid');
    var filterBar = document.getElementById('landingCategoryFilterBar');
    var productModalElement = document.getElementById('productModal');
    var productModal = productModalElement ? new bootstrap.Modal(productModalElement) : null;
    var loginModalElement = document.getElementById('loginModal');
    var loginModal = loginModalElement ? new bootstrap.Modal(loginModalElement) : null;

    function renderProducts() {
        if (!productsGrid) return;
        productsGrid.innerHTML = '';
        var visible = state.products.filter(function (p) {
            if (!state.filters.category) return true;
            return global.CustomerProductsUI ? global.CustomerProductsUI.getCategoryForSize(p.size) === state.filters.category : true;
        });

        if (visible.length === 0) {
            productsGrid.innerHTML = '<div class="col-12 py-5 text-center text-secondary">' +
                                     '<div class="empty-state w-100 mx-auto" style="max-width: 500px;">' +
                                     '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="currentColor" class="bi bi-box-seam text-secondary mb-3 opacity-50" viewBox="0 0 16 16"><path d="M8.186 1.113a.5.5 0 0 0-.372 0L1.846 3.5l2.404.961L10.404 2l-2.218-.887zm3.564 1.426L5.596 5 8 5.961 14.154 3.5l-2.404-.961zm3.25 1.7-6.5 2.6v7.922l6.5-2.6V4.24zM7.5 14.762V6.838L1 4.239v7.923l6.5 2.6zM7.443.184a1.5 1.5 0 0 1 1.114 0l7.129 2.852A.5.5 0 0 1 16 3.5v8.662a1 1 0 0 1-.629.928l-7.185 2.874a.5.5 0 0 1-.372 0L.63 13.09a1 1 0 0 1-.63-.928V3.5a.5.5 0 0 1 .314-.464L7.443.184z"/></svg>' +
                                     '<h4 class="h5 fw-bold text-dark">No Products Found</h4>' +
                                     '<p class="text-secondary small mb-0">We currently do not have products available in this category.</p>' +
                                     '</div></div>';
            return;
        }

        visible.forEach(function (product) {
            var isReward = Number(product.is_reward || 0) === 1;
            var price = isReward ? 0 : Number(product.price_with_return || 0);
            var isOutOfStock = Number(product.stock_quantity || 0) <= 0;

            var html = '<div class="col-sm-6 col-lg-4 col-xl-3">' +
                '<div class="card h-100 border-0 shadow-sm rounded-4 product-card position-relative overflow-hidden" data-product-id="' + product.id + '">' +
                    (isOutOfStock ? '<div class="position-absolute top-0 start-0 w-100 h-100 bg-white opacity-75 z-2" style="pointer-events:none;"></div>' +
                     '<div class="position-absolute top-50 start-50 translate-middle z-3 w-100 text-center"><span class="badge text-bg-danger fs-6 py-2 px-3 shadow-sm rounded-pill text-uppercase">Out of Stock</span></div>' : '') +
                    '<div class="p-4 bg-light d-flex align-items-center justify-content-center" style="aspect-ratio: 1/1;">' +
                        '<img src="' + global.UI.escapeHtml(product.image || '') + '" alt="' + global.UI.escapeHtml(product.name || '') + '" class="img-fluid" style="max-height: 100%; object-fit: contain;">' +
                    '</div>' +
                    '<div class="card-body p-4 d-flex flex-column">' +
                        '<div class="d-flex justify-content-between align-items-start mb-2">' +
                            '<span class="badge text-bg-light border text-uppercase">' + global.UI.escapeHtml(product.size || '') + '</span>' +
                            '<span class="fw-bold fs-5 text-success">' + global.UI.money(price) + '</span>' +
                        '</div>' +
                        '<h3 class="h5 fw-bold mb-1">' + global.UI.escapeHtml(product.name || '') + '</h3>' +
                        '<p class="text-secondary small mb-4 flex-grow-1 line-clamp-2">' + global.UI.escapeHtml(product.description || '') + '</p>' +
                        '<button type="button" class="btn btn-outline-aj w-100 ' + (isOutOfStock ? 'disabled' : '') + '" data-action="open-modal" ' + (isOutOfStock ? 'disabled' : '') + '>Order Now</button>' +
                    '</div>' +
                '</div>' +
            '</div>';
            productsGrid.innerHTML += html;
        });
    }

    async function loadProducts() {
        try {
            if (global.CustomerProductsApi) {
                var products = await global.CustomerProductsApi.listProducts();
                state.products = products;
                products.forEach(function (p) { productMap[String(p.id)] = p; });
                renderProducts();
            } else {
                throw new Error("CustomerProductsApi not found");
            }
        } catch (e) {
            console.error('Failed to load products', e);
            if (productsGrid) productsGrid.innerHTML = '<div class="col-12 py-5 text-center text-danger">Failed to load products. Please try again.</div>';
        }
    }

    if (filterBar) {
        filterBar.addEventListener('click', function (e) {
            var btn = e.target.closest('.category-btn');
            if (!btn) return;
            filterBar.querySelectorAll('.category-btn').forEach(function (b) { b.classList.remove('active'); });
            btn.classList.add('active');
            state.filters.category = String(btn.getAttribute('data-category') || '');
            renderProducts();
        });
    }

    if (productsGrid) {
        productsGrid.addEventListener('click', function (e) {
            var actionBtn = e.target.closest('[data-action="open-modal"]');
            if (!actionBtn) return;
            var card = actionBtn.closest('[data-product-id]');
            var product = productMap[String(card.getAttribute('data-product-id'))];
            if (!product) return;

            activeProductId = product.id;
            document.getElementById('productModalTitle').textContent = product.name;
            document.getElementById('productModalMedia').src = product.image;
            document.getElementById('productModalSize').textContent = product.size;
            document.getElementById('productModalPrice').textContent = global.UI.money(product.price_with_return || 0);
            document.getElementById('productModalDescription').textContent = product.description;
            
            var isOutOfStock = Number(product.stock_quantity || 0) <= 0;
            var stockBadge = document.getElementById('productModalStock');
            if (isOutOfStock) {
                stockBadge.className = 'badge text-bg-danger-subtle text-danger border border-danger-subtle py-2 px-3';
                stockBadge.textContent = 'Out of Stock';
            } else {
                stockBadge.className = 'badge text-bg-success-subtle text-success border border-success-subtle py-2 px-3';
                stockBadge.textContent = 'Available';
            }

            productModal.show();
        });
    }

    function requireLoginForPurchase() {
        if (!global.Auth) {
            console.error("Auth module not loaded.");
            return false;
        }
        var user = global.Auth.getUser();
        if (!user || !global.Auth.getToken()) {
            if (productModal) productModal.hide();
            if (loginModal) loginModal.show();
            return false;
        }
        return true;
    }

    document.getElementById('productModalBuyNowBtn').addEventListener('click', function() {
        requireLoginForPurchase();
    });

    document.getElementById('productModalAddToCartBtn').addEventListener('click', function() {
        requireLoginForPurchase();
    });

    // 4. Auth Logics Ported from Auth pages
    // The auth logic requires auth.service.js and auth.ui.js.
    // They are already included in index.html. 
    // We just need to initialize the forms like register.page.js and login.page.js did.
    
    // Quick initialize of forms using existing logic from those files if they were loaded, 
    // or we duplicate it here since we are in a single file environment now.
    // To avoid duplication, we will inject the logic for Login, Register, Forgot Password below.

    if (global.Auth) {
        var existingUser = global.Auth.getUser();
        if (existingUser && existingUser.role && global.Auth.getToken()) {
            global.Auth.redirectByRole(existingUser.role);
        }
    }

    loadDynamicContent();
    loadProducts();

    // Attach form handling for Auth Modals
    function setupAuthForms() {
        var loginForm = document.getElementById('loginForm');
        var registerForm = document.getElementById('registerForm');
        var forgotPasswordForm = document.getElementById('forgotPasswordForm');

        if (loginForm) {
            var loginEmail = document.getElementById('loginEmail');
            var loginPassword = document.getElementById('loginPassword');
            var loginMessage = document.getElementById('loginFormMessage');
            var loginSubmitBtn = document.getElementById('loginSubmitBtn');

            loginForm.addEventListener('submit', async function (e) {
                e.preventDefault();
                global.AuthPagesUI.setMessage(loginMessage, '', false);
                var email = loginEmail.value.trim();
                var password = loginPassword.value;
                if (!email || !password) {
                    global.AuthPagesUI.setMessage(loginMessage, 'Please enter your email and password.', true);
                    return;
                }
                global.AuthPagesUI.setLoading(loginSubmitBtn, true, 'Signing in...', 'Login');
                try {
                    var result = await global.Auth.login(email, password);
                    if (result && result.user) {
                        global.Auth.redirectByRole(result.user.role);
                    }
                } catch (error) {
                    global.AuthPagesUI.setMessage(loginMessage, global.AuthPagesUI.getActionErrorMessage('login', error), true);
                    global.AuthPagesUI.setLoading(loginSubmitBtn, false, '', 'Login');
                }
            });
        }
        
        // Let's rely on the standalone logic included via script tags for complex flows like Register if we had it, 
        // but since we made them modals, we should copy the essential OTP-first logic.
        // Actually, to keep it perfectly identical UX, we'll embed the register logic here.
        if (registerForm) {
            var regEmailInput = document.getElementById('regEmail');
            var regNameInput = document.getElementById('regName');
            var regOtpInput = document.getElementById('regOtpCode');
            var regPasswordInput = document.getElementById('regPassword');
            var regConfirmPasswordInput = document.getElementById('regConfirmPassword');
            var regContactNumberInput = document.getElementById('regContactNumber');
            var regRequestOtpBtn = document.getElementById('regRequestOtpBtn');
            var regSubmitBtn = document.getElementById('regSubmitBtn');
            var regMessage = document.getElementById('registerFormMessage');
            var regDetailsFieldset = document.getElementById('regDetailsFieldset');
            var regDetailsStepCard = document.getElementById('regDetailsStepCard');
            
            var otpRequestedForEmail = '';
            var otpCooldownRemaining = 0;
            var otpCooldownHandle = null;

            function updateRegOtpCooldownUi() {
                if (otpCooldownRemaining > 0) {
                    regRequestOtpBtn.disabled = true;
                    regRequestOtpBtn.textContent = 'Request OTP (' + otpCooldownRemaining + 's)';
                } else {
                    regRequestOtpBtn.disabled = false;
                    regRequestOtpBtn.textContent = 'Request OTP';
                }
            }

            regRequestOtpBtn.addEventListener('click', async function () {
                var email = regEmailInput.value.trim();
                if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    document.getElementById('regEmailError').textContent = 'Enter a valid email.';
                    regEmailInput.classList.add('is-invalid');
                    return;
                }
                regEmailInput.classList.remove('is-invalid');
                if (otpCooldownRemaining > 0) return;

                global.AuthPagesUI.setLoading(regRequestOtpBtn, true, 'Sending...', 'Request OTP');
                try {
                    await global.Auth.requestOtp(email);
                    otpRequestedForEmail = email;
                    regDetailsFieldset.disabled = false;
                    regDetailsStepCard.classList.remove('is-disabled');
                    global.AuthPagesUI.setMessage(regMessage, 'OTP sent successfully. Check your email.', false);
                    
                    otpCooldownRemaining = 60;
                    updateRegOtpCooldownUi();
                    otpCooldownHandle = setInterval(function () {
                        otpCooldownRemaining--;
                        updateRegOtpCooldownUi();
                        if (otpCooldownRemaining <= 0) clearInterval(otpCooldownHandle);
                    }, 1000);
                } catch (e) {
                    global.AuthPagesUI.setMessage(regMessage, global.AuthPagesUI.getActionErrorMessage('request-otp', e), true);
                } finally {
                    if(otpCooldownRemaining <= 0) global.AuthPagesUI.setLoading(regRequestOtpBtn, false, '', 'Request OTP');
                }
            });

            registerForm.addEventListener('submit', async function(e) {
                e.preventDefault();
                var payload = {
                    name: regNameInput.value.trim(),
                    email: regEmailInput.value.trim(),
                    password: regPasswordInput.value,
                    confirm_password: regConfirmPasswordInput.value,
                    otp_code: regOtpInput.value.trim(),
                    contact_number: regContactNumberInput.value.trim()
                };
                
                global.AuthPagesUI.setLoading(regSubmitBtn, true, 'Creating...', 'Create Account');
                try {
                    var result = await global.Auth.register(payload);
                    global.AuthPagesUI.setMessage(regMessage, 'Registration successful. Redirecting...', false);
                    global.Auth.redirectByRole(result.user ? result.user.role : 'customer');
                } catch (e) {
                    global.AuthPagesUI.setMessage(regMessage, global.AuthPagesUI.getActionErrorMessage('register', e), true);
                    global.AuthPagesUI.setLoading(regSubmitBtn, false, '', 'Create Account');
                }
            });
        }
    }

    setupAuthForms();

})(window);
