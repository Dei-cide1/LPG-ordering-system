(function (global) {
    'use strict';

    // 1. Navigation Slider Animation (now handled by Bootstrap and CSS)
    var navLinks = document.querySelectorAll('.landing-nav-link');

    navLinks.forEach(function (link) {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            navLinks.forEach(function (l) { l.classList.remove('active'); });
            this.classList.add('active');

            // Bootstrap handles the actual pane switching instantly
            // We just need to scroll window to top smoothly
            window.scrollTo({ top: 0, behavior: 'smooth' });

            // Close mobile navbar collapse if open
            var navbarCollapse = document.getElementById('landingNavbar');
            if (navbarCollapse && navbarCollapse.classList.contains('show')) {
                var bsCollapse = bootstrap.Collapse.getInstance(navbarCollapse);
                if (bsCollapse) {
                    bsCollapse.hide();
                } else {
                    new bootstrap.Collapse(navbarCollapse, { toggle: false }).hide();
                }
            }
        });
    });

    // Header scroll animation
    var header = document.querySelector('.customer-header');
    if (header) {
        var handleHeaderScroll = function () {
            if (window.scrollY > 10) {
                header.classList.add('header-scrolled');
            } else {
                header.classList.remove('header-scrolled');
            }
        };
        window.addEventListener('scroll', handleHeaderScroll, { passive: true });
        // Apply on load in case page is already scrolled
        handleHeaderScroll();
    }

    // Reset header to floating state when switching tabs (scroll resets to top)
    navLinks.forEach(function (link) {
        link.addEventListener('shown.bs.tab', function () {
            if (header) {
                header.classList.remove('header-scrolled');
            }
        });
    });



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
                // Deduplicate — show only unique cities
                var cities = [];
                saPayload.service_areas.forEach(function (area) {
                    if (cities.indexOf(area.city) === -1) {
                        cities.push(area.city);
                    }
                });
                cities.forEach(function (city) {
                    ul.innerHTML += '<li>' + global.UI.escapeHtml(city) + '</li>';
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

    var outOfStockHeader = document.getElementById('landingOutOfStockHeader');
    var outOfStockGrid = document.getElementById('landingOutOfStockGrid');
    var emptyState = document.getElementById('landingEmptyState');

    function renderProducts() {
        if (!productsGrid || !global.CustomerProductsUI) return;
        var visible = global.CustomerProductsUI.filterProducts(state.products, state.filters);
        global.CustomerProductsUI.renderProducts(productsGrid, outOfStockHeader, outOfStockGrid, emptyState, visible);
    }

    async function loadProducts() {
        try {
            if (global.CustomerProductsUI) {
                global.CustomerProductsUI.setLoading(null, null, productsGrid, outOfStockHeader, outOfStockGrid, emptyState, true);
            }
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
        } finally {
            if (global.CustomerProductsUI) {
                global.CustomerProductsUI.setLoading(null, null, productsGrid, outOfStockHeader, outOfStockGrid, emptyState, false);
            }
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

            var modalNodes = {
                title: document.getElementById('productModalTitle'),
                media: document.getElementById('productModalMedia'),
                size: document.getElementById('productModalSize'),
                price: document.getElementById('productModalPrice'),
                stock: document.getElementById('productModalStock'),
                description: document.getElementById('productModalDescription'),
                quantity: document.getElementById('productModalQuantity'),
                returnEmpty: document.getElementById('productModalReturnEmpty'),
                addToCartBtn: document.getElementById('productModalAddToCartBtn'),
                buyNowBtn: document.getElementById('productModalBuyNowBtn')
            };

            if (global.CustomerProductsUI) {
                global.CustomerProductsUI.renderProductModal(modalNodes, product);
            }
            productModal.show();
        });
    }

    if (outOfStockGrid) {
        outOfStockGrid.addEventListener('click', function (e) {
            var actionBtn = e.target.closest('[data-action="open-modal"]');
            if (!actionBtn) return;
            var card = actionBtn.closest('[data-product-id]');
            var product = productMap[String(card.getAttribute('data-product-id'))];
            if (!product) return;

            activeProductId = product.id;

            var modalNodes = {
                title: document.getElementById('productModalTitle'),
                media: document.getElementById('productModalMedia'),
                size: document.getElementById('productModalSize'),
                price: document.getElementById('productModalPrice'),
                stock: document.getElementById('productModalStock'),
                description: document.getElementById('productModalDescription'),
                quantity: document.getElementById('productModalQuantity'),
                returnEmpty: document.getElementById('productModalReturnEmpty'),
                addToCartBtn: document.getElementById('productModalAddToCartBtn'),
                buyNowBtn: document.getElementById('productModalBuyNowBtn')
            };

            if (global.CustomerProductsUI) {
                global.CustomerProductsUI.renderProductModal(modalNodes, product);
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

    document.getElementById('productModalBuyNowBtn').addEventListener('click', function () {
        requireLoginForPurchase();
    });

    document.getElementById('productModalAddToCartBtn').addEventListener('click', function () {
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
            var regFirstNameInput = document.getElementById('regFirstName');
            var regMiddleNameInput = document.getElementById('regMiddleName');
            var regLastNameInput = document.getElementById('regLastName');
            var regOtpInput = document.getElementById('regOtpCode');
            var regPasswordInput = document.getElementById('regPassword');
            var regConfirmPasswordInput = document.getElementById('regConfirmPassword');
            var regContactNumberInput = document.getElementById('regContactNumber');
            var regRequestOtpBtn = document.getElementById('regRequestOtpBtn');
            var regSubmitBtn = document.getElementById('regSubmitBtn');
            var regMessage = document.getElementById('registerFormMessage');

            var otpRequestedForEmail = '';
            var otpCooldownRemaining = 0;
            var otpCooldownHandle = null;

            function clearRegErrors() {
                var inputs = registerForm.querySelectorAll('.is-invalid');
                for (var i = 0; i < inputs.length; i++) {
                    inputs[i].classList.remove('is-invalid');
                }
                global.AuthPagesUI.setMessage(regMessage, '', false);
            }

            function setRegError(inputId, message) {
                var input = document.getElementById(inputId);
                var errorDiv = document.getElementById(inputId + 'Error');
                if (input && errorDiv) {
                    input.classList.add('is-invalid');
                    errorDiv.textContent = message;
                }
            }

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
                clearRegErrors();
                var email = regEmailInput.value.trim();
                if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    setRegError('regEmail', 'Enter a valid email.');
                    return;
                }

                if (otpCooldownRemaining > 0) return;

                global.AuthPagesUI.setLoading(regRequestOtpBtn, true, 'Sending...', 'Request OTP');
                try {
                    await global.Auth.requestOtp(email);
                    otpRequestedForEmail = email;
                    global.AuthPagesUI.setMessage(regMessage, 'OTP sent successfully. Check your email.', false);

                    otpCooldownRemaining = 60;
                    updateRegOtpCooldownUi();
                    otpCooldownHandle = setInterval(function () {
                        otpCooldownRemaining--;
                        updateRegOtpCooldownUi();
                        if (otpCooldownRemaining <= 0) clearInterval(otpCooldownHandle);
                    }, 1000);
                } catch (e) {
                    setRegError('regEmail', global.AuthPagesUI.getActionErrorMessage('request-otp', e));
                } finally {
                    if (otpCooldownRemaining <= 0) global.AuthPagesUI.setLoading(regRequestOtpBtn, false, '', 'Request OTP');
                }
            });

            registerForm.addEventListener('submit', async function (e) {
                e.preventDefault();
                clearRegErrors();

                var hasError = false;
                var firstName = regFirstNameInput.value.trim();
                var lastName = regLastNameInput.value.trim();
                var email = regEmailInput.value.trim();
                var password = regPasswordInput.value;
                var confirmPassword = regConfirmPasswordInput.value;
                var otpCode = regOtpInput.value.trim();
                var contactNumber = regContactNumberInput.value.trim();

                if (!firstName) { setRegError('regFirstName', 'First name is required.'); hasError = true; }
                if (!lastName) { setRegError('regLastName', 'Last name is required.'); hasError = true; }
                if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setRegError('regEmail', 'Enter a valid email.'); hasError = true; }
                if (!otpCode) { setRegError('regOtpCode', 'OTP is required.'); hasError = true; }

                if (!password || password.length < 8) {
                    setRegError('regPassword', 'Password must be at least 8 characters.');
                    hasError = true;
                } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}$/.test(password)) {
                    setRegError('regPassword', 'Must include uppercase, lowercase, & special char.');
                    hasError = true;
                }

                if (password !== confirmPassword) {
                    setRegError('regConfirmPassword', 'Passwords do not match.');
                    hasError = true;
                }

                if (!contactNumber || !/^\d{11}$/.test(contactNumber)) {
                    setRegError('regContactNumber', 'Use exactly 11 digits.');
                    hasError = true;
                }

                if (hasError) return;

                var payload = {
                    name: firstName + ' ' + lastName,
                    first_name: firstName,
                    middle_name: regMiddleNameInput.value.trim(),
                    last_name: lastName,
                    email: email,
                    password: password,
                    otp_code: otpCode,
                    contact_number: contactNumber
                };

                global.AuthPagesUI.setLoading(regSubmitBtn, true, 'Creating...', 'Create Account');
                try {
                    var result = await global.Auth.register(payload);
                    global.AuthPagesUI.setMessage(regMessage, 'Registration successful. Redirecting...', false);
                    global.Auth.redirectByRole(result.user ? result.user.role : 'customer');
                } catch (e) {
                    var msg = global.AuthPagesUI.getActionErrorMessage('register', e);
                    if (msg.toLowerCase().indexOf('otp') !== -1) {
                        setRegError('regOtpCode', msg);
                    } else if (msg.toLowerCase().indexOf('email') !== -1) {
                        setRegError('regEmail', msg);
                    } else {
                        global.AuthPagesUI.setMessage(regMessage, msg, true);
                    }
                    global.AuthPagesUI.setLoading(regSubmitBtn, false, '', 'Create Account');
                }
            });
        }

        if (forgotPasswordForm) {
            var fpEmailInput = document.getElementById('fpEmail');
            var fpOtpInput = document.getElementById('fpOtpCode');
            var fpPasswordInput = document.getElementById('fpPassword');
            var fpConfirmPasswordInput = document.getElementById('fpConfirmPassword');
            var fpRequestOtpBtn = document.getElementById('fpRequestOtpBtn');
            var fpSubmitBtn = document.getElementById('fpSubmitBtn');
            var fpMessage = document.getElementById('fpFormMessage');
            var fpDetailsFieldset = document.getElementById('fpDetailsFieldset');
            var fpDetailsStepCard = document.getElementById('fpDetailsStepCard');

            var fpOtpRequestedForEmail = '';
            var fpOtpCooldownRemaining = 0;
            var fpOtpCooldownHandle = null;

            function clearFpErrors() {
                var inputs = forgotPasswordForm.querySelectorAll('.is-invalid');
                for (var i = 0; i < inputs.length; i++) {
                    inputs[i].classList.remove('is-invalid');
                }
                global.AuthPagesUI.setMessage(fpMessage, '', false);
            }

            function setFpError(inputId, message) {
                var input = document.getElementById(inputId);
                var errorDiv = document.getElementById(inputId + 'Error');
                if (input && errorDiv) {
                    input.classList.add('is-invalid');
                    errorDiv.textContent = message;
                }
            }

            function updateFpOtpCooldownUi() {
                if (fpOtpCooldownRemaining > 0) {
                    fpRequestOtpBtn.disabled = true;
                    fpRequestOtpBtn.textContent = 'Request OTP (' + fpOtpCooldownRemaining + 's)';
                } else {
                    fpRequestOtpBtn.disabled = false;
                    fpRequestOtpBtn.textContent = 'Request OTP';
                }
            }

            fpRequestOtpBtn.addEventListener('click', async function () {
                clearFpErrors();
                var email = fpEmailInput.value.trim();
                if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    setFpError('fpEmail', 'Enter a valid email.');
                    return;
                }
                if (fpOtpCooldownRemaining > 0) return;

                global.AuthPagesUI.setLoading(fpRequestOtpBtn, true, 'Sending...', 'Request OTP');
                try {
                    await global.Auth.requestPasswordResetOtp(email);
                    fpOtpRequestedForEmail = email;
                    fpDetailsFieldset.disabled = false;
                    fpDetailsStepCard.classList.remove('is-disabled');
                    global.AuthPagesUI.setMessage(fpMessage, 'OTP sent successfully. Check your email.', false);

                    fpOtpCooldownRemaining = 60;
                    updateFpOtpCooldownUi();
                    fpOtpCooldownHandle = setInterval(function () {
                        fpOtpCooldownRemaining--;
                        updateFpOtpCooldownUi();
                        if (fpOtpCooldownRemaining <= 0) clearInterval(fpOtpCooldownHandle);
                    }, 1000);
                } catch (e) {
                    setFpError('fpEmail', global.AuthPagesUI.getActionErrorMessage('request-password-reset-otp', e));
                } finally {
                    if (fpOtpCooldownRemaining <= 0) global.AuthPagesUI.setLoading(fpRequestOtpBtn, false, '', 'Request OTP');
                }
            });

            forgotPasswordForm.addEventListener('submit', async function (e) {
                e.preventDefault();
                clearFpErrors();

                var hasError = false;
                var email = fpEmailInput.value.trim();
                var otpCode = fpOtpInput.value.trim();
                var password = fpPasswordInput.value;
                var confirmPassword = fpConfirmPasswordInput.value;

                if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFpError('fpEmail', 'Enter a valid email.'); hasError = true; }
                if (!otpCode) { setFpError('fpOtpCode', 'OTP is required.'); hasError = true; }
                if (!password || password.length < 8) {
                    setFpError('fpPassword', 'Password must be at least 8 characters.');
                    hasError = true;
                } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}$/.test(password)) {
                    setFpError('fpPassword', 'Must include uppercase, lowercase, & special char.');
                    hasError = true;
                }
                if (password !== confirmPassword) {
                    setFpError('fpConfirmPassword', 'Passwords do not match.');
                    hasError = true;
                }

                if (hasError) return;

                var payload = {
                    email: email,
                    otp_code: otpCode,
                    new_password: password
                };

                global.AuthPagesUI.setLoading(fpSubmitBtn, true, 'Resetting...', 'Reset Password');
                try {
                    await global.Auth.resetPassword(payload);
                    global.AuthPagesUI.setMessage(fpMessage, 'Password reset successful. You can now login with your new password.', false);
                    setTimeout(() => {
                        window.location.href = '/';
                    }, 2000);
                } catch (e) {
                    var msg = global.AuthPagesUI.getActionErrorMessage('reset-password', e);
                    if (msg.toLowerCase().indexOf('otp') !== -1) {
                        setFpError('fpOtpCode', msg);
                    } else if (msg.toLowerCase().indexOf('email') !== -1) {
                        setFpError('fpEmail', msg);
                    } else {
                        global.AuthPagesUI.setMessage(fpMessage, msg, true);
                    }
                    global.AuthPagesUI.setLoading(fpSubmitBtn, false, '', 'Reset Password');
                }
            });
        }
    }

    setupAuthForms();

})(window);
