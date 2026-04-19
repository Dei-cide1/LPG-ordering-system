(function (global) {
    'use strict';

    function applyAvailabilityState(availability, elements) {
        var offline = global.RiderShared.isOffline(availability);
        var operationsWrap = elements.operationsWrap;
        var offlineNotice = elements.offlineNotice;
        var toggleBtn = elements.toggleBtn;

        if (operationsWrap) {
            operationsWrap.classList.toggle('rider-section-disabled', offline);
        }

        if (offlineNotice) {
            offlineNotice.classList.toggle('d-none', !offline);
        }

        if (toggleBtn) {
            toggleBtn.textContent = offline ? 'Go Online' : 'Go Offline';
        }
    }

    function renderPanels(deliveries, availability, elements) {
        var grouped = global.RiderDeliveryUI.groupDeliveries(deliveries);
        var offline = global.RiderShared.isOffline(availability);
        var activeDeliveryPanel = elements.activeDeliveryPanel;
        var assignedQueuePanel = elements.assignedQueuePanel;

        if (grouped.activeDeliveries.length) {
            activeDeliveryPanel.innerHTML = grouped.activeDeliveries.map(function (delivery) {
                return global.RiderDeliveryUI.deliveryCard(delivery, {
                    action: 'complete',
                    actionLabel: 'Mark as Delivered',
                    canComplete: true,
                    disabled: offline
                });
            }).join('');
        } else {
            global.UI.renderEmpty(activeDeliveryPanel, 'No active deliveries', 'Your current Out for Delivery assignments will appear here.');
        }

        if (!grouped.assigned.length) {
            global.UI.renderEmpty(assignedQueuePanel, 'No assigned queue', 'Assigned deliveries will appear here when dispatch is available.');
            return;
        }

        assignedQueuePanel.innerHTML = grouped.assigned.map(function (delivery) {
            return global.RiderDeliveryUI.deliveryCard(delivery, {
                action: 'start',
                actionLabel: 'Start Delivery',
                canStart: true,
                disabled: offline
            });
        }).join('');
    }

    function renderLoading(elements) {
        if (elements.activeDeliveryPanel) {
            elements.activeDeliveryPanel.innerHTML = 'Loading...';
        }

        if (elements.assignedQueuePanel) {
            elements.assignedQueuePanel.innerHTML = 'Loading...';
        }
    }

    function renderModal(delivery, mode, availability, elements) {
        var offline = global.RiderShared.isOffline(availability);
        var disableStart = mode === 'start' && offline;
        var disableComplete = mode === 'complete' && offline;

        elements.modalTitle.textContent = 'Order #' + delivery.order_id;
        elements.modalKicker.textContent = mode === 'complete' ? 'Out for Delivery' : 'Assigned Delivery';
        elements.modalBody.innerHTML = global.RiderDeliveryUI.deliveryModalBody(delivery);

        if (mode === 'complete') {
            elements.modalActionBtn.classList.remove('d-none');
            elements.modalActionBtn.dataset.action = 'complete';
            elements.modalActionBtn.textContent = 'Mark as Delivered';
            elements.modalActionBtn.disabled = disableComplete;
            elements.modalEmptyWrap.classList.remove('d-none');
        } else if (mode === 'start') {
            elements.modalActionBtn.classList.remove('d-none');
            elements.modalActionBtn.dataset.action = 'start';
            elements.modalActionBtn.textContent = 'Start Delivery';
            elements.modalActionBtn.disabled = disableStart;
            elements.modalEmptyWrap.classList.add('d-none');
        } else {
            elements.modalActionBtn.classList.add('d-none');
            elements.modalActionBtn.dataset.action = '';
            elements.modalActionBtn.disabled = false;
            elements.modalEmptyWrap.classList.add('d-none');
        }

        elements.modalEmptyCheckbox.checked = !!delivery.empty_received;
    }

    global.RiderDashboardUI = {
        applyAvailabilityState: applyAvailabilityState,
        renderPanels: renderPanels,
        renderLoading: renderLoading,
        renderModal: renderModal
    };
})(window);
