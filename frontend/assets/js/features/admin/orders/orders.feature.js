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
            staff_id: Number(payload.staff_id),
            notes: payload.notes || ''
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
        var search = String(filters.search || '').trim().toLowerCase();

        return (Array.isArray(orderCache) ? orderCache : []).filter(function (order) {
            var matchesStatus = !status || order.status === status;
            var matchesTimeSlot = !timeSlot || String(order.time_slot || '') === timeSlot;
            var haystack = String(order.id) + ' ' + String(order.customer_id);
            var matchesSearch = !search || haystack.toLowerCase().indexOf(search) !== -1;
            return matchesStatus && matchesTimeSlot && matchesSearch;
        });
    }

    function getTimeSlotOptions(orderCache) {
        var seen = {};

        return (Array.isArray(orderCache) ? orderCache : []).reduce(function (slots, order) {
            var slot = String(order && order.time_slot || '').trim();
            if (!slot || seen[slot]) {
                return slots;
            }

            seen[slot] = true;
            slots.push(slot);
            return slots;
        }, []).sort();
    }

    function buildStaffOptions(staffCache) {
        return '<option value="">Select rider</option>' + (Array.isArray(staffCache) ? staffCache : []).map(function (member) {
            return '<option value="' + member.id + '">' +
                global.UI.escapeHtml(member.name) + ' (' + global.UI.escapeHtml(member.availability) + ')' +
            '</option>';
        }).join('');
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
            var card = document.createElement('article');
            card.className = 'border rounded-3 p-3 mb-3';
            card.setAttribute('data-order-id', order.id);
            card.innerHTML =
                '<div class="d-flex flex-column flex-xl-row justify-content-between gap-3">' +
                    '<div>' +
                        '<h2 class="h5 mb-1">Order #' + order.id + '</h2>' +
                        '<div class="text-secondary small mb-2">Customer #' + order.customer_id + ' | ' + global.UI.dateTime(order.created_at) + '</div>' +
                        '<div class="mb-2">' + global.AppUI.statusBadge(order.status) + '</div>' +
                        '<div class="small text-secondary">Time slot: ' + global.UI.escapeHtml(order.time_slot || 'Not available') + '</div>' +
                        '<div class="fw-semibold">Total: ' + global.UI.money(order.total_amount) + '</div>' +
                    '</div>' +
                    '<div class="row g-2 align-items-end" style="min-width:320px">' +
                        '<div class="col-12"><label class="form-label small">Assign rider</label><select data-role="staff" class="form-select form-select-sm">' + options + '</select></div>' +
                        '<div class="col-12"><input data-role="notes" type="text" class="form-control form-control-sm" placeholder="Assignment notes"></div>' +
                        '<div class="col-12 d-grid"><button type="button" class="btn btn-primary btn-sm" data-action="assign" ' + (order.status === 'Pending' ? '' : 'disabled') + '>Assign Order</button></div>' +
                    '</div>' +
                '</div>';
            container.appendChild(card);
        });
    }

    global.AdminOrdersUI = {
        filterOrders: filterOrders,
        getTimeSlotOptions: getTimeSlotOptions,
        renderOrdersList: renderOrdersList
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
    var ordersList = document.getElementById('ordersList');
    var ordersPagination = document.getElementById('ordersPagination');
    var statusFilter = document.getElementById('statusFilter');
    var timeSlotFilter = document.getElementById('timeSlotFilter');
    var searchFilter = document.getElementById('searchFilter');
    var refreshOrdersBtn = document.getElementById('refreshOrdersBtn');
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
            timeSlot: timeSlotFilter ? timeSlotFilter.value : '',
            search: searchFilter ? searchFilter.value : ''
        });
        var paginationState = UI.paginate(filteredOrders, state.page, state.pageSize);

        state.page = paginationState.currentPage;

        AdminOrdersUI.renderOrdersList(ordersList, paginationState.items, state.staff);
        UI.renderPagination(ordersPagination, paginationState, 'admin-orders-page');
    }

    function currentFiltersSignature() {
        return JSON.stringify({
            status: statusFilter ? statusFilter.value : '',
            timeSlot: timeSlotFilter ? timeSlotFilter.value : '',
            search: searchFilter ? searchFilter.value : '',
            page: state.page
        });
    }

    function buildDatasetSignature(orders, staff) {
        return JSON.stringify({
            orders: (Array.isArray(orders) ? orders : []).map(function (order) {
                return [order.id, order.status, order.time_slot, order.total_amount, order.created_at, order.customer_id];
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

    function syncTimeSlotFilter() {
        if (!timeSlotFilter) {
            return;
        }

        var currentValue = timeSlotFilter.value || '';
        var options = AdminOrdersUI.getTimeSlotOptions(state.orders);
        timeSlotFilter.innerHTML = '<option value="">All time slots</option>' +
            options.map(function (slot) {
                return '<option value="' + UI.escapeHtml(slot) + '">' + UI.escapeHtml(slot) + '</option>';
            }).join('');

        if (currentValue && options.indexOf(currentValue) !== -1) {
            timeSlotFilter.value = currentValue;
            return;
        }

        timeSlotFilter.value = '';
    }

    async function loadPage(isInitialLoad) {
        var runId;

        if (state.requestInFlight) {
            return false;
        }

        runId = guard.startRun();
        state.requestInFlight = true;
        if (isInitialLoad) {
            state.status = 'loading';
            state.error = null;
            UI.setRequestState(pageMessage, 'loading', 'Loading orders...');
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
                syncTimeSlotFilter();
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
        var notes = card.querySelector('[data-role="notes"]').value;

        setMessage('', '');
        UI.setButtonLoading(button, true, 'Assigning...');

        try {
            if (!staffId) {
                throw new Error('Select a rider first.');
            }

            await AdminOrdersApi.assignOrder({
                order_id: orderId,
                staff_id: staffId,
                notes: notes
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

    if (statusFilter) {
        statusFilter.addEventListener('change', resetToFirstPageAndRender);
    }

    if (searchFilter) {
        searchFilter.addEventListener('input', resetToFirstPageAndRender);
    }

    if (timeSlotFilter) {
        timeSlotFilter.addEventListener('change', resetToFirstPageAndRender);
    }

    if (refreshOrdersBtn) {
        refreshOrdersBtn.addEventListener('click', function () {
            loadPage(false);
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
