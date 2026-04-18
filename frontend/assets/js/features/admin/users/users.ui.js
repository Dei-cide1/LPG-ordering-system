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
            '<div class="table-responsive"><table class="table align-middle table-sm">' +
                '<thead><tr><th>Rider</th><th>Contact</th><th>Status</th><th>Availability</th><th class="text-end">Actions</th></tr></thead>' +
                '<tbody>' +
                riders.map(function (rider) {
                    var nextStatus = rider.status === 'active' ? 'inactive' : 'active';
                    var nextAvailability = rider.availability === 'Available' ? 'Unavailable' : 'Available';

                    return '' +
                        '<tr data-rider-id="' + rider.id + '">' +
                            '<td>' +
                                '<div class="fw-semibold">' + global.UI.escapeHtml(rider.name || 'Unknown rider') + '</div>' +
                                '<div class="small text-secondary">' + global.UI.escapeHtml(rider.email || 'No email') + '</div>' +
                            '</td>' +
                            '<td>' + global.UI.escapeHtml(rider.contact_number || 'Not set') + '</td>' +
                            '<td>' + global.AppUI.statusBadge(rider.status || 'inactive') + '</td>' +
                            '<td>' + global.AppUI.statusBadge(rider.availability || 'Unavailable') + '</td>' +
                            '<td class="text-end">' +
                                '<div class="d-inline-flex flex-wrap justify-content-end gap-2">' +
                                    '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="status" data-status="' + nextStatus + '">Set ' + nextStatus + '</button>' +
                                    '<button type="button" class="btn btn-outline-primary btn-sm" data-action="availability" data-availability="' + nextAvailability + '">Set ' + nextAvailability + '</button>' +
                                '</div>' +
                            '</td>' +
                        '</tr>';
                }).join('') +
                '</tbody>' +
            '</table></div>';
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
            '<div class="table-responsive"><table class="table align-middle table-sm">' +
                '<thead><tr><th>Customer</th><th>Contact</th><th>Status</th><th class="text-end">Actions</th></tr></thead>' +
                '<tbody>' +
                customers.map(function (customer) {
                    var nextStatus = customer.status === 'active' ? 'inactive' : 'active';

                    return '' +
                        '<tr data-customer-id="' + customer.id + '">' +
                            '<td>' +
                                '<div class="fw-semibold">' + global.UI.escapeHtml(customer.name || 'Unknown customer') + '</div>' +
                                '<div class="small text-secondary">' + global.UI.escapeHtml(customer.email || 'No email') + '</div>' +
                            '</td>' +
                            '<td>' + global.UI.escapeHtml(customer.contact_number || 'Not set') + '</td>' +
                            '<td>' + global.AppUI.statusBadge(customer.status || 'inactive') + '</td>' +
                            '<td class="text-end">' +
                                '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="customer-status" data-status="' + nextStatus + '">Set ' + nextStatus + '</button>' +
                            '</td>' +
                        '</tr>';
                }).join('') +
                '</tbody>' +
            '</table></div>';
    }

    global.AdminUsersUI = {
        mergeRiders: mergeRiders,
        renderRiders: renderRiders,
        renderCustomers: renderCustomers
    };
})(window);
