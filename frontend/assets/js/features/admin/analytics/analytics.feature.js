(function (global) {
    'use strict';

    var chartInstances = {
        orderStatus: null,
        transactionStatus: null
    };

    function fetchAnalytics(startDate, endDate, options) {
        var query = [];
        if (startDate) query.push('start_date=' + encodeURIComponent(startDate));
        if (endDate) query.push('end_date=' + encodeURIComponent(endDate));
        
        var url = 'admin/reports';
        if (query.length > 0) {
            url += '?' + query.join('&');
        }

        return global.API.get(url, options).then(function (response) {
            return global.UI.payloadOf(response).summary || {};
        });
    }

    function renderMetrics(summary, nodes) {
        // Format Currency
        var formatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
        
        var paidAmount = summary.transactions ? (summary.transactions.paid_amount || 0) : 0;
        nodes.totalSales.textContent = formatter.format(paidAmount);
        
        var totalOrders = summary.orders ? (summary.orders.total || 0) : 0;
        nodes.totalOrders.textContent = String(totalOrders);
        
        var totalCustomers = summary.users ? (summary.users.customer || 0) : 0;
        nodes.totalCustomers.textContent = String(totalCustomers);
        
        var pendingTanks = summary.empty_return_totals ? (summary.empty_return_totals.missing || 0) : 0;
        nodes.pendingEmptyTanks.textContent = String(pendingTanks);
    }

    function renderOrderStatusChart(summary) {
        var ctx = document.getElementById('orderStatusChart');
        if (!ctx) return;

        var byStatus = (summary.orders && summary.orders.by_status) ? summary.orders.by_status : {};
        
        var labels = Object.keys(byStatus);
        var data = Object.values(byStatus);
        
        if (labels.length === 0) {
            labels = ['No Orders'];
            data = [1];
        }

        var config = {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: [
                        '#0d6efd', // Primary (blue)
                        '#198754', // Success (green)
                        '#ffc107', // Warning (yellow)
                        '#dc3545', // Danger (red)
                        '#0dcaf0', // Info (cyan)
                        '#6c757d'  // Secondary (grey)
                    ]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right'
                    }
                }
            }
        };

        if (chartInstances.orderStatus) {
            chartInstances.orderStatus.destroy();
        }
        chartInstances.orderStatus = new Chart(ctx, config);
    }

    function renderTransactionChart(summary) {
        var ctx = document.getElementById('transactionStatusChart');
        if (!ctx) return;

        var paidCount = (summary.transactions && summary.transactions.paid_count) ? summary.transactions.paid_count : 0;
        var unpaidCount = (summary.transactions && summary.transactions.unpaid_count) ? summary.transactions.unpaid_count : 0;

        var config = {
            type: 'bar',
            data: {
                labels: ['Paid', 'Unpaid'],
                datasets: [{
                    label: 'Transaction Count',
                    data: [paidCount, unpaidCount],
                    backgroundColor: [
                        '#198754', // Success (green) for Paid
                        '#dc3545'  // Danger (red) for Unpaid
                    ]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        }
                    }
                }
            }
        };

        if (chartInstances.transactionStatus) {
            chartInstances.transactionStatus.destroy();
        }
        chartInstances.transactionStatus = new Chart(ctx, config);
    }

    (async function bootAnalyticsPage() {
        var authUser = await global.Auth.requireAuth(['admin']);
        if (!authUser) {
            return;
        }

        var pageMessage = document.getElementById('pageMessage');
        var runBtn = document.getElementById('runAnalyticsBtn');
        var startDateInput = document.getElementById('startDate');
        var endDateInput = document.getElementById('endDate');

        var metricNodes = {
            totalSales: document.getElementById('totalSalesValue'),
            totalOrders: document.getElementById('totalOrdersValue'),
            totalCustomers: document.getElementById('totalCustomersValue'),
            pendingEmptyTanks: document.getElementById('pendingEmptyTanksValue')
        };

        var guard = global.UI.createAsyncGuard();
        var pageRequestController = new AbortController();

        function requestOptions() {
            return { signal: pageRequestController.signal };
        }

        function cleanupPage() {
            guard.startRun();
            pageRequestController.abort();
            // Cleanup charts to avoid memory leaks
            if (chartInstances.orderStatus) chartInstances.orderStatus.destroy();
            if (chartInstances.transactionStatus) chartInstances.transactionStatus.destroy();
        }

        function setMessage(type, text) {
            global.UI.setAlert(pageMessage, type, text);
        }

        async function loadAnalytics(silent) {
            var runId = guard.startRun();
            if (!silent) {
                setMessage('', '');
                // Skeleton loading for metrics
                Object.values(metricNodes).forEach(function (node) {
                    if (node) {
                        node.innerHTML = '<span class="skeleton-line d-inline-block" style="width: 60px; height: 30px; vertical-align: middle;"></span>';
                    }
                });
            }

            try {
                var summary = await fetchAnalytics(startDateInput.value, endDateInput.value, requestOptions());

                if (!guard.isRunActive(runId)) {
                    return;
                }

                renderMetrics(summary, metricNodes);
                renderOrderStatusChart(summary);
                renderTransactionChart(summary);

                if (!silent) {
                    global.UI.setRequestState(pageMessage, 'success');
                }
            } catch (error) {
                if (!guard.isRunActive(runId) || global.API.isAbortError(error)) {
                    return;
                }
                
                if (!silent) {
                    global.UI.setRequestState(pageMessage, 'error', global.AppUI.getErrorMessage(error), function () {
                        loadAnalytics(false);
                    });
                } else {
                    setMessage('danger', global.AppUI.getErrorMessage(error));
                }
            }
        }

        if (runBtn) {
            runBtn.addEventListener('click', async function () {
                global.UI.setButtonLoading(runBtn, true, 'Updating...');
                try {
                    await loadAnalytics(true);
                    setMessage('success', 'Analytics updated.');
                } finally {
                    global.UI.setButtonLoading(runBtn, false);
                }
            });
        }

        global.UI.bindLogout('logoutBtn');
        loadAnalytics(false);

        global.addEventListener('beforeunload', cleanupPage);
        global.addEventListener('pagehide', cleanupPage);
    })();
})(window);
