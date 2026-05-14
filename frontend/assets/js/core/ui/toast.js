(function (global) {
    'use strict';

    var CONTAINER_ID = 'coreToastContainer';
    var DEFAULT_DELAY = 5000;

    var STYLES =
        '#' + CONTAINER_ID + ' {' +
            'position: fixed;' +
            'top: 20px;' +
            'left: 50%;' +
            'transform: translateX(-50%);' +
            'z-index: 9999;' +
            'display: flex;' +
            'flex-direction: column;' +
            'align-items: center;' +
            'gap: 12px;' +
            'pointer-events: none;' +
            'width: 100%;' +
            'max-width: 420px;' +
            'padding: 0 20px;' +
        '}' +
        '.core-toast {' +
            'background: #ffffff;' +
            'padding: 14px 18px;' +
            'border-radius: 12px;' +
            'box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);' +
            'display: flex;' +
            'align-items: center;' +
            'justify-content: space-between;' +
            'gap: 12px;' +
            'min-width: 300px;' +
            'width: 100%;' +
            'pointer-events: auto;' +
            'opacity: 0;' +
            'transform: translateY(-20px);' +
            'transition: opacity 0.4s, transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);' +
            'position: relative;' +
            'overflow: hidden;' +
            'border: 1px solid rgba(0,0,0,0.05);' +
        '}' +
        '.core-toast.show {' +
            'opacity: 1;' +
            'transform: translateY(0);' +
        '}' +
        '.core-toast-icon {' +
            'font-size: 20px;' +
            'font-weight: bold;' +
            'line-height: 1;' +
        '}' +
        '.core-toast-content {' +
            'flex-grow: 1;' +
            'font-size: 15px;' +
            'font-weight: 600;' +
            'line-height: 1.4;' +
        '}' +
        '.core-toast-close {' +
            'background: transparent;' +
            'border: none;' +
            'color: #9ca3af;' +
            'cursor: pointer;' +
            'font-size: 20px;' +
            'line-height: 1;' +
            'padding: 0 4px;' +
            'display: flex;' +
            'align-items: center;' +
            'justify-content: center;' +
            'transition: color 0.2s;' +
        '}' +
        '.core-toast-close:hover { color: #4b5563; }' +
        '.core-toast-progress {' +
            'position: absolute;' +
            'bottom: 0;' +
            'left: 0;' +
            'height: 4px;' +
            'width: 100%;' +
            'transform-origin: left;' +
        '}' +
        '@keyframes toastProgress {' +
            'from { transform: scaleX(1); }' +
            'to { transform: scaleX(0); }' +
        '}' +
        '.core-toast.show .core-toast-progress {' +
            'animation: toastProgress 5s linear forwards;' +
        '}' +
        /* Type Specific Colors */
        '.core-toast-success { color: #10b981; }' +
        '.core-toast-success .core-toast-progress { background: #10b981; }' +
        '.core-toast-error { color: #ef4444; }' +
        '.core-toast-error .core-toast-progress { background: #ef4444; }' +
        '.core-toast-warning { color: #f59e0b; }' +
        '.core-toast-warning .core-toast-progress { background: #f59e0b; }' +
        '.core-toast-info { color: #3b82f6; }' +
        '.core-toast-info .core-toast-progress { background: #3b82f6; }';

    function injectStyles() {
        if (global.document.getElementById('coreToastStyles')) {
            return;
        }
        var style = global.document.createElement('style');
        style.id = 'coreToastStyles';
        style.textContent = STYLES;
        global.document.head.appendChild(style);
    }

    function getContainer() {
        var container = global.document.getElementById(CONTAINER_ID);
        if (container) {
            return container;
        }

        injectStyles();
        container = global.document.createElement('div');
        container.id = CONTAINER_ID;
        global.document.body.appendChild(container);
        return container;
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getTypeIcon(type) {
        switch (type) {
            case 'success': return '✓';
            case 'error': return '✕';
            case 'warning': return '⚠';
            case 'info': return 'ℹ';
            default: return 'ℹ';
        }
    }

    /**
     * Shows a toast message.
     * @param {string} type - 'success', 'error', 'warning', 'info'
     * @param {string} message - The message to display
     */
    function showToast(type, message) {
        var container = getContainer();
        var toast = global.document.createElement('div');
        
        var normalizedType = String(type || 'info').toLowerCase();
        if (normalizedType === 'danger') normalizedType = 'error';
        
        var icon = getTypeIcon(normalizedType);
        
        toast.className = 'core-toast core-toast-' + normalizedType;
        toast.innerHTML = 
            '<div class="core-toast-icon">' + icon + '</div>' +
            '<div class="core-toast-content">' + escapeHtml(message) + '</div>' +
            '<button type="button" class="core-toast-close" aria-label="Close">&times;</button>' +
            '<div class="core-toast-progress"></div>';

        // Prepend to stack new ones on top
        if (container.firstChild) {
            container.insertBefore(toast, container.firstChild);
        } else {
            container.appendChild(toast);
        }

        // Trigger animation
        global.setTimeout(function () {
            toast.classList.add('show');
        }, 10);

        var autoCloseTimeout = global.setTimeout(function () {
            closeToast(toast);
        }, DEFAULT_DELAY);

        toast.querySelector('.core-toast-close').addEventListener('click', function () {
            global.clearTimeout(autoCloseTimeout);
            closeToast(toast);
        });
    }

    function closeToast(toast) {
        toast.classList.remove('show');
        toast.style.transform = 'translateY(-20px) scale(0.95)';
        toast.style.opacity = '0';
        
        global.setTimeout(function () {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 400);
    }

    // Export globally
    global.showToast = showToast;
    
    // For compatibility with any existing CoreToast usage
    global.CoreToast = {
        show: function(message, options) {
            var type = options && options.type ? options.type : 'info';
            showToast(type, message);
        }
    };

})(window);
