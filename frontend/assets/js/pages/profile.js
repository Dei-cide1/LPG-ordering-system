(function () {
    'use strict';

    var user = Auth.requireAuth(['customer', 'staff', 'admin']);
    if (!user) {
        return;
    }

    var pageMessage = document.getElementById('pageMessage');
    var snapshotGrid = document.getElementById('snapshotGrid');
    var profileNav = document.getElementById('profileNav');
    var profileEyebrow = document.getElementById('profileEyebrow');
    var homeLink = document.getElementById('homeLink');
    var profileForm = document.getElementById('profileForm');
    var passwordForm = document.getElementById('passwordForm');
    var saveProfileBtn = document.getElementById('saveProfileBtn');
    var changePasswordBtn = document.getElementById('changePasswordBtn');
    var lastAuthUser = null;

    if (!snapshotGrid || !profileForm || !passwordForm) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function getRoleHome(role) {
        if (role === 'admin') {
            return '/frontend/pages/admin/dashboard.html';
        }

        if (role === 'staff') {
            return '/frontend/pages/staff/dashboard.html';
        }

        return '/frontend/pages/customer/products.html';
    }

    function getRoleProfilePath(role) {
        if (role === 'admin') {
            return '/frontend/pages/admin/profile.html';
        }

        if (role === 'staff') {
            return '/frontend/pages/staff/profile.html';
        }

        return '/frontend/pages/customer/profile.html';
    }

    function getNavLinks(role) {
        if (role === 'admin') {
            return [
                { href: '/frontend/pages/admin/dashboard.html', label: 'Dashboard' },
                { href: '/frontend/pages/admin/orders.html', label: 'Orders' },
                { href: '/frontend/pages/admin/users.html', label: 'Manage Riders' },
                { href: '/frontend/pages/admin/products.html', label: 'Products' },
                { href: '/frontend/pages/admin/logs.html', label: 'Logs' },
                { href: '/frontend/pages/admin/reports.html', label: 'Reports' },
                { href: getRoleProfilePath(role), label: 'Profile', active: true }
            ];
        }

        if (role === 'staff') {
            return [
                { href: '/frontend/pages/staff/dashboard.html', label: 'Dashboard' },
                { href: '/frontend/pages/staff/deliveries.html', label: 'Deliveries' },
                { href: getRoleProfilePath(role), label: 'Profile', active: true }
            ];
        }

        return [
            { href: '/frontend/pages/customer/products.html', label: 'Products' },
            { href: '/frontend/pages/customer/cart.html', label: 'Cart' },
            { href: '/frontend/pages/customer/checkout.html', label: 'Checkout' },
            { href: '/frontend/pages/customer/orders.html', label: 'Orders' },
            { href: '/frontend/pages/customer/rewards.html', label: 'Rewards' },
            { href: '/frontend/pages/customer/addresses.html', label: 'Addresses' },
            { href: getRoleProfilePath(role), label: 'Profile', active: true }
        ];
    }

    function renderNav(role) {
        var links = getNavLinks(role);
        var shellNav = document.body.classList.contains('customer-shell-page');

        if (shellNav) {
            profileNav.innerHTML = links.map(function (link) {
                if (link.active) {
                    return '<span class="customer-nav-link active" aria-current="page">' +
                        '<span>' + UI.escapeHtml(link.label) + '</span>' +
                        '<span>Current</span>' +
                    '</span>';
                }

                return '<a href="' + link.href + '" class="customer-nav-link">' +
                    '<span>' + UI.escapeHtml(link.label) + '</span>' +
                    '<span>Open</span>' +
                '</a>';
            }).join('');
            return;
        }

        profileNav.innerHTML = links.map(function (link) {
            var classes = link.active ? 'btn btn-success btn-sm' : 'btn btn-outline-success btn-sm';
            if (role === 'admin' || role === 'staff') {
                classes = link.active ? 'btn btn-primary btn-sm' : 'btn btn-outline-primary btn-sm';
            }

            return '<a href="' + link.href + '" class="' + classes + '">' + UI.escapeHtml(link.label) + '</a>';
        }).join('');
    }

    function buildSnapshotItem(label, value) {
        return '' +
            '<div class="col-12 col-md-6 col-xl-3">' +
                '<div class="profile-stat">' +
                    '<div class="label">' + UI.escapeHtml(label) + '</div>' +
                    '<div class="value">' + value + '</div>' +
                '</div>' +
            '</div>';
    }

    function syncStoredUser(authUser, profile) {
        if (!authUser) {
            return;
        }

        Auth.setUser({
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

    function renderProfile(authUser, profile) {
        var merged = Object.assign({}, authUser || {}, profile || {});
        var resolvedRole = merged.role || user.role || 'customer';
        var roleLabel = UI.roleLabel(resolvedRole);
        var customerHeaderName = document.getElementById('customerHeaderName');

        profileEyebrow.textContent = roleLabel + ' Account';
        homeLink.href = getRoleHome(resolvedRole);
        homeLink.textContent = resolvedRole === 'admin' ? 'Admin Home' : (resolvedRole === 'staff' ? 'Rider Home' : 'Customer Home');

        if (customerHeaderName) {
            customerHeaderName.textContent = merged.name || roleLabel;
        }

        renderNav(resolvedRole);

        snapshotGrid.innerHTML = [
            buildSnapshotItem('Name', UI.escapeHtml(merged.name || 'Not available')),
            buildSnapshotItem('Email', UI.escapeHtml(merged.email || 'Not available')),
            buildSnapshotItem('Contact Number', UI.escapeHtml(merged.contact_number || 'Not set')),
            buildSnapshotItem('Role', UI.escapeHtml(roleLabel))
        ].join('');

        document.getElementById('profileName').value = merged.name || '';
        document.getElementById('profileEmail').value = merged.email || '';
        document.getElementById('profileContact').value = merged.contact_number || '';
        lastAuthUser = authUser;
        syncStoredUser(authUser, profile);
    }

    async function loadProfile() {
        try {
            var responses = await Promise.all([
                API.get('auth/me'),
                API.get('profile')
            ]);
            var authPayload = UI.payloadOf(responses[0]).user || {};
            var profilePayload = UI.payloadOf(responses[1]) || {};
            renderProfile(authPayload, profilePayload);
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    profileForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMessage('', '');

        var formData = new FormData(profileForm);
        var payload = {
            name: String(formData.get('name') || '').trim(),
            contact_number: String(formData.get('contact_number') || '').trim()
        };

        if (!payload.name) {
            setMessage('danger', 'Name is required.');
            return;
        }

        UI.setButtonLoading(saveProfileBtn, true, 'Saving...');

        try {
            var response = await API.put('profile', payload);
            renderProfile(lastAuthUser || user, UI.payloadOf(response));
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
            await API.put('profile/password', payload);
            passwordForm.reset();
            setMessage('success', 'Password changed successfully. Redirecting to login...');
            setTimeout(function () {
                Auth.logout(true);
            }, 700);
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(changePasswordBtn, false);
        }
    });

    loadProfile();
})();
