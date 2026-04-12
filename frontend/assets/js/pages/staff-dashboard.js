(function () {
    'use strict';

    Auth.requireAuth(['staff']);

    var pageMessage = document.getElementById('pageMessage');
    var availabilityValue = document.getElementById('availabilityValue');
    var deliveriesList = document.getElementById('deliveriesList');
    var activeDelivery = document.getElementById('activeDelivery');
    var toggleBtn = document.getElementById('toggleAvailabilityBtn');

    if (!deliveriesList || !activeDelivery) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderDeliveryCard(delivery, disableStart) {
        var canStart = delivery.order_status === 'Assigned' && !disableStart;
        var canComplete = delivery.order_status === 'Out for Delivery';

        return '' +
            '<article class="border rounded-3 p-3 mb-3" data-order-id="' + delivery.order_id + '">' +
                '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
                    '<div>' +
                        '<h2 class="h5 mb-1">Order #' + delivery.order_id + '</h2>' +
                        '<div class="text-secondary small mb-2">Assigned: ' + UI.dateTime(delivery.assigned_at) + '</div>' +
                        '<div class="mb-2">' + UI.statusBadge(delivery.order_status) + '</div>' +
                        '<div class="small text-secondary">Started: ' + UI.dateTime(delivery.started_at) + '</div>' +
                        '<div class="small text-secondary">Delivered: ' + UI.dateTime(delivery.delivered_at) + '</div>' +
                    '</div>' +
                    '<div class="d-flex flex-column align-items-lg-end gap-2">' +
                        '<div class="form-check"><input class="form-check-input" data-role="empty-received" type="checkbox" id="empty-' + delivery.order_id + '"><label class="form-check-label small" for="empty-' + delivery.order_id + '">Empty tank received</label></div>' +
                        '<div class="d-flex gap-2">' +
                            '<button type="button" data-action="start" class="btn btn-outline-primary btn-sm" ' + (canStart ? '' : 'disabled') + '>Start</button>' +
                            '<button type="button" data-action="complete" class="btn btn-success btn-sm" ' + (canComplete ? '' : 'disabled') + '>Complete</button>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</article>';
    }

    function renderDeliveries(deliveries) {
        var active = deliveries.find(function (delivery) {
            return delivery.order_status === 'Out for Delivery';
        }) || null;

        if (active) {
            activeDelivery.innerHTML = '<div class="border border-primary rounded-3 p-3 bg-primary-subtle">' + renderDeliveryCard(active, false) + '</div>';
        } else {
            UI.renderEmpty(activeDelivery, 'No active delivery', 'Start one assigned order to move it into active delivery.');
        }

        var queue = deliveries.filter(function (delivery) {
            return !active || delivery.order_id !== active.order_id;
        });

        deliveriesList.innerHTML = '';
        if (!queue.length) {
            UI.renderEmpty(deliveriesList, 'No assigned queue', 'Assigned deliveries will appear here.');
            return;
        }

        deliveriesList.innerHTML = queue.map(function (delivery) {
            return renderDeliveryCard(delivery, !!active);
        }).join('');
    }

    async function loadPage() {
        try {
            var availabilityResponse = await API.get('staff/availability');
            var deliveriesResponse = await API.get('staff/deliveries');
            availabilityValue.innerHTML = UI.statusBadge(UI.payloadOf(availabilityResponse).availability || 'Unknown');
            renderDeliveries(UI.payloadOf(deliveriesResponse).deliveries || []);
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    function findActionContainer(button) {
        return button.closest('[data-order-id]');
    }

    document.body.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action]');
        if (!button) {
            return;
        }

        var card = findActionContainer(button);
        var orderId = Number(card.getAttribute('data-order-id'));

        setMessage('', '');
        UI.setButtonLoading(button, true, 'Working...');

        try {
            if (button.getAttribute('data-action') === 'start') {
                await API.post('staff/start', { order_id: orderId });
                setMessage('success', 'Delivery started successfully.');
            } else {
                await API.post('staff/complete', {
                    order_id: orderId,
                    empty_received: !!card.querySelector('[data-role="empty-received"]').checked
                });
                setMessage('success', 'Delivery completed successfully.');
            }

            await loadPage();
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(button, false);
        }
    });

    toggleBtn.addEventListener('click', async function () {
        setMessage('', '');
        UI.setButtonLoading(toggleBtn, true, 'Updating...');

        try {
            var response = await API.patch('staff/availability', {});
            availabilityValue.innerHTML = UI.statusBadge(UI.payloadOf(response).availability || 'Unknown');
            setMessage('success', 'Availability updated successfully.');
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        } finally {
            UI.setButtonLoading(toggleBtn, false);
        }
    });

    loadPage();
})();
