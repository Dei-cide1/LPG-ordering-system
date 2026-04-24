(function (global) {
    'use strict';

    function getSettings(options) {
        return global.API.get('admin/settings', options).then(function (response) {
            return global.UI.payloadOf(response).settings || {};
        });
    }

    function updateSettings(payload, options) {
        return global.API.put('admin/settings', payload, options).then(function (response) {
            return global.UI.payloadOf(response).settings || {};
        });
    }

    function getSettingsOverview(options) {
        return global.API.get('admin/settings/overview', options).then(function (response) {
            return global.UI.payloadOf(response).overview || {};
        });
    }

    async function downloadDatabaseBackup(format) {
        var normalizedFormat = String(format || 'sql').trim().toLowerCase();
        var token = global.API.getToken();
        var headers = {
            Accept: normalizedFormat === 'json'
                ? 'application/json'
                : (normalizedFormat === 'csv' ? 'text/csv' : 'application/sql')
        };

        if (token) {
            headers.Authorization = 'Bearer ' + token;
        }

        var response = await fetch(global.API.getBaseUrl().replace(/\/+$/, '') + '/admin/settings/backup?format=' + encodeURIComponent(normalizedFormat), {
            method: 'GET',
            headers: headers,
            credentials: 'same-origin'
        });

        if (!response.ok) {
            if (response.status === 401) {
                global.dispatchEvent(new CustomEvent('auth:error', {
                    detail: {
                        path: 'admin/settings/backup',
                        method: 'GET',
                        status: response.status
                    }
                }));
            }

            var errorPayload = null;
            try {
                errorPayload = await response.json();
            } catch (parseError) {
                errorPayload = null;
            }

            throw new Error((errorPayload && (errorPayload.message || errorPayload.error)) || 'Unable to generate database backup.');
        }

        var contentDisposition = response.headers.get('Content-Disposition') || '';
        var fileNameMatch = contentDisposition.match(/filename=\"?([^"]+)\"?/i);
        var fileName = fileNameMatch && fileNameMatch[1] ? fileNameMatch[1] : ('database-backup.' + normalizedFormat);
        var blob = await response.blob();
        var objectUrl = global.URL.createObjectURL(blob);
        var link = global.document.createElement('a');
        link.href = objectUrl;
        link.download = fileName;
        global.document.body.appendChild(link);
        link.click();
        link.remove();
        global.URL.revokeObjectURL(objectUrl);
    }

    function renderPreview(settings, nodes) {
        nodes.email.textContent = settings.contact_email || '-';
        nodes.phone.textContent = settings.contact_phone || '-';
        nodes.hours.textContent = (settings.opening_time || '-') + ' - ' + (settings.closing_time || '-');
    }

    function fillSettingsForm(form, settings) {
        form.delivery_fee.value = Number(settings.delivery_fee || 0).toFixed(2);
        form.opening_time.value = settings.opening_time || '';
        form.closing_time.value = settings.closing_time || '';
        form.contact_email.value = settings.contact_email || '';
        form.contact_phone.value = settings.contact_phone || '';
        form.session_timeout_seconds.value = String(settings.session_timeout_seconds || 300);
    }

    function buildSettingsPayload(form) {
        return {
            delivery_fee: String(form.delivery_fee.value || '').trim(),
            opening_time: String(form.opening_time.value || '').trim(),
            closing_time: String(form.closing_time.value || '').trim(),
            contact_email: String(form.contact_email.value || '').trim(),
            contact_phone: String(form.contact_phone.value || '').trim(),
            session_timeout_seconds: Number(form.session_timeout_seconds.value || 0)
        };
    }

    function renderOverview(overview, nodes) {
        nodes.customers.textContent = String(overview.customers_count != null ? overview.customers_count : '-');
        nodes.riders.textContent = String(overview.riders_count != null ? overview.riders_count : '-');
        nodes.products.textContent = String(overview.products_count != null ? overview.products_count : '-');
    }

    (async function bootSettingsPage() {
        var authUser = await global.Auth.requireAuth(['admin']);
        if (!authUser) {
            return;
        }

        var pageMessage = document.getElementById('pageMessage');
        var settingsFormNode = document.getElementById('settingsForm');
        var refreshBtn = document.getElementById('refreshSettingsBtn');
        var saveSettingsBtnTop = document.getElementById('saveSettingsBtnTop');
        var saveSettingsBtn = document.getElementById('saveSettingsBtn');
        var openBackupModalBtn = document.getElementById('openBackupModalBtn');
        var backupFormatModal = document.getElementById('backupFormatModal');
        var downloadSqlBackupBtn = document.getElementById('downloadSqlBackupBtn');
        var downloadJsonBackupBtn = document.getElementById('downloadJsonBackupBtn');
        var downloadCsvBackupBtn = document.getElementById('downloadCsvBackupBtn');
        var previewNodes = {
            email: document.getElementById('contactPreviewEmail'),
            phone: document.getElementById('contactPreviewPhone'),
            hours: document.getElementById('contactPreviewHours')
        };
        var overviewNodes = {
            customers: document.getElementById('customersCountValue'),
            riders: document.getElementById('ridersCountValue'),
            products: document.getElementById('productsCountValue')
        };
        var settingsForm = {
            delivery_fee: document.getElementById('deliveryFeeInput'),
            opening_time: document.getElementById('openingTimeInput'),
            closing_time: document.getElementById('closingTimeInput'),
            contact_email: document.getElementById('contactEmailInput'),
            contact_phone: document.getElementById('contactPhoneInput'),
            session_timeout_seconds: document.getElementById('sessionTimeoutInput')
        };
        var guard = global.UI.createAsyncGuard();
        var pageRequestController = new AbortController();
        var state = {
            settings: null,
            overview: null
        };

        if (!settingsFormNode || !refreshBtn || !saveSettingsBtnTop || !saveSettingsBtn || !openBackupModalBtn || !backupFormatModal || !downloadSqlBackupBtn || !downloadJsonBackupBtn || !downloadCsvBackupBtn) {
            return;
        }

        global.UI.bindLogout('logoutBtn');

        function requestOptions() {
            return { signal: pageRequestController.signal };
        }

        function cleanupPage() {
            guard.startRun();
            pageRequestController.abort();
        }

        function setMessage(type, text) {
            global.UI.setAlert(pageMessage, type, text);
        }

        function render() {
            if (state.settings) {
                fillSettingsForm(settingsForm, state.settings);
                renderPreview(state.settings, previewNodes);
            }

            if (state.overview) {
                renderOverview(state.overview, overviewNodes);
            }
        }

        async function loadPage(silent) {
            var runId = guard.startRun();
            if (!silent) {
                global.UI.setRequestState(pageMessage, 'loading', 'Loading settings...');
            }

            try {
                var results = await Promise.all([
                    getSettings(requestOptions()),
                    getSettingsOverview(requestOptions())
                ]);

                if (!guard.isRunActive(runId)) {
                    return;
                }

                state.settings = results[0];
                state.overview = results[1];
                render();
                if (!silent) {
                    global.UI.setRequestState(pageMessage, 'success');
                }
            } catch (error) {
                if (!guard.isRunActive(runId) || global.API.isAbortError(error)) {
                    return;
                }

                if (!silent) {
                    global.UI.setRequestState(pageMessage, 'error', global.AppUI.getErrorMessage(error), function () {
                        loadPage(false);
                    });
                } else {
                    setMessage('danger', global.AppUI.getErrorMessage(error));
                }
            }
        }

        async function saveSettings() {
            setMessage('', '');
            var payload = buildSettingsPayload(settingsForm);

            global.UI.setButtonLoading(saveSettingsBtn, true, 'Saving...');
            global.UI.setButtonLoading(saveSettingsBtnTop, true, 'Saving...');

            try {
                state.settings = await updateSettings(payload, requestOptions());
                fillSettingsForm(settingsForm, state.settings);
                renderPreview(state.settings, previewNodes);
                setMessage('success', 'Settings updated successfully.');
            } catch (error) {
                if (global.API.isAbortError(error)) {
                    return;
                }

                setMessage('danger', global.AppUI.getErrorMessage(error));
            } finally {
                global.UI.setButtonLoading(saveSettingsBtn, false);
                global.UI.setButtonLoading(saveSettingsBtnTop, false);
            }
        }

        refreshBtn.addEventListener('click', async function () {
            global.UI.setButtonLoading(refreshBtn, true, 'Refreshing...');
            try {
                await loadPage(true);
                setMessage('success', 'Settings refreshed.');
            } finally {
                global.UI.setButtonLoading(refreshBtn, false);
            }
        });

        openBackupModalBtn.addEventListener('click', function () {
            global.CoreModal.show(backupFormatModal);
        });

        async function handleBackupDownload(button, format, label) {
            global.UI.setButtonLoading(button, true, 'Preparing...');
            setMessage('', '');

            try {
                await downloadDatabaseBackup(format);
                global.CoreModal.hide(backupFormatModal);
                setMessage('success', label + ' backup downloaded successfully.');
            } catch (error) {
                setMessage('danger', error && error.message ? error.message : 'Unable to generate database backup.');
            } finally {
                global.UI.setButtonLoading(button, false);
            }
        }

        downloadSqlBackupBtn.addEventListener('click', function () {
            handleBackupDownload(downloadSqlBackupBtn, 'sql', 'SQL');
        });

        downloadJsonBackupBtn.addEventListener('click', function () {
            handleBackupDownload(downloadJsonBackupBtn, 'json', 'JSON');
        });

        downloadCsvBackupBtn.addEventListener('click', function () {
            handleBackupDownload(downloadCsvBackupBtn, 'csv', 'CSV');
        });

        saveSettingsBtnTop.addEventListener('click', saveSettings);

        settingsFormNode.addEventListener('submit', function (event) {
            event.preventDefault();
            saveSettings();
        });

        [settingsForm.delivery_fee, settingsForm.opening_time, settingsForm.closing_time, settingsForm.contact_email, settingsForm.contact_phone].forEach(function (input) {
            input.addEventListener('input', function () {
                renderPreview(buildSettingsPayload(settingsForm), previewNodes);
            });
        });

        settingsForm.session_timeout_seconds.addEventListener('input', function () {
            if (Number(settingsForm.session_timeout_seconds.value || 0) < 300) {
                setMessage('warning', 'Session timeout must stay at 300 seconds or higher.');
            } else if (pageMessage.classList.contains('alert-warning')) {
                setMessage('', '');
            }
        });
        loadPage(false);
        global.addEventListener('beforeunload', cleanupPage);
        global.addEventListener('pagehide', cleanupPage);
    })();
})(window);
