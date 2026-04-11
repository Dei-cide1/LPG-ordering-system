(function () {
    'use strict';

    Auth.requireAuth(['staff']);

    var pageMessage = document.getElementById('pageMessage');
    var availabilityValue = document.getElementById('availabilityValue');
    var deliveriesList = document.getElementById('deliveriesList');
    var toggleBtn = document.getElementById('toggleAvailabilityBtn');

    if (!deliveriesList) {
        return;
    }

    UI.bindLogout('logoutBtn');

    function setMessage(type, text) {
        UI.setAlert(pageMessage, type, text);
    }

    function renderDeliveries(deliveries) {
        deliveriesList.innerHTML = '';

        if (!deliveries.length) {
            UI.renderEmpty(deliveriesList, 'No assigned deliveries', 'Assigned and active deliveries will appear here.');
            return;
        }

        deliveries.forEach(function (delivery) {
            var canStart = delivery.order_status === 'Assigned';
            var canComplete = delivery.order_status === 'Out for Delivery';
            var card = document.createElement('article');
            card.className = 'border rounded-3 p-3 mb-3';
            card.setAttribute('data-order-id', delivery.order_id);
            card.innerHTML =
                '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
                    '<div>' +
                        '<h2 class="h5 mb-1">Order #' + delivery.order_id + '</h2>' +
                        '<div class="text-secondary small mb-2">Assigned: ' + UI.dateTime(delivery.assigned_at) + '</div>' +
                        '<div class="mb-2"><span class="badge text-bg-light border">' + delivery.order_status + '</span></div>' +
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
                '</div>';
            deliveriesList.appendChild(card);
        });
    }

    async function loadPage() {
        try {
            var availabilityResponse = await API.get('staff/availability');
            var deliveriesResponse = await API.get('staff/deliveries');
            availabilityValue.textContent = UI.payloadOf(availabilityResponse).availability || 'Unknown';
            renderDeliveries(UI.payloadOf(deliveriesResponse).deliveries || []);
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    }

    deliveriesList.addEventListener('click', async function (event) {
        var button = event.target.closest('button[data-action]');
        if (!button) {
            return;
        }

        var card = button.closest('[data-order-id]');
        var orderId = Number(card.getAttribute('data-order-id'));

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
        }
    });

    toggleBtn.addEventListener('click', async function () {
        try {
            var response = await API.patch('staff/availability', {});
            availabilityValue.textContent = UI.payloadOf(response).availability || 'Unknown';
            setMessage('success', 'Availability updated successfully.');
        } catch (error) {
            setMessage('danger', UI.getErrorMessage(error));
        }
    });

    loadPage();
})();
