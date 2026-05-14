(function (global) {
    'use strict';

    function listServiceAreas(options) {
        return global.API.get('admin/service-areas', options).then(function (response) {
            return global.UI.payloadOf(response).service_areas || [];
        });
    }

    function createServiceArea(payload, options) {
        return global.API.post('admin/service-areas', payload, options).then(function (response) {
            return global.UI.payloadOf(response).service_area || {};
        });
    }

    function updateServiceArea(areaId, payload, options) {
        return global.API.put('admin/service-areas/' + areaId, payload, options).then(function (response) {
            return global.UI.payloadOf(response).service_area || {};
        });
    }

    function updateServiceAreaStatus(areaId, status, options) {
        return global.API.patch('admin/service-areas/' + areaId, { status: status }, options).then(function (response) {
            return global.UI.payloadOf(response).service_area || {};
        });
    }

    function resetServiceAreaForm(form) {
        form.id.value = '';
        form.barangay_name.value = '';
        form.city.value = '';
        form.status.value = 'active';
    }

    function fillServiceAreaForm(form, area) {
        form.id.value = String(area.id || '');
        form.barangay_name.value = area.barangay_name || '';
        form.city.value = area.city || '';
        form.status.value = area.status || 'active';
    }

    function buildServiceAreaPayload(form) {
        return {
            barangay_name: String(form.barangay_name.value || '').trim(),
            city: String(form.city.value || '').trim(),
            status: String(form.status.value || 'active').trim()
        };
    }

    function renderServiceAreas(areas, listNode) {
        if (!areas.length) {
            listNode.innerHTML =
                '<div class="admin-service-area-card border rounded-4 p-3 bg-light text-secondary">No service areas found.</div>';
            return;
        }

        listNode.innerHTML = areas.map(function (area) {
            var isActive = String(area.status || '') === 'active';
            return '' +
                '<article class="admin-service-area-card border rounded-4 p-3 bg-light" data-service-area-id="' + Number(area.id || 0) + '">' +
                    '<div class="d-flex justify-content-between align-items-start gap-3">' +
                        '<div>' +
                            '<div class="fw-semibold">' + global.UI.escapeHtml(area.barangay_name || 'Service Area') + '</div>' +
                            '<div class="small text-secondary">' + global.UI.escapeHtml(area.city || '') + '</div>' +
                        '</div>' +
                        '<span class="badge ' + (isActive ? 'text-bg-success' : 'text-bg-secondary') + '">' + global.UI.escapeHtml(isActive ? 'Active' : 'Inactive') + '</span>' +
                    '</div>' +
                    '<div class="d-flex gap-2 flex-wrap mt-3">' +
                        '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="edit">Edit</button>' +
                        '<button type="button" class="btn btn-outline-primary btn-sm" data-action="toggle-status" data-status="' + global.UI.escapeHtml(isActive ? 'inactive' : 'active') + '">' + global.UI.escapeHtml(isActive ? 'Deactivate' : 'Activate') + '</button>' +
                    '</div>' +
                '</article>';
        }).join('');
    }

    function setModalTitle(modalTitleNode, areaId) {
        if (!modalTitleNode) {
            return;
        }

        modalTitleNode.textContent = areaId > 0 ? 'Edit Service Area' : 'Create Service Area';
    }

    (async function bootServiceAreasPage() {
        var authUser = await global.Auth.requireAuth(['admin']);
        if (!authUser) {
            return;
        }

        var pageMessage = document.getElementById('pageMessage');
        var serviceAreaFormNode = document.getElementById('serviceAreaForm');
        var openCreateBtn = document.getElementById('openCreateServiceAreaBtn');

        // Header Search Setup
        var headerControls = UI.setupHeaderSearch({
            placeholder: 'Search service areas...',
            searchId: 'serviceAreaSearchInput'
        });

        var serviceAreaSearchInput = headerControls ? headerControls.searchInput : null;
        var refreshBtn = document.getElementById('refreshServiceAreasBtn');
        var resetServiceAreaBtn = document.getElementById('resetServiceAreaBtn');
        var saveServiceAreaBtn = document.getElementById('saveServiceAreaBtn');
        var serviceAreasList = document.getElementById('serviceAreasList');
        var serviceAreaModal = document.getElementById('serviceAreaModal');
        var serviceAreaModalTitle = document.getElementById('serviceAreaModalLabel');
        var serviceAreaForm = {
            id: document.getElementById('serviceAreaIdInput'),
            barangay_name: document.getElementById('serviceAreaBarangayInput'),
            city: document.getElementById('serviceAreaCityInput'),
            status: document.getElementById('serviceAreaStatusInput')
        };
        var guard = global.UI.createAsyncGuard();
        var pageRequestController = new AbortController();
        var state = {
            serviceAreas: []
        };

        if (!serviceAreaFormNode || !openCreateBtn || !refreshBtn || !saveServiceAreaBtn || !serviceAreasList || !serviceAreaModal) {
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
            var search = String(serviceAreaSearchInput && serviceAreaSearchInput.value || '').trim().toLowerCase();
            var filteredAreas = state.serviceAreas.filter(function (area) {
                var haystack = [
                    String(area.barangay_name || ''),
                    String(area.city || '')
                ].join(' ').toLowerCase();
                return !search || haystack.indexOf(search) !== -1;
            });
            renderServiceAreas(filteredAreas, serviceAreasList);
        }

        if (serviceAreaSearchInput) {
            serviceAreaSearchInput.addEventListener('input', render);
        }

        function openCreateModal() {
            resetServiceAreaForm(serviceAreaForm);
            setModalTitle(serviceAreaModalTitle, 0);
            setMessage('', '');
            global.CoreModal.show(serviceAreaModal);
            serviceAreaForm.barangay_name.focus();
        }

        function openEditModal(area) {
            fillServiceAreaForm(serviceAreaForm, area);
            setModalTitle(serviceAreaModalTitle, Number(area.id || 0));
            setMessage('', '');
            global.CoreModal.show(serviceAreaModal);
            serviceAreaForm.barangay_name.focus();
        }

        async function loadPage(silent) {
            var runId = guard.startRun();
            if (!silent) {
                global.UI.setAlert(pageMessage, '', '');
                serviceAreasList.innerHTML =
                    ['', '', ''].map(function () {
                        return '<article class="admin-service-area-card border rounded-4 p-3 bg-light skeleton-loader">' +
                            '<div class="d-flex justify-content-between align-items-start gap-3">' +
                                '<div class="w-100">' +
                                    '<div class="skeleton-line mb-1" style="width: 45%; height: 20px;"></div>' +
                                    '<div class="skeleton-line" style="width: 60%; height: 14px;"></div>' +
                                '</div>' +
                                '<div class="skeleton-line flex-shrink-0" style="width: 60px; height: 22px; border-radius: 10px;"></div>' +
                            '</div>' +
                            '<div class="d-flex gap-2 flex-wrap mt-3">' +
                                '<div class="skeleton-line" style="width: 60px; height: 31px; border-radius: 4px;"></div>' +
                                '<div class="skeleton-line" style="width: 90px; height: 31px; border-radius: 4px;"></div>' +
                            '</div>' +
                        '</article>';
                    }).join('');
            }

            try {
                state.serviceAreas = await listServiceAreas(requestOptions());

                if (!guard.isRunActive(runId)) {
                    return;
                }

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

        async function reloadServiceAreas(successMessage) {
            state.serviceAreas = await listServiceAreas(requestOptions());
            render();
            if (successMessage) {
                setMessage('success', successMessage);
            }
        }

        refreshBtn.addEventListener('click', async function () {
            global.UI.setButtonLoading(refreshBtn, true, 'Refreshing...');
            try {
                await loadPage(true);
                setMessage('success', 'Service areas refreshed.');
            } finally {
                global.UI.setButtonLoading(refreshBtn, false);
            }
        });

        openCreateBtn.addEventListener('click', function () {
            openCreateModal();
        });

        resetServiceAreaBtn.addEventListener('click', function () {
            resetServiceAreaForm(serviceAreaForm);
            setModalTitle(serviceAreaModalTitle, 0);
            setMessage('', '');
        });

        serviceAreaFormNode.addEventListener('submit', async function (event) {
            event.preventDefault();
            setMessage('', '');
            var areaId = Number(serviceAreaForm.id.value || 0);
            var payload = buildServiceAreaPayload(serviceAreaForm);

            global.UI.setButtonLoading(saveServiceAreaBtn, true, areaId > 0 ? 'Updating...' : 'Creating...');

            try {
                if (areaId > 0) {
                    await updateServiceArea(areaId, payload, requestOptions());
                    await reloadServiceAreas('Service area updated successfully.');
                } else {
                    await createServiceArea(payload, requestOptions());
                    await reloadServiceAreas('Service area created successfully.');
                }

                resetServiceAreaForm(serviceAreaForm);
                setModalTitle(serviceAreaModalTitle, 0);
                global.CoreModal.hide(serviceAreaModal);
            } catch (error) {
                if (global.API.isAbortError(error)) {
                    return;
                }

                setMessage('danger', global.AppUI.getErrorMessage(error));
            } finally {
                global.UI.setButtonLoading(saveServiceAreaBtn, false);
            }
        });

        serviceAreasList.addEventListener('click', async function (event) {
            var button = event.target.closest('button[data-action]');
            if (!button) {
                return;
            }

            var card = button.closest('[data-service-area-id]');
            var areaId = Number(card && card.getAttribute('data-service-area-id') || 0);
            var area = state.serviceAreas.find(function (item) {
                return Number(item.id || 0) === areaId;
            }) || null;

            if (!area) {
                return;
            }

            if (button.getAttribute('data-action') === 'edit') {
                openEditModal(area);
                return;
            }

            global.UI.setButtonLoading(button, true, 'Updating...');
            setMessage('', '');

            try {
                await updateServiceAreaStatus(areaId, button.getAttribute('data-status') || 'active', requestOptions());
                await reloadServiceAreas('Service area status updated successfully.');
            } catch (error) {
                if (global.API.isAbortError(error)) {
                    return;
                }

                setMessage('danger', global.AppUI.getErrorMessage(error));
            } finally {
                global.UI.setButtonLoading(button, false);
            }
        });

        resetServiceAreaForm(serviceAreaForm);
        setModalTitle(serviceAreaModalTitle, 0);
        loadPage(false);
        global.addEventListener('beforeunload', cleanupPage);
        global.addEventListener('pagehide', cleanupPage);
    })();
})(window);
