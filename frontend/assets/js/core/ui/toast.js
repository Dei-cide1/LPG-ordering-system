(function (global) {
    'use strict';

    var CONTAINER_ID = 'coreToastContainer';

    function getContainer() {
        var existing = global.document.getElementById(CONTAINER_ID);
        if (existing) {
            return existing;
        }

        var container = global.document.createElement('div');
        container.id = CONTAINER_ID;
        container.className = 'toast-container position-fixed top-0 end-0 p-3';
        global.document.body.appendChild(container);
        return container;
    }

    function show(message, options) {
        if (!global.bootstrap || !global.bootstrap.Toast) {
            return null;
        }

        var settings = Object.assign({
            title: 'Notice',
            type: 'primary',
            delay: 3000
        }, options || {});

        var toast = global.document.createElement('div');
        toast.className = 'toast align-items-center border-0 text-bg-' + settings.type;
        toast.setAttribute('role', 'alert');
        toast.setAttribute('aria-live', 'assertive');
        toast.setAttribute('aria-atomic', 'true');
        toast.innerHTML =
            '<div class="d-flex">' +
                '<div class="toast-body">' +
                    (settings.title ? '<strong class="me-2">' + String(settings.title) + '</strong>' : '') +
                    String(message || '') +
                '</div>' +
                '<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>' +
            '</div>';

        getContainer().appendChild(toast);
        var instance = global.bootstrap.Toast.getOrCreateInstance(toast, { delay: settings.delay });
        toast.addEventListener('hidden.bs.toast', function () {
            toast.remove();
        });
        instance.show();
        return instance;
    }

    global.CoreToast = {
        show: show
    };
})(window);
