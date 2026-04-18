(function (global) {
    'use strict';

    function listUsers(role) {
        return global.API.get('admin/users?role=' + encodeURIComponent(String(role || ''))).then(function (response) {
            return global.UI.payloadOf(response).users || [];
        });
    }

    function listStaff() {
        return global.API.get('admin/staff').then(function (response) {
            return global.UI.payloadOf(response).staff || [];
        });
    }

    function createRider(payload) {
        return global.API.post('auth/register', Object.assign({}, payload, {
            role: 'staff'
        }), {
            skipAuth: true
        }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateUserStatus(userId, status) {
        return global.API.patch('admin/users', {
            user_id: Number(userId),
            status: status
        }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateRiderAvailability(staffId, availability) {
        return global.API.patch('admin/staff', {
            staff_id: Number(staffId),
            availability: availability
        }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.AdminUsersApi = {
        listUsers: listUsers,
        listStaff: listStaff,
        createRider: createRider,
        updateUserStatus: updateUserStatus,
        updateRiderAvailability: updateRiderAvailability
    };
})(window);
