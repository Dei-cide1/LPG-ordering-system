(function (global) {
    'use strict';

    function resolveModal(target) {
        if (!target) {
            return null;
        }

        if (typeof target === 'string') {
            return global.document.getElementById(target);
        }

        return target;
    }

    function getInstance(target) {
        var element = resolveModal(target);
        if (!element || !global.bootstrap || !global.bootstrap.Modal) {
            return null;
        }

        return global.bootstrap.Modal.getOrCreateInstance(element);
    }

    function show(target) {
        var instance = getInstance(target);
        if (instance) {
            instance.show();
        }

        return instance;
    }

    function hide(target) {
        var instance = getInstance(target);
        if (instance) {
            instance.hide();
        }

        return instance;
    }

    global.CoreModal = {
        getInstance: getInstance,
        show: show,
        hide: hide
    };
})(window);
