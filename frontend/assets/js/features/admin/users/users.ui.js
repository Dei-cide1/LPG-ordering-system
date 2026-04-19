(function (global) {
    'use strict';

    function mergeRiders(users, staff) {
        var staffMap = {};

        (Array.isArray(staff) ? staff : []).forEach(function (member) {
            staffMap[member.id] = member;
        });

        return (Array.isArray(users) ? users : []).map(function (user) {
            return Object.assign({}, user, staffMap[user.id] || {});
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
            '<div class="admin-users-list">' +
                riders.map(function (rider) {
                    var nextStatus = rider.status === 'active' ? 'inactive' : 'active';
                    var nextAvailability = rider.availability === 'Available' ? 'Unavailable' : 'Available';

                    return '' +
                        '<article class="admin-users-row" data-rider-id="' + rider.id + '">' +
                            '<div class="admin-users-row__main">' +
                                '<div class="admin-users-row__identity">' +
                                    '<h3 class="admin-users-row__title">' + global.UI.escapeHtml(rider.name || 'Unknown rider') + '</h3>' +
                                    '<div class="admin-users-row__subtext">' + global.UI.escapeHtml(rider.email || 'No email') + '</div>' +
                                '</div>' +
                                '<div class="admin-users-row__meta">' +
                                    '<div class="admin-users-row__meta-item"><span>Contact</span><strong>' + global.UI.escapeHtml(rider.contact_number || 'Not set') + '</strong></div>' +
                                    '<div class="admin-users-row__meta-item"><span>Status</span><strong>' + global.AppUI.statusBadge(rider.status || 'inactive') + '</strong></div>' +
                                    '<div class="admin-users-row__meta-item"><span>Availability</span><strong>' + global.AppUI.statusBadge(rider.availability || 'Unavailable') + '</strong></div>' +
                                '</div>' +
                            '</div>' +
                            '<div class="admin-users-row__actions">' +
                                '<button type="button" class="btn btn-outline-secondary" data-action="status" data-status="' + nextStatus + '">Set ' + nextStatus + '</button>' +
                                '<button type="button" class="btn btn-outline-primary" data-action="availability" data-availability="' + nextAvailability + '">Set ' + nextAvailability + '</button>' +
                            '</div>' +
                        '</article>';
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
            '<div class="admin-users-list">' +
                customers.map(function (customer) {
                    var nextStatus = customer.status === 'active' ? 'inactive' : 'active';

                    return '' +
                        '<article class="admin-users-row" data-customer-id="' + customer.id + '">' +
                            '<div class="admin-users-row__main">' +
                                '<div class="admin-users-row__identity">' +
                                    '<h3 class="admin-users-row__title">' + global.UI.escapeHtml(customer.name || 'Unknown customer') + '</h3>' +
                                    '<div class="admin-users-row__subtext">' + global.UI.escapeHtml(customer.email || 'No email') + '</div>' +
                                '</div>' +
                                '<div class="admin-users-row__meta">' +
                                    '<div class="admin-users-row__meta-item"><span>Contact</span><strong>' + global.UI.escapeHtml(customer.contact_number || 'Not set') + '</strong></div>' +
                                    '<div class="admin-users-row__meta-item"><span>Status</span><strong>' + global.AppUI.statusBadge(customer.status || 'inactive') + '</strong></div>' +
                                '</div>' +
                            '</div>' +
                            '<div class="admin-users-row__actions">' +
                                '<button type="button" class="btn btn-outline-secondary" data-action="customer-status" data-status="' + nextStatus + '">Set ' + nextStatus + '</button>' +
                            '</div>' +
                        '</article>';
                }).join('') +
            '</div>';
    }

    global.AdminUsersUI = {
        mergeRiders: mergeRiders,
        renderRiders: renderRiders,
        renderCustomers: renderCustomers
    };
})(window);
