(function () {
    'use strict';

    var form = document.getElementById('registerForm');
    if (!form) {
        return;
    }

    var message = document.getElementById('formMessage');
    var submitBtn = document.getElementById('submitBtn');

    function setMessage(text, isError) {
        AuthPagesUI.setMessage(message, text, isError);
    }

    function setLoading(isLoading) {
        AuthPagesUI.setLoading(submitBtn, isLoading, 'Creating account...', 'Create Account');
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

        var formData = new FormData(form);
        var payload = {
            name: String(formData.get('name') || '').trim(),
            email: String(formData.get('email') || '').trim(),
            password: String(formData.get('password') || ''),
            contact_number: String(formData.get('contact_number') || '').trim()
        };

        if (!payload.name || !payload.email || !payload.password) {
            setMessage('Please complete name, email, and password.', true);
            return;
        }

        if (payload.password.length < 8) {
            setMessage('Password must be at least 8 characters.', true);
            return;
        }

        setLoading(true);

        try {
            var result = await Auth.register(payload);
            var role = result && result.user ? result.user.role : 'customer';
            setMessage('Registration successful. Redirecting...', false);
            setTimeout(function () {
                Auth.redirectByRole(role);
            }, 400);
        } catch (error) {
            setMessage(AppUI.getErrorMessage(error), true);
            setLoading(false);
        }
    });
})();
