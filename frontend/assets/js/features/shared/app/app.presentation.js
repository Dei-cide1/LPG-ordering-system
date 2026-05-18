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
            Completed: 'text-bg-primary',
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

        var msg = error.message;
        if (!msg && typeof error === 'string') {
            msg = error;
        } else if (!msg) {
            msg = 'Request failed.';
        }

        var techKeywords = [
            'SQLSTATE', 'PDOException', 'Syntax error', 'Fatal error',
            'Call to undefined', 'Uncaught Error', 'Stack trace:',
            'database connection', 'SQL syntax', 'TypeError:', 'Exception:',
            'Internal Server Error'
        ];

        for (var i = 0; i < techKeywords.length; i++) {
            if (msg.indexOf(techKeywords[i]) !== -1) {
                return 'An unexpected system error occurred. Please try again later.';
            }
        }

        if (error.errors && Array.isArray(error.errors.missing) && error.errors.missing.length) {
            return presentationText((error.message || 'Validation failed.') + ' Missing: ' + error.errors.missing.join(', '));
        }

        return presentationText(msg);
    }

    function appFooter(role) {
        var normalizedRole = String(role || '').toLowerCase();

        var themeClasses = 'bg-white border-top';
        var textMuted = 'text-secondary';
        var textBold = 'text-dark';
        var borderClass = 'border-top';
        var kickerClass = 'text-secondary';

        if (normalizedRole === 'admin') {
            themeClasses = 'bg-dark text-light';
            textMuted = 'text-white-50';
            textBold = 'text-white';
            borderClass = 'border-top border-secondary';
            kickerClass = 'text-white-50';
        }

        return '' +
            '<footer class="app-footer w-100 mt-auto py-5 ' + themeClasses + '">' +
            '<div class="container">' +
            '<div class="row g-4 g-lg-5 justify-content-between">' +
            '<div class="col-12 col-md-5">' +
            '<div class="d-flex align-items-center gap-2 mb-3">' +
            '<h5 class="fw-bold mb-0">AJ Tradings</h5>' +
            '</div>' +
            '<p class="' + textMuted + ' mb-0" style="line-height: 1.6;">Your reliable partner for fast, secure, and hassle-free LPG deliveries right to your doorstep.</p>' +
            '</div>' +
            '<div class="col-12 col-md-6 col-lg-5 text-md-end">' +
            '<h6 class="text-uppercase fw-bold mb-3 ' + kickerClass + '" style="letter-spacing: 0.05em; font-size: 0.85rem;">Customer Support</h6>' +
            '<ul class="list-unstyled mb-0 d-grid gap-2 ' + textMuted + '">' +
            '<li class="d-flex justify-content-start justify-content-md-end align-items-center gap-2">' +
            '<span class="fw-medium">Email:</span>' +
            '<span id="customerSupportEmail" class="fw-semibold ' + textBold + '">...</span>' +
            '</li>' +
            '<li class="d-flex justify-content-start justify-content-md-end align-items-center gap-2">' +
            '<span class="fw-medium">Phone:</span>' +
            '<span id="customerSupportPhone" class="fw-semibold ' + textBold + '">...</span>' +
            '</li>' +
            '<li class="d-flex justify-content-start justify-content-md-end align-items-center gap-2">' +
            '<span class="fw-medium">Hours:</span>' +
            '<span id="customerSupportHours" class="fw-semibold ' + textBold + '">...</span>' +
            '</li>' +
            '</ul>' +
            '</div>' +
            '</div>' +
            '<div class="row mt-5 pt-4 ' + borderClass + '">' +
            '<div class="col-12">' +
            '<div class="d-flex flex-column flex-md-row justify-content-between align-items-center gap-3 ' + textMuted + ' small">' +
            '<div>&copy; ' + new Date().getFullYear() + ' AJ Tradings. All rights reserved.</div>' +
            '<div class="opacity-75">Powered by AJ Trading LPG System</div>' +
            '</div>' +
            '</div>' +
            '</div>' +
            '</div>' +
            '</footer>';
    }

    var publicSettingsPromise = null;

    function getPublicSettings() {
        if (publicSettingsPromise) {
            return publicSettingsPromise;
        }

        publicSettingsPromise = global.API.get('settings').then(function (response) {
            return global.UI.payloadOf(response).settings || {};
        }).catch(function () {
            return {};
        });

        return publicSettingsPromise;
    }

    function bindFooterSupportInfo() {
        var emailNode = document.getElementById('customerSupportEmail');
        var phoneNode = document.getElementById('customerSupportPhone');
        var hoursNode = document.getElementById('customerSupportHours');

        if (!emailNode && !phoneNode && !hoursNode) {
            return; // Not found in DOM yet
        }

        getPublicSettings().then(function (settings) {
            if (emailNode) emailNode.textContent = settings.contact_email || 'Not available';
            if (phoneNode) phoneNode.textContent = settings.contact_phone || 'Not available';
            if (hoursNode) {
                if (settings.opening_time && settings.closing_time) {
                    hoursNode.textContent = settings.opening_time + ' - ' + settings.closing_time;
                } else {
                    hoursNode.textContent = 'Not available';
                }
            }
        });
    }

    global.AppUI = {
        roleLabel: roleLabel,
        presentationText: presentationText,
        statusBadge: statusBadge,
        getErrorMessage: getErrorMessage,
        appFooter: appFooter,
        getPublicSettings: getPublicSettings,
        bindFooterSupportInfo: bindFooterSupportInfo
    };
})(window);
