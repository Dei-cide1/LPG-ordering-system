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

        if (grouped.active) {
            activeDeliveryPanel.innerHTML = global.RiderDeliveryUI.deliveryCard(grouped.active, {
                action: 'complete',
                actionLabel: 'Mark as Delivered',
                canComplete: true,
                disabled: offline
            });
        } else {
            global.UI.renderEmpty(activeDeliveryPanel, 'No active delivery', 'Your current Out for Delivery assignment will appear here.');
        }

        if (!grouped.assigned.length) {
            global.UI.renderEmpty(assignedQueuePanel, 'No assigned queue', 'Assigned deliveries will appear here when dispatch is available.');
            return;
        }

        assignedQueuePanel.innerHTML = grouped.assigned.map(function (delivery) {
            return global.RiderDeliveryUI.deliveryCard(delivery, {
                action: 'start',
                actionLabel: 'Start Delivery',
                canStart: !grouped.active,
                disabled: offline || !!grouped.active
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

    function renderModal(delivery, mode, deliveries, availability, elements) {
        var grouped = global.RiderDeliveryUI.groupDeliveries(deliveries);
        var offline = global.RiderShared.isOffline(availability);
        var disableStart = mode === 'start' && (!!grouped.active || offline);
        var disableComplete = mode === 'complete' && offline;

        elements.modalTitle.textContent = 'Order #' + delivery.order_id;
        elements.modalKicker.textContent = mode === 'complete' ? 'Active Delivery' : 'Assigned Order';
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
