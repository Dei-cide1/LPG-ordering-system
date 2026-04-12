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

    function setAlert(node, type, message) {
        if (!node) {
            return;
        }

        if (!message) {
            node.className = 'alert d-none';
            node.textContent = '';
            return;
        }

        node.className = 'alert alert-' + type;
        node.textContent = message;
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

    function roleLabel(role) {
        var normalized = String(role == null ? '' : role).trim();

        if (normalized === 'staff' || normalized === 'Staff') {
            return 'Rider';
        }

        return normalized;
    }

    function presentationText(text) {
        return String(text == null ? '' : text)
            .replace(/\bStaff\b/g, 'Rider')
            .replace(/\bstaff\b/g, 'rider');
    }

    function statusBadge(status) {
        var map = {
            Pending: 'text-bg-warning text-dark',
            Assigned: 'text-bg-info text-dark',
            'Out for Delivery': 'text-bg-primary',
            Delivered: 'text-bg-success',
            Cancelled: 'text-bg-secondary',
            active: 'text-bg-success',
            inactive: 'text-bg-secondary',
            Available: 'text-bg-success',
            Unavailable: 'text-bg-secondary',
            available: 'text-bg-success',
            unavailable: 'text-bg-secondary',
            Paid: 'text-bg-success',
            Unpaid: 'text-bg-warning text-dark'
        };

        var klass = map[status] || 'text-bg-secondary';
        return '<span class="badge ' + klass + '">' + escapeHtml(status) + '</span>';
    }

    function orderTimeline(order) {
        var status = order && order.status ? String(order.status) : 'Pending';
        var steps = ['Pending', 'Assigned', 'Out for Delivery', 'Delivered'];
        var currentIndex = steps.indexOf(status);
        if (status === 'Cancelled') {
            currentIndex = 1;
        }

        return '' +
            '<div class="d-flex flex-wrap gap-2 align-items-center">' +
                steps.map(function (step, index) {
                    var klass = index <= currentIndex && status !== 'Cancelled'
                        ? 'bg-success-subtle border-success text-success'
                        : 'bg-light text-secondary';
                    return '<span class="badge border ' + klass + '">' + escapeHtml(step) + '</span>';
                }).join('') +
                (status === 'Cancelled' ? '<span class="badge text-bg-secondary">Cancelled</span>' : '') +
            '</div>';
    }

    function canCancelOrder(status) {
        return status === 'Pending' || status === 'Assigned';
    }

    function canReorderOrder(status) {
        return status === 'Delivered';
    }

    function getErrorMessage(error) {
        if (!error) {
            return 'Request failed.';
        }

        if (error.errors && Array.isArray(error.errors.missing) && error.errors.missing.length) {
            return presentationText((error.message || 'Validation failed.') + ' Missing: ' + error.errors.missing.join(', '));
        }

        return presentationText(error.message || 'Request failed.');
    }

    function renderEmpty(container, title, text) {
        container.innerHTML = '' +
            '<div class="border rounded-4 bg-light p-4 text-center">' +
                '<h2 class="h5 mb-2">' + title + '</h2>' +
                '<p class="text-secondary mb-0">' + text + '</p>' +
            '</div>';
    }

    function bindLogout(buttonId) {
        var button = document.getElementById(buttonId);
        if (!button) {
            return;
        }

        button.addEventListener('click', function () {
            global.Auth.logout(true);
        });
    }

    function bindCustomerHeader() {
        var nameNode = document.getElementById('customerHeaderName');
        if (!nameNode || !global.Auth || typeof global.Auth.getUser !== 'function') {
            return;
        }

        var user = global.Auth.getUser() || {};
        var displayName = user.name || user.email || roleLabel(user.role || 'Customer') || 'Customer';
        nameNode.textContent = presentationText(displayName);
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

    function loadAddresses(selectId, includePlaceholder) {
        var select = document.getElementById(selectId);
        if (!select) {
            return Promise.resolve([]);
        }

        return global.API.get('addresses').then(function (response) {
            var addresses = payloadOf(response).addresses || [];
            select.innerHTML = includePlaceholder === false ? '' : '<option value="">Select an address</option>';

            addresses.forEach(function (address) {
                var option = document.createElement('option');
                option.value = address.id;
                option.textContent = address.label + ' - ' + address.house_street + ', ' + address.city;

                if (Number(address.is_default) === 1) {
                    option.selected = true;
                }

                select.appendChild(option);
            });

            return addresses;
        });
    }

    function loadServiceAreas(selectId, includePlaceholder) {
        var select = document.getElementById(selectId);
        if (!select) {
            return Promise.resolve([]);
        }

        return global.API.get('service-areas').then(function (response) {
            var areas = payloadOf(response).service_areas || [];
            select.innerHTML = includePlaceholder === false ? '' : '<option value="">Select a service area</option>';

            areas.forEach(function (area) {
                var option = document.createElement('option');
                option.value = area.id;
                option.textContent = area.barangay_name + ', ' + area.city;
                option.dataset.city = area.city;
                option.dataset.barangayName = area.barangay_name;
                select.appendChild(option);
            });

            return areas;
        });
    }

    global.UI = {
        payloadOf: payloadOf,
        money: money,
        dateTime: dateTime,
        setAlert: setAlert,
        setButtonLoading: setButtonLoading,
        escapeHtml: escapeHtml,
        roleLabel: roleLabel,
        presentationText: presentationText,
        statusBadge: statusBadge,
        orderTimeline: orderTimeline,
        canCancelOrder: canCancelOrder,
        canReorderOrder: canReorderOrder,
        getErrorMessage: getErrorMessage,
        renderEmpty: renderEmpty,
        bindLogout: bindLogout,
        bindCustomerHeader: bindCustomerHeader,
        getPageFromQuery: getPageFromQuery,
        setPageQuery: setPageQuery,
        paginate: paginate,
        renderPagination: renderPagination,
        loadAddresses: loadAddresses,
        loadServiceAreas: loadServiceAreas
    };
})(window);
