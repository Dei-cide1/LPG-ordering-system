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

    function getRewardProducts(options) {
        return global.API.get('admin/reward-products', options).then(function (response) {
            return global.UI.payloadOf(response).products || [];
        });
    }

    async function downloadDatabaseBackup(format) {
        var normalizedFormat = String(format || 'sql').trim().toLowerCase();
        var result = await global.API.download('admin/settings/backup?format=' + encodeURIComponent(normalizedFormat), {
            method: 'GET',
            headers: {
                Accept: normalizedFormat === 'json'
                    ? 'application/json'
                    : (normalizedFormat === 'csv' ? 'text/csv' : 'application/sql')
            },
            fileName: 'database-backup.' + normalizedFormat
        });
        var objectUrl = global.URL.createObjectURL(result.blob);
        var link = global.document.createElement('a');
        link.href = objectUrl;
        link.download = result.fileName;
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

    /**
     * Set the reward mode radio and show/hide the fixed product row.
     * Preserves the stored fixed_product_id selection in the dropdown.
     */
    function fillRewardDistributionForm(rewardNodes, settings) {
        var mode = settings.reward_distribution_mode || 'random';
        var fixedId = settings.reward_fixed_product_id;

        if (mode === 'fixed') {
            rewardNodes.modeFixed.checked = true;
        } else {
            rewardNodes.modeRandom.checked = true;
        }

        // Restore the stored fixed product selection in the dropdown.
        if (fixedId != null && fixedId !== '' && String(fixedId) !== '0') {
            rewardNodes.productSelect.value = String(fixedId);
        }

        syncFixedProductRowVisibility(rewardNodes, mode);
    }

    function syncFixedProductRowVisibility(rewardNodes, mode) {
        var show = mode === 'fixed';
        rewardNodes.fixedRow.style.display = show ? '' : 'none';
        syncModeCardHighlight(rewardNodes, mode);
    }

    function syncModeCardHighlight(rewardNodes, mode) {
        rewardNodes.randomCard.classList.toggle('border-primary', mode === 'random');
        rewardNodes.fixedCard.classList.toggle('border-primary', mode === 'fixed');
    }

    function populateRewardProductDropdown(rewardNodes, products) {
        var select = rewardNodes.productSelect;
        var currentValue = select.value;

        select.innerHTML = '';

        var placeholder = global.document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = products.length === 0
            ? '— No reward products available —'
            : '— Select a reward product —';
        select.appendChild(placeholder);

        products.forEach(function (product) {
            var option = global.document.createElement('option');
            option.value = String(product.id);
            option.textContent = product.name + (product.size ? ' (' + product.size + ')' : '');
            select.appendChild(option);
        });

        // Restore previous selection if it still exists in the list.
        if (currentValue && currentValue !== '') {
            select.value = currentValue;
        }
    }

    function buildSettingsPayload(form, rewardNodes) {
        var modeFixed = rewardNodes.modeFixed.checked;
        var enabled = rewardNodes.enabledToggle ? rewardNodes.enabledToggle.checked : true;
        var fixedProductId = modeFixed
            ? (rewardNodes.productSelect.value || null)
            : null;

        return {
            delivery_fee: String(form.delivery_fee.value || '').trim(),
            opening_time: String(form.opening_time.value || '').trim(),
            closing_time: String(form.closing_time.value || '').trim(),
            contact_email: String(form.contact_email.value || '').trim(),
            contact_phone: String(form.contact_phone.value || '').trim(),
            session_timeout_seconds: Number(form.session_timeout_seconds.value || 0),
            reward_enabled: enabled,
            reward_distribution_mode: modeFixed ? 'fixed' : 'random',
            reward_fixed_product_id: fixedProductId ? Number(fixedProductId) : null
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
        var noRewardProductModal = document.getElementById('noRewardProductModal');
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
        var rewardNodes = {
            modeRandom: document.getElementById('rewardModeRandom'),
            modeFixed: document.getElementById('rewardModeFixed'),
            randomCard: document.getElementById('rewardModeRandomCard'),
            fixedCard: document.getElementById('rewardModeFixedCard'),
            fixedRow: document.getElementById('rewardFixedProductRow'),
            productSelect: document.getElementById('rewardFixedProductSelect'),
            enabledToggle: document.getElementById('rewardEnabledToggle'),
            enabledLabel: document.getElementById('rewardEnabledLabel'),
            configPanel: document.getElementById('rewardConfigPanel')
        };
        var guard = global.UI.createAsyncGuard();
        var pageRequestController = new AbortController();
        var state = {
            settings: null,
            overview: null,
            rewardProducts: []
        };

        if (!settingsFormNode || !refreshBtn || !saveSettingsBtnTop || !saveSettingsBtn || !openBackupModalBtn || !backupFormatModal || !downloadSqlBackupBtn || !downloadJsonBackupBtn || !downloadCsvBackupBtn) {
            return;
        }

        if (!rewardNodes.modeRandom || !rewardNodes.modeFixed || !rewardNodes.fixedRow || !rewardNodes.productSelect) {
            return;
        }

        function syncRewardConfigPanel(enabled) {
            if (!rewardNodes.configPanel) { return; }
            rewardNodes.configPanel.style.opacity = enabled ? '1' : '0.4';
            rewardNodes.configPanel.style.pointerEvents = enabled ? '' : 'none';
            if (rewardNodes.enabledLabel) {
                rewardNodes.enabledLabel.textContent = enabled ? 'Enabled' : 'Disabled';
            }
        }

        function fillRewardEnabled(settings) {
            var val = String(settings.reward_enabled).toLowerCase();
            var enabled = val === '1' || val === 'true';
            if (rewardNodes.enabledToggle) {
                rewardNodes.enabledToggle.checked = enabled;
            }
            syncRewardConfigPanel(enabled);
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
                populateRewardProductDropdown(rewardNodes, state.rewardProducts);
                fillRewardDistributionForm(rewardNodes, state.settings);
                fillRewardEnabled(state.settings);
            }

            if (state.overview) {
                renderOverview(state.overview, overviewNodes);
            }
        }

        async function loadPage(silent) {
            var runId = guard.startRun();
            if (!silent) {
                global.UI.setAlert(pageMessage, '', '');
                [overviewNodes.customers, overviewNodes.riders, overviewNodes.products].forEach(function (node) {
                    if (node) {
                        node.innerHTML = '<span class="skeleton-line d-inline-block" style="width: 40px; height: 20px; vertical-align: middle;"></span>';
                    }
                });
            }

            try {
                var results = await Promise.all([
                    getSettings(requestOptions()),
                    getSettingsOverview(requestOptions()),
                    getRewardProducts(requestOptions())
                ]);

                if (!guard.isRunActive(runId)) {
                    return;
                }

                state.settings = results[0];
                state.overview = results[1];
                state.rewardProducts = results[2];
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
            var payload = buildSettingsPayload(settingsForm, rewardNodes);

            global.UI.setButtonLoading(saveSettingsBtn, true, 'Saving...');
            global.UI.setButtonLoading(saveSettingsBtnTop, true, 'Saving...');

            try {
                state.settings = await updateSettings(payload, requestOptions());
                fillSettingsForm(settingsForm, state.settings);
                fillRewardDistributionForm(rewardNodes, state.settings);
                fillRewardEnabled(state.settings);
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

        // Reward enabled toggle — dim/enable the config panel immediately.
        if (rewardNodes.enabledToggle) {
            rewardNodes.enabledToggle.addEventListener('change', function (e) {
                if (rewardNodes.enabledToggle.checked && state.rewardProducts.length === 0) {
                    e.preventDefault();
                    rewardNodes.enabledToggle.checked = false;
                    syncRewardConfigPanel(false);
                    if (noRewardProductModal) {
                        global.CoreModal.show(noRewardProductModal);
                    }
                    return;
                }
                syncRewardConfigPanel(rewardNodes.enabledToggle.checked);
            });
        }

        // Reward mode radio — show/hide fixed product dropdown on change.
        [rewardNodes.modeRandom, rewardNodes.modeFixed].forEach(function (radio) {
            radio.addEventListener('change', function () {
                var mode = rewardNodes.modeFixed.checked ? 'fixed' : 'random';
                syncFixedProductRowVisibility(rewardNodes, mode);
            });
        });

        // Clicking the card area toggles the radio (guards against double-fire
        // that would occur if the label click also triggers the change event).
        rewardNodes.randomCard.addEventListener('click', function (e) {
            if (e.target === rewardNodes.modeRandom || e.target.tagName === 'LABEL' || e.target.tagName === 'SPAN') {
                return; // Let the native label/radio interaction handle it.
            }
            rewardNodes.modeRandom.checked = true;
            syncFixedProductRowVisibility(rewardNodes, 'random');
        });
        rewardNodes.fixedCard.addEventListener('click', function (e) {
            if (e.target === rewardNodes.modeFixed || e.target.tagName === 'LABEL' || e.target.tagName === 'SPAN') {
                return;
            }
            rewardNodes.modeFixed.checked = true;
            syncFixedProductRowVisibility(rewardNodes, 'fixed');
        });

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
                renderPreview(buildSettingsPayload(settingsForm, rewardNodes), previewNodes);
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
