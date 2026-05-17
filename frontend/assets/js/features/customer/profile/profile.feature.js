// --- profile.api.js ---
(function (global) {
    'use strict';

    function getAuthUser(options) {
        return global.API.get('auth/me', options).then(function (response) {
            return global.UI.payloadOf(response).user || {};
        });
    }

    function getProfile(options) {
        return global.API.get('profile', options).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function updateProfile(payload, options) {
        return global.API.put('profile', payload, options).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function changePassword(payload, options) {
        return global.API.put('profile/password', payload, options).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function requestEmailOtp(email, options) {
        return global.API.post('profile/request-email-otp', { email: email }, options).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function updateEmail(payload, options) {
        return global.API.put('profile/email', payload, options).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    global.CustomerProfileApi = {
        getAuthUser: getAuthUser,
        getProfile: getProfile,
        updateProfile: updateProfile,
        changePassword: changePassword,
        requestEmailOtp: requestEmailOtp,
        updateEmail: updateEmail
    };
})(window);


// --- profile.ui.js ---
(function (global) {
    'use strict';

    function buildSnapshotItem(label, value) {
        return '' +
            '<div class="col-12 col-md-6 col-xl-3">' +
                '<div class="profile-stat">' +
                    '<div class="label">' + global.UI.escapeHtml(label) + '</div>' +
                    '<div class="value">' + value + '</div>' +
                '</div>' +
            '</div>';
    }

    function syncStoredUser(authUser, profile) {
        if (!authUser) {
            return;
        }

        global.Auth.setUser({
            id: authUser.id,
            name: profile && profile.name ? profile.name : authUser.name,
            email: authUser.email,
            role: authUser.role,
            status: authUser.status,
            reset_required: authUser.reset_required,
            token_version: authUser.token_version,
            contact_number: profile ? profile.contact_number : null
        });
    }

    function renderProfile(context) {
        var merged = Object.assign({}, context.authUser || {}, context.profile || {});
        var customerHeaderName = document.getElementById('customerHeaderName');

        if (context.profileEyebrow) {
            context.profileEyebrow.textContent = 'Customer Account';
        }

        if (context.homeLink) {
            context.homeLink.href = '/pages/customer/products.html';
            context.homeLink.textContent = 'Customer Home';
        }

        if (customerHeaderName) {
            customerHeaderName.textContent = merged.name || 'Customer';
        }

        if (context.snapshotGrid) {
            context.snapshotGrid.innerHTML = [
                buildSnapshotItem('Name', global.UI.escapeHtml(merged.name || 'Not available')),
                buildSnapshotItem('Email', global.UI.escapeHtml(merged.email || 'Not available')),
                buildSnapshotItem('Contact Number', global.UI.escapeHtml(merged.contact_number || 'Not set')),
                buildSnapshotItem('Role', global.UI.escapeHtml('Customer'))
            ].join('');
        }

        if (context.readOnlyNodes) {
            if (context.readOnlyNodes.name) context.readOnlyNodes.name.textContent = merged.name || 'Not available';
            if (context.readOnlyNodes.email) context.readOnlyNodes.email.textContent = merged.email || 'Not available';
            if (context.readOnlyNodes.contact) context.readOnlyNodes.contact.textContent = merged.contact_number || 'Not set';
        }

        if (context.fields.name) {
            context.fields.name.value = merged.name || '';
        }

        if (context.fields.contact) {
            context.fields.contact.value = merged.contact_number || '';
        }

        syncStoredUser(context.authUser, context.profile);
    }

    function profileSnapshotSkeleton() {
        var item = '<div class="col-12 col-md-6 col-xl-3">' +
            '<div class="profile-stat skeleton-loader">' +
                '<div class="skeleton-line mb-2" style="width: 50%; height: 14px;"></div>' +
                '<div class="skeleton-line" style="width: 80%; height: 20px;"></div>' +
            '</div>' +
        '</div>';
        return item + item + item + item;
    }

    global.CustomerProfileUI = {
        renderProfile: renderProfile,
        profileSnapshotSkeleton: profileSnapshotSkeleton
    };
})(window);


// --- profile.page.js ---
(async function () {
    'use strict';

    var PASSWORD_POLICY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}$/;

    var user = await Auth.requireAuth(['customer']);
    if (!user) {
        return;
    }

    var pageMessage = document.getElementById('pageMessage');
    var snapshotGrid = document.getElementById('snapshotGrid');
    var profileEyebrow = document.getElementById('profileEyebrow');
    var homeLink = document.getElementById('homeLink');

    var profileForm = document.getElementById('profileForm');
    var emailForm = document.getElementById('emailForm');
    var passwordForm = document.getElementById('passwordForm');

    var profileFormMessage = document.getElementById('profileFormMessage');
    var emailFormMessage = document.getElementById('emailFormMessage');
    var passwordFormMessage = document.getElementById('passwordFormMessage');

    var saveProfileBtn = document.getElementById('saveProfileBtn');
    var saveEmailBtn = document.getElementById('saveEmailBtn');
    var requestEmailOtpBtn = document.getElementById('requestEmailOtpBtn');
    var changePasswordBtn = document.getElementById('changePasswordBtn');

    var readOnlyNodes = {
        name: document.getElementById('readOnlyName'),
        email: document.getElementById('readOnlyEmail'),
        contact: document.getElementById('readOnlyContact')
    };

    var fields = {
        name: document.getElementById('profileName'),
        contact: document.getElementById('profileContact')
    };

    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var state = {
        status: 'init',
        error: null,
        authUser: null,
        profile: null
    };

    if (!snapshotGrid) {
        return;
    }

    UI.bindLogout('logoutBtn');
    function requestOptions() {
        return { signal: pageRequestController.signal };
    }

    function cleanupPage() {
        guard.startRun();
        pageRequestController.abort();
    }

    function setModalMessage(alertNode, type, text) {
        UI.setAlert(alertNode, type, text);
    }

    function renderProfile() {
        CustomerProfileUI.renderProfile({
            authUser: state.authUser,
            profile: state.profile,
            snapshotGrid: snapshotGrid,
            profileEyebrow: profileEyebrow,
            homeLink: homeLink,
            readOnlyNodes: readOnlyNodes,
            fields: fields
        });
    }

    async function loadProfile() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        
        UI.setAlert(pageMessage, '', '');
        if (snapshotGrid) { 
            snapshotGrid.innerHTML = CustomerProfileUI.profileSnapshotSkeleton(); 
        }

        var results = await Promise.all([
            CustomerProfileApi.getAuthUser(requestOptions()),
            CustomerProfileApi.getProfile(requestOptions())
        ]);

        if (!guard.isRunActive(runId)) {
            return;
        }

        state.authUser = results[0];
        state.profile = results[1];
        renderProfile();
        
        state.status = 'success';
        UI.setRequestState(pageMessage, 'success');
    }

    if (profileForm) {
        profileForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            setModalMessage(profileFormMessage, '', '');

            var payload = {
                name: String(fields.name.value || '').trim(),
                contact_number: String(fields.contact.value || '').trim()
            };

            if (!payload.name) {
                setModalMessage(profileFormMessage, 'danger', 'Name is required.');
                return;
            }

            UI.setButtonLoading(saveProfileBtn, true, 'Saving...');

            try {
                state.profile = await CustomerProfileApi.updateProfile(payload, requestOptions());
                renderProfile();
                
                var modal = bootstrap.Modal.getInstance(document.getElementById('editProfileModal'));
                if (modal) modal.hide();
                
                UI.showToast('Profile updated successfully.', 'success');
            } catch (error) {
                if (API.isAbortError(error)) {
                    return;
                }
                setModalMessage(profileFormMessage, 'danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(saveProfileBtn, false);
            }
        });
    }

    if (emailForm) {
        requestEmailOtpBtn.addEventListener('click', async function() {
            var newEmail = String(document.getElementById('newEmail').value || '').trim();
            setModalMessage(emailFormMessage, '', '');
            
            if (!newEmail) {
                setModalMessage(emailFormMessage, 'danger', 'Please enter a new email address.');
                return;
            }

            UI.setButtonLoading(requestEmailOtpBtn, true, 'Sending...');

            try {
                var response = await CustomerProfileApi.requestEmailOtp(newEmail, requestOptions());
                setModalMessage(emailFormMessage, 'success', response.message || 'OTP sent successfully. Please check your inbox.');
            } catch (error) {
                if (API.isAbortError(error)) {
                    return;
                }
                setModalMessage(emailFormMessage, 'danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(requestEmailOtpBtn, false);
            }
        });

        emailForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            setModalMessage(emailFormMessage, '', '');

            var formData = new FormData(emailForm);
            var payload = {
                email: String(formData.get('email') || '').trim(),
                otp_code: String(formData.get('otp_code') || '').trim()
            };

            if (!payload.email || !payload.otp_code) {
                setModalMessage(emailFormMessage, 'danger', 'New email and OTP code are required.');
                return;
            }

            UI.setButtonLoading(saveEmailBtn, true, 'Updating...');

            try {
                await CustomerProfileApi.updateEmail(payload, requestOptions());
                var modal = bootstrap.Modal.getInstance(document.getElementById('changeEmailModal'));
                if (modal) modal.hide();
                
                UI.showToast('Email updated successfully. Redirecting to login...', 'success');
                setTimeout(function () {
                    Auth.logoutAndRedirect();
                }, 1000);
            } catch (error) {
                if (API.isAbortError(error)) {
                    return;
                }
                setModalMessage(emailFormMessage, 'danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(saveEmailBtn, false);
            }
        });
    }

    if (passwordForm) {
        passwordForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            setModalMessage(passwordFormMessage, '', '');

            var formData = new FormData(passwordForm);
            var payload = {
                current_password: String(formData.get('current_password') || ''),
                new_password: String(formData.get('new_password') || ''),
                confirm_new_password: String(formData.get('confirm_new_password') || '')
            };

            if (!payload.current_password || !payload.new_password || !payload.confirm_new_password) {
                setModalMessage(passwordFormMessage, 'danger', 'Current password, new password, and re-enter password are required.');
                return;
            }

            if (!PASSWORD_POLICY.test(payload.new_password)) {
                setModalMessage(passwordFormMessage, 'danger', 'New password must be at least 8 characters and include uppercase, lowercase, and a special character.');
                return;
            }

            if (payload.confirm_new_password !== payload.new_password) {
                setModalMessage(passwordFormMessage, 'danger', 'Passwords do not match.');
                return;
            }

            UI.setButtonLoading(changePasswordBtn, true, 'Updating...');

            try {
                await CustomerProfileApi.changePassword(payload, requestOptions());
                passwordForm.reset();
                var modal = bootstrap.Modal.getInstance(document.getElementById('changePasswordModal'));
                if (modal) modal.hide();
                
                UI.showToast('Password changed successfully. Redirecting to login...', 'success');
                setTimeout(function () {
                    Auth.logoutAndRedirect();
                }, 1000);
            } catch (error) {
                if (API.isAbortError(error)) {
                    return;
                }
                setModalMessage(passwordFormMessage, 'danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(changePasswordBtn, false);
            }
        });
    }

    async function startPage() {
        try {
            await loadProfile();
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), startPage);
        }
    }

    startPage();
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
