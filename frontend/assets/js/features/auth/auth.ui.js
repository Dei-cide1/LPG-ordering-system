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

    global.AuthPagesUI = {
        setMessage: setMessage,
        setLoading: setLoading
    };
})(window);
