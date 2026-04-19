(function (global) {
    'use strict';

    var modalElement = null;
    var modalInstance = null;
    var active = false;

    function ensureModal() {
        if (modalElement) {
            return modalElement;
        }

        modalElement = document.createElement('div');
        modalElement.className = 'modal fade';
        modalElement.id = 'globalAuthErrorModal';
        modalElement.tabIndex = -1;
        modalElement.setAttribute('aria-hidden', 'true');
        modalElement.innerHTML =
            '<div class="modal-dialog modal-dialog-centered">' +
                '<div class="modal-content">' +
                    '<div class="modal-header">' +
                        '<h5 class="modal-title">Session Required</h5>' +
                    '</div>' +
                    '<div class="modal-body">' +
                        '<p class="mb-2" data-auth-modal-line="title">Your session has expired.</p>' +
                        '<p class="mb-0 text-secondary" data-auth-modal-line="body">Please log in again to continue.</p>' +
                    '</div>' +
                    '<div class="modal-footer">' +
                        '<button type="button" class="btn btn-outline-secondary" data-auth-modal-action="cancel">Cancel</button>' +
                        '<button type="button" class="btn btn-primary" data-auth-modal-action="confirm">OK</button>' +
                    '</div>' +
                '</div>' +
            '</div>';

        document.body.appendChild(modalElement);

        modalElement.addEventListener('hidden.bs.modal', function () {
            active = false;
        });

        modalElement.addEventListener('click', function (event) {
            var action = event.target && event.target.getAttribute('data-auth-modal-action');
            if (!action) {
                return;
            }

            if (action === 'cancel') {
                hide();
                return;
            }

            hide();
            if (global.Auth && typeof global.Auth.logoutAndRedirect === 'function') {
                global.Auth.logoutAndRedirect();
            }
        });

        return modalElement;
    }

    function getModal() {
        if (!global.bootstrap || !global.bootstrap.Modal) {
            return null;
        }

        if (!modalInstance) {
            modalInstance = global.bootstrap.Modal.getOrCreateInstance(ensureModal(), {
                backdrop: 'static',
                keyboard: false
            });
        }

        return modalInstance;
    }

    function setCopy(type) {
        var element = ensureModal();
        var title = element.querySelector('[data-auth-modal-line="title"]');
        var body = element.querySelector('[data-auth-modal-line="body"]');

        if (!title || !body) {
            return;
        }

        if (type === 'INVALID') {
            title.textContent = 'Authentication failed.';
            body.textContent = 'Please log in again to continue.';
            return;
        }

        if (type === 'UNAUTHORIZED') {
            title.textContent = 'You are not authorized.';
            body.textContent = 'Please log in again to continue.';
            return;
        }

        title.textContent = 'Your session has expired.';
        body.textContent = 'Please log in again to continue.';
    }

    function open(type) {
        if (active) {
            return;
        }

        var modal = getModal();
        if (!modal) {
            return;
        }

        setCopy(type || 'EXPIRED');
        active = true;
        modal.show();
    }

    function hide() {
        var modal = getModal();
        if (!modal) {
            active = false;
            return;
        }

        modal.hide();
    }

    global.AuthModal = {
        open: open,
        hide: hide,
        isOpen: function () {
            return active;
        }
    };
})(window);
