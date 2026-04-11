(function () {
    'use strict';

    var form = document.getElementById('loginForm');
    if (!form) {
        return;
    }

    var emailInput = document.getElementById('email');
    var passwordInput = document.getElementById('password');
    var message = document.getElementById('formMessage');
    var submitBtn = document.getElementById('submitBtn');

    function setMessage(text, isError) {
        message.textContent = text || '';
        message.className = isError
            ? 'form-message small mb-3 text-danger'
            : 'form-message small mb-3 text-success';
    }

    function setLoading(isLoading) {
        submitBtn.disabled = isLoading;
        submitBtn.textContent = isLoading ? 'Signing in...' : 'Login';
    }

    var existingUser = Auth.getUser();
    if (existingUser && existingUser.role && Auth.getToken()) {
        Auth.requireAuth(['customer', 'staff', 'admin']);
        Auth.redirectByRole(existingUser.role);
        return;
    }

    form.addEventListener('submit', async function (event) {
        event.preventDefault();
        setMessage('', false);

        var email = emailInput.value.trim();
        var password = passwordInput.value;

        if (!email || !password) {
            setMessage('Please enter your email and password.', true);
            return;
        }

        setLoading(true);

        try {
            var result = await Auth.login(email, password);
            var role = result && result.user ? result.user.role : null;

            if (!role) {
                throw new Error('Login succeeded but user role is missing.');
            }

            Auth.redirectByRole(role);
        } catch (error) {
            setMessage(UI.getErrorMessage(error), true);
            setLoading(false);
        }
    });
})();
