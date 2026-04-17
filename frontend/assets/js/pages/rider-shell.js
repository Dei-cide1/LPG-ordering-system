(function (global) {
    'use strict';

    var AVAILABILITY_STORAGE_KEY = 'rider_availability';
    var riderInitPromise = null;
    var activeInitId = 0;

    function riderProfilePath() {
        return '/frontend/pages/staff/profile.html';
    }

    function riderDashboardPath() {
        return '/frontend/pages/staff/dashboard.html';
    }

    function riderDeliveriesPath() {
        return '/frontend/pages/staff/deliveries.html';
    }

    function availabilityLabel(value) {
        return value === 'Available' ? 'Online' : 'Offline';
    }

    function normalizeAvailability(value) {
        if (value === 'Available' || value === 'Unavailable') {
            return value;
        }

        return null;
    }

    function getStoredAvailability() {
        try {
            return normalizeAvailability(global.localStorage.getItem(AVAILABILITY_STORAGE_KEY));
        } catch (error) {
            return null;
        }
    }

    function setStoredAvailability(value) {
        var normalized = normalizeAvailability(value);

        if (!normalized) {
            return null;
        }

        try {
            global.localStorage.setItem(AVAILABILITY_STORAGE_KEY, normalized);
        } catch (error) {
            return normalized;
        }

        return normalized;
    }

    function hideNodes(nodes) {
        (Array.isArray(nodes) ? nodes : []).filter(Boolean).forEach(function (node) {
            node.classList.add('d-none');
        });
    }

    function showNodes(nodes) {
        (Array.isArray(nodes) ? nodes : []).filter(Boolean).forEach(function (node) {
            node.classList.remove('d-none');
        });
    }

    function setLoadingState(node, text) {
        if (!node) {
            return;
        }

        node.className = 'alert alert-info';
        node.textContent = text || 'Loading rider state...';
    }

    function clearLoadingState(node) {
        if (!node) {
            return;
        }

        node.className = 'alert d-none';
        node.innerHTML = '';
    }

    function logRequestFailure(name, error) {
        var status = error && (error.status || error.statusCode || null);
        var payload = error && (error.data || error.response || error.errors || error.message || null);

        console.error('Rider init request failed:', {
            request: name,
            status: status,
            payload: payload
        });
    }

    function staleInitError() {
        var error = new Error('Stale rider initialization ignored.');
        error.isStaleInit = true;
        return error;
    }

    function isActiveInit(initId) {
        return initId === activeInitId;
    }

    function renderRetryState(node, message, onRetry) {
        if (!node) {
            return;
        }

        node.className = 'alert alert-danger';
        node.innerHTML = '<div class="fw-semibold mb-2">' + UI.escapeHtml(message || 'Unable to load rider state.') + '</div>' +
            '<button type="button" class="btn btn-outline-danger btn-sm" data-rider-retry="1">Retry</button>';

        var retryButton = node.querySelector('[data-rider-retry="1"]');
        if (retryButton && typeof onRetry === 'function') {
            retryButton.addEventListener('click', function () {
                onRetry();
            });
        }
    }

    function isOffline(value) {
        return value !== 'Available';
    }

    function getStatusQuery(status) {
        if (!status) {
            return 'staff/deliveries';
        }

        return 'staff/deliveries?status=' + encodeURIComponent(status);
    }

    function buildNav(activeKey) {
        var links = [
            { key: 'home', href: riderDashboardPath(), primary: 'Home', secondary: 'Control Center' },
            { key: 'deliveries', href: riderDeliveriesPath(), primary: 'Deliveries', secondary: 'History' },
            { key: 'profile', href: riderProfilePath(), primary: 'Profile', secondary: 'Account' }
        ];

        return links.map(function (link) {
            var classes = 'customer-nav-link' + (link.key === activeKey ? ' active' : '');
            if (link.key === activeKey) {
                return '<span class="' + classes + '" aria-current="page">' +
                    '<span>' + UI.escapeHtml(link.primary) + '</span>' +
                    '<span>' + UI.escapeHtml(link.secondary) + '</span>' +
                '</span>';
            }

            return '<a href="' + link.href + '" class="' + classes + '">' +
                '<span>' + UI.escapeHtml(link.primary) + '</span>' +
                '<span>' + UI.escapeHtml(link.secondary) + '</span>' +
            '</a>';
        }).join('');
    }

    function syncShell(authUser, profile, availability) {
        var merged = Object.assign({}, authUser || {}, profile || {});
        var resolvedAvailability = normalizeAvailability(availability);
        var nameNode = document.getElementById('customerHeaderName');
        var heroNameNode = document.getElementById('riderHeroName');
        var availabilityNode = document.getElementById('riderAvailabilityLabel');
        var availabilityBadgeNode = document.getElementById('riderAvailabilityBadge');

        if (resolvedAvailability) {
            setStoredAvailability(resolvedAvailability);
        }

        if (nameNode) {
            nameNode.textContent = merged.name || 'Rider';
        }

        if (heroNameNode) {
            heroNameNode.textContent = merged.name || 'Rider';
        }

        if (availabilityNode && resolvedAvailability) {
            availabilityNode.textContent = availabilityLabel(resolvedAvailability);
        }

        if (availabilityBadgeNode && resolvedAvailability) {
            availabilityBadgeNode.innerHTML = UI.statusBadge(availabilityLabel(resolvedAvailability));
        }
    }

    async function resolveRiderContext(initId) {
        if (!riderInitPromise) {
            riderInitPromise = (async function () {
                var authUser = (global.Auth && typeof global.Auth.getUser === 'function' ? global.Auth.getUser() : null) || {};
                var availabilityResponse;
                var availability;

                try {
                    availabilityResponse = await global.API.get('staff/availability');
                } catch (error) {
                    logRequestFailure('staff/availability', error);
                    throw error;
                }

                availability = normalizeAvailability(UI.payloadOf(availabilityResponse).availability);
                if (!availability) {
                    logRequestFailure('staff/availability', {
                        message: 'Availability response did not contain a valid availability value.',
                        data: availabilityResponse
                    });
                    throw new Error('Unable to determine rider availability.');
                }

                if (!isActiveInit(initId)) {
                    throw staleInitError();
                }

                setStoredAvailability(availability);

                return {
                    authUser: authUser,
                    profile: null,
                    availability: availability
                };
            })().finally(function () {
                riderInitPromise = null;
            });
        }

        return riderInitPromise;
    }

    async function initializePage(options) {
        var config = options || {};
        var initId = activeInitId + 1;
        var loadingNode = config.loadingNode || null;
        var gatedNodes = Array.isArray(config.gatedNodes) ? config.gatedNodes : [];

        activeInitId = initId;
        applyNav(config.activeKey || 'home');
        hideNodes(gatedNodes);
        setLoadingState(loadingNode, config.loadingText || 'Loading rider state...');

        try {
            var context = await resolveRiderContext(initId);
            if (!isActiveInit(initId)) {
                throw staleInitError();
            }

            syncShell(context.authUser, context.profile, context.availability);
            showNodes(gatedNodes);
            clearLoadingState(loadingNode);
            if (typeof config.onReady === 'function') {
                config.onReady(context);
            }

            if (typeof config.onProfile === 'function') {
                global.API.get('profile').then(function (response) {
                    if (!isActiveInit(initId)) {
                        return;
                    }

                    var profile = UI.payloadOf(response) || {};
                    config.onProfile(profile, context);
                }).catch(function (error) {
                    if (!isActiveInit(initId)) {
                        return;
                    }

                    logRequestFailure('profile', error);
                });
            }

            return context;
        } catch (error) {
            if (error && error.isStaleInit) {
                return null;
            }

            if (!isActiveInit(initId)) {
                return null;
            }

            renderRetryState(
                loadingNode,
                'Failed to load rider availability. Please retry.',
                config.onRetry
            );
            throw error;
        }
    }

    function applyNav(activeKey) {
        var nav = document.getElementById('riderNav');
        if (nav) {
            nav.innerHTML = buildNav(activeKey);
        }
    }

    function summarizeItems(delivery) {
        if (Array.isArray(delivery.items) && delivery.items.length) {
            return delivery.items.map(function (item) {
                return String(item.quantity) + 'x ' + String(item.product_name || 'Item');
            }).join(', ');
        }

        return 'Item summary is not available from the current rider deliveries feed.';
    }

    function customerName(delivery) {
        return delivery.customer_name || 'Customer information not available';
    }

    function addressText(delivery) {
        if (delivery.full_address) {
            return String(delivery.full_address);
        }

        return 'Address details are not available from the current rider deliveries feed.';
    }

    function paymentStatusText(delivery) {
        if (delivery.payment_status) {
            return String(delivery.payment_status);
        }

        return 'Payment status not available';
    }

    function cancelReasonText(delivery) {
        if (delivery.cancel_reason) {
            return String(delivery.cancel_reason);
        }

        return 'Cancellation reason not available';
    }

    function groupDeliveries(deliveries) {
        var list = Array.isArray(deliveries) ? deliveries.slice() : [];
        var activeDeliveries = list.filter(function (delivery) {
            return delivery.order_status === 'Out for Delivery';
        });

        if (activeDeliveries.length > 1) {
            console.error('Data integrity issue: multiple active deliveries');
        }

        return {
            active: activeDeliveries[0] || null,
            activeDeliveries: activeDeliveries,
            assigned: list.filter(function (delivery) {
                return delivery.order_status === 'Assigned';
            }),
            delivered: list.filter(function (delivery) {
                return delivery.order_status === 'Delivered';
            }),
            cancelled: list.filter(function (delivery) {
                return delivery.order_status === 'Cancelled';
            })
        };
    }

    function deliveryCard(delivery, options) {
        var config = options || {};
        var canStart = !!config.canStart;
        var canComplete = !!config.canComplete;
        var actionLabel = config.actionLabel || '';
        var action = config.action || '';
        var actionClass = action === 'complete' ? 'btn-success' : 'btn-aj';
        var disabledAttr = config.disabled ? 'disabled' : '';

        return '' +
            '<article class="customer-panel mb-3" data-order-id="' + UI.escapeHtml(delivery.order_id) + '">' +
                '<div class="d-flex flex-column flex-lg-row justify-content-between gap-3">' +
                    '<div>' +
                        '<div class="customer-page-kicker mb-2">Order #' + UI.escapeHtml(delivery.order_id) + '</div>' +
                        '<h3 class="h5 mb-2">' + UI.escapeHtml(customerName(delivery)) + '</h3>' +
                        '<div class="mb-2">' + UI.statusBadge(delivery.order_status) + '</div>' +
                        '<div class="small customer-muted mb-1">Address: ' + UI.escapeHtml(addressText(delivery)) + '</div>' +
                        '<div class="small customer-muted mb-1">Time Slot: ' + UI.escapeHtml(delivery.time_slot || 'Not available') + '</div>' +
                        '<div class="small customer-muted mb-1">Items: ' + UI.escapeHtml(summarizeItems(delivery)) + '</div>' +
                        '<div class="small customer-muted">Assigned: ' + UI.dateTime(delivery.assigned_at) + '</div>' +
                    '</div>' +
                    '<div class="d-flex flex-column gap-2 align-items-lg-end justify-content-between">' +
                        '<div class="text-lg-end">' +
                            '<div class="fw-semibold">' + UI.money(delivery.total_amount) + '</div>' +
                            '<div class="small customer-muted">Created: ' + UI.dateTime(delivery.order_created_at) + '</div>' +
                        '</div>' +
                        '<div class="d-flex gap-2 flex-wrap justify-content-lg-end">' +
                            '<button type="button" class="btn btn-outline-secondary btn-sm" data-action="view">View</button>' +
                            (action ? '<button type="button" class="btn ' + actionClass + ' btn-sm" data-action="' + action + '" ' + disabledAttr + '>' + UI.escapeHtml(actionLabel) + '</button>' : '') +
                        '</div>' +
                    '</div>' +
                '</div>' +
                ((canStart || canComplete) ? '<div class="d-none" data-role="action-flags" data-can-start="' + (canStart ? '1' : '0') + '" data-can-complete="' + (canComplete ? '1' : '0') + '"></div>' : '') +
            '</article>';
    }

    function deliveryModalBody(delivery) {
        var itemsMarkup = Array.isArray(delivery.items) && delivery.items.length
            ? '<div class="d-flex flex-column gap-2">' + delivery.items.map(function (item) {
                return '<div class="customer-soft-box"><div class="fw-semibold">' + UI.escapeHtml(item.product_name || 'Item') + '</div><div class="small customer-muted">' + UI.escapeHtml(String(item.quantity)) + ' qty' + (Number(item.return_empty) === 1 ? ' | Empty return' : '') + '</div><div class="small customer-muted">' + UI.money(item.subtotal) + '</div></div>';
            }).join('') + '</div>'
            : '<div class="fw-semibold">No item details available</div>';

        return '' +
            '<div class="row g-3">' +
                '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Customer</div><div class="fw-semibold">' + UI.escapeHtml(customerName(delivery)) + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Address</div><div class="fw-semibold">' + UI.escapeHtml(addressText(delivery)) + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Time Slot</div><div class="fw-semibold">' + UI.escapeHtml(delivery.time_slot || 'Not available') + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Payment Status</div><div class="fw-semibold">' + UI.escapeHtml(paymentStatusText(delivery)) + '</div></div></div>' +
                '<div class="col-12"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Items</div>' + itemsMarkup + '</div></div>' +
                '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Assigned</div><div class="fw-semibold">' + UI.dateTime(delivery.assigned_at) + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Started</div><div class="fw-semibold">' + UI.dateTime(delivery.started_at) + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Delivered</div><div class="fw-semibold">' + UI.dateTime(delivery.delivered_at) + '</div></div></div>' +
                '<div class="col-12 col-md-6"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Status</div><div class="fw-semibold">' + UI.escapeHtml(delivery.order_status || 'Not available') + '</div></div></div>' +
                (delivery.order_status === 'Cancelled'
                    ? '<div class="col-12"><div class="customer-soft-box"><div class="customer-page-kicker mb-2">Cancellation</div><div class="fw-semibold">' + UI.escapeHtml(cancelReasonText(delivery)) + '</div></div></div>'
                    : '') +
            '</div>';
    }

    global.RiderUI = {
        riderProfilePath: riderProfilePath,
        riderDashboardPath: riderDashboardPath,
        riderDeliveriesPath: riderDeliveriesPath,
        availabilityLabel: availabilityLabel,
        getStoredAvailability: getStoredAvailability,
        setStoredAvailability: setStoredAvailability,
        initializePage: initializePage,
        isStaleInitError: function (error) {
            return !!(error && error.isStaleInit);
        },
        isOffline: isOffline,
        getStatusQuery: getStatusQuery,
        syncShell: syncShell,
        applyNav: applyNav,
        groupDeliveries: groupDeliveries,
        deliveryCard: deliveryCard,
        deliveryModalBody: deliveryModalBody
    };
})(window);
