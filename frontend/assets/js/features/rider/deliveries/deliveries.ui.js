(function (global) {
    'use strict';

    function statusForTab(tab) {
        if (tab === 'delivered' || tab === 'cancelled') {
            return tab;
        }

        return 'active';
    }

    function renderTabButtons(currentTab) {
        Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (button) {
            button.classList.toggle('active', button.getAttribute('data-tab') === currentTab);
        });
    }

    function renderPagination(container, currentPage, hasNextPage) {
        var page = Number(currentPage || 1);

        if (!container) {
            return;
        }

        if (page <= 1 && !hasNextPage) {
            container.innerHTML = '';
            container.classList.add('d-none');
            return;
        }

        container.classList.remove('d-none');
        container.innerHTML = '' +
            '<nav aria-label="Deliveries pagination">' +
                '<ul class="pagination pagination-sm mb-0 justify-content-end">' +
                    '<li class="page-item' + (page <= 1 ? ' disabled' : '') + '">' +
                        '<button type="button" class="page-link" data-page-target="' + (page - 1) + '">Previous</button>' +
                    '</li>' +
                    '<li class="page-item active" aria-current="page">' +
                        '<span class="page-link">Page ' + page + '</span>' +
                    '</li>' +
                    '<li class="page-item' + (!hasNextPage ? ' disabled' : '') + '">' +
                        '<button type="button" class="page-link" data-page-target="' + (page + 1) + '">Next</button>' +
                    '</li>' +
                '</ul>' +
            '</nav>';
    }

    function renderLoading(panel) {
        if (panel) {
            panel.innerHTML = 'Loading...';
        }
    }

    function renderTabContent(panel, pagination, deliveries, currentTab, availability, page, hasNextPage) {
        if (!panel) {
            return;
        }

        if (!deliveries.length) {
            global.UI.renderEmpty(panel, 'No deliveries found', 'There are no deliveries in this tab for the current rider account.');
            renderPagination(pagination, 1, false);
            return;
        }

        panel.innerHTML = deliveries.map(function (delivery) {
            return global.RiderDeliveryUI.deliveryCard(delivery, {
                action: currentTab === 'active' ? 'complete' : '',
                actionLabel: 'Mark as Delivered',
                canComplete: currentTab === 'active',
                disabled: global.RiderShared.isOffline(availability)
            });
        }).join('');

        renderPagination(pagination, page, hasNextPage);
    }

    function renderModal(delivery, currentTab, availability, elements) {
        if (!delivery) {
            return;
        }

        elements.modalTitle.textContent = 'Order #' + delivery.order_id;
        elements.modalKicker.textContent = currentTab === 'active'
            ? 'Active Delivery'
            : (currentTab === 'delivered' ? 'Delivered Delivery' : 'Cancelled Delivery');
        elements.modalBody.innerHTML = global.RiderDeliveryUI.deliveryModalBody(delivery);

        if (currentTab === 'active') {
            elements.modalActionBtn.classList.remove('d-none');
            elements.modalActionBtn.textContent = 'Mark as Delivered';
            elements.modalActionBtn.disabled = global.RiderShared.isOffline(availability);
            elements.modalEmptyWrap.classList.remove('d-none');
            elements.modalEmptyCheckbox.checked = !!delivery.empty_received;
        } else {
            elements.modalActionBtn.classList.add('d-none');
            elements.modalActionBtn.disabled = false;
            elements.modalEmptyWrap.classList.add('d-none');
        }
    }

    global.RiderDeliveriesUI = {
        statusForTab: statusForTab,
        renderTabButtons: renderTabButtons,
        renderPagination: renderPagination,
        renderLoading: renderLoading,
        renderTabContent: renderTabContent,
        renderModal: renderModal
    };
})(window);
