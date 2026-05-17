(function (global) {
    'use strict';

    function payloadOf(response) {
        return response && response.data ? response.data : (response || {});
    }

    function money(value) {
        return 'PHP ' + Number(value || 0).toLocaleString('en-PH', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function dateTime(value) {
        if (!value) {
            return 'Not available';
        }

        var parsed = new Date(value);
        if (isNaN(parsed.getTime())) {
            return String(value);
        }

        return parsed.toLocaleString('en-PH', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        });
    }

    function alertMeta(type) {
        var normalized = String(type || '').trim().toLowerCase();
        var map = {
            success: { bootstrapType: 'success', title: 'Success', icon: '✓' },
            danger: { bootstrapType: 'danger', title: 'Action Failed', icon: '!' },
            error: { bootstrapType: 'danger', title: 'Action Failed', icon: '!' },
            warning: { bootstrapType: 'warning', title: 'Check This', icon: '!' },
            info: { bootstrapType: 'info', title: 'In Progress', icon: 'i' },
            primary: { bootstrapType: 'primary', title: 'Notice', icon: 'i' },
            secondary: { bootstrapType: 'secondary', title: 'Notice', icon: 'i' }
        };

        return map[normalized] || {
            bootstrapType: normalized || 'secondary',
            title: 'Notice',
            icon: 'i'
        };
    }

    function renderAlertMessage(message, options) {
        var settings = Object.assign({
            title: 'Notice',
            icon: 'i',
            actionHtml: '',
            compact: false
        }, options || {});

        var contentClass = settings.compact ? 'small mb-0' : 'mb-0';
        return '' +
            '<div class="d-flex align-items-start gap-3">' +
                '<span class="fw-bold fs-5 lh-1" aria-hidden="true">' + escapeHtml(settings.icon) + '</span>' +
                '<div class="flex-grow-1">' +
                    '<div class="fw-semibold ' + (settings.compact ? 'small text-uppercase' : 'mb-1') + '">' + escapeHtml(settings.title) + '</div>' +
                    '<div class="' + contentClass + '">' + escapeHtml(message || '') + '</div>' +
                '</div>' +
                (settings.actionHtml || '') +
            '</div>';
    }

    function setAlert(node, type, message) {
        if (!message) {
            if (node) {
                node.className = 'alert d-none';
                node.textContent = '';
                node.innerHTML = '';
            }
            return;
        }

        // Show as toast instead of inline alert
        if (typeof global.showToast === 'function') {
            global.showToast(type, message);
        }

        // Clear the node so it doesn't show inline alerts anymore
        if (node) {
            node.className = 'alert d-none';
            node.textContent = '';
            node.innerHTML = '';
        }
    }

    function setRequestState(node, phase, message, onRetry) {
        if (!node) {
            return;
        }

        if (phase === 'loading') {
            node.className = 'w-100 mb-4 skeleton-loader';
            node.setAttribute('role', 'status');
            node.setAttribute('aria-live', 'polite');
            node.innerHTML =
                '<div class="border rounded-3 p-4">' +
                    '<div class="skeleton-line mb-4" style="width: 25%; height: 24px; border-radius: 12px;"></div>' +
                    '<div class="skeleton-line mb-3" style="width: 100%; height: 16px;"></div>' +
                    '<div class="skeleton-line mb-3" style="width: 100%; height: 16px;"></div>' +
                    '<div class="skeleton-line mb-3" style="width: 90%; height: 16px;"></div>' +
                    '<div class="skeleton-line" style="width: 60%; height: 16px;"></div>' +
                '</div>';
            return;
        }

        if (phase === 'error') {
            node.className = 'alert alert-danger border-0 shadow-sm';
            node.setAttribute('role', 'alert');
            node.setAttribute('aria-live', 'assertive');
            node.innerHTML = renderAlertMessage(message || 'Something went wrong.', {
                title: 'Unable To Load Data',
                icon: '!',
                actionHtml: typeof onRetry === 'function'
                    ? '<button type="button" class="btn btn-outline-danger btn-sm ms-2 flex-shrink-0" data-request-retry="1">Retry</button>'
                    : ''
            });

            if (typeof onRetry === 'function') {
                var retryButton = node.querySelector('[data-request-retry="1"]');
                if (retryButton) {
                    retryButton.addEventListener('click', function () {
                        onRetry();
                    });
                }
            }
            return;
        }

        node.className = 'alert d-none';
        node.textContent = '';
        node.innerHTML = '';
    }

    function setButtonLoading(button, isLoading, loadingText) {
        if (!button) {
            return;
        }

        if (!button.dataset.originalText) {
            button.dataset.originalText = button.innerHTML;
        }

        button.disabled = !!isLoading;
        button.innerHTML = isLoading
            ? '<span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>' + (loadingText || 'Loading...')
            : button.dataset.originalText;
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function renderEmpty(container, title, text) {
        container.innerHTML = '' +
            '<div class="border rounded-4 bg-light p-4 text-center">' +
                '<h2 class="h5 mb-2">' + title + '</h2>' +
                '<p class="text-secondary mb-0">' + text + '</p>' +
            '</div>';
    }

    function ensureLogoutModal() {
        var existing = global.document.getElementById('sharedLogoutConfirmModal');
        if (existing) {
            return existing;
        }

        var wrapper = global.document.createElement('div');
        wrapper.innerHTML =
            '<div class="modal fade" id="sharedLogoutConfirmModal" tabindex="-1" aria-hidden="true">' +
                '<div class="modal-dialog modal-dialog-centered">' +
                    '<div class="modal-content border-0 shadow-lg">' +
                        '<div class="modal-header">' +
                            '<h2 class="modal-title fs-5 mb-0">Confirm Logout</h2>' +
                            '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>' +
                        '</div>' +
                        '<div class="modal-body">' +
                            '<p class="mb-0">Do you want to logout?</p>' +
                        '</div>' +
                        '<div class="modal-footer">' +
                            '<button type="button" class="btn btn-outline-secondary" data-logout-cancel="1">Cancel</button>' +
                            '<button type="button" class="btn btn-danger" data-logout-confirm="1">Logout</button>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</div>';

        var modal = wrapper.firstChild;
        global.document.body.appendChild(modal);
        return modal;
    }

    function confirmLogout() {
        return new Promise(function (resolve) {
            var modalElement = ensureLogoutModal();
            var resolved = false;
            var confirmButton = modalElement.querySelector('[data-logout-confirm="1"]');
            var cancelButton = modalElement.querySelector('[data-logout-cancel="1"]');

            function finalize(value) {
                if (resolved) {
                    return;
                }

                resolved = true;
                modalElement.removeEventListener('hidden.bs.modal', handleHidden);
                confirmButton.removeEventListener('click', handleConfirm);
                cancelButton.removeEventListener('click', handleCancel);
                resolve(value);
            }

            function handleConfirm() {
                finalize(true);
                global.CoreModal.hide(modalElement);
            }

            function handleCancel() {
                finalize(false);
                global.CoreModal.hide(modalElement);
            }

            function handleHidden() {
                finalize(false);
            }

            modalElement.addEventListener('hidden.bs.modal', handleHidden);
            confirmButton.addEventListener('click', handleConfirm);
            cancelButton.addEventListener('click', handleCancel);
            global.CoreModal.show(modalElement);
        });
    }

    function bindLogout(buttonId) {
        var elements = [];
        var button = document.getElementById(buttonId);

        if (button) {
            elements.push(button);
        }

        Array.prototype.forEach.call(document.querySelectorAll('[data-logout-trigger]'), function (node) {
            if (elements.indexOf(node) === -1) {
                elements.push(node);
            }
        });

        elements.forEach(function (node) {
            if (!node || node.dataset.logoutBound === '1') {
                return;
            }

            node.dataset.logoutBound = '1';
            node.addEventListener('click', async function () {
                var confirmed = await confirmLogout();
                if (!confirmed) {
                    return;
                }

                global.Auth.logoutAndRedirect();
            });
        });
    }

    function getPageFromQuery(key, fallback) {
        var pageFallback = Number(fallback || 1);
        try {
            var params = new URLSearchParams(global.location.search);
            var page = Number(params.get(key) || pageFallback);
            return page > 0 ? page : pageFallback;
        } catch (error) {
            return pageFallback;
        }
    }

    function setPageQuery(key, value) {
        try {
            var url = new URL(global.location.href);
            if (Number(value) > 1) {
                url.searchParams.set(key, String(value));
            } else {
                url.searchParams.delete(key);
            }
            global.history.replaceState({}, '', url.toString());
        } catch (error) {
            // Ignore history update failures.
        }
    }

    function createAsyncGuard() {
        var activeRunId = 0;
        var activeRequestId = 0;

        return {
            startRun: function () {
                activeRunId += 1;
                activeRequestId = 0;
                return activeRunId;
            },
            startRequest: function () {
                activeRequestId += 1;
                return {
                    runId: activeRunId,
                    requestId: activeRequestId
                };
            },
            isRunActive: function (runId) {
                return runId === activeRunId;
            },
            isRequestActive: function (runId, requestId) {
                return runId === activeRunId && requestId === activeRequestId;
            }
        };
    }

    function paginate(items, currentPage, pageSize) {
        var source = Array.isArray(items) ? items.slice() : [];
        var size = Math.max(Number(pageSize || 1), 1);
        var totalPages = Math.max(Math.ceil(source.length / size), 1);
        var page = Math.min(Math.max(Number(currentPage || 1), 1), totalPages);
        var start = (page - 1) * size;

        return {
            items: source.slice(start, start + size),
            currentPage: page,
            totalPages: totalPages,
            totalItems: source.length,
            pageSize: size
        };
    }

    function renderPagination(container, state, pageKey) {
        if (!container) {
            return;
        }

        var currentPage = Number(state && state.currentPage || 1);
        var totalPages = Number(state && state.totalPages || 1);

        if (totalPages <= 1) {
            container.innerHTML = '';
            container.classList.add('d-none');
            return;
        }

        var pages = [];
        for (var page = 1; page <= totalPages; page += 1) {
            pages.push(page);
        }

        container.classList.remove('d-none');
        container.innerHTML =
            '<nav aria-label="Pagination">' +
                '<ul class="pagination pagination-sm flex-wrap mb-0">' +
                    '<li class="page-item' + (currentPage === 1 ? ' disabled' : '') + '">' +
                        '<button class="page-link" type="button" data-page-key="' + escapeHtml(pageKey || 'page') + '" data-page-target="' + (currentPage - 1) + '">Previous</button>' +
                    '</li>' +
                    pages.map(function (pageNumber) {
                        return '<li class="page-item' + (pageNumber === currentPage ? ' active' : '') + '">' +
                            '<button class="page-link" type="button" data-page-key="' + escapeHtml(pageKey || 'page') + '" data-page-target="' + pageNumber + '">' + pageNumber + '</button>' +
                        '</li>';
                    }).join('') +
                    '<li class="page-item' + (currentPage === totalPages ? ' disabled' : '') + '">' +
                        '<button class="page-link" type="button" data-page-key="' + escapeHtml(pageKey || 'page') + '" data-page-target="' + (currentPage + 1) + '">Next</button>' +
                    '</li>' +
                '</ul>' +
            '</nav>';
    }

    function setupHeaderSearch(options) {
        var container = global.document.getElementById('headerSearchContainer');
        if (!container) {
            return null;
        }

        var placeholder = options.placeholder || 'Search...';
        var searchId = options.searchId || 'headerSearchInput';
        var filterTarget = options.filterTarget || '';
        var filterId = options.filterId || 'headerFilterBtn';

        var html = '<div class="input-group input-group-sm">' +
            '<input type="text" id="' + UI.escapeHtml(searchId) + '" class="form-control" placeholder="' + UI.escapeHtml(placeholder) + '" aria-label="Search">' +
            (filterTarget ? '<button class="btn btn-outline-secondary" type="button" id="' + UI.escapeHtml(filterId) + '" data-bs-toggle="modal" data-bs-target="' + UI.escapeHtml(filterTarget) + '">' +
                '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 1.5A.5.5 0 0 1 2 1h12a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-.128.334L10 8.692V13.5a.5.5 0 0 1-.342.474l-3 1A.5.5 0 0 1 6 14.5V8.692L1.628 3.834A.5.5 0 0 1 1.5 3.5v-2z"/></svg>' +
                '<span class="ms-1 d-none d-md-inline">Filter</span>' +
            '</button>' : '') +
            '</div>';

        container.innerHTML = html;
        return {
            searchInput: global.document.getElementById(searchId),
            filterBtn: global.document.getElementById(filterId)
        };
    }

    function showIframeModal(title, url) {
        var modalId = 'globalIframeModal';
        var modalEl = global.document.getElementById(modalId);
        
        if (!modalEl) {
            modalEl = global.document.createElement('div');
            modalEl.id = modalId;
            modalEl.className = 'modal fade';
            modalEl.setAttribute('tabindex', '-1');
            modalEl.setAttribute('aria-hidden', 'true');
            
            modalEl.innerHTML = 
                '<div class="modal-dialog modal-lg modal-dialog-centered">' +
                    '<div class="modal-content border-0 shadow-sm">' +
                        '<div class="modal-header">' +
                            '<h5 class="modal-title h5 mb-0 fw-semibold" id="' + modalId + 'Title"></h5>' +
                            '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>' +
                        '</div>' +
                        '<div class="modal-body p-0 bg-light" style="height: 75vh; min-height: 400px;">' +
                            '<iframe id="' + modalId + 'Frame" src="" style="width: 100%; height: 100%; border: none;"></iframe>' +
                        '</div>' +
                        '<div class="modal-footer">' +
                            '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>' +
                        '</div>' +
                    '</div>' +
                '</div>';
                
            global.document.body.appendChild(modalEl);
            
            modalEl.addEventListener('hidden.bs.modal', function() {
                global.document.getElementById(modalId + 'Frame').src = 'about:blank';
            });
        }
        
        global.document.getElementById(modalId + 'Title').textContent = title || 'Document';
        global.document.getElementById(modalId + 'Frame').src = url;
        
        if (global.CoreModal && global.CoreModal.show) {
            global.CoreModal.show(modalEl);
        } else if (global.bootstrap && global.bootstrap.Modal) {
            global.bootstrap.Modal.getOrCreateInstance(modalEl).show();
        }
    }

    global.UI = {
        payloadOf: payloadOf,
        money: money,
        dateTime: dateTime,
        setAlert: setAlert,
        setRequestState: setRequestState,
        setButtonLoading: setButtonLoading,
        escapeHtml: escapeHtml,
        renderEmpty: renderEmpty,
        confirmLogout: confirmLogout,
        bindLogout: bindLogout,
        getPageFromQuery: getPageFromQuery,
        setPageQuery: setPageQuery,
        createAsyncGuard: createAsyncGuard,
        paginate: paginate,
        renderPagination: renderPagination,
        setupHeaderSearch: setupHeaderSearch,
        showIframeModal: showIframeModal
    };
})(window);
