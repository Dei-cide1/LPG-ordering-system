// --- orders.api.js ---
(function (global) {
    'use strict';

    function listOrders(options) {
        return global.API.get('admin/orders', options).then(function (response) {
            return global.UI.payloadOf(response).orders || [];
        });
    }

    function listStaff(options) {
        return global.API.get('admin/staff', options).then(function (response) {
            return global.UI.payloadOf(response).staff || [];
        });
    }

    function assignOrder(payload, options) {
        return global.API.post('admin/assign-order', {
            order_id: Number(payload.order_id),
            staff_id: Number(payload.staff_id)
        }, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.AdminOrdersApi = {
        listOrders: listOrders,
        listStaff: listStaff,
        assignOrder: assignOrder
    };
})(window);


// --- orders.ui.js ---
(function (global) {
    'use strict';

    function filterOrders(orderCache, filters) {
        var status = filters.status || '';
        var timeSlot = filters.timeSlot || '';
        var deliveryDate = filters.deliveryDate || '';
        var search = String(filters.search || '').trim().toLowerCase();

        return (Array.isArray(orderCache) ? orderCache : []).filter(function (order) {
            var matchesStatus = !status || order.status === status;
            var matchesTimeSlot = !timeSlot || String(order.time_slot || '') === timeSlot;
            var matchesDeliveryDate = !deliveryDate || String(order.delivery_date || '') === deliveryDate;
            var haystack = String(order.id) + ' ' + String(order.customer_id) + ' ' + String(order.order_number || '') + ' ' + String(order.delivery_name || '');
            var matchesSearch = !search || haystack.toLowerCase().indexOf(search) !== -1;
            return matchesStatus && matchesTimeSlot && matchesDeliveryDate && matchesSearch;
        });
    }

    function buildStaffOptions(staffCache) {
        return '<option value="">Select rider</option>' + (Array.isArray(staffCache) ? staffCache : []).map(function (member) {
            return '<option value="' + member.id + '">' +
                global.UI.escapeHtml(member.name) + ' (' + global.UI.escapeHtml(member.availability) + ')' +
                '</option>';
        }).join('');
    }

    function timeSlotLabel(slot) {
        var labels = {
            MORNING: 'Morning',
            AFTERNOON: 'Afternoon',
            EVENING: 'Evening'
        };
        return labels[String(slot || '').toUpperCase()] || slot || 'Not available';
    }

    function renderOrdersList(container, orders, staffCache) {
        if (!container) {
            return;
        }

        container.innerHTML = '';

        if (!orders.length) {
            global.UI.renderEmpty(container, 'No orders available', 'No orders matched the current filters.');
            return;
        }

        var options = buildStaffOptions(staffCache);

        orders.forEach(function (order) {
            var orderLabel = order.order_number || ('ORD-' + order.id);
            var card = document.createElement('article');
            card.className = 'admin-order-card border rounded-3 p-3 mb-3';
            card.setAttribute('data-order-id', order.id);
            card.innerHTML =
                '<div class="admin-order-card__layout d-flex flex-column flex-xl-row justify-content-between gap-3">' +
                '<div class="admin-order-card__summary">' +
                '<h2 class="h5 mb-1">' + global.UI.escapeHtml(orderLabel) + '</h2>' +
                '<div class="text-secondary small mb-2">ID: ' + order.id + ' | Customer #' + order.customer_id + ' | ' + global.UI.dateTime(order.created_at) + '</div>' +
                '<div class="mb-2">' + global.AppUI.statusBadge(order.status) + '</div>' +
                '<div class="small text-secondary">Schedule: ' + global.UI.escapeHtml(order.delivery_date || 'No date') + ' | ' + global.UI.escapeHtml(order.slot_label || order.time_slot || 'Not available') + '</div>' +
                (Number(order.is_active_overdue || 0) === 1 ? '<div class="small text-danger fw-semibold">Overdue active backlog</div>' : '') +
                (order.schedule_context === 'HISTORICAL_DELIVERED' ? '<div class="small text-secondary">Delivered after scheduled window passed</div>' : '') +
                (order.schedule_context === 'CLOSED' ? '<div class="small text-secondary">Closed after scheduled window passed</div>' : '') +
                (Number(order.is_unassigned_overdue || 0) === 1 ? '<div class="small text-danger fw-semibold">Unassigned overdue order</div>' : '') +
                '<div class="mt-2 p-2 bg-light rounded small border">' +
                '<div class="fw-semibold mb-1">Delivery Info</div>' +
                '<div>' + global.UI.escapeHtml(order.delivery_name || '') + ' (' + global.UI.escapeHtml(order.delivery_phone || '') + ')</div>' +
                '<div class="text-secondary">' + global.UI.escapeHtml(order.delivery_address_line || '') + ', ' + global.UI.escapeHtml(order.delivery_barangay || '') + ', ' + global.UI.escapeHtml(order.delivery_city || '') + '</div>' +
                '</div>' +
                '<div class="fw-semibold mt-2">Total: ' + global.UI.money(order.total_amount) + '</div>' +
                '</div>' +
                '<div class="admin-order-card__assign row g-2 align-items-end">' +
                '<div class="col-12"><label class="form-label small fw-semibold">Assign rider</label><select data-role="staff" class="form-select form-select-sm">' + options + '</select></div>' +
                '<div class="col-12 d-grid"><button type="button" class="btn btn-primary btn-sm" data-action="assign" ' + (order.status === 'Pending' ? '' : 'disabled') + '>Assign Order</button></div>' +
                (order.status === 'Delivered' ? '<div class="col-12 d-grid mt-2"><button type="button" data-action="view-receipt" data-url="' + global.API_CONFIG.baseUrl + '/orders/' + order.id + '/receipt?token=' + encodeURIComponent(global.Auth.getToken() || '') + '" class="btn btn-outline-secondary btn-sm">Download Receipt</button></div>' : '') +
                '</div>' +
                '</div>';
            container.appendChild(card);
        });
    }

    function orderCardSkeleton() {
        return '' +
            '<article class="admin-order-card border rounded-3 p-3 mb-3 skeleton-loader">' +
            '<div class="admin-order-card__layout d-flex flex-column flex-xl-row justify-content-between gap-3">' +
            '<div class="admin-order-card__summary">' +
            '<div class="skeleton-line mb-2" style="width: 40%; height: 20px;"></div>' +
            '<div class="skeleton-line mb-2" style="width: 55%; height: 14px;"></div>' +
            '<div class="skeleton-line mb-2" style="width: 20%; height: 24px; border-radius: 12px;"></div>' +
            '<div class="skeleton-line mb-1" style="width: 60%; height: 14px;"></div>' +
            '<div class="skeleton-line mb-2" style="width: 30%; height: 16px;"></div>' +
            '<div class="mt-2 p-2 bg-light rounded border"><div class="skeleton-line mb-1" style="width: 40%; height: 14px;"></div><div class="skeleton-line mb-1" style="width: 70%; height: 14px;"></div><div class="skeleton-line" style="width: 60%; height: 14px;"></div></div>' +
            '</div>' +
            '<div class="admin-order-card__assign row g-2 align-items-end">' +
            '<div class="col-12"><div class="skeleton-line" style="width: 100%; height: 31px; border-radius: 4px;"></div></div>' +
            '<div class="col-12"><div class="skeleton-line" style="width: 100%; height: 32px; border-radius: 4px;"></div></div>' +
            '</div>' +
            '</div>' +
            '</article>';
    }

    global.AdminOrdersUI = {
        filterOrders: filterOrders,
        timeSlotLabel: timeSlotLabel,
        renderOrdersList: renderOrdersList,
        renderScheduleSummary: function (container, orders) {
            if (!container) {
                return;
            }

            var list = Array.isArray(orders) ? orders : [];
            var activeOverdue = list.filter(function (order) {
                return Number(order.is_active_overdue || 0) === 1;
            }).length;
            var unassignedOverdue = list.filter(function (order) {
                return Number(order.is_unassigned_overdue || 0) === 1;
            }).length;
            var historicalOverdue = list.filter(function (order) {
                return order.schedule_context === 'HISTORICAL_DELIVERED';
            }).length;
            var current = list.filter(function (order) {
                return order.slot_state === 'CURRENT';
            }).length;

            container.innerHTML =
                '<div class="col-12 col-md-3"><div class="admin-stat-card border rounded-3 p-3 bg-light h-100"><div class="small text-secondary">Active Overdue Backlog</div><div class="h5 mb-0 text-danger">' + activeOverdue + '</div></div></div>' +
                '<div class="col-12 col-md-3"><div class="admin-stat-card border rounded-3 p-3 bg-light h-100"><div class="small text-secondary">Unassigned Overdue</div><div class="h5 mb-0 text-danger">' + unassignedOverdue + '</div></div></div>' +
                '<div class="col-12 col-md-3"><div class="admin-stat-card border rounded-3 p-3 bg-light h-100"><div class="small text-secondary">Historical Overdue Delivered</div><div class="h5 mb-0">' + historicalOverdue + '</div></div></div>' +
                '<div class="col-12 col-md-3"><div class="admin-stat-card border rounded-3 p-3 bg-light h-100"><div class="small text-secondary">Current Slot</div><div class="h5 mb-0">' + current + '</div></div></div>';
        },
        orderCardSkeleton: orderCardSkeleton
    };
})(window);


// --- orders.page.js ---
(async function () {
    'use strict';

    if (!await Auth.requireAuth(['admin'])) {
        return;
    }
    var ORDERS_POLL_INTERVAL_MS = 15000;

    var pageMessage = document.getElementById('pageMessage');
    var scheduleSummary = document.getElementById('scheduleSummary');
    var ordersList = document.getElementById('ordersList');
    var ordersPagination = document.getElementById('ordersPagination');

    // Header Search Setup
    var headerControls = UI.setupHeaderSearch({
        placeholder: 'Search by order no., ID, or customer name...',
        searchId: 'searchFilter',
        filterTarget: '#ordersFilterModal'
    });

    var searchFilter = headerControls ? headerControls.searchInput : null;
    var statusFilter = document.getElementById('statusFilter');
    var timeSlotFilterGroup = document.getElementById('timeSlotFilterGroup');
    var deliveryDateFilter = document.getElementById('deliveryDateFilter');
    var refreshOrdersBtn = document.getElementById('refreshOrdersBtn');
    var statusQuickFilterGroup = document.getElementById('statusQuickFilterGroup');
    var guard = UI.createAsyncGuard();
    var pageRequestController = new AbortController();
    var pollingHandle = null;
    var state = {
        status: 'init',
        error: null,
        orders: [],
        staff: [],
        page: 1,
        pageSize: 5,
        timeSlot: '',
        requestInFlight: false,
        datasetSignature: ''
    };

    if (!ordersList) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function requestOptions() {
        return { signal: pageRequestController.signal };
    }

    function cleanupPage() {
        stopPolling();
        guard.startRun();
        pageRequestController.abort();
    }

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderOrders() {
        var filteredOrders = AdminOrdersUI.filterOrders(state.orders, {
            status: statusFilter ? statusFilter.value : '',
            timeSlot: state.timeSlot,
            deliveryDate: deliveryDateFilter ? deliveryDateFilter.value : '',
            search: searchFilter ? searchFilter.value : ''
        });
        var paginationState = UI.paginate(filteredOrders, state.page, state.pageSize);

        state.page = paginationState.currentPage;

        AdminOrdersUI.renderOrdersList(ordersList, paginationState.items, state.staff);
        AdminOrdersUI.renderScheduleSummary(scheduleSummary, state.orders);
        UI.renderPagination(ordersPagination, paginationState, 'admin-orders-page');
    }

    function currentFiltersSignature() {
        return JSON.stringify({
            status: statusFilter ? statusFilter.value : '',
            timeSlot: state.timeSlot,
            deliveryDate: deliveryDateFilter ? deliveryDateFilter.value : '',
            search: searchFilter ? searchFilter.value : '',
            page: state.page
        });
    }

    function buildDatasetSignature(orders, staff) {
        return JSON.stringify({
            orders: (Array.isArray(orders) ? orders : []).map(function (order) {
                return [order.id, order.status, order.delivery_date, order.time_slot, order.slot_state, order.schedule_context, order.is_unassigned, order.is_active_overdue, order.is_unassigned_overdue, order.total_amount, order.created_at, order.customer_id];
            }),
            staff: (Array.isArray(staff) ? staff : []).map(function (member) {
                return [member.id, member.name, member.availability, member.status];
            })
        });
    }

    function resetToFirstPageAndRender() {
        state.page = 1;
        renderOrders();
    }

    function syncTimeSlotFilterButtons() {
        if (!timeSlotFilterGroup) {
            return;
        }

        Array.prototype.forEach.call(timeSlotFilterGroup.querySelectorAll('[data-time-slot]'), function (button) {
            var isActive = button.getAttribute('data-time-slot') === state.timeSlot;
            button.classList.toggle('active', isActive);
            button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
    }

    function setQuickFilterBusy(busy) {
        if (!statusQuickFilterGroup) return;
        Array.prototype.forEach.call(
            statusQuickFilterGroup.querySelectorAll('button'),
            function (btn) { btn.disabled = busy; }
        );
    }

    function syncStatusQuickFilter(value) {
        if (!statusQuickFilterGroup) return;
        Array.prototype.forEach.call(
            statusQuickFilterGroup.querySelectorAll('[data-status-quick]'),
            function (btn) {
                var isActive = btn.getAttribute('data-status-quick') === (value || '');
                btn.classList.toggle('btn-primary', isActive);
                btn.classList.toggle('btn-outline-secondary', !isActive);
            }
        );
    }

    function setStatusQuickFilter(value) {
        if (statusFilter) statusFilter.value = value || '';
        syncStatusQuickFilter(value);
        resetToFirstPageAndRender();
    }

    function setTimeSlotFilter(value) {
        state.timeSlot = value || '';
        resetToFirstPageAndRender();
        syncTimeSlotFilterButtons();
    }

    async function loadPage(isInitialLoad) {
        var runId;

        if (state.requestInFlight) {
            return false;
        }

        runId = guard.startRun();
        state.requestInFlight = true;
        setQuickFilterBusy(true);
        if (isInitialLoad) {
            state.status = 'loading';
            state.error = null;
            UI.setAlert(pageMessage, '', '');
            ordersList.innerHTML = AdminOrdersUI.orderCardSkeleton() + AdminOrdersUI.orderCardSkeleton() + AdminOrdersUI.orderCardSkeleton();
        }

        try {
            var results = await Promise.all([
                AdminOrdersApi.listOrders({
                    signal: pageRequestController.signal
                }),
                AdminOrdersApi.listStaff({
                    signal: pageRequestController.signal
                })
            ]);

            if (!guard.isRunActive(runId)) {
                return false;
            }

            var nextOrders = results[0];
            var nextStaff = results[1];
            var nextSignature = buildDatasetSignature(nextOrders, nextStaff);

            if (isInitialLoad || nextSignature !== state.datasetSignature) {
                var previousFiltersSignature = currentFiltersSignature();
                state.orders = nextOrders;
                state.staff = nextStaff;
                state.datasetSignature = nextSignature;
                syncTimeSlotFilterButtons();
                renderOrders();
                if (!isInitialLoad && previousFiltersSignature !== currentFiltersSignature()) {
                    renderOrders();
                }
            }

            if (isInitialLoad) {
                state.status = 'success';
                UI.setRequestState(pageMessage, 'success');
            }
            return true;
        } catch (error) {
            if (!guard.isRunActive(runId)) {
                return false;
            }

            if (API.isAbortError(error)) {
                return false;
            }

            if (isInitialLoad) {
                state.status = 'error';
                state.error = error;
                UI.setRequestState(pageMessage, 'error', AppUI.getErrorMessage(error), function () {
                    loadPage(true);
                });
            }
            return false;
        } finally {
            if (guard.isRunActive(runId)) {
                state.requestInFlight = false;
                setQuickFilterBusy(false);
            }
        }
    }

    function startPolling() {
        if (pollingHandle !== null) {
            return;
        }

        pollingHandle = globalThis.setInterval(function () {
            if (document.hidden) {
                return;
            }

            loadPage(false);
        }, ORDERS_POLL_INTERVAL_MS);
    }

    function stopPolling() {
        if (pollingHandle === null) {
            return;
        }

        globalThis.clearInterval(pollingHandle);
        pollingHandle = null;
    }

    ordersList.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action="assign"]');
        if (!button) {
            return;
        }

        var card = button.closest('[data-order-id]');
        var orderId = Number(card.getAttribute('data-order-id'));
        var staffId = Number(card.querySelector('[data-role="staff"]').value || 0);

        setMessage('', '');
        UI.setButtonLoading(button, true, 'Assigning...');

        try {
            if (!staffId) {
                throw new Error('Select a rider first.');
            }

            await AdminOrdersApi.assignOrder({
                order_id: orderId,
                staff_id: staffId
            }, requestOptions());

            setMessage('success', 'Order assigned successfully.');
            await loadPage(false);
        } catch (error) {
            if (API.isAbortError(error)) {
                return;
            }
            setMessage('danger', AppUI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    ordersList.addEventListener('click', function(event) {
        var btn = event.target.closest('button[data-action="view-receipt"]');
        if (!btn) return;
        var url = btn.getAttribute('data-url');
        if (url) {
            UI.showIframeModal('Order Receipt', url);
        }
    });

    if (statusFilter) {
        statusFilter.addEventListener('change', function () {
            syncStatusQuickFilter(statusFilter.value);
            resetToFirstPageAndRender();
        });
    }

    if (statusQuickFilterGroup) {
        statusQuickFilterGroup.addEventListener('click', function (event) {
            var btn = event.target.closest('[data-status-quick]');
            if (!btn) return;
            setStatusQuickFilter(btn.getAttribute('data-status-quick') || '');
        });
    }

    if (searchFilter) {
        searchFilter.addEventListener('input', resetToFirstPageAndRender);
    }

    if (timeSlotFilterGroup) {
        timeSlotFilterGroup.addEventListener('click', function (event) {
            var button = event.target.closest('[data-time-slot]');
            if (!button) {
                return;
            }

            setTimeSlotFilter(button.getAttribute('data-time-slot') || '');
        });
    }

    if (deliveryDateFilter) {
        deliveryDateFilter.addEventListener('change', resetToFirstPageAndRender);
    }

    if (refreshOrdersBtn) {
        refreshOrdersBtn.addEventListener('click', async function () {
            UI.setButtonLoading(refreshOrdersBtn, true, 'Refreshing...');
            try {
                await loadPage(false);
            } finally {
                UI.setButtonLoading(refreshOrdersBtn, false);
            }
        });
    }

    if (ordersPagination) {
        ordersPagination.addEventListener('click', function (event) {
            var button = event.target.closest('button[data-page-key="admin-orders-page"]');
            if (!button) {
                return;
            }

            var targetPage = Number(button.getAttribute('data-page-target'));
            if (targetPage > 0 && targetPage !== state.page) {
                state.page = targetPage;
                renderOrders();
            }
        });
    }

    loadPage(true).then(function (didLoad) {
        if (didLoad) {
            startPolling();
        }
    });
    globalThis.addEventListener('beforeunload', cleanupPage);
    globalThis.addEventListener('pagehide', cleanupPage);
})();
