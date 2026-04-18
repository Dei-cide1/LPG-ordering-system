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

        if (context.profileEyebrow) {
            context.profileEyebrow.textContent = 'Admin Account';
        }

        if (context.homeLink) {
            context.homeLink.href = '/frontend/pages/admin/dashboard.html';
            context.homeLink.textContent = 'Admin Home';
        }

        if (context.snapshotGrid) {
            context.snapshotGrid.innerHTML = [
                buildSnapshotItem('Name', global.UI.escapeHtml(merged.name || 'Not available')),
                buildSnapshotItem('Email', global.UI.escapeHtml(merged.email || 'Not available')),
                buildSnapshotItem('Contact Number', global.UI.escapeHtml(merged.contact_number || 'Not set')),
                buildSnapshotItem('Role', global.UI.escapeHtml('admin'))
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

    global.AdminProfileUI = {
        renderProfile: renderProfile
    };
})(window);
