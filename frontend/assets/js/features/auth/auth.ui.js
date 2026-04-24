(function (global) {
    'use strict';

    function setMessage(node, text, isError) {
        if (!node) {
            return;
        }

        node.textContent = text || '';
        node.className = isError
            ? 'form-message small mb-3 text-danger'
            : 'form-message small mb-3 text-success';
    }

    function setLoading(button, isLoading, loadingText, defaultText) {
        if (!button) {
            return;
        }

        button.disabled = !!isLoading;
        button.textContent = isLoading ? loadingText : defaultText;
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
                if (status === 429) {
                    return 'Please wait before requesting another OTP.';
                }

                if (status === 422) {
                    return 'Enter a valid email address before requesting an OTP.';
                }

                return 'Unable to request an OTP right now. Please try again.';

            case 'register':
                if (status === 409) {
                    return 'This email cannot be used for a new account.';
                }

                if (status === 422) {
                    return 'Unable to create the account. Check the OTP and required fields, then try again.';
                }

                if (status === 403) {
                    return 'This registration action is not allowed.';
                }

                return 'Unable to create the account right now. Please try again.';

            default:
                return 'Request failed. Please try again.';
        }
    }

    global.AuthPagesUI = {
        setMessage: setMessage,
        setLoading: setLoading,
        getActionErrorMessage: getActionErrorMessage
    };
})(window);
