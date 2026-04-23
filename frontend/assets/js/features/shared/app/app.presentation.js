(function (global) {
    'use strict';

    function roleLabel(role) {
        var normalized = String(role == null ? '' : role).trim();

        if (normalized === 'staff' || normalized === 'Staff') {
            return 'Rider';
        }

        return normalized;
    }

    function presentationText(text) {
        return String(text == null ? '' : text)
            .replace(/\bStaff\b/g, 'Rider')
            .replace(/\bstaff\b/g, 'rider');
    }

    function statusBadge(status) {
        var map = {
            Pending: 'text-bg-warning text-dark',
            Assigned: 'text-bg-info text-dark',
            'Out for Delivery': 'text-bg-primary',
            Delivered: 'text-bg-success',
            Failed: 'text-bg-danger',
            Cancelled: 'text-bg-secondary',
            active: 'text-bg-success',
            inactive: 'text-bg-secondary',
            Available: 'text-bg-success',
            Unavailable: 'text-bg-secondary',
            available: 'text-bg-success',
            unavailable: 'text-bg-secondary',
            Paid: 'text-bg-success',
            Unpaid: 'text-bg-warning text-dark'
        };

        var klass = map[status] || 'text-bg-secondary';
        return '<span class="badge ' + klass + '">' + UI.escapeHtml(status) + '</span>';
    }

    function getErrorMessage(error) {
        if (!error) {
            return 'Request failed.';
        }

        if (error.errors && Array.isArray(error.errors.missing) && error.errors.missing.length) {
            return presentationText((error.message || 'Validation failed.') + ' Missing: ' + error.errors.missing.join(', '));
        }

        return presentationText(error.message || 'Request failed.');
    }

    global.AppUI = {
        roleLabel: roleLabel,
        presentationText: presentationText,
        statusBadge: statusBadge,
        getErrorMessage: getErrorMessage
    };
})(window);
