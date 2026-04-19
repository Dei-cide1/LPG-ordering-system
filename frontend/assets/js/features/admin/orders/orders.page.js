(function () {
    'use strict';

    Auth.requireAuth(['admin']);
    var ORDERS_POLL_INTERVAL_MS = 15000;

    var pageMessage = document.getElementById('pageMessage');
    var ordersList = document.getElementById('ordersList');
    var ordersPagination = document.getElementById('ordersPagination');
    var statusFilter = document.getElementById('statusFilter');
    var timeSlotFilter = document.getElementById('timeSlotFilter');
    var searchFilter = document.getElementById('searchFilter');
    var refreshOrdersBtn = document.getElementById('refreshOrdersBtn');
    var guard = UI.createAsyncGuard();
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
                AdminOrdersApi.listOrders(),
                AdminOrdersApi.listStaff()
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
            });

            setMessage('success', 'Order assigned successfully.');
            await loadPage(false);
        } catch (error) {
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
    globalThis.addEventListener('beforeunload', stopPolling);
    globalThis.addEventListener('pagehide', stopPolling);
})();
