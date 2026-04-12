(function () {
    'use strict';

    Auth.requireAuth(['admin']);

    var pageMessage = document.getElementById('pageMessage');
    var reportsContent = document.getElementById('reportsContent');
    var runReportsBtn = document.getElementById('runReportsBtn');
    var startDate = document.getElementById('startDate');
    var endDate = document.getElementById('endDate');

    if (!reportsContent) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function buildQuery() {
        var params = [];
        if (startDate.value) {
            params.push('start_date=' + encodeURIComponent(startDate.value));
        }
        if (endDate.value) {
            params.push('end_date=' + encodeURIComponent(endDate.value));
        }
        return params.length ? ('?' + params.join('&')) : '';
    }

    function renderTable(title, rows) {
        if (!rows.length) {
            return '<div class="card border-0 shadow-sm h-100"><div class="card-body"><h2 class="h5 mb-3">' + title + '</h2><p class="text-secondary mb-0">No records found.</p></div></div>';
        }

        var keys = Object.keys(rows[0]);
        return '' +
            '<div class="card border-0 shadow-sm h-100"><div class="card-body">' +
                '<h2 class="h5 mb-3">' + title + '</h2>' +
                '<div class="table-responsive">' +
                    '<table class="table table-sm align-middle">' +
                        '<thead><tr>' + keys.map(function (key) { return '<th>' + key + '</th>'; }).join('') + '</tr></thead>' +
                        '<tbody>' +
                            rows.map(function (row) {
                                return '<tr>' + keys.map(function (key) {
                                    return '<td>' + (row[key] == null ? '' : row[key]) + '</td>';
                                }).join('') + '</tr>';
                            }).join('') +
                        '</tbody>' +
                    '</table>' +
                '</div>' +
            '</div></div>';
    }

    async function loadReports() {
        setMessage('', '');
        UI.setButtonLoading(runReportsBtn, true, 'Running...');
        try {
            var query = buildQuery();
            var summaryResponse = await API.get('admin/reports' + query);
            var ordersResponse = await API.get('admin/reports/orders' + query);
            var deliveriesResponse = await API.get('admin/reports/deliveries' + query);
            var salesResponse = await API.get('admin/reports/sales' + query);
            var emptyResponse = await API.get('admin/empty-tanks');

            reportsContent.innerHTML =
                '<div class="col-12"><div class="card border-0 shadow-sm"><div class="card-body"><h2 class="h5 mb-3">Summary</h2><pre class="mb-0 small">' + JSON.stringify(UI.payloadOf(summaryResponse).summary || {}, null, 2) + '</pre></div></div></div>' +
                '<div class="col-12 col-xxl-6">' + renderTable('Orders Report', UI.payloadOf(ordersResponse).orders || []) + '</div>' +
                '<div class="col-12 col-xxl-6">' + renderTable('Deliveries Report', UI.payloadOf(deliveriesResponse).deliveries || []) + '</div>' +
                '<div class="col-12">' + renderTable('Sales Report', UI.payloadOf(salesResponse).sales || []) + '</div>' +
                '<div class="col-12"><div class="card border-0 shadow-sm"><div class="card-body"><h2 class="h5 mb-3">Empty Tank Monitoring</h2><pre class="mb-0 small">' + JSON.stringify(UI.payloadOf(emptyResponse).monitoring || {}, null, 2) + '</pre></div></div></div>';
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(runReportsBtn, false);
        }
    }

    runReportsBtn.addEventListener('click', loadReports);
    loadReports();
})();
