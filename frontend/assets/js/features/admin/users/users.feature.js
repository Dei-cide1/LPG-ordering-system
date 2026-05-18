// --- users.api.js ---
(function (global) {
    'use strict';

    function listUsers(role, options) {
        return global.API.get('admin/users?role=' + encodeURIComponent(String(role || '')), options).then(function (response) {
            return global.UI.payloadOf(response).users || [];
        });
    }

    function listStaff(options) {
        return global.API.get('admin/staff', options).then(function (response) {
            return global.UI.payloadOf(response).staff || [];
        });
    }

    function requestOtp(email, options) {
        return global.API.post('auth/request-otp', {
            email: String(email || '').trim()
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function createRider(payload, options) {
        return global.API.post('auth/register', Object.assign({}, payload, {
            role: 'staff'
        }), options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateUserStatus(userId, status, options) {
        return global.API.patch('admin/users', {
            user_id: Number(userId),
            status: status
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateRiderAvailability(staffId, availability, options) {
        return global.API.patch('admin/staff', {
            staff_id: Number(staffId),
            availability: availability
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateUserProfile(userId, payload, options) {
        return global.API.patch('admin/users', Object.assign({ user_id: Number(userId) }, payload), options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateUserEmail(userId, email, options) {
        return global.API.patch('admin/users', { user_id: Number(userId), email: email }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateUserPassword(userId, password, options) {
        return global.API.patch('admin/users', { user_id: Number(userId), new_password: password }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.AdminUsersApi = {
        listUsers: listUsers,
        listStaff: listStaff,
        requestOtp: requestOtp,
        createRider: createRider,
        updateUserStatus: updateUserStatus,
        updateRiderAvailability: updateRiderAvailability,
        updateUserProfile: updateUserProfile,
        updateUserEmail: updateUserEmail,
        updateUserPassword: updateUserPassword
    };
})(window);


// --- users.ui.js ---
(function (global) {
    'use strict';

    function mergeRiders(users, staff) {
        var staffMap = {};

        (Array.isArray(staff) ? staff : []).forEach(function (member) {
            staffMap[member.id] = member;
        });

        return (Array.isArray(users) ? users : []).map(function (user) {
            return Object.assign({}, staffMap[user.id] || {}, user);
        });
    }

    function renderRiders(container, riders) {
        if (!container) {
            return;
        }

        if (!riders.length) {
            global.UI.renderEmpty(container, 'No riders found', 'Create a rider to populate this list.');
            return;
        }

        container.innerHTML =
            '<div class="row g-3">' +
                riders.map(function (rider) {
                    var nextStatus = rider.status === 'active' ? 'inactive' : 'active';
                    var nextAvailability = rider.availability === 'Available' ? 'Unavailable' : 'Available';

                    return '' +
                        '<div class="col-12">' +
                        '<article class="admin-surface-card border rounded-3 p-3 h-100 d-flex flex-column gap-2" data-rider-id="' + rider.id + '">' +
                            '<div class="row align-items-center g-2">' +
                                '<div class="col-12 col-md-4">' +
                                    '<h3 class="h5 mb-1">' + global.UI.escapeHtml(rider.name || 'Unknown rider') + '</h3>' +
                                    '<div class="small text-secondary">' + global.UI.escapeHtml(rider.email || 'No email') + '</div>' +
                                '</div>' +
                                '<div class="col-12 col-md-3">' +
                                    '<div class="small text-secondary mb-1">Contact</div>' +
                                    '<div class="fw-semibold">' + global.UI.escapeHtml(rider.contact_number || 'Not set') + '</div>' +
                                '</div>' +
                                '<div class="col-6 col-md-2">' +
                                    '<div class="small text-secondary mb-1">Status</div>' +
                                    '<div>' + global.AppUI.statusBadge(rider.status || 'inactive') + '</div>' +
                                '</div>' +
                                '<div class="col-6 col-md-3 text-md-end">' +
                                    '<div class="small text-secondary mb-1">Availability</div>' +
                                    '<div>' + global.AppUI.statusBadge(rider.availability || 'Unavailable') + '</div>' +
                                '</div>' +
                            '</div>' +
                            '<div class="d-flex flex-wrap gap-2 pt-2 border-top mt-2" style="border-color: var(--admin-border) !important;">' +
                                '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="status" data-status="' + nextStatus + '">Set ' + nextStatus + '</button>' +
                                '<button type="button" class="btn btn-outline-primary btn-sm" data-action="availability" data-availability="' + nextAvailability + '">Set ' + nextAvailability + '</button>' +
                                '<button type="button" class="btn btn-outline-secondary btn-sm ms-auto" data-action="edit-profile" data-name="' + global.UI.escapeHtml(rider.name || '') + '" data-contact="' + global.UI.escapeHtml(rider.contact_number || '') + '">Edit</button>' +
                                '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="edit-email">Email</button>' +
                                '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="edit-password">Password</button>' +
                            '</div>' +
                        '</article>' +
                        '</div>';
                }).join('') +
            '</div>';
    }

    function renderCustomers(container, customers) {
        if (!container) {
            return;
        }

        if (!customers.length) {
            global.UI.renderEmpty(container, 'No customers found', 'Registered customer accounts will appear here.');
            return;
        }

        container.innerHTML =
            '<div class="row g-3">' +
                customers.map(function (customer) {
                    var nextStatus = customer.status === 'active' ? 'inactive' : 'active';

                    return '' +
                        '<div class="col-12">' +
                        '<article class="admin-surface-card border rounded-3 p-3 h-100 d-flex flex-column gap-2" data-customer-id="' + customer.id + '">' +
                            '<div class="row align-items-center g-2">' +
                                '<div class="col-12 col-md-4">' +
                                    '<h3 class="h5 mb-1">' + global.UI.escapeHtml(customer.name || 'Unknown customer') + '</h3>' +
                                    '<div class="small text-secondary">' + global.UI.escapeHtml(customer.email || 'No email') + '</div>' +
                                '</div>' +
                                '<div class="col-12 col-md-4">' +
                                    '<div class="small text-secondary mb-1">Contact</div>' +
                                    '<div class="fw-semibold">' + global.UI.escapeHtml(customer.contact_number || 'Not set') + '</div>' +
                                '</div>' +
                                '<div class="col-12 col-md-4 text-md-end">' +
                                    '<div class="small text-secondary mb-1">Status</div>' +
                                    '<div>' + global.AppUI.statusBadge(customer.status || 'inactive') + '</div>' +
                                '</div>' +
                            '</div>' +
                            '<div class="d-flex flex-wrap gap-2 pt-2 border-top mt-2" style="border-color: var(--admin-border) !important;">' +
                                '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="customer-status" data-status="' + nextStatus + '">Set ' + nextStatus + '</button>' +
                                '<button type="button" class="btn btn-outline-secondary btn-sm ms-auto" data-action="edit-profile" data-name="' + global.UI.escapeHtml(customer.name || '') + '" data-contact="' + global.UI.escapeHtml(customer.contact_number || '') + '">Edit</button>' +
                                '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="edit-email">Email</button>' +
                                '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="edit-password">Password</button>' +
                            '</div>' +
                        '</article>' +
                        '</div>';
                }).join('') +
            '</div>';
    }

    function userRowSkeleton() {
        return '' +
            '<div class="col-12">' +
            '<article class="admin-surface-card border rounded-3 p-3 skeleton-loader">' +
                '<div class="row align-items-center g-2">' +
                    '<div class="col-12 col-md-4"><div class="skeleton-line mb-2" style="width: 50%; height: 20px;"></div><div class="skeleton-line" style="width: 70%; height: 14px;"></div></div>' +
                    '<div class="col-12 col-md-4"><div class="skeleton-line mb-2" style="width: 40px; height: 14px;"></div><div class="skeleton-line" style="width: 100px; height: 16px;"></div></div>' +
                    '<div class="col-12 col-md-4 d-flex flex-column align-items-md-end"><div class="skeleton-line mb-2" style="width: 40px; height: 14px;"></div><div class="skeleton-line" style="width: 80px; height: 24px; border-radius: 12px;"></div></div>' +
                '</div>' +
                '<div class="d-flex flex-wrap gap-2 pt-2 border-top mt-2" style="border-color: var(--admin-border) !important;">' +
                    '<div class="skeleton-line" style="width: 90px; height: 31px; border-radius: 4px;"></div>' +
                    '<div class="skeleton-line" style="width: 110px; height: 31px; border-radius: 4px;"></div>' +
                '</div>' +
            '</article>' +
            '</div>';
    }

    global.AdminUsersUI = {
        mergeRiders: mergeRiders,
        renderRiders: renderRiders,
        renderCustomers: renderCustomers,
        userRowSkeleton: userRowSkeleton
    };
})(window);


// --- users.page.js ---
(async function () {
    'use strict';

    if (!await Auth.requireAuth(['admin'])) {
        return;
    }
    var RIDERS_POLL_INTERVAL_MS = 20000;

    var view = document.body.dataset.adminUsersView || 'riders';
    var pageMessage = document.getElementById('pageMessage');
    var addRiderForm = document.getElementById('addRiderForm');
    var ridersPanel = document.getElementById('ridersPanel');
    var customersPanel = document.getElementById('customersPanel');

    // Header Search Setup
    var headerControls = UI.setupHeaderSearch({
        placeholder: 'Search by name or email...',
        searchId: 'userSearchInput'
    });

    var userSearchInput = headerControls ? headerControls.searchInput : null;
    var createRiderBtn = document.getElementById('createRiderBtn');
    var requestRiderOtpBtn = document.getElementById('requestRiderOtpBtn');
    var refreshRidersBtn = document.getElementById('refreshRidersBtn');
    var refreshCustomersBtn = document.getElementById('refreshCustomersBtn');
    var openAddRiderModalBtn = document.getElementById('openAddRiderModalBtn');
    var addRiderModalElement = document.getElementById('addRiderModal');
    var riderEmailInput = document.getElementById('riderEmail');
    var riderOtpCodeInput = document.getElementById('riderOtpCode');
    var addRiderModal = addRiderModalElement ? new bootstrap.Modal(addRiderModalElement) : null;
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var pollingHandle = null;
    var CONTACT_NUMBER_PATTERN = /^\d{11}$/;
    var PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}$/;
    var state = {
        status: 'init',
        error: null,
        requestInFlight: false,
        ridersSignature: '',
        riderOtpEmail: '',
        cachedRiders: [],
        cachedCustomers: [],
        statusFilter: ''
    };

    var userStatusQuickFilter = document.getElementById('userStatusQuickFilter');

    if (!pageMessage) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function requestOptions() {
        return { signal: pageRequestController.signal };
    }

    function cleanupPage() {
        stopPolling();
        guard.startRun();
        pageRequestController.abort();
    }

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function syncUserStatusFilter(value) {
        if (!userStatusQuickFilter) return;
        Array.prototype.forEach.call(
            userStatusQuickFilter.querySelectorAll('[data-user-status]'),
            function (btn) {
                var isActive = btn.getAttribute('data-user-status') === (value || '');
                btn.classList.toggle('btn-primary', isActive);
                btn.classList.toggle('btn-outline-secondary', !isActive);
            }
        );
    }

    function filterByStatus(list) {
        if (!state.statusFilter) return list;
        return list.filter(function (u) { return u.status === state.statusFilter; });
    }

    function ridersSignature(riders) {
        return JSON.stringify((Array.isArray(riders) ? riders : []).map(function (rider) {
            return [rider.id, rider.name, rider.email, rider.contact_number, rider.status, rider.availability];
        }));
    }

    async function loadRiders(isInitialLoad) {
        var runId;

        if (state.requestInFlight) {
            return false;
        }

        runId = guard.startRun();
        state.requestInFlight = true;
        if (isInitialLoad) {
            state.status = 'loading';
            state.error = null;
            UI.setAlert(pageMessage, '', '');
            if (ridersPanel) {
                ridersPanel.innerHTML = '<div class="row g-3">' +
                    AdminUsersUI.userRowSkeleton() + AdminUsersUI.userRowSkeleton() + AdminUsersUI.userRowSkeleton() +
                '</div>';
            }
        }

        try {
            var results = await Promise.all([
                AdminUsersApi.listUsers('staff', {
                    signal: pageRequestController.signal
                }),
                AdminUsersApi.listStaff({
                    signal: pageRequestController.signal
                })
            ]);

            if (!guard.isRunActive(runId)) {
                return false;
            }

            var mergedRiders = AdminUsersUI.mergeRiders(results[0], results[1]);
            var nextSignature = ridersSignature(mergedRiders);

            if (isInitialLoad || nextSignature !== state.ridersSignature) {
                state.ridersSignature = nextSignature;
                state.cachedRiders = mergedRiders;
                AdminUsersUI.renderRiders(ridersPanel, filterByStatus(mergedRiders));
            }

            if (isInitialLoad) {
                state.status = 'success';
                UI.setRequestState(pageMessage, 'success');
            }
            return true;
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return false;
            }

            if (API.isAbortError(error)) {
                return false;
            }

            if (isInitialLoad) {
                state.status = 'error';
                state.error = error;
                UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () {
                    loadRiders(true);
                });
            }
            return false;
        } finally {
            if (guard.isRunActive(runId)) {
                state.requestInFlight = false;
            }
        }
    }

    async function loadCustomers() {
        var runId = guard.startRun();
        state.status = 'loading';
        state.error = null;
        UI.setAlert(pageMessage, '', '');
        if (customersPanel) {
            customersPanel.innerHTML = '<div class="row g-3">' +
                AdminUsersUI.userRowSkeleton() + AdminUsersUI.userRowSkeleton() + AdminUsersUI.userRowSkeleton() +
            '</div>';
        }

        try {
            var customers = await AdminUsersApi.listUsers('customer', requestOptions());
            if (!guard.isRunActive(runId)) {
                return;
            }

            state.cachedCustomers = customers;
            AdminUsersUI.renderCustomers(customersPanel, filterByStatus(customers));
            state.status = 'success';
            UI.setRequestState(pageMessage, 'success');
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return;
            }

            if (API.isAbortError(error)) {
                return;
            }

            state.status = 'error';
            state.error = error;
            UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), loadCustomers);
        }
    }

    // User Status Quick Filter
    if (userStatusQuickFilter) {
        userStatusQuickFilter.addEventListener('click', function (event) {
            var btn = event.target.closest('[data-user-status]');
            if (!btn) return;
            state.statusFilter = btn.getAttribute('data-user-status') || '';
            syncUserStatusFilter(state.statusFilter);
            if (view === 'riders') {
                AdminUsersUI.renderRiders(ridersPanel, filterByStatus(state.cachedRiders));
            } else {
                AdminUsersUI.renderCustomers(customersPanel, filterByStatus(state.cachedCustomers));
            }
        });
    }

    function startPolling() {
        if (pollingHandle !== null || view !== 'riders') {
            return;
        }

        pollingHandle = globalThis.setInterval(function () {
            if (document.hidden) {
                return;
            }

            loadRiders(false);
        }, RIDERS_POLL_INTERVAL_MS);
    }

    function stopPolling() {
        if (pollingHandle === null) {
            return;
        }

        globalThis.clearInterval(pollingHandle);
        pollingHandle = null;
    }

    // Shared Edit User Logic
    var editProfileModalElement = document.getElementById('editProfileModal');
    var editEmailModalElement = document.getElementById('editEmailModal');
    var editPasswordModalElement = document.getElementById('editPasswordModal');

    var editProfileModal = editProfileModalElement ? new bootstrap.Modal(editProfileModalElement) : null;
    var editEmailModal = editEmailModalElement ? new bootstrap.Modal(editEmailModalElement) : null;
    var editPasswordModal = editPasswordModalElement ? new bootstrap.Modal(editPasswordModalElement) : null;

    var editProfileForm = document.getElementById('editProfileForm');
    var editEmailForm = document.getElementById('editEmailForm');
    var editPasswordForm = document.getElementById('editPasswordForm');

    // Per-modal alert nodes — errors appear inside the open modal, not behind it.
    var editProfileMessage = document.getElementById('editProfileMessage');
    var editEmailMessage = document.getElementById('editEmailMessage');
    var editPasswordMessage = document.getElementById('editPasswordMessage');

    function setModalMessage(node, type, text) {
        if (!node) return;
        UI.setAlert(node, type, text);
    }

    // Clear modal alerts when re-opening so stale errors don't persist.
    if (editProfileModalElement) {
        editProfileModalElement.addEventListener('show.bs.modal', function () {
            setModalMessage(editProfileMessage, '', '');
        });
    }
    if (editEmailModalElement) {
        editEmailModalElement.addEventListener('show.bs.modal', function () {
            setModalMessage(editEmailMessage, '', '');
        });
    }
    if (editPasswordModalElement) {
        editPasswordModalElement.addEventListener('show.bs.modal', function () {
            setModalMessage(editPasswordMessage, '', '');
        });
    }

    document.body.addEventListener('click', function (event) {
        var actionBtn = event.target.closest('button[data-action^="edit-"]');
        if (!actionBtn) return;

        var row = actionBtn.closest('[data-rider-id]') || actionBtn.closest('[data-customer-id]');
        if (!row) return;

        var userId = Number(row.getAttribute('data-rider-id') || row.getAttribute('data-customer-id'));
        var action = actionBtn.getAttribute('data-action');

        if (action === 'edit-profile' && editProfileForm && editProfileModal) {
            editProfileForm.reset();
            document.getElementById('editProfileUserId').value = userId;
            document.getElementById('editProfileName').value = actionBtn.getAttribute('data-name') || '';
            document.getElementById('editProfileContact').value = actionBtn.getAttribute('data-contact') || '';
            editProfileModal.show();
        } else if (action === 'edit-email' && editEmailForm && editEmailModal) {
            editEmailForm.reset();
            document.getElementById('editEmailUserId').value = userId;
            editEmailModal.show();
        } else if (action === 'edit-password' && editPasswordForm && editPasswordModal) {
            editPasswordForm.reset();
            document.getElementById('editPasswordUserId').value = userId;
            editPasswordModal.show();
        }
    });

    if (editProfileForm) {
        editProfileForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            var formData = new FormData(editProfileForm);
            var payload = {
                name: String(formData.get('name') || '').trim(),
                contact_number: String(formData.get('contact_number') || '').trim()
            };
            var userId = formData.get('user_id');

            setModalMessage(editProfileMessage, '', '');

            if (!payload.name || !payload.contact_number) {
                setModalMessage(editProfileMessage, 'danger', 'Name and Contact Number are required.');
                return;
            }

            if (!CONTACT_NUMBER_PATTERN.test(payload.contact_number)) {
                setModalMessage(editProfileMessage, 'danger', 'Contact number must be exactly 11 digits.');
                return;
            }

            var submitBtn = document.getElementById('saveProfileBtn');
            UI.setButtonLoading(submitBtn, true, 'Saving...');

            try {
                await AdminUsersApi.updateUserProfile(userId, payload, requestOptions());
                editProfileModal.hide();
                setMessage('success', 'User profile updated successfully.');
                if (view === 'riders') await loadRiders(false);
                else await loadCustomers();
            } catch (error) {
                if (API.isAbortError(error)) return;
                setModalMessage(editProfileMessage, 'danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(submitBtn, false);
            }
        });
    }

    if (editEmailForm) {
        editEmailForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            var formData = new FormData(editEmailForm);
            var email = String(formData.get('email') || '').trim().toLowerCase();
            var userId = formData.get('user_id');

            setModalMessage(editEmailMessage, '', '');

            if (!email) {
                setModalMessage(editEmailMessage, 'danger', 'Email is required.');
                return;
            }

            var submitBtn = document.getElementById('saveEmailBtn');
            UI.setButtonLoading(submitBtn, true, 'Saving...');

            try {
                await AdminUsersApi.updateUserEmail(userId, email, requestOptions());
                editEmailModal.hide();
                setMessage('success', 'User email updated successfully.');
                if (view === 'riders') await loadRiders(false);
                else await loadCustomers();
            } catch (error) {
                if (API.isAbortError(error)) return;
                setModalMessage(editEmailMessage, 'danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(submitBtn, false);
            }
        });
    }

    if (editPasswordForm) {
        editPasswordForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            var formData = new FormData(editPasswordForm);
            var password = String(formData.get('new_password') || '');
            var confirmPassword = String(formData.get('confirm_new_password') || '');
            var userId = formData.get('user_id');

            setModalMessage(editPasswordMessage, '', '');

            if (!password || !confirmPassword) {
                setModalMessage(editPasswordMessage, 'danger', 'Both password fields are required.');
                return;
            }

            if (!PASSWORD_PATTERN.test(password)) {
                setModalMessage(editPasswordMessage, 'danger', 'Password must be at least 8 characters and include uppercase, lowercase, and a special character.');
                return;
            }

            if (password !== confirmPassword) {
                setModalMessage(editPasswordMessage, 'danger', 'Passwords do not match.');
                return;
            }

            var submitBtn = document.getElementById('savePasswordBtn');
            UI.setButtonLoading(submitBtn, true, 'Changing...');

            try {
                await AdminUsersApi.updateUserPassword(userId, password, requestOptions());
                editPasswordModal.hide();
                setMessage('success', 'User password changed successfully.');
            } catch (error) {
                if (API.isAbortError(error)) return;
                // Show API errors (e.g. "password must be different") inside the modal.
                setModalMessage(editPasswordMessage, 'danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(submitBtn, false);
            }
        });
    }

    if (view === 'riders') {
        if (!addRiderForm || !ridersPanel) {
            return;
        }

        if (openAddRiderModalBtn && addRiderModal) {
            openAddRiderModalBtn.addEventListener('click', function () {
                addRiderForm.reset();
                state.riderOtpEmail = '';
                addRiderModal.show();
            });
        }

        var DEFAULT_RIDER_PASSWORD = 'Password_12345';
        var useDefaultPasswordBtn = document.getElementById('useDefaultPasswordBtn');
        var riderPasswordInput = document.getElementById('riderPassword');
        var riderConfirmPasswordInput = document.getElementById('riderConfirmPassword');

        if (useDefaultPasswordBtn && riderPasswordInput && riderConfirmPasswordInput) {
            useDefaultPasswordBtn.addEventListener('click', function () {
                riderPasswordInput.value = DEFAULT_RIDER_PASSWORD;
                riderConfirmPasswordInput.value = DEFAULT_RIDER_PASSWORD;
                riderPasswordInput.focus();
            });
        }

        if (riderEmailInput) {
            riderEmailInput.addEventListener('input', function () {
                var currentEmail = String(riderEmailInput.value || '').trim().toLowerCase();
                if (currentEmail !== state.riderOtpEmail) {
                    state.riderOtpEmail = '';
                    if (riderOtpCodeInput) {
                        riderOtpCodeInput.value = '';
                    }
                }
            });
        }

        if (requestRiderOtpBtn && riderEmailInput) {
            requestRiderOtpBtn.addEventListener('click', async function () {
                var email = String(riderEmailInput.value || '').trim().toLowerCase();
                setMessage('', '');

                if (!email) {
                    setMessage('danger', 'Enter the rider email first.');
                    return;
                }

                UI.setButtonLoading(requestRiderOtpBtn, true, 'Sending OTP...');

                try {
                    await AdminUsersApi.requestOtp(email, requestOptions());
                    state.riderOtpEmail = email;
                    setMessage('success', 'OTP sent successfully to the rider email.');
                } catch (error) {
                    if (API.isAbortError(error)) {
                        return;
                    }
                    setMessage('danger', AppUI.getErrorMessage(error));
                } finally {
                    UI.setButtonLoading(requestRiderOtpBtn, false);
                }
            });
        }

        addRiderForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            setMessage('', '');

            var formData = new FormData(addRiderForm);
            var payload = {
                name: String(formData.get('name') || '').trim(),
                email: String(formData.get('email') || '').trim().toLowerCase(),
                password: String(formData.get('password') || ''),
                confirm_password: String(formData.get('confirm_password') || ''),
                otp_code: String(formData.get('otp_code') || '').trim(),
                contact_number: String(formData.get('contact_number') || '').trim()
            };

            if (!payload.name || !payload.email || !payload.password || !payload.confirm_password || !payload.otp_code || !payload.contact_number) {
                setMessage('danger', 'Name, email, OTP code, password, re-enter password, and contact number are required.');
                return;
            }

            if (!PASSWORD_PATTERN.test(payload.password)) {
                setMessage('danger', 'Password must be at least 8 characters and include uppercase, lowercase, and a special character.');
                return;
            }

            if (payload.confirm_password !== payload.password) {
                setMessage('danger', 'Passwords do not match.');
                return;
            }

            if (!CONTACT_NUMBER_PATTERN.test(payload.contact_number)) {
                setMessage('danger', 'Contact number must be exactly 11 digits.');
                return;
            }

            if (payload.email !== state.riderOtpEmail) {
                setMessage('danger', 'Request an OTP for this rider email before creating the account.');
                return;
            }

            UI.setButtonLoading(createRiderBtn, true, 'Creating...');

            try {
                await AdminUsersApi.createRider(payload, requestOptions());
                addRiderForm.reset();
                state.riderOtpEmail = '';
                if (addRiderModal) {
                    addRiderModal.hide();
                }
                setMessage('success', 'Rider created successfully.');
                await loadRiders(false);
            } catch (error) {
                if (API.isAbortError(error)) {
                    return;
                }
                setMessage('danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(createRiderBtn, false);
            }
        });

        if (refreshRidersBtn) {
            refreshRidersBtn.addEventListener('click', async function () {
                setMessage('', '');
                UI.setButtonLoading(refreshRidersBtn, true, 'Refreshing...');

                try {
                    await loadRiders(false);
                } finally {
                    UI.setButtonLoading(refreshRidersBtn, false);
                }
            });
        }

        document.body.addEventListener('click', async function (event) {
            var button = event.target.closest('button[data-action]');
            if (!button) {
                return;
            }

            var row = button.closest('[data-rider-id]');
            if (!row) {
                return;
            }

            var action = button.getAttribute('data-action');
            if (action !== 'status' && action !== 'availability') {
                return;
            }

            var riderId = Number(row.getAttribute('data-rider-id'));

            setMessage('', '');
            UI.setButtonLoading(button, true, 'Saving...');

            try {
                if (action === 'status') {
                    await AdminUsersApi.updateUserStatus(riderId, button.getAttribute('data-status'), requestOptions());
                    setMessage('success', 'Rider status updated successfully.');
                } else if (action === 'availability') {
                    await AdminUsersApi.updateRiderAvailability(riderId, button.getAttribute('data-availability'), requestOptions());
                    setMessage('success', 'Rider availability updated successfully.');
                }

                await loadRiders(false);
            } catch (error) {
                if (API.isAbortError(error)) {
                    return;
                }
                setMessage('danger', AppUI.getErrorMessage(error));
            } finally {
                UI.setButtonLoading(button, false);
            }
        });

        loadRiders(true).then(function (didLoad) {
            if (didLoad) {
                startPolling();
            }
        });
        globalThis.addEventListener('beforeunload', cleanupPage);
        globalThis.addEventListener('pagehide', cleanupPage);
        return;
    }

    if (!customersPanel) {
        return;
    }

    if (refreshCustomersBtn) {
        refreshCustomersBtn.addEventListener('click', async function () {
            setMessage('', '');
            UI.setButtonLoading(refreshCustomersBtn, true, 'Refreshing...');

            try {
                await loadCustomers();
            } finally {
                UI.setButtonLoading(refreshCustomersBtn, false);
            }
        });
    }

    document.body.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action="customer-status"]');
        if (!button) {
            return;
        }

        var row = button.closest('[data-customer-id]');
        if (!row) {
            return;
        }

        var customerId = Number(row.getAttribute('data-customer-id'));
        setMessage('', '');
        UI.setButtonLoading(button, true, 'Saving...');

        try {
            await AdminUsersApi.updateUserStatus(customerId, button.getAttribute('data-status'), requestOptions());
            setMessage('success', 'Customer status updated successfully.');
            await loadCustomers();
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    loadCustomers();
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
