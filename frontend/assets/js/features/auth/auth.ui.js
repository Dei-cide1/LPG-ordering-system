(function (global) {
    'use strict';

    function messageMeta(isError) {
        return isError
            ? { type: 'danger', title: 'Action Failed', icon: '!' }
            : { type: 'success', title: 'Success', icon: '✓' };
    }

    function setMessage(node, text, isError) {
        if (!node) {
            return;
        }

        if (!text) {
            node.className = 'form-message d-none';
            node.textContent = '';
            node.innerHTML = '';
            return;
        }

        var meta = messageMeta(isError);
        node.className = 'form-message alert alert-' + meta.type + ' border-0 shadow-sm small mb-3';
        node.setAttribute('role', 'alert');
        node.setAttribute('aria-live', isError ? 'assertive' : 'polite');
        node.innerHTML =
            '<div class="d-flex align-items-start gap-2">' +
                '<span class="fw-bold lh-1" aria-hidden="true">' + global.UI.escapeHtml(meta.icon) + '</span>' +
                '<div class="flex-grow-1">' +
                    '<div class="fw-semibold text-uppercase small mb-1">' + global.UI.escapeHtml(meta.title) + '</div>' +
                    '<div>' + global.UI.escapeHtml(text) + '</div>' +
                '</div>' +
            '</div>';
    }

    function setLoading(button, isLoading, loadingText, defaultText) {
        if (!button) {
            return;
        }

        button.disabled = !!isLoading;
        button.textContent = isLoading ? loadingText : defaultText;
    }

    function isEmailFormatError(error) {
        var message = String(error && error.message || '').toLowerCase();
        return message.indexOf('invalid email') !== -1 || message.indexOf('email format') !== -1;
    }

    function getActionErrorMessage(action, error) {
        var status = Number(error && error.status || 0);

        if (status === 0) {
            return 'Unable to reach the server. Check your connection and try again.';
        }

        switch (String(action || '')) {
            case 'login':
                if (status === 401 || status === 403) {
                    return 'Login failed. Check your credentials and try again.';
                }

                return 'Unable to sign in right now. Please try again.';

            case 'request-otp':
            case 'request-password-reset-otp':
                if (status === 429) {
                    return 'Please wait before requesting another OTP.';
                }

                if (status === 422 && isEmailFormatError(error)) {
                    return 'Enter a valid email address before requesting an OTP.';
                }

                return 'Unable to request an OTP right now. Please try again.';

            case 'register':
            case 'reset-password':
                if (status === 409) {
                    return 'This email cannot be used for a new account.';
                }

                if (status === 422) {
                    return action === 'register'
                        ? 'Unable to create the account. Check the OTP and required fields, then try again.'
                        : 'Unable to reset the password. Check the OTP and required fields, then try again.';
                }

                if (status === 403) {
                    return action === 'register'
                        ? 'This registration action is not allowed.'
                        : 'This password reset action is not allowed.';
                }

                return action === 'register'
                    ? 'Unable to create the account right now. Please try again.'
                    : 'Unable to reset the password right now. Please try again.';

            default:
                return 'Request failed. Please try again.';
        }
    }

    global.AuthPagesUI = {
        setMessage: setMessage,
        setLoading: setLoading,
        getActionErrorMessage: getActionErrorMessage,
        isEmailFormatError: isEmailFormatError
    };
})(window);
