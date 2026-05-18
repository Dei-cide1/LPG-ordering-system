(function () {
    'use strict';

    var OTP_COOLDOWN_SECONDS = 60;
    var OTP_MAX_ATTEMPTS = 5;
    var OTP_CODE_PATTERN = /^\d{6}$/;
    var PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}$/;

    var form = document.getElementById('forgotPasswordForm');
    if (!form) {
        return;
    }

    var message = document.getElementById('formMessage');
    var submitBtn = document.getElementById('submitBtn');
    var requestOtpBtn = document.getElementById('requestOtpBtn');
    var emailInput = document.getElementById('email');
    var otpInput = document.getElementById('otpCode');
    var newPasswordInput = document.getElementById('newPassword');
    var confirmNewPasswordInput = document.getElementById('confirmNewPassword');
    var resetFieldset = document.getElementById('resetFieldset');
    var resetStepCard = document.getElementById('resetStepCard');
    var otpRequestHint = document.getElementById('otpRequestHint');
    var otpAttemptsHint = document.getElementById('otpAttemptsHint');
    var fieldErrorNodes = {
        email: document.getElementById('emailError'),
        otp_code: document.getElementById('otpCodeError'),
        new_password: document.getElementById('newPasswordError'),
        confirm_new_password: document.getElementById('confirmNewPasswordError')
    };
    var otpRequestedForEmail = '';
    var otpAttemptsRemaining = OTP_MAX_ATTEMPTS;
    var otpCooldownHandle = null;
    var otpCooldownRemaining = 0;

    function setMessage(text, isError) {
        AuthPagesUI.setMessage(message, text, isError);
    }

    function setLoading(isLoading) {
        AuthPagesUI.setLoading(submitBtn, isLoading, 'Resetting password...', 'Reset Password');
    }

    function setOtpLoading(isLoading) {
        if (otpCooldownRemaining > 0) {
            return;
        }

        AuthPagesUI.setLoading(requestOtpBtn, isLoading, 'Sending OTP...', 'Request OTP');
    }

    function setResetEnabled(isEnabled) {
        if (resetFieldset) {
            resetFieldset.disabled = !isEnabled;
        }

        if (resetStepCard) {
            resetStepCard.classList.toggle('is-disabled', !isEnabled);
        }
    }

    function setFieldError(field, text) {
        var inputMap = {
            email: emailInput,
            otp_code: otpInput,
            new_password: newPasswordInput,
            confirm_new_password: confirmNewPasswordInput
        };
        var input = inputMap[field] || null;
        var errorNode = fieldErrorNodes[field] || null;

        if (input) {
            input.classList.toggle('is-invalid', !!text);
        }

        if (errorNode) {
            errorNode.textContent = text || '';
        }
    }

    function clearFieldError(field) {
        setFieldError(field, '');
    }

    function clearAllFieldErrors() {
        Object.keys(fieldErrorNodes).forEach(function (field) {
            clearFieldError(field);
        });
    }

    function updateOtpAttemptsHint() {
        if (!otpAttemptsHint) {
            return;
        }

        if (otpAttemptsRemaining <= 0) {
            otpAttemptsHint.textContent = 'OTP attempts used up. Request a new OTP to continue.';
            return;
        }

        otpAttemptsHint.textContent = 'You have ' + otpAttemptsRemaining + ' OTP verification attempt' + (otpAttemptsRemaining === 1 ? '' : 's') + ' remaining for this code.';
    }

    function stopOtpCooldown() {
        if (otpCooldownHandle !== null) {
            globalThis.clearInterval(otpCooldownHandle);
            otpCooldownHandle = null;
        }
    }

    function updateOtpCooldownUi() {
        if (!requestOtpBtn) {
            return;
        }

        if (otpCooldownRemaining > 0) {
            requestOtpBtn.disabled = true;
            requestOtpBtn.textContent = 'Request OTP (' + otpCooldownRemaining + 's)';
            if (otpRequestHint) {
                otpRequestHint.textContent = 'You can request a new OTP after the 60-second cooldown ends.';
            }
            return;
        }

        requestOtpBtn.disabled = false;
        requestOtpBtn.textContent = 'Request OTP';
        if (otpRequestHint) {
            otpRequestHint.textContent = 'You can request a new OTP every 60 seconds.';
        }
    }

    function startOtpCooldown() {
        stopOtpCooldown();
        otpCooldownRemaining = OTP_COOLDOWN_SECONDS;
        updateOtpCooldownUi();

        otpCooldownHandle = globalThis.setInterval(function () {
            otpCooldownRemaining = Math.max(0, otpCooldownRemaining - 1);
            updateOtpCooldownUi();

            if (otpCooldownRemaining === 0) {
                stopOtpCooldown();
            }
        }, 1000);
    }

    function resetOtpState() {
        otpRequestedForEmail = '';
        otpAttemptsRemaining = OTP_MAX_ATTEMPTS;
        stopOtpCooldown();
        otpCooldownRemaining = 0;
        updateOtpCooldownUi();
        updateOtpAttemptsHint();
        setResetEnabled(false);
        clearFieldError('otp_code');
        if (otpInput) {
            otpInput.value = '';
        }
    }

    function validateEmail(email) {
        clearFieldError('email');

        if (!email) {
            setFieldError('email', 'Email is required.');
            return false;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setFieldError('email', 'Enter a valid email address.');
            return false;
        }

        return true;
    }

    function validateResetPayload(payload) {
        var isValid = true;
        clearAllFieldErrors();

        if (!validateEmail(payload.email)) {
            isValid = false;
        }

        if (!payload.otp_code) {
            setFieldError('otp_code', 'OTP code is required.');
            isValid = false;
        } else if (!OTP_CODE_PATTERN.test(payload.otp_code)) {
            setFieldError('otp_code', 'OTP code must be exactly 6 digits.');
            isValid = false;
        }

        if (!payload.new_password) {
            setFieldError('new_password', 'New password is required.');
            isValid = false;
        } else if (!PASSWORD_PATTERN.test(payload.new_password)) {
            setFieldError('new_password', 'Use at least 8 characters with uppercase, lowercase, and a special character.');
            isValid = false;
        }

        if (!payload.confirm_new_password) {
            setFieldError('confirm_new_password', 'Re-enter password is required.');
            isValid = false;
        } else if (payload.confirm_new_password !== payload.new_password) {
            setFieldError('confirm_new_password', 'Passwords do not match.');
            isValid = false;
        }

        if (!otpRequestedForEmail || payload.email !== otpRequestedForEmail) {
            setFieldError('email', 'Request a reset OTP for this email before resetting the password.');
            isValid = false;
        }

        return isValid;
    }

    function handleResetError(error) {
        var errorMessage = String(error && error.message || '');
        var lowered = errorMessage.toLowerCase();

        if (error && error.status === 429) {
            // Toast already shown by getActionErrorMessage; just ensure button is re-enabled
            setLoading(false);
            return;
        }

        if (lowered.indexOf('invalid otp') !== -1) {
            otpAttemptsRemaining = Math.max(0, otpAttemptsRemaining - 1);
            updateOtpAttemptsHint();
            setFieldError('otp_code', 'Invalid OTP code. Check the code and try again.');
            return;
        }

        if (lowered.indexOf('attempts exceeded') !== -1) {
            otpAttemptsRemaining = 0;
            updateOtpAttemptsHint();
            setFieldError('otp_code', 'OTP verification attempts are used up. Request a new OTP.');
            return;
        }

        if (lowered.indexOf('otp has expired') !== -1 || lowered.indexOf('request a new otp') !== -1) {
            otpAttemptsRemaining = OTP_MAX_ATTEMPTS;
            updateOtpAttemptsHint();
            setFieldError('otp_code', 'This OTP is no longer valid. Request a new OTP.');
            return;
        }

        if (lowered.indexOf('password must be') !== -1) {
            setFieldError('new_password', 'Use at least 8 characters with uppercase, lowercase, and a special character.');
        }
    }

    var existingUser = Auth.getUser();
    if (existingUser && existingUser.role && Auth.getToken()) {
        Auth.requireAuth(['customer', 'staff', 'admin']);
        Auth.redirectByRole(existingUser.role);
        return;
    }

    updateOtpCooldownUi();
    updateOtpAttemptsHint();

    [emailInput, otpInput, newPasswordInput, confirmNewPasswordInput].forEach(function (input) {
        if (!input) {
            return;
        }

        input.addEventListener('input', function () {
            if (input === emailInput) {
                clearFieldError('email');
                if (String(emailInput.value || '').trim().toLowerCase() !== otpRequestedForEmail) {
                    resetOtpState();
                }
                return;
            }

            if (input === otpInput) {
                clearFieldError('otp_code');
                return;
            }

            if (input === newPasswordInput) {
                clearFieldError('new_password');
                return;
            }

            clearFieldError('confirm_new_password');
        });
    });

    requestOtpBtn.addEventListener('click', async function () {
        var email = String(emailInput && emailInput.value || '').trim().toLowerCase();
        setMessage('', false);

        if (otpCooldownRemaining > 0) {
            return;
        }

        if (!validateEmail(email)) {
            return;
        }

        setOtpLoading(true);

        try {
            await Auth.requestPasswordResetOtp(email);
            otpRequestedForEmail = email;
            otpAttemptsRemaining = OTP_MAX_ATTEMPTS;
            updateOtpAttemptsHint();
            setResetEnabled(true);
            startOtpCooldown();
            setMessage('If the email is valid, an OTP has been sent. Check your inbox and continue to Step 2.', false);
            if (otpInput) {
                otpInput.focus();
            }
        } catch (error) {
            setMessage(AuthPagesUI.getActionErrorMessage('request-password-reset-otp', error), true);
            if (error && error.status === 422 && AuthPagesUI.isEmailFormatError(error)) {
                setFieldError('email', 'Enter a valid email address before requesting an OTP.');
            }
        } finally {
            setOtpLoading(false);
            updateOtpCooldownUi();
        }
    });

    form.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMessage('', false);

        var formData = new FormData(form);
        var payload = {
            email: String(formData.get('email') || '').trim().toLowerCase(),
            otp_code: String(formData.get('otp_code') || '').trim(),
            new_password: String(formData.get('new_password') || ''),
            confirm_new_password: String(formData.get('confirm_new_password') || '')
        };

        if (!validateResetPayload(payload)) {
            return;
        }

        setLoading(true);

        try {
            await Auth.resetPassword(payload);
            setMessage('Password reset successful. Redirecting to login...', false);
            globalThis.setTimeout(function () {
                globalThis.location.href = '/pages/auth/login.html';
            }, 900);
        } catch (error) {
            handleResetError(error);
            setMessage(AuthPagesUI.getActionErrorMessage('reset-password', error), true);
            setLoading(false);
        }
    });

    globalThis.addEventListener('beforeunload', stopOtpCooldown);
    globalThis.addEventListener('pagehide', stopOtpCooldown);
})();
