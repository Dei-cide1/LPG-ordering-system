// --- order-history.api.js ---
(function (global) {
    'use strict';

    function fetchOrderHistory(params, options) {
        var queryParts = [];

        if (params.q) queryParts.push('q=' + encodeURIComponent(params.q));
        if (params.status) queryParts.push('status=' + encodeURIComponent(params.status));
        if (params.start_date) queryParts.push('start_date=' + encodeURIComponent(params.start_date));
        if (params.end_date) queryParts.push('end_date=' + encodeURIComponent(params.end_date));
        if (params.time_slot) queryParts.push('time_slot=' + encodeURIComponent(params.time_slot));
        if (params.purchase_type) queryParts.push('purchase_type=' + encodeURIComponent(params.purchase_type));
        if (params.page) queryParts.push('page=' + encodeURIComponent(params.page));
        if (params.per_page) queryParts.push('per_page=' + encodeURIComponent(params.per_page));

        var url = 'admin/order-history' + (queryParts.length ? '?' + queryParts.join('&') : '');

        return global.API.get(url, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.OrderHistoryApi = {
        fetchOrderHistory: fetchOrderHistory
    };
})(window);


// --- order-history.ui.js ---
(function (global) {
    'use strict';

    function timeSlotLabel(slot) {
        var labels = { MORNING: 'Morning', AFTERNOON: 'Afternoon', EVENING: 'Evening' };
        return labels[String(slot || '').toUpperCase()] || slot || '—';
    }

    function purchaseTypeLabel(type) {
        var labels = { EXCHANGE: 'Exchange', PURCHASE: 'Purchase' };
        return labels[String(type || '').toUpperCase()] || type || '—';
    }

    function renderStats(container, pagination) {
        if (!container) return;
        container.innerHTML =
            '<div class="col-12 col-md-4">' +
                '<div class="admin-stat-card border rounded-3 p-3 bg-light h-100">' +
                '<div class="small text-secondary">Total Orders</div>' +
                '<div class="h5 mb-0">' + (pagination.total || 0) + '</div>' +
                '</div>' +
            '</div>' +
            '<div class="col-12 col-md-4">' +
                '<div class="admin-stat-card border rounded-3 p-3 bg-light h-100">' +
                '<div class="small text-secondary">Current Page</div>' +
                '<div class="h5 mb-0">' + (pagination.page || 1) + ' / ' + (pagination.total_pages || 1) + '</div>' +
                '</div>' +
            '</div>' +
            '<div class="col-12 col-md-4">' +
                '<div class="admin-stat-card border rounded-3 p-3 bg-light h-100">' +
                '<div class="small text-secondary">Per Page</div>' +
                '<div class="h5 mb-0">' + (pagination.per_page || 15) + '</div>' +
                '</div>' +
            '</div>';
    }

    function renderOrderDetail(container, order) {
        if (!container) return;

        if (!order || !order.id) {
            global.UI.renderEmpty(container, 'Select an order', 'Order details will appear here.');
            return;
        }

        var items = Array.isArray(order.items) ? order.items : [];
        var orderLabel = order.order_number || ('ORD-' + order.id);
        var customerDisplay = order.customer_name || order.delivery_name || 'Unknown Customer';
        
        container.innerHTML =
            '<div class="d-flex justify-content-between align-items-start gap-3 mb-3">' +
            '<div><h2 class="h4 mb-1">' + global.UI.escapeHtml(orderLabel) + '</h2><div class="text-secondary">' + global.AppUI.statusBadge(order.status) + '</div></div>' +
            '<div class="text-end">' +
            '<div class="small text-secondary">Total</div><div class="fw-semibold">' + global.UI.money(order.total_amount) + '</div>' +
            '</div>' +
            '</div>' +
            '<div class="card admin-surface-card mb-3">' +
            '<div class="card-body">' +
            '<h3 class="h6 mb-2">Customer & Delivery</h3>' +
            '<div class="fw-semibold">' + global.UI.escapeHtml(customerDisplay) + '</div>' +
            '<div class="text-secondary small mb-1">' + global.UI.escapeHtml(order.customer_email || '') + ' | ' + global.UI.escapeHtml(order.delivery_phone || '') + '</div>' +
            '<div class="text-secondary small">' + global.UI.escapeHtml(order.delivery_address_line || '') + ', ' + global.UI.escapeHtml(order.delivery_barangay || '') + ', ' + global.UI.escapeHtml(order.delivery_city || '') + '</div>' +
            '</div>' +
            '</div>' +
            '<div class="row g-3 mb-3">' +
            '<div class="col-12 col-md-6"><div class="admin-surface-card rounded-3 p-3 h-100"><div class="small text-secondary">Created</div><div class="fw-semibold">' + global.UI.dateTime(order.created_at) + '</div></div></div>' +
            '<div class="col-12 col-md-6"><div class="admin-surface-card rounded-3 p-3 h-100"><div class="small text-secondary">Delivery Schedule</div><div class="fw-semibold">' + global.UI.escapeHtml(order.delivery_date || 'No date') + ' | ' + global.UI.escapeHtml(timeSlotLabel(order.time_slot) || 'Not available') + '</div></div></div>' +
            '<div class="col-12 col-md-4"><div class="admin-surface-card rounded-3 p-3 h-100"><div class="small text-secondary">Payment</div><div class="fw-semibold">' + (order.payment_status === 'Paid' ? '<span class="text-success">Paid</span>' : '<span class="text-warning">Unpaid</span>') + (order.transaction_number ? ' (' + global.UI.escapeHtml(order.transaction_number) + ')' : '') + '</div><div class="small text-secondary mt-1">Method: ' + global.UI.escapeHtml(order.payment_method || '—') + '</div></div></div>' +
            '<div class="col-12 col-md-4"><div class="admin-surface-card rounded-3 p-3 h-100"><div class="small text-secondary">Purchase Type</div><div class="fw-semibold">' + global.UI.escapeHtml(purchaseTypeLabel(order.purchase_type)) + '</div></div></div>' +
            '<div class="col-12 col-md-4"><div class="admin-surface-card rounded-3 p-3 h-100"><div class="small text-secondary">Cylinder Qty</div><div class="fw-semibold">' + Number(order.cylinder_qty || 0) + '</div></div></div>' +

            '<div class="col-12 col-md-4"><div class="admin-surface-card rounded-3 p-3 h-100"><div class="small text-secondary">Delivery Rider</div><div class="fw-semibold">' + (order.assigned_staff_id ? 'Staff ID: ' + global.UI.escapeHtml(order.assigned_staff_id) : '<span class="text-secondary fst-italic">Unassigned</span>') + '</div></div></div>' +
            '</div>' +
            '<h3 class="h5 mb-3">Items</h3>' +
            (items.length
                ? '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>Product</th><th>Qty</th><th>Subtotal</th></tr></thead><tbody>' +
                items.map(function (item) {
                    return '<tr><td>' + global.UI.escapeHtml(item.product_name || ('Product #' + item.product_id)) + '</td><td>' + Number(item.quantity || 0) + '</td><td>' + global.UI.money(item.subtotal) + '</td></tr>';
                }).join('') +
                '</tbody></table></div>'
                : '<p class="text-secondary mb-0">No item breakdown available.</p>') +
            (Number(order.additional_charge || 0) > 0
                ? '<div class="alert alert-warning border-warning mt-3 mb-0">' +
                  '<div class="fw-semibold mb-2">Missing Empty Cylinder Charge</div>' +
                  '<div class="d-flex justify-content-between mb-1"><span class="small">Base Amount (' + global.UI.escapeHtml(String(order.purchase_type || '')) + ')</span><span class="fw-semibold">' + global.UI.money(order.total_amount) + '</span></div>' +
                  '<div class="d-flex justify-content-between mb-2"><span class="small">' + Number(order.missing_empty_qty || 0) + ' missing cylinder' + (Number(order.missing_empty_qty || 0) !== 1 ? 's' : '') + ' \xd7 charge difference</span><span class="fw-semibold text-danger">+ ' + global.UI.money(order.additional_charge) + '</span></div>' +
                  '<hr class="my-2">' +
                  '<div class="d-flex justify-content-between fw-bold"><span>Final Total Collected</span><span>' + global.UI.money(Number(order.total_amount || 0) + Number(order.additional_charge || 0)) + '</span></div>' +
                  '</div>'
                : '') +
            '<div class="d-flex flex-wrap gap-2 mt-4 pt-3 border-top justify-content-end">' +
            (order.status === 'Delivered' || order.status === 'Completed' ? '<button type="button" data-action="view-receipt" data-url="' + global.API_CONFIG.baseUrl + '/orders/' + order.id + '/receipt?token=' + encodeURIComponent(global.Auth.getToken() || '') + '" class="btn btn-outline-primary btn-sm">Download Receipt</button>' : '') +
            '</div>';
    }

    function renderOrderCards(container, orders) {
        if (!container) return;
        container.innerHTML = '';

        if (!orders || !orders.length) {
            global.UI.renderEmpty(container, 'No orders found', 'Adjust your filters or search to find orders.');
            return;
        }

        var listWrapper = document.createElement('div');
        listWrapper.className = 'row g-3';

        orders.forEach(function (order) {
            var orderLabel = order.order_number || ('ORD-' + order.id);
            var customerDisplay = global.UI.escapeHtml(order.customer_name || order.delivery_name || 'Unknown');
            
            var col = document.createElement('div');
            col.className = 'col-12';
            
            var card = document.createElement('article');
            card.className = 'admin-surface-card border rounded-3 p-3 h-100 d-flex flex-column gap-2';
            card.innerHTML =
                '<div class="row align-items-center g-2">' +
                '<div class="col-12 col-md-3"><h2 class="h5 mb-1">' + global.UI.escapeHtml(orderLabel) + '</h2><div class="small text-secondary">' + global.UI.dateTime(order.created_at) + '</div></div>' +
                '<div class="col-12 col-md-3"><div class="fw-semibold text-truncate" title="' + customerDisplay + '">' + customerDisplay + '</div><div class="small text-secondary">' + global.UI.escapeHtml(purchaseTypeLabel(order.purchase_type)) + '</div></div>' +
                '<div class="col-6 col-md-2"><div class="small text-secondary mb-1">Schedule</div><div class="small fw-semibold">' + global.UI.escapeHtml(timeSlotLabel(order.time_slot) || 'Any') + '</div></div>' +
                '<div class="col-6 col-md-2"><div class="small text-secondary mb-1">Total</div><div class="fw-semibold">' + global.UI.money(order.total_amount) + '</div></div>' +
                '<div class="col-12 col-md-2 text-md-end">' + global.AppUI.statusBadge(order.status) + '</div>' +
                '</div>' +
                '<div class="d-flex flex-wrap gap-2 pt-2 border-top mt-2" style="border-color: var(--admin-border) !important;">' +
                '<button type="button" class="btn btn-outline-primary btn-sm" data-action="details" data-order-id="' + order.id + '">View Details</button>' +
                '</div>';

            col.appendChild(card);
            listWrapper.appendChild(col);
        });

        container.appendChild(listWrapper);
    }

    function cardsSkeleton() {
        var html = '<div class="row g-3">';
        for (var i = 0; i < 4; i++) {
            html += 
                '<div class="col-12">' +
                '<article class="admin-surface-card border rounded-3 p-3 skeleton-loader">' +
                '<div class="row align-items-center g-2">' +
                '<div class="col-12 col-md-3"><div class="skeleton-line mb-2" style="width: 40%; height: 20px;"></div><div class="skeleton-line" style="width: 60%; height: 14px;"></div></div>' +
                '<div class="col-12 col-md-3"><div class="skeleton-line mb-2" style="width: 60%; height: 16px;"></div><div class="skeleton-line" style="width: 40%; height: 14px;"></div></div>' +
                '<div class="col-6 col-md-2"><div class="skeleton-line mb-2" style="width: 50%; height: 14px;"></div><div class="skeleton-line" style="width: 70%; height: 16px;"></div></div>' +
                '<div class="col-6 col-md-2"><div class="skeleton-line mb-2" style="width: 50%; height: 14px;"></div><div class="skeleton-line" style="width: 80%; height: 16px;"></div></div>' +
                '<div class="col-12 col-md-2 text-md-end"><div class="skeleton-line d-inline-block" style="width: 80px; height: 24px; border-radius: 12px;"></div></div>' +
                '</div>' +
                '<div class="d-flex flex-wrap gap-2 pt-2 border-top mt-3">' +
                '<div class="skeleton-line" style="width: 90px; height: 31px; border-radius: 4px;"></div>' +
                '<div class="skeleton-line" style="width: 70px; height: 31px; border-radius: 4px;"></div>' +
                '</div>' +
                '</article>' +
                '</div>';
        }
        return html + '</div>';
    }

    function statsSkeleton() {
        return '' +
            '<div class="col-12 col-md-4"><div class="admin-stat-card border rounded-3 p-3 bg-light h-100 skeleton-loader"><div class="skeleton-line mb-1" style="width: 50%; height: 14px;"></div><div class="skeleton-line" style="width: 30%; height: 24px;"></div></div></div>' +
            '<div class="col-12 col-md-4"><div class="admin-stat-card border rounded-3 p-3 bg-light h-100 skeleton-loader"><div class="skeleton-line mb-1" style="width: 50%; height: 14px;"></div><div class="skeleton-line" style="width: 30%; height: 24px;"></div></div></div>' +
            '<div class="col-12 col-md-4"><div class="admin-stat-card border rounded-3 p-3 bg-light h-100 skeleton-loader"><div class="skeleton-line mb-1" style="width: 50%; height: 14px;"></div><div class="skeleton-line" style="width: 30%; height: 24px;"></div></div></div>';
    }

    global.OrderHistoryUI = {
        renderStats: renderStats,
        renderOrderCards: renderOrderCards,
        renderOrderDetail: renderOrderDetail,
        cardsSkeleton: cardsSkeleton,
        statsSkeleton: statsSkeleton,
        timeSlotLabel: timeSlotLabel,
        purchaseTypeLabel: purchaseTypeLabel
    };
})(window);


// --- order-history.page.js ---
(async function () {
    'use strict';

    if (!await Auth.requireAuth(['admin'])) {
        return;
    }

    var pageMessage = document.getElementById('pageMessage');
    var historyStats = document.getElementById('historyStats');
    var historyTableContainer = document.getElementById('historyTableContainer');
    var historyPagination = document.getElementById('historyPagination');
    var refreshHistoryBtn = document.getElementById('refreshHistoryBtn');

    // Header search setup
    var headerControls = UI.setupHeaderSearch({
        placeholder: 'Search order no., ID, customer name, phone...',
        searchId: 'historySearchFilter',
        filterTarget: '#orderHistoryFilterModal'
    });

    var searchInput = headerControls ? headerControls.searchInput : null;
    var statusFilter = document.getElementById('historyStatusFilter');
    var purchaseTypeFilter = document.getElementById('historyPurchaseTypeFilter');
    var startDateFilter = document.getElementById('historyStartDate');
    var endDateFilter = document.getElementById('historyEndDate');
    var timeSlotGroup = document.getElementById('historyTimeSlotGroup');
    var clearFiltersBtn = document.getElementById('clearHistoryFilters');
    var historyStatusQuickFilterGroup = document.getElementById('historyStatusQuickFilterGroup');
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();

    var state = {
        page: 1,
        perPage: 15,
        timeSlot: '',
        searchDebounce: null,
        requestInFlight: false,
        lastResponse: null
    };

    if (!historyTableContainer) return;

    UI.bindLogout('logoutBtn');

    function getFilters() {
        return {
            q: searchInput ? searchInput.value.trim() : '',
            status: statusFilter ? statusFilter.value : '',
            purchase_type: purchaseTypeFilter ? purchaseTypeFilter.value : '',
            start_date: startDateFilter ? startDateFilter.value : '',
            end_date: endDateFilter ? endDateFilter.value : '',
            time_slot: state.timeSlot,
            page: state.page,
            per_page: state.perPage
        };
    }

    function syncStatusQuickFilter(value) {
        if (!historyStatusQuickFilterGroup) return;
        Array.prototype.forEach.call(
            historyStatusQuickFilterGroup.querySelectorAll('[data-history-status]'),
            function (btn) {
                var isActive = btn.getAttribute('data-history-status') === (value || '');
                btn.classList.toggle('btn-primary', isActive);
                btn.classList.toggle('btn-outline-secondary', !isActive);
            }
        );
    }

    function syncTimeSlotButtons() {
        if (!timeSlotGroup) return;
        Array.prototype.forEach.call(timeSlotGroup.querySelectorAll('[data-time-slot]'), function (btn) {
            var isActive = btn.getAttribute('data-time-slot') === state.timeSlot;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
    }

    function renderServerPagination(container, meta) {
        if (!container || !meta) {
            if (container) container.classList.add('d-none');
            return;
        }

        if (meta.total_pages <= 1) {
            container.classList.add('d-none');
            container.innerHTML = '';
            return;
        }

        container.classList.remove('d-none');
        var currentPage = meta.page;
        var totalPages = meta.total_pages;
        var html = '<nav aria-label="Order history pagination"><ul class="pagination pagination-sm justify-content-center mb-0">';

        html += '<li class="page-item ' + (currentPage <= 1 ? 'disabled' : '') + '">' +
            '<button class="page-link" data-history-page="' + (currentPage - 1) + '" ' + (currentPage <= 1 ? 'disabled' : '') + '>Prev</button></li>';

        var startPage = Math.max(1, currentPage - 2);
        var endPage = Math.min(totalPages, currentPage + 2);

        if (startPage > 1) {
            html += '<li class="page-item"><button class="page-link" data-history-page="1">1</button></li>';
            if (startPage > 2) html += '<li class="page-item disabled"><span class="page-link">…</span></li>';
        }

        for (var i = startPage; i <= endPage; i++) {
            html += '<li class="page-item ' + (i === currentPage ? 'active' : '') + '">' +
                '<button class="page-link" data-history-page="' + i + '">' + i + '</button></li>';
        }

        if (endPage < totalPages) {
            if (endPage < totalPages - 1) html += '<li class="page-item disabled"><span class="page-link">…</span></li>';
            html += '<li class="page-item"><button class="page-link" data-history-page="' + totalPages + '">' + totalPages + '</button></li>';
        }

        html += '<li class="page-item ' + (currentPage >= totalPages ? 'disabled' : '') + '">' +
            '<button class="page-link" data-history-page="' + (currentPage + 1) + '" ' + (currentPage >= totalPages ? 'disabled' : '') + '>Next</button></li>';

        html += '</ul></nav>';
        container.innerHTML = html;
    }

    function setQuickFilterBusy(busy) {
        if (!historyStatusQuickFilterGroup) return;
        Array.prototype.forEach.call(
            historyStatusQuickFilterGroup.querySelectorAll('button'),
            function (btn) { btn.disabled = busy; }
        );
    }

    async function loadHistory(isInitial) {
        if (state.requestInFlight) return;

        var runId = guard.startRun();
        state.requestInFlight = true;
        setQuickFilterBusy(true);

        if (isInitial) {
            UI.setAlert(pageMessage, '', '');
            historyTableContainer.innerHTML = OrderHistoryUI.cardsSkeleton();
            historyStats.innerHTML = OrderHistoryUI.statsSkeleton();
        } else {
            historyTableContainer.innerHTML = OrderHistoryUI.cardsSkeleton();
        }

        try {
            var response = await OrderHistoryApi.fetchOrderHistory(getFilters(), {
                signal: pageRequestController.signal
            });

            if (!guard.isRunActive(runId)) return;

            state.lastResponse = response;
            OrderHistoryUI.renderStats(historyStats, response);
            OrderHistoryUI.renderOrderCards(historyTableContainer, response.rows || []);
            renderServerPagination(historyPagination, response);

            if (isInitial) {
                UI.setRequestState(pageMessage, 'success');
            }
        } catch (error) {
            if (!guard.isRunActive(runId)) return;
            if (API.isAbortError(error)) return;

            if (isInitial) {
                UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () {
                    loadHistory(true);
                });
            } else {
                showToast('error', AppUI.getErrorMessage(error));
            }
        } finally {
            if (guard.isRunActive(runId)) {
                state.requestInFlight = false;
                setQuickFilterBusy(false);
            }
        }
    }

    function reloadFromFirstPage() {
        state.page = 1;
        loadHistory(false);
    }

    function debouncedSearch() {
        if (state.searchDebounce) clearTimeout(state.searchDebounce);
        state.searchDebounce = setTimeout(function () {
            reloadFromFirstPage();
        }, 400);
    }

    // Event bindings
    if (searchInput) {
        searchInput.addEventListener('input', debouncedSearch);
    }

    if (statusFilter) {
        statusFilter.addEventListener('change', reloadFromFirstPage);
    }

    if (purchaseTypeFilter) {
        purchaseTypeFilter.addEventListener('change', reloadFromFirstPage);
    }

    if (startDateFilter) {
        startDateFilter.addEventListener('change', reloadFromFirstPage);
    }

    if (endDateFilter) {
        endDateFilter.addEventListener('change', reloadFromFirstPage);
    }

    if (timeSlotGroup) {
        timeSlotGroup.addEventListener('click', function (event) {
            var btn = event.target.closest('[data-time-slot]');
            if (!btn) return;
            state.timeSlot = btn.getAttribute('data-time-slot') || '';
            syncTimeSlotButtons();
            reloadFromFirstPage();
        });
    }

    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', function () {
            if (searchInput) searchInput.value = '';
            if (statusFilter) statusFilter.value = '';
            if (purchaseTypeFilter) purchaseTypeFilter.value = '';
            if (startDateFilter) startDateFilter.value = '';
            if (endDateFilter) endDateFilter.value = '';
            state.timeSlot = '';
            syncTimeSlotButtons();
            syncStatusQuickFilter('');
            reloadFromFirstPage();
        });
    }

    if (historyStatusQuickFilterGroup) {
        historyStatusQuickFilterGroup.addEventListener('click', function (event) {
            var btn = event.target.closest('[data-history-status]');
            if (!btn) return;
            var val = btn.getAttribute('data-history-status') || '';
            if (statusFilter) statusFilter.value = val;
            syncStatusQuickFilter(val);
            reloadFromFirstPage();
        });
    }

    if (statusFilter) {
        statusFilter.addEventListener('change', function () {
            syncStatusQuickFilter(statusFilter.value);
        });
    }

    if (historyPagination) {
        historyPagination.addEventListener('click', function (event) {
            var btn = event.target.closest('[data-history-page]');
            if (!btn || btn.disabled) return;

            var targetPage = Number(btn.getAttribute('data-history-page'));
            if (targetPage > 0 && targetPage !== state.page) {
                state.page = targetPage;
                loadHistory(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    }

    if (refreshHistoryBtn) {
        refreshHistoryBtn.addEventListener('click', async function () {
            UI.setButtonLoading(refreshHistoryBtn, true, 'Refreshing...');
            try {
                await loadHistory(false);
            } finally {
                UI.setButtonLoading(refreshHistoryBtn, false);
            }
        });
    }

    if (historyTableContainer) {
        historyTableContainer.addEventListener('click', async function(event) {


            var detailsBtn = event.target.closest('[data-action="details"]');
            if (detailsBtn) {
                var orderId = detailsBtn.getAttribute('data-order-id');
                if (orderId) {
                    var panel = document.getElementById('orderHistoryDetailPanel');
                    var modalEl = document.getElementById('orderHistoryDetailModal');
                    if (!panel || !modalEl) return;
                    
                    var order = state.lastResponse && state.lastResponse.rows
                        ? state.lastResponse.rows.find(function (o) { return String(o.id) === String(orderId); })
                        : null;
                        
                    OrderHistoryUI.renderOrderDetail(panel, order);
                    
                    if (globalThis.bootstrap) {
                        globalThis.bootstrap.Modal.getOrCreateInstance(modalEl).show();
                    }
                }
            }
        });
    }

    var orderHistoryDetailModalElement = document.getElementById('orderHistoryDetailModal');
    if (orderHistoryDetailModalElement) {
        orderHistoryDetailModalElement.addEventListener('click', function (event) {
            var receiptBtn = event.target.closest('[data-action="view-receipt"]');
            if (receiptBtn) {
                var url = receiptBtn.getAttribute('data-url');
                if (url) {
                    UI.showIframeModal('Order Receipt', url);
                }
            }
        });

        orderHistoryDetailModalElement.addEventListener('hidden.bs.modal', function () {
            var panel = document.getElementById('orderHistoryDetailPanel');
            if (panel) panel.innerHTML = '';
        });
    }

    // Cleanup
    function cleanup() {
        guard.startRun();
        pageRequestController.abort();
    }

    globalThis.addEventListener('beforeunload', cleanup);
    globalThis.addEventListener('pagehide', cleanup);

    // Initial load
    loadHistory(true);
})();
