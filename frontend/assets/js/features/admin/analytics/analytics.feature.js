(function (global) {
    'use strict';

    // ─── Colour palette ───────────────────────────────────────────────────────
    var PALETTE = {
        accent:      '#ff4500',
        accentFill:  'rgba(255, 69, 0, 0.12)',
        green:       'rgba(25, 135, 84, 1)',
        greenFill:   'rgba(25, 135, 84, 0.12)',
        red:         'rgba(220, 53, 69, 1)',
        orange:      'rgba(255, 193, 7, 1)',
        multiStatus: [
            '#ff4500',
            'rgba(25, 135, 84, 0.85)',
            'rgba(13, 202, 240, 0.85)',
            'rgba(255, 193, 7, 0.85)',
            'rgba(220, 53, 69, 0.85)',
            'rgba(111, 66, 193, 0.85)',
            'rgba(108, 117, 125, 0.85)',
        ]
    };

    // ─── Chart.js shared defaults ─────────────────────────────────────────────
    Chart.defaults.font = { family: 'system-ui, -apple-system, sans-serif', size: 12 };
    Chart.defaults.color = '#6c757d';
    Chart.defaults.plugins.legend.labels.boxWidth = 12;
    Chart.defaults.plugins.legend.labels.usePointStyle = true;

    // ─── Chart instance registry ──────────────────────────────────────────────
    var charts = {};

    function destroyChart(key) {
        if (charts[key]) { charts[key].destroy(); charts[key] = null; }
    }

    function destroyAll() { Object.keys(charts).forEach(destroyChart); }

    // ─── Currency formatter ───────────────────────────────────────────────────
    var phpFmt = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });

    // ─── Empty-state helpers ──────────────────────────────────────────────────
    /**
     * Shows a friendly empty-state overlay over a chart's parent `.chart-wrap`
     * and hides the canvas. Clears the overlay when data is available.
     *
     * @param {string}  canvasId  - id of the <canvas> element
     * @param {boolean} isEmpty   - whether to show the overlay
     * @param {string}  [message] - custom message (optional)
     */
    function setChartEmptyState(canvasId, isEmpty, message) {
        var canvas = document.getElementById(canvasId);
        if (!canvas) return;

        var wrap = canvas.parentElement;
        if (!wrap) return;

        var existing = wrap.querySelector('.chart-empty-state');

        if (!isEmpty) {
            // Remove overlay, restore canvas
            if (existing) existing.remove();
            canvas.style.display = '';
            return;
        }

        // Hide canvas so Chart.js doesn't render phantom axes
        canvas.style.display = 'none';

        if (!existing) {
            var overlay = document.createElement('div');
            overlay.className = 'chart-empty-state d-flex flex-column align-items-center justify-content-center h-100 text-secondary small gap-1';
            overlay.innerHTML =
                '<svg width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24" aria-hidden="true">' +
                '<path stroke-linecap="round" stroke-linejoin="round" d="M3 12h18M3 6h18M3 18h18"/></svg>' +
                '<span>' + (message || 'No data for this period') + '</span>';
            wrap.appendChild(overlay);
        } else {
            existing.querySelector('span').textContent = message || 'No data for this period';
        }
    }

    /**
     * Shows a text-based empty state inside a container (non-chart panels).
     *
     * @param {string} containerId
     * @param {boolean} isEmpty
     * @param {string} [message]
     */
    function setInlineEmptyState(containerId, isEmpty, message) {
        var el = document.getElementById(containerId);
        if (!el) return;
        var existing = el.querySelector('.inline-empty-state');
        if (!isEmpty) {
            if (existing) existing.remove();
            return;
        }
        if (!existing) {
            var div = document.createElement('div');
            div.className = 'inline-empty-state text-secondary small py-2';
            div.textContent = message || 'No data available.';
            el.prepend(div);
        }
    }

    // ─── Fetch ────────────────────────────────────────────────────────────────
    function fetchAnalytics(startDate, endDate, options) {
        var qs = [];
        if (startDate) qs.push('start_date=' + encodeURIComponent(startDate));
        if (endDate)   qs.push('end_date='   + encodeURIComponent(endDate));
        var url = 'admin/reports/analytics' + (qs.length ? '?' + qs.join('&') : '');
        return global.API.get(url, options).then(function (res) {
            return global.UI.payloadOf(res).analytics || {};
        });
    }

    // ─── KPI Rendering ───────────────────────────────────────────────────────
    function renderKPIs(a) {
        var k = a.kpis || {};
        setText('kpi-total-orders',      k.total_orders            != null ? String(k.total_orders) : '—');
        setText('kpi-completed',         k.completed_deliveries    != null ? String(k.completed_deliveries) : '—');
        setText('kpi-failed',            k.failed_deliveries       != null ? String(k.failed_deliveries) : '—');
        setText('kpi-cancelled',         k.cancelled_orders        != null ? String(k.cancelled_orders) : '—');
        setText('kpi-revenue',           k.total_revenue           != null ? phpFmt.format(k.total_revenue) : '—');
        setText('kpi-pending',           k.pending_orders          != null ? String(k.pending_orders) : '—');
        setText('kpi-customers',         k.active_customers        != null ? String(k.active_customers) : '—');
        setText('kpi-active-deliveries', k.active_staff_deliveries != null ? String(k.active_staff_deliveries) : '—');
    }

    function setText(id, text) {
        var el = document.getElementById(id);
        if (el) el.textContent = text;
    }

    // ─── Chart 1: Orders Trend ────────────────────────────────────────────────
    function renderOrderTrend(a) {
        var rows    = a.order_trends || [];
        var isEmpty = rows.length === 0;

        setChartEmptyState('chartOrderTrend', isEmpty, 'No orders in this date range');
        destroyChart('orderTrend');
        if (isEmpty) return;

        var labels = rows.map(function (r) { return formatDate(r.period); });
        var data   = rows.map(function (r) { return Number(r.total); });

        charts.orderTrend = new Chart(document.getElementById('chartOrderTrend'), {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Orders',
                    data: data,
                    borderColor: PALETTE.accent,
                    backgroundColor: PALETTE.accentFill,
                    fill: true,
                    tension: 0.35,
                    pointRadius: labels.length > 20 ? 0 : 3,
                    borderWidth: 2,
                }]
            },
            options: lineOptions(false)
        });
    }

    // ─── Chart 2: Revenue Trend ───────────────────────────────────────────────
    function renderRevenueTrend(a) {
        var rows    = a.revenue_trends || [];
        var isEmpty = rows.length === 0;

        setChartEmptyState('chartRevenueTrend', isEmpty, 'No paid transactions in this date range');
        destroyChart('revenueTrend');
        if (isEmpty) return;

        var labels = rows.map(function (r) { return formatDate(r.period); });
        var data   = rows.map(function (r) { return Number(r.total); });

        charts.revenueTrend = new Chart(document.getElementById('chartRevenueTrend'), {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Revenue (₱)',
                    data: data,
                    borderColor: PALETTE.green,
                    backgroundColor: PALETTE.greenFill,
                    fill: true,
                    tension: 0.35,
                    pointRadius: labels.length > 20 ? 0 : 3,
                    borderWidth: 2,
                }]
            },
            options: lineOptions(true)
        });
    }

    // ─── Chart 3: Order Status Doughnut ──────────────────────────────────────
    function renderOrderStatusChart(a) {
        var statuses = a.order_statuses || {};
        var labels   = Object.keys(statuses);
        var data     = Object.values(statuses).map(Number);
        var isEmpty  = labels.length === 0 || data.every(function (v) { return v === 0; });

        setChartEmptyState('chartOrderStatus', isEmpty, 'No orders placed yet');
        destroyChart('orderStatus');
        if (isEmpty) return;

        charts.orderStatus = new Chart(document.getElementById('chartOrderStatus'), {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: PALETTE.multiStatus,
                    borderWidth: 1,
                    borderColor: '#fff',
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                    legend: { position: 'right' },
                    tooltip: {
                        callbacks: {
                            label: function (ctx) {
                                var total = ctx.dataset.data.reduce(function (a, b) { return a + b; }, 0);
                                var pct   = total > 0 ? Math.round(ctx.raw / total * 100) : 0;
                                return ' ' + ctx.label + ': ' + ctx.raw + ' (' + pct + '%)';
                            }
                        }
                    }
                }
            }
        });
    }

    // ─── Chart 4: Failure Reasons ─────────────────────────────────────────────
    function renderFailureReasonsChart(a) {
        var rows    = a.failure_reasons || [];
        var isEmpty = rows.length === 0;

        // Average delivery time (always show, separate from the chart)
        var avgMin = a.avg_delivery_minutes || 0;
        var avgEl  = document.getElementById('avgDeliveryTime');
        if (avgEl) {
            if (avgMin > 0) {
                avgEl.innerHTML = '<span class="badge bg-success-subtle text-success me-1">⏱</span>Avg delivery: <strong>' + Math.round(avgMin) + ' min</strong>';
            } else {
                avgEl.innerHTML = '<span class="text-secondary small">Average delivery time not yet available.</span>';
            }
        }

        setChartEmptyState('chartFailureReasons', isEmpty, 'No failed deliveries — great work! 🎉');
        destroyChart('failureReasons');
        if (isEmpty) return;

        var labels = rows.map(function (r) { return formatFailureReason(r.failure_reason); });
        var data   = rows.map(function (r) { return Number(r.total); });

        charts.failureReasons = new Chart(document.getElementById('chartFailureReasons'), {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Count',
                    data: data,
                    backgroundColor: PALETTE.red,
                    borderRadius: 6,
                    barPercentage: 0.55,
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#f0f0f0' } },
                    y: { grid: { display: false } }
                }
            }
        });
    }

    // ─── Chart 5: Most Sold Products ─────────────────────────────────────────
    function renderTopProductsChart(a) {
        var rows    = a.most_sold_products || [];
        var isEmpty = rows.length === 0;

        setChartEmptyState('chartTopProducts', isEmpty, 'No product sales data yet');
        destroyChart('topProducts');
        if (isEmpty) return;

        var labels = rows.map(function (r) { return r.name; });
        var data   = rows.map(function (r) { return Number(r.total_sold); });

        charts.topProducts = new Chart(document.getElementById('chartTopProducts'), {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Units Sold',
                    data: data,
                    backgroundColor: PALETTE.multiStatus,
                    borderRadius: 6,
                    barPercentage: 0.6,
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#f0f0f0' } },
                    x: { grid: { display: false } }
                }
            }
        });
    }

    // ─── Chart 6: Empty Cylinder Flow ────────────────────────────────────────
    function renderEmptyCylindersChart(a) {
        var flow    = a.empty_cylinder_flow || { expected: 0, returned: 0, missing: 0 };
        var total   = (flow.returned || 0) + (flow.missing || 0) + Math.max(0, (flow.expected || 0) - (flow.returned || 0) - (flow.missing || 0));
        var isEmpty = total === 0;

        // Low stock alert panel (always render, independent of chart)
        var lowStock = a.low_stock_products || [];
        var lowEl    = document.getElementById('lowStockAlert');
        if (lowEl) {
            if (lowStock.length > 0) {
                var html = '<div class="small fw-semibold text-danger mb-1">⚠ Low Stock Items</div><ul class="list-unstyled small mb-0">';
                lowStock.forEach(function (p) {
                    html += '<li class="d-flex justify-content-between py-1 border-bottom">' +
                        '<span>' + UI.escapeHtml(p.name) + '</span>' +
                        '<span class="badge bg-danger-subtle text-danger">' + p.stock_quantity + ' left</span></li>';
                });
                html += '</ul>';
                lowEl.innerHTML = html;
            } else {
                lowEl.innerHTML = '<div class="small text-success">✓ All products are adequately stocked.</div>';
            }
        }

        setChartEmptyState('chartEmptyCylinders', isEmpty, 'No cylinder exchange data yet');
        destroyChart('emptyCylinders');
        if (isEmpty) return;

        charts.emptyCylinders = new Chart(document.getElementById('chartEmptyCylinders'), {
            type: 'doughnut',
            data: {
                labels: ['Returned', 'Missing', 'Outstanding'],
                datasets: [{
                    data: [
                        flow.returned,
                        flow.missing,
                        Math.max(0, flow.expected - flow.returned - flow.missing)
                    ],
                    backgroundColor: [PALETTE.green, PALETTE.red, PALETTE.orange],
                    borderWidth: 1,
                    borderColor: '#fff',
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '60%',
                plugins: {
                    legend: { position: 'bottom' },
                    tooltip: {
                        callbacks: {
                            label: function (ctx) {
                                return ' ' + ctx.label + ': ' + ctx.raw + ' cylinders';
                            }
                        }
                    }
                }
            }
        });
    }

    // ─── Chart 7: Peak Ordering Hours ────────────────────────────────────────
    function renderPeakHoursChart(a) {
        var hourData = a.peak_ordering_hours || Array(24).fill(0);
        var hasData  = hourData.some(function (v) { return v > 0; });

        setChartEmptyState('chartPeakHours', !hasData, 'No orders have been placed yet');
        destroyChart('peakHours');
        if (!hasData) return;

        var labels = [];
        for (var h = 0; h < 24; h++) {
            labels.push(h === 0 ? '12am' : h < 12 ? h + 'am' : h === 12 ? '12pm' : (h - 12) + 'pm');
        }
        var max = Math.max.apply(null, hourData);

        charts.peakHours = new Chart(document.getElementById('chartPeakHours'), {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Orders',
                    data: hourData,
                    backgroundColor: hourData.map(function (v) {
                        return v === max && max > 0 ? PALETTE.accent : 'rgba(255, 69, 0, 0.3)';
                    }),
                    borderRadius: 4,
                    barPercentage: 0.75,
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function (ctx) {
                                return ' ' + ctx.raw + ' order' + (ctx.raw !== 1 ? 's' : '');
                            }
                        }
                    }
                },
                scales: {
                    y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#f0f0f0' } },
                    x: { grid: { display: false }, ticks: { maxRotation: 45, font: { size: 10 } } }
                }
            }
        });
    }

    // ─── Chart 8: Peak Delivery Days ─────────────────────────────────────────
    function renderDeliveryDaysChart(a) {
        var rows    = a.peak_delivery_days || [];
        var dayOrder = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        var dayMap  = {};
        rows.forEach(function (r) { dayMap[r.day_name] = Number(r.total); });
        var data    = dayOrder.map(function (d) { return dayMap[d] || 0; });
        var hasData = data.some(function (v) { return v > 0; });

        // Cancellation count badge
        var cancelCount = a.cancellation_count || 0;
        var badge       = document.getElementById('cancellationBadge');
        var badgeSpan   = document.getElementById('cancellationCount');
        if (badge && badgeSpan) {
            badgeSpan.textContent = String(cancelCount);
            badge.classList.toggle('d-none', cancelCount === 0);
        }

        setChartEmptyState('chartDeliveryDays', !hasData, 'No completed deliveries yet');
        destroyChart('deliveryDays');
        if (!hasData) return;

        charts.deliveryDays = new Chart(document.getElementById('chartDeliveryDays'), {
            type: 'bar',
            data: {
                labels: dayOrder,
                datasets: [{
                    label: 'Completed Deliveries',
                    data: data,
                    backgroundColor: PALETTE.green,
                    borderRadius: 6,
                    barPercentage: 0.6,
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#f0f0f0' } },
                    x: { grid: { display: false } }
                }
            }
        });
    }

    // ─── Top Service Areas Table ──────────────────────────────────────────────
    function renderServiceAreas(a) {
        var tbody = document.getElementById('serviceAreasBody');
        if (!tbody) return;

        var rows = a.top_service_areas || [];
        if (rows.length === 0) {
            tbody.innerHTML =
                '<tr><td colspan="3" class="text-center py-4">' +
                '<div class="text-secondary small">No delivery data yet.</div>' +
                '<div class="text-muted" style="font-size:.7rem">Service areas will appear once orders are completed.</div>' +
                '</td></tr>';
            return;
        }

        tbody.innerHTML = rows.map(function (r, i) {
            var rankBadge = i === 0 ? '<span class="badge bg-warning-subtle text-warning me-1">🏆</span>' : '';
            return '<tr><td>' + rankBadge + UI.escapeHtml(r.barangay) + '</td><td>' + UI.escapeHtml(r.city) + '</td><td class="text-end fw-semibold">' + r.total_orders + '</td></tr>';
        }).join('');
    }

    // ─── Render All ───────────────────────────────────────────────────────────
    function renderAll(analytics) {
        renderKPIs(analytics);
        renderOrderTrend(analytics);
        renderRevenueTrend(analytics);
        renderOrderStatusChart(analytics);
        renderFailureReasonsChart(analytics);
        renderTopProductsChart(analytics);
        renderEmptyCylindersChart(analytics);
        renderPeakHoursChart(analytics);
        renderDeliveryDaysChart(analytics);
        renderServiceAreas(analytics);
    }

    // ─── Utility helpers ──────────────────────────────────────────────────────
    function formatDate(str) {
        if (!str) return '';
        var d = new Date(str + 'T00:00:00');
        return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
    }

    var FAILURE_LABELS = {
        CUSTOMER_NOT_AVAILABLE:     'Customer Unavailable',
        CUSTOMER_REFUSED:           'Customer Refused',
        NO_EMPTY_TANK_FOR_EXCHANGE: 'No Empty Tank',
        WRONG_ADDRESS:              'Wrong Address',
        OTHER:                      'Other',
    };

    function formatFailureReason(raw) {
        return FAILURE_LABELS[raw] || raw || 'Unknown';
    }

    function lineOptions(isCurrency) {
        return {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false } },
                y: {
                    beginAtZero: true,
                    grid: { color: '#f0f0f0' },
                    ticks: {
                        precision: 0,
                        callback: isCurrency
                            ? function (v) { return '₱' + v.toLocaleString(); }
                            : undefined
                    }
                }
            }
        };
    }

    // ─── Boot ─────────────────────────────────────────────────────────────────
    (async function bootAnalyticsPage() {
        var authUser = await global.Auth.requireAuth(['admin']);
        if (!authUser) return;

        var pageMessage = document.getElementById('pageMessage');
        var runBtn      = document.getElementById('runAnalyticsBtn');
        var clearBtn    = document.getElementById('clearDatesBtn');
        var startDateIn = document.getElementById('startDate');
        var endDateIn   = document.getElementById('endDate');
        var filterLabel = document.getElementById('currentFilterLabel');
        var quickBtns   = document.querySelectorAll('.quick-filter-btn');

        var pageRequestController = new AbortController();
        var guard = global.UI.createAsyncGuard();

        function requestOptions() { return { signal: pageRequestController.signal }; }

        var SKELETON_IDS = ['kpi-total-orders', 'kpi-completed', 'kpi-failed', 'kpi-cancelled', 'kpi-revenue', 'kpi-pending', 'kpi-customers', 'kpi-active-deliveries'];
        var CHART_WRAP_IDS = ['chartOrderTrend', 'chartRevenueTrend', 'chartOrderStatus', 'chartFailureReasons', 'chartTopProducts', 'chartEmptyCylinders', 'chartPeakHours', 'chartDeliveryDays'];

        function showSkeleton() {
            SKELETON_IDS.forEach(function (id) {
                var el = document.getElementById(id);
                if (el) el.innerHTML = '<span class="kpi-skeleton"></span>';
            });
            CHART_WRAP_IDS.forEach(function (canvasId) {
                var canvas = document.getElementById(canvasId);
                if (!canvas || !canvas.parentElement) return;
                var existing = canvas.parentElement.querySelector('.chart-skeleton');
                if (!existing) {
                    var skeleton = document.createElement('div');
                    skeleton.className = 'chart-skeleton';
                    canvas.parentElement.appendChild(skeleton);
                }
            });
            var tbody = document.getElementById('serviceAreasBody');
            if (tbody) {
                tbody.innerHTML = '<tr><td colspan="3" class="border-0 p-0"><div class="chart-skeleton" style="position:relative; height: 180px; border-radius: 0 0 8px 8px;"></div></td></tr>';
            }
        }

        function removeChartSkeletons() {
            document.querySelectorAll('.chart-skeleton').forEach(function(el) {
                el.remove();
            });
        }

        async function load(silent) {
            var runId = guard.startRun();
            if (!silent) {
                showSkeleton();
                global.UI.setAlert(pageMessage, '', '');
            }

            try {
                var analytics = await fetchAnalytics(startDateIn.value, endDateIn.value, requestOptions());
                if (!guard.isRunActive(runId)) return;
                removeChartSkeletons();
                renderAll(analytics);
                global.UI.setAlert(pageMessage, '', '');
            } catch (err) {
                if (!guard.isRunActive(runId) || global.API.isAbortError(err)) return;
                removeChartSkeletons();
                // Restore KPI placeholders on error so skeletons don't persist
                SKELETON_IDS.forEach(function (id) { setText(id, '—'); });
                global.UI.setAlert(pageMessage, 'danger', global.AppUI.getErrorMessage(err));
            }
        }

        function toYMD(date) {
            var y = date.getFullYear();
            var m = String(date.getMonth() + 1).padStart(2, '0');
            var d = String(date.getDate()).padStart(2, '0');
            return y + '-' + m + '-' + d;
        }

        function applyQuickFilter(filterType) {
            var now = new Date();
            var start = '';
            var end = '';
            var labelText = 'Custom Range';

            if (filterType === 'today') {
                start = end = toYMD(now);
                labelText = 'Today';
            } else if (filterType === 'this_week') {
                var day = now.getDay() || 7; // 1-7, where 7 is Sunday
                var monday = new Date(now);
                monday.setDate(now.getDate() - day + 1);
                var sunday = new Date(now);
                sunday.setDate(now.getDate() - day + 7);
                start = toYMD(monday);
                end = toYMD(sunday);
                labelText = 'This Week';
            } else if (filterType === 'this_month') {
                var firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
                var lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                start = toYMD(firstDay);
                end = toYMD(lastDay);
                labelText = 'This Month';
            } else if (filterType === 'all_time') {
                start = '';
                end = '';
                labelText = 'All Time';
            }

            startDateIn.value = start;
            endDateIn.value = end;
            
            if (filterLabel) {
                filterLabel.textContent = labelText;
            }

            // Update button UI
            quickBtns.forEach(function(btn) {
                btn.classList.remove('btn-outline-primary', 'active');
                btn.classList.add('btn-outline-secondary');
                if (btn.dataset.filter === filterType) {
                    btn.classList.remove('btn-outline-secondary');
                    btn.classList.add('btn-outline-primary', 'active');
                }
            });

            load(false);
        }

        // Bind quick filters
        quickBtns.forEach(function(btn) {
            btn.addEventListener('click', function() {
                applyQuickFilter(this.dataset.filter);
            });
        });

        if (runBtn) {
            runBtn.addEventListener('click', async function () {
                if (filterLabel) {
                    filterLabel.textContent = 'Custom Range';
                }
                quickBtns.forEach(function(btn) {
                    btn.classList.remove('btn-outline-primary', 'active');
                    btn.classList.add('btn-outline-secondary');
                });
                
                global.UI.setButtonLoading(runBtn, true, 'Loading...');
                await load(true);
                global.UI.setButtonLoading(runBtn, false);
                global.UI.setAlert(pageMessage, 'success', 'Analytics refreshed.');
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', function () {
                applyQuickFilter('all_time');
            });
        }

        global.UI.bindLogout('logoutBtn');
        
        // Default on load
        applyQuickFilter('all_time');

        function cleanup() {
            guard.startRun();
            pageRequestController.abort();
            destroyAll();
        }
        global.addEventListener('beforeunload', cleanup);
        global.addEventListener('pagehide', cleanup);
    })();

})(window);
