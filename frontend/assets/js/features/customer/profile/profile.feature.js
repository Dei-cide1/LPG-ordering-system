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

    global.CustomerProfileApi = {
        getAuthUser: getAuthUser,
        getProfile: getProfile,
        updateProfile: updateProfile,
        changePassword: changePassword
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

        if (context.fields.name) {
            context.fields.name.value = merged.name || '';
        }

        if (context.fields.email) {
            context.fields.email.value = merged.email || '';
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
    var passwordForm = document.getElementById('passwordForm');
    var saveProfileBtn = document.getElementById('saveProfileBtn');
    var changePasswordBtn = document.getElementById('changePasswordBtn');
    var fields = {
        name: document.getElementById('profileName'),
        email: document.getElementById('profileEmail'),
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

    if (!snapshotGrid || !profileForm || !passwordForm) {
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

    var contentNodes = [
        snapshotGrid.closest('section'),
        profileForm.closest('.col-12'),
        passwordForm.closest('.col-12')
    ];

    function hideNodes(nodes) {
        (Array.isArray(nodes) ? nodes : []).filter(Boolean).forEach(function (node) {
            node.classList.add('d-none');
        });
    }

    function showNodes(nodes) {
        (Array.isArray(nodes) ? nodes : []).filter(Boolean).forEach(function (node) {
            node.classList.remove('d-none');
        });
    }

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderProfile() {
        CustomerProfileUI.renderProfile({
            authUser: state.authUser,
            profile: state.profile,
            snapshotGrid: snapshotGrid,
            profileEyebrow: profileEyebrow,
            homeLink: homeLink,
            fields: fields
        });
    }

    async function loadProfile() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        
        // Hide only the forms, keep snapshot section visible for skeleton
        [profileForm.closest('.col-12'), passwordForm.closest('.col-12')].forEach(function(node) {
            if (node) node.classList.add('d-none');
        });
        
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
        showNodes(contentNodes);
        state.status = 'success';
        UI.setRequestState(pageMessage, 'success');
    }

    profileForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMessage('', '');

        var payload = {
            name: String(fields.name.value || '').trim(),
            contact_number: String(fields.contact.value || '').trim()
        };

        if (!payload.name) {
            setMessage('danger', 'Name is required.');
            return;
        }

        UI.setButtonLoading(saveProfileBtn, true, 'Saving...');

        try {
            state.profile = await CustomerProfileApi.updateProfile(payload, requestOptions());
            renderProfile();
            setMessage('success', 'Profile updated successfully.');
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(saveProfileBtn, false);
        }
    });

    passwordForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMessage('', '');

        var formData = new FormData(passwordForm);
        var payload = {
            current_password: String(formData.get('current_password') || ''),
            new_password: String(formData.get('new_password') || ''),
            confirm_new_password: String(formData.get('confirm_new_password') || '')
        };

        if (!payload.current_password || !payload.new_password || !payload.confirm_new_password) {
            setMessage('danger', 'Current password, new password, and re-enter password are required.');
            return;
        }

        if (!PASSWORD_POLICY.test(payload.new_password)) {
            setMessage('danger', 'New password must be at least 8 characters and include uppercase, lowercase, and a special character.');
            return;
        }

        if (payload.confirm_new_password !== payload.new_password) {
            setMessage('danger', 'Passwords do not match.');
            return;
        }

        UI.setButtonLoading(changePasswordBtn, true, 'Updating...');

        try {
            await CustomerProfileApi.changePassword(payload, requestOptions());
            passwordForm.reset();
            setMessage('success', 'Password changed successfully. Redirecting to login...');
            setTimeout(function () {
                Auth.logoutAndRedirect();
            }, 700);
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(changePasswordBtn, false);
        }
    });

    async function startPage() {
        try {
            await loadProfile();
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            state.status = 'error';
            state.error = error;
            hideNodes(contentNodes);
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), startPage);
        }
    }

    startPage();
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
