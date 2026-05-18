(function () {
    'use strict';

    var OTP_COOLDOWN_SECONDS = 60;
    var OTP_MAX_ATTEMPTS = 5;
    var CONTACT_NUMBER_PATTERN = /^\d{11}$/;
    var OTP_CODE_PATTERN = /^\d{6}$/;
    var PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}$/;

    var form = document.getElementById('registerForm');
    if (!form) {
        return;
    }

    var message = document.getElementById('formMessage');
    var submitBtn = document.getElementById('submitBtn');
    var requestOtpBtn = document.getElementById('requestOtpBtn');
    var emailInput = document.getElementById('email');
    var nameInput = document.getElementById('name');
    var otpInput = document.getElementById('otpCode');
    var passwordInput = document.getElementById('password');
    var confirmPasswordInput = document.getElementById('confirmPassword');
    var contactNumberInput = document.getElementById('contactNumber');
    var detailsFieldset = document.getElementById('detailsFieldset');
    var detailsStepCard = document.getElementById('detailsStepCard');
    var otpRequestHint = document.getElementById('otpRequestHint');
    var otpAttemptsHint = document.getElementById('otpAttemptsHint');
    var fieldErrorNodes = {
        name: document.getElementById('nameError'),
        email: document.getElementById('emailError'),
        otp_code: document.getElementById('otpCodeError'),
        password: document.getElementById('passwordError'),
        confirm_password: document.getElementById('confirmPasswordError'),
        contact_number: document.getElementById('contactNumberError')
    };
    var otpRequestedForEmail = '';
    var otpAttemptsRemaining = OTP_MAX_ATTEMPTS;
    var otpCooldownHandle = null;
    var otpCooldownRemaining = 0;

    function setMessage(text, isError) {
        AuthPagesUI.setMessage(message, text, isError);
    }

    function setLoading(isLoading) {
        AuthPagesUI.setLoading(submitBtn, isLoading, 'Creating account...', 'Create Account');
    }

    function setOtpLoading(isLoading) {
        if (otpCooldownRemaining > 0) {
            return;
        }

        AuthPagesUI.setLoading(requestOtpBtn, isLoading, 'Sending OTP...', 'Request OTP');
    }

    function setDetailsEnabled(isEnabled) {
        if (detailsFieldset) {
            detailsFieldset.disabled = !isEnabled;
        }

        if (detailsStepCard) {
            detailsStepCard.classList.toggle('is-disabled', !isEnabled);
        }
    }

    function setFieldError(field, text) {
        var inputMap = {
            name: nameInput,
            email: emailInput,
            otp_code: otpInput,
            password: passwordInput,
            confirm_password: confirmPasswordInput,
            contact_number: contactNumberInput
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
        setDetailsEnabled(false);
        clearFieldError('otp_code');
        if (otpInput) {
            otpInput.value = '';
        }
    }

    function validateOtpRequest(email) {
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

    function validateRegisterPayload(payload) {
        var isValid = true;
        clearAllFieldErrors();

        if (!payload.name) {
            setFieldError('name', 'Name is required.');
            isValid = false;
        }

        if (!payload.email) {
            setFieldError('email', 'Email is required.');
            isValid = false;
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
            setFieldError('email', 'Enter a valid email address.');
            isValid = false;
        }

        if (!payload.otp_code) {
            setFieldError('otp_code', 'OTP code is required.');
            isValid = false;
        } else if (!OTP_CODE_PATTERN.test(payload.otp_code)) {
            setFieldError('otp_code', 'OTP code must be exactly 6 digits.');
            isValid = false;
        }

        if (!payload.password) {
            setFieldError('password', 'Password is required.');
            isValid = false;
        } else if (!PASSWORD_PATTERN.test(payload.password)) {
            setFieldError('password', 'Use at least 8 characters with uppercase, lowercase, and a special character.');
            isValid = false;
        }

        if (!payload.confirm_password) {
            setFieldError('confirm_password', 'Re-enter password is required.');
            isValid = false;
        } else if (payload.confirm_password !== payload.password) {
            setFieldError('confirm_password', 'Passwords do not match.');
            isValid = false;
        }

        if (!payload.contact_number) {
            setFieldError('contact_number', 'Contact number is required.');
            isValid = false;
        } else if (!CONTACT_NUMBER_PATTERN.test(payload.contact_number)) {
            setFieldError('contact_number', 'Contact number must be exactly 11 digits.');
            isValid = false;
        }

        if (!otpRequestedForEmail || payload.email !== otpRequestedForEmail) {
            setFieldError('email', 'Request an OTP for this email before creating the account.');
            isValid = false;
        }

        return isValid;
    }

    function handleRegisterError(error) {
        var errorMessage = String(error && error.message || '');
        var lowered = errorMessage.toLowerCase();

        if (error && error.status === 429) {
            // Toast already shown by getActionErrorMessage; disable submit to prevent hammering
            setLoading(false);
            return;
        }

        if (error && error.status === 409) {
            setFieldError('email', 'This email is already registered. Try logging in instead.');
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
            setFieldError('password', 'Use at least 8 characters with uppercase, lowercase, and a special character.');
            return;
        }

        if (lowered.indexOf('contact number') !== -1) {
            setFieldError('contact_number', 'Contact number must be exactly 11 digits.');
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

    [
        ['name', nameInput],
        ['email', emailInput],
        ['otp_code', otpInput],
        ['password', passwordInput],
        ['confirm_password', confirmPasswordInput],
        ['contact_number', contactNumberInput]
    ].forEach(function (entry) {
        var field = entry[0];
        var input = entry[1];
        if (!input) {
            return;
        }

        input.addEventListener('input', function () {
            clearFieldError(field);
            if (field === 'email' && String(emailInput.value || '').trim().toLowerCase() !== otpRequestedForEmail) {
                resetOtpState();
            }
        });
    });

    requestOtpBtn.addEventListener('click', async function () {
        var email = String(emailInput && emailInput.value || '').trim().toLowerCase();
        setMessage('', false);

        if (otpCooldownRemaining > 0) {
            return;
        }

        if (!validateOtpRequest(email)) {
            return;
        }

        setOtpLoading(true);

        try {
            await Auth.requestOtp(email);
            otpRequestedForEmail = email;
            otpAttemptsRemaining = OTP_MAX_ATTEMPTS;
            updateOtpAttemptsHint();
            setDetailsEnabled(true);
            startOtpCooldown();
            setMessage('OTP sent successfully. Check your email and continue to Step 2.', false);
            if (otpInput) {
                otpInput.focus();
            }
        } catch (error) {
            setMessage(AuthPagesUI.getActionErrorMessage('request-otp', error), true);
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
            name: String(formData.get('name') || '').trim(),
            email: String(formData.get('email') || '').trim().toLowerCase(),
            password: String(formData.get('password') || ''),
            confirm_password: String(formData.get('confirm_password') || ''),
            otp_code: String(formData.get('otp_code') || '').trim(),
            contact_number: String(formData.get('contact_number') || '').trim()
        };

        if (!validateRegisterPayload(payload)) {
            return;
        }

        setLoading(true);

        try {
            var result = await Auth.register(payload);
            var role = result && result.user ? result.user.role : 'customer';
            setMessage('Registration successful. Redirecting...', false);
            Auth.redirectByRole(role);
        } catch (error) {
            handleRegisterError(error);
            setMessage(AuthPagesUI.getActionErrorMessage('register', error), true);
            setLoading(false);
        }
    });

    globalThis.addEventListener('beforeunload', stopOtpCooldown);
    globalThis.addEventListener('pagehide', stopOtpCooldown);
})();
