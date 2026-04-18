(function (global) {
    'use strict';

    var AVAILABILITY_STORAGE_KEY = 'rider_availability';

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

    function isOffline(value) {
        return value !== 'Available';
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

    function applyNav(activeKey) {
        var nav = document.getElementById('riderNav');
        if (nav) {
            nav.innerHTML = buildNav(activeKey);
        }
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
            availabilityBadgeNode.innerHTML = AppUI.statusBadge(availabilityLabel(resolvedAvailability));
        }
    }

    global.RiderShared = {
        riderProfilePath: riderProfilePath,
        riderDashboardPath: riderDashboardPath,
        riderDeliveriesPath: riderDeliveriesPath,
        availabilityLabel: availabilityLabel,
        getStoredAvailability: getStoredAvailability,
        setStoredAvailability: setStoredAvailability,
        isOffline: isOffline,
        syncShell: syncShell,
        applyNav: applyNav
    };
})(window);
