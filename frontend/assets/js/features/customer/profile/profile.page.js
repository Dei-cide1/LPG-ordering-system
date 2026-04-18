(function () {
    'use strict';

    var user = Auth.requireAuth(['customer']);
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
        hideNodes(contentNodes);
        UI.setRequestState(pageMessage, 'loading', 'Loading profile...');

        var results = await Promise.all([
            CustomerProfileApi.getAuthUser(),
            CustomerProfileApi.getProfile()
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
            state.profile = await CustomerProfileApi.updateProfile(payload);
            renderProfile();
            setMessage('success', 'Profile updated successfully.');
        } catch (error) {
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
            new_password: String(formData.get('new_password') || '')
        };

        if (!payload.current_password || !payload.new_password) {
            setMessage('danger', 'Current and new password are required.');
            return;
        }

        if (payload.new_password.length < 8) {
            setMessage('danger', 'New password must be at least 8 characters.');
            return;
        }

        UI.setButtonLoading(changePasswordBtn, true, 'Updating...');

        try {
            await CustomerProfileApi.changePassword(payload);
            passwordForm.reset();
            setMessage('success', 'Password changed successfully. Redirecting to login...');
            setTimeout(function () {
                Auth.logout(true);
            }, 700);
        } catch (error) {
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(changePasswordBtn, false);
        }
    });

    async function startPage() {
        try {
            await loadProfile();
        } catch (error) {
            state.status = 'error';
            state.error = error;
            hideNodes(contentNodes);
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), startPage);
        }
    }

    startPage();
})();
