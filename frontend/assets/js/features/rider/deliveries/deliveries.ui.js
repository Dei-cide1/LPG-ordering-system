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

    function summarizeDeliveries(deliveries) {
        var source = Array.isArray(deliveries) ? deliveries : [];

        return source.reduce(function (summary, delivery) {
            var status = String(delivery && delivery.order_status || '');
            if (status === 'Assigned') {
                summary.assigned += 1;
            } else if (status === 'Delivered') {
                summary.delivered += 1;
            } else if (status === 'Cancelled') {
                summary.cancelled += 1;
            }

            return summary;
        }, {
            delivered: 0,
            assigned: 0,
            cancelled: 0
        });
    }

    function renderSummary(summaryContainer, summary) {
        if (!summaryContainer) {
            return;
        }

        var data = summary || { delivered: 0, assigned: 0, cancelled: 0 };
        var cards = [
            { label: 'Delivered', value: data.delivered, tone: 'success' },
            { label: 'Assigned Orders', value: data.assigned, tone: 'primary' },
            { label: 'Cancelled', value: data.cancelled, tone: 'secondary' }
        ];

        summaryContainer.innerHTML = cards.map(function (card) {
            return '' +
                '<div class="col-12 col-md-4">' +
                    '<div class="border rounded-4 bg-white h-100 p-3">' +
                        '<div class="small text-uppercase text-secondary fw-semibold mb-2">' + global.UI.escapeHtml(card.label) + '</div>' +
                        '<div class="d-flex align-items-end justify-content-between gap-3">' +
                            '<div class="display-6 fw-bold mb-0">' + Number(card.value || 0) + '</div>' +
                            '<span class="badge text-bg-' + card.tone + '">' + global.UI.escapeHtml(card.label) + '</span>' +
                        '</div>' +
                    '</div>' +
                '</div>';
        }).join('');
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
            var isAssigned = delivery.order_status === 'Assigned';
            var action = currentTab === 'active'
                ? (isAssigned ? 'start' : 'complete')
                : '';
            var actionLabel = isAssigned ? 'Start Delivery' : 'Mark as Delivered';

            return global.RiderDeliveryUI.deliveryCard(delivery, {
                action: action,
                actionLabel: actionLabel,
                canStart: currentTab === 'active' && isAssigned,
                canComplete: currentTab === 'active' && !isAssigned,
                disabled: global.RiderShared.isOffline(availability)
            });
        }).join('');

        renderPagination(pagination, page, hasNextPage);
    }

    function renderModal(delivery, currentTab, availability, elements) {
        if (!delivery) {
            return;
        }

        var isAssigned = delivery.order_status === 'Assigned';
        var canAct = currentTab === 'active';

        elements.modalTitle.textContent = 'Order #' + delivery.order_id;
        elements.modalKicker.textContent = currentTab === 'active'
            ? (isAssigned ? 'Assigned Delivery' : 'Out for Delivery')
            : (currentTab === 'delivered' ? 'Delivered Delivery' : 'Cancelled Delivery');
        elements.modalBody.innerHTML = global.RiderDeliveryUI.deliveryModalBody(delivery);

        if (canAct) {
            elements.modalActionBtn.classList.remove('d-none');
            elements.modalActionBtn.dataset.action = isAssigned ? 'start' : 'complete';
            elements.modalActionBtn.textContent = isAssigned ? 'Start Delivery' : 'Mark as Delivered';
            elements.modalActionBtn.disabled = global.RiderShared.isOffline(availability);
            elements.modalEmptyWrap.classList.toggle('d-none', isAssigned);
            elements.modalEmptyCheckbox.checked = !!delivery.empty_received;
        } else {
            elements.modalActionBtn.classList.add('d-none');
            elements.modalActionBtn.dataset.action = '';
            elements.modalActionBtn.disabled = false;
            elements.modalEmptyWrap.classList.add('d-none');
        }
    }

    global.RiderDeliveriesUI = {
        statusForTab: statusForTab,
        summarizeDeliveries: summarizeDeliveries,
        renderSummary: renderSummary,
        renderTabButtons: renderTabButtons,
        renderPagination: renderPagination,
        renderLoading: renderLoading,
        renderTabContent: renderTabContent,
        renderModal: renderModal
    };
})(window);
