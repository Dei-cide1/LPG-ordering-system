(function () {
    'use strict';

    Auth.requireAuth(['customer']);

    var pageMessage = document.getElementById('pageMessage');
    var profileView = document.getElementById('profileView');
    var profileForm = document.getElementById('profileForm');
    var passwordForm = document.getElementById('passwordForm');
    var saveProfileBtn = document.getElementById('saveProfileBtn');
    var changePasswordBtn = document.getElementById('changePasswordBtn');

    if (!profileView || !profileForm || !passwordForm) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderProfile(profile) {
        document.getElementById('profileName').value = profile.name || '';
        document.getElementById('profileContact').value = profile.contact_number || '';

        profileView.innerHTML =
            '<div class="border rounded-3 p-3 bg-light">' +
                '<div class="small text-secondary">Email</div>' +
                '<div class="fw-semibold mb-3">' + UI.escapeHtml(profile.email || 'Not available') + '</div>' +
                '<div class="small text-secondary">Role</div>' +
                '<div class="fw-semibold mb-3">' + UI.escapeHtml(profile.role || 'customer') + '</div>' +
                '<div class="small text-secondary">Contact Number</div>' +
                '<div class="fw-semibold">' + UI.escapeHtml(profile.contact_number || 'Not set') + '</div>' +
            '</div>';
    }

    async function loadProfile() {
        try {
            var response = await API.get('profile');
            renderProfile(UI.payloadOf(response));
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    profileForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMessage('', '');
        UI.setButtonLoading(saveProfileBtn, true, 'Saving...');

        try {
            var formData = new FormData(profileForm);
            var response = await API.put('profile', {
                name: formData.get('name'),
                contact_number: formData.get('contact_number')
            });
            renderProfile(UI.payloadOf(response));
            setMessage('success', 'Profile updated successfully.');
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(saveProfileBtn, false);
        }
    });

    passwordForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMessage('', '');
        UI.setButtonLoading(changePasswordBtn, true, 'Changing...');

        try {
            var formData = new FormData(passwordForm);
            await API.put('profile/password', {
                current_password: formData.get('current_password'),
                new_password: formData.get('new_password')
            });
            passwordForm.reset();
            setMessage('success', 'Password changed successfully. You will be logged out.');
            setTimeout(function () {
                Auth.logout(true);
            }, 800);
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(changePasswordBtn, false);
        }
    });

    loadProfile();
})();
