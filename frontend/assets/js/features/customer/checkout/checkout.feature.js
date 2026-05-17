(function (global) {
    'use strict';

    var CHECKOUT_SELECTION_KEY = 'customer_checkout_selection';

    function listAddresses(options) {
        return global.API.get('addresses', options).then(function (response) {
            return global.UI.payloadOf(response).addresses || [];
        });
    }

    function listServiceAreas(options) {
        return global.API.get('service-areas', options).then(function (response) {
            return global.UI.payloadOf(response).service_areas || [];
        });
    }

    function getRewardCatalog(options) {
        return global.API.get('customer/rewards/catalog', options).then(function (response) {
            return global.UI.payloadOf(response) || { products: [], available_redemptions: 0 };
        });
    }

    function getCustomerSettings(options) {
        return global.API.get('customer/settings', options).then(function (response) {
            return global.UI.payloadOf(response).settings || {};
        });
    }

    function createAddress(payload, options) {
        return global.API.post('addresses', payload, options).then(function (response) {
            return global.UI.payloadOf(response).address || {};
        });
    }

    function updateAddress(addressId, payload, options) {
        return global.API.put('addresses/' + addressId, payload, options).then(function (response) {
            return global.UI.payloadOf(response).address || {};
        });
    }

    function setDefaultAddress(addressId, options) {
        return global.API.patch('addresses/' + addressId + '/default', {}, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function deleteAddress(addressId, options) {
        return global.API.del('addresses/' + addressId, {}, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function getCartSummary(options) {
        return global.API.get('cart', options).then(function (response) {
            return global.UI.payloadOf(response) || {};
        });
    }

    function updateCartItem(payload, options) {
        return global.API.put('cart', payload, options).then(function (response) {
            return global.UI.payloadOf(response) || { items: [], total: 0 };
        });
    }

    function listProducts(options) {
        return global.API.get('products', options).then(function (response) {
            var payload = global.UI.payloadOf(response);
            return Array.isArray(payload.products) ? payload.products : [];
        });
    }

    function checkout(payload, options) {
        return global.API.post('orders/checkout', payload, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function buyNow(payload, options) {
        return global.API.post('orders/buy-now', payload, options).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function readSelection() {
        try {
            var raw = global.sessionStorage.getItem(CHECKOUT_SELECTION_KEY);
            if (!raw) {
                return null;
            }

            return JSON.parse(raw).map(function (value) {
                return Number(value || 0);
            }).filter(function (value) {
                return value > 0;
            });
        } catch (error) {
            return null;
        }
    }

    function writeSelection(cartItemIds) {
        try {
            global.sessionStorage.setItem(CHECKOUT_SELECTION_KEY, JSON.stringify(cartItemIds));
        } catch (error) {
            // Ignore storage failures.
        }
    }

    function clearSelection() {
        writeSelection([]);
    }

    function buildAvailableRewardItems(catalog) {
        var products = Array.isArray(catalog && catalog.products) ? catalog.products : [];
        var availableItems = [];

        products.forEach(function (product) {
            var productId = Number(product.id || 0);
            var availableQuantity = Number(product.available_quantity || 0);
            if (productId <= 0 || availableQuantity <= 0) {
                return;
            }

            availableItems.push({
                product_id: productId,
                quantity: availableQuantity,
                name: product.name || 'Reward item',
                size: product.size || 'Reward item'
            });
        });

        return availableItems;
    }

    function renderSummary(container, cart, selectedCartItemIds, buyNowState, buyNowProduct, rewardCatalog, rewardSelectionEnabled, purchaseType, settings) {
        if (!container) {
            return;
        }

        var rewardItems = rewardSelectionEnabled
            ? buildAvailableRewardItems(rewardCatalog)
            : [];
        var configuredDeliveryFee = Number(settings && settings.delivery_fee || 0);
        var typeLabel = purchaseType === 'EXCHANGE'
            ? 'With Empty Tank / Exchange'
            : 'Without Empty Tank / Purchase';

        if (buyNowState && buyNowState.productId > 0 && buyNowState.quantity > 0) {
            var buyNowUnitPrice = purchaseType === 'EXCHANGE'
                ? Number(buyNowProduct && buyNowProduct.price_with_return || 0)
                : Number(buyNowProduct && buyNowProduct.price_without_return || 0);
            var buyNowSubtotal = buyNowUnitPrice * Number(buyNowState.quantity || 0);
            var buyNowDeliveryFee = configuredDeliveryFee;
            var buyNowTotal = buyNowSubtotal + buyNowDeliveryFee;

            container.innerHTML =
                '<div class="d-grid gap-3">' +
                '<div class="border rounded-4 p-3 bg-white">' +
                '<div class="small text-secondary mb-2">Buy Now Item</div>' +
                '<div class="fw-semibold mb-1">' + global.UI.escapeHtml(buyNowProduct && buyNowProduct.name || ('Product #' + buyNowState.productId)) + '</div>' +
                '<div class="small text-secondary mb-1">' + global.UI.escapeHtml(buyNowProduct && buyNowProduct.size || 'Standard size') + '</div>' +
                '<div class="small text-secondary mb-1">Quantity: ' + buyNowState.quantity + '</div>' +
                '<div class="small text-secondary">Purchase type: ' + global.UI.escapeHtml(typeLabel) + '</div>' +
                '<button type="button" class="btn btn-outline-secondary btn-sm mt-3" data-action="edit-checkout-item" data-source="buy-now" data-product-id="' + buyNowState.productId + '">Edit Item</button>' +
                '</div>' +
                renderRewardSummarySection(rewardItems) +
                '<div class="border-top pt-3">' +
                '<div class="d-flex justify-content-between small text-secondary mb-2">' +
                '<span>Subtotal</span>' +
                '<span>' + global.UI.money(buyNowSubtotal) + '</span>' +
                '</div>' +
                '<div class="d-flex justify-content-between small text-secondary mb-2">' +
                '<span>Delivery fee</span>' +
                '<span>' + global.UI.money(buyNowDeliveryFee) + '</span>' +
                '</div>' +
                '<div class="d-flex justify-content-between align-items-center">' +
                '<div class="small text-secondary">Total Amount</div>' +
                '<div class="fs-5 fw-bold">' + global.UI.money(buyNowTotal) + '</div>' +
                '</div>' +
                '</div>' +
                '</div>';
            return;
        }

        var paidItems = (cart && Array.isArray(cart.items) ? cart.items : []).filter(function (item) {
            return selectedCartItemIds.indexOf(Number(item.id || 0)) !== -1;
        });

        if (!paidItems.length) {
            container.innerHTML =
                '<div class="border rounded-4 p-4 bg-white text-center">' +
                '<h2 class="h5 mb-2">No items selected</h2>' +
                '<p class="text-secondary mb-3">Go back to cart and choose which items you want to check out.</p>' +
                '<a href="/pages/customer/cart.html" class="btn btn-outline-secondary btn-sm">Back to Cart</a>' +
                '</div>';
            return;
        }

        var total = paidItems.reduce(function (sum, item) {
            return sum + Number(item.subtotal || 0);
        }, 0);
        var deliveryFee = configuredDeliveryFee;
        var grandTotal = total + deliveryFee;

        container.innerHTML =
            '<div class="d-grid gap-3">' +
            paidItems.map(function (item) {
                return '' +
                    '<div class="border rounded-4 p-3 bg-white" data-checkout-cart-item-id="' + Number(item.id || 0) + '">' +
                    '<div class="d-flex justify-content-between gap-3">' +
                    '<div>' +
                    '<div class="fw-semibold">' + global.UI.escapeHtml(item.product_name) + '</div>' +
                    '<div class="small text-secondary">' + global.UI.escapeHtml(item.size || 'Standard') + '</div>' +
                    '<div class="small text-secondary mt-2">Quantity: ' + Number(item.quantity || 0) + '</div>' +
                    '<div class="small text-secondary">Purchase type: ' + global.UI.escapeHtml(item.purchase_type === 'EXCHANGE' ? 'Exchange' : 'Purchase') + '</div>' +
                    '<button type="button" class="btn btn-outline-secondary btn-sm mt-3" data-action="edit-checkout-item" data-source="cart" data-cart-item-id="' + Number(item.id || 0) + '">Edit Item</button>' +
                    '</div>' +
                    '<div class="text-end">' +
                    '<div class="small text-secondary">Subtotal</div>' +
                    '<div class="fw-semibold">' + global.UI.money(item.subtotal) + '</div>' +
                    '</div>' +
                    '</div>' +
                    '</div>';
            }).join('') +
            renderRewardSummarySection(rewardItems) +
            '<div class="border-top pt-3">' +
            '<div class="d-flex justify-content-between small text-secondary mb-2">' +
            '<span>Subtotal</span>' +
            '<span>' + global.UI.money(total) + '</span>' +
            '</div>' +
            '<div class="d-flex justify-content-between small text-secondary mb-2">' +
            '<span>Delivery fee</span>' +
            '<span>' + global.UI.money(deliveryFee) + '</span>' +
            '</div>' +
            '<div class="d-flex justify-content-between align-items-center">' +
            '<div>' +
            '<div class="small text-secondary">Total Amount</div>' +
            '<div class="small text-secondary">Reward items are attached at PHP 0.00 only when you opt in.</div>' +
            '</div>' +
            '<div class="fs-5 fw-bold">' + global.UI.money(grandTotal) + '</div>' +
            '</div>' +
            '</div>' +
            '</div>';
    }

    function renderRewardSummarySection(rewardItems) {
        if (!rewardItems.length) {
            return '';
        }

        return '' +
            '<div class="border rounded-4 p-3 bg-white">' +
            '<div class="small text-secondary mb-2">Reward Items</div>' +
            rewardItems.map(function (item) {
                return '' +
                    '<div class="d-flex justify-content-between gap-3 mb-2">' +
                    '<div>' +
                    '<div class="fw-semibold">' + global.UI.escapeHtml(item.name) + '</div>' +
                    '<div class="small text-secondary">' + global.UI.escapeHtml(item.size) + '</div>' +
                    '</div>' +
                    '<div class="text-end">' +
                    '<div class="small text-secondary">Qty ' + Number(item.quantity) + '</div>' +
                    '<div class="fw-semibold">PHP 0.00</div>' +
                    '</div>' +
                    '</div>';
            }).join('') +
            '</div>';
    }

    function renderSelectedAddress(container, address) {
        if (!container) {
            return;
        }

        if (!address) {
            container.innerHTML =
                '<div>' +
                '<div class="fw-semibold">No delivery address selected</div>' +
                '<div class="small text-secondary">Choose a saved address before placing checkout.</div>' +
                '</div>';
            return;
        }

        container.innerHTML =
            '<div>' +
            '<div class="fw-semibold d-flex align-items-center gap-2">' +
            '<span>' + global.UI.escapeHtml(address.label || 'Saved Address') + '</span>' +
            (Number(address.is_default) === 1 ? '<span class="badge text-bg-success">Default</span>' : '') +
            '</div>' +
            '<div class="text-secondary mt-1">' + global.UI.escapeHtml(address.recipient_name || '') + ' &bull; ' + global.UI.escapeHtml(address.contact_number || '') + '</div>' +
            '<div class="text-secondary mt-1">' + global.UI.escapeHtml(address.house_street || '') + '</div>' +
            '<div class="small text-secondary">' + global.UI.escapeHtml(address.city || '') + '</div>' +
            '</div>';
    }

    function renderCityOptions(citySelect, areas) {
        if (!citySelect) {
            return;
        }

        var cities = [];
        (Array.isArray(areas) ? areas : []).forEach(function (area) {
            if (cities.indexOf(area.city) === -1) {
                cities.push(area.city);
            }
        });
        cities.sort();

        citySelect.innerHTML = '<option value="">Select city</option>';
        cities.forEach(function (city) {
            var option = global.document.createElement('option');
            option.value = city;
            option.textContent = city;
            citySelect.appendChild(option);
        });
    }

    function renderBarangayOptions(barangaySelect, city, areas) {
        if (!barangaySelect) {
            return;
        }

        barangaySelect.innerHTML = '<option value="">Select barangay</option>';
        if (!city) {
            barangaySelect.disabled = true;
            return;
        }

        barangaySelect.disabled = false;
        var filtered = (Array.isArray(areas) ? areas : []).filter(function (area) {
            return area.city === city;
        });

        filtered.forEach(function (area) {
            var option = global.document.createElement('option');
            option.value = area.id;
            option.textContent = area.barangay_name;
            barangaySelect.appendChild(option);
        });
    }

    function renderRewardCatalog(container, summaryNode, catalog, enabled) {
        if (summaryNode) {
            var totalAvailable = Number(catalog && catalog.available_redemptions || 0);
            summaryNode.textContent = totalAvailable > 0
                ? totalAvailable + ' reward item' + (totalAvailable === 1 ? '' : 's') + ' available. Turn on redemption to attach all available rewards to this order.'
                : 'No reward balance is available for this checkout yet.';
        }

        if (!container) {
            return;
        }

        var products = Array.isArray(catalog && catalog.products) ? catalog.products : [];
        if (!products.length) {
            container.innerHTML =
                '<div class="border rounded-4 p-3 bg-white">' +
                '<div class="small text-secondary">No reward items are configured right now.</div>' +
                '</div>';
            return;
        }

        var visibleProducts = products.filter(function (product) {
            return Number(product.available_quantity || 0) > 0;
        });

        if (!visibleProducts.length) {
            container.innerHTML =
                '<div class="border rounded-4 p-3 bg-white">' +
                '<div class="small text-secondary">You do not have reward items available right now.</div>' +
                '</div>';
            return;
        }

        container.innerHTML = visibleProducts.map(function (product) {
            var availableQuantity = Number(product.available_quantity || 0);
            return '' +
                '<div class="border rounded-4 p-3 bg-white">' +
                '<div class="d-flex justify-content-between align-items-start gap-3">' +
                '<div>' +
                '<div class="fw-semibold">' + global.UI.escapeHtml(product.name || 'Reward item') + '</div>' +
                '<div class="small text-secondary">' + global.UI.escapeHtml(product.size || 'Reward item') + '</div>' +
                '<div class="small text-secondary mt-2">Checkout attaches this at PHP 0.00 only when you opt in.</div>' +
                '</div>' +
                '<div class="text-end">' +
                '<div class="small text-secondary">Available</div>' +
                '<div class="fw-semibold">' + availableQuantity + '</div>' +
                '</div>' +
                '</div>' +
                (enabled ? '<div class="small text-success mt-2">Will be attached to this order.</div>' : '') +
                '</div>';
        }).join('');
    }

    function fillAddressForm(formFields, address, areas) {
        formFields.id.value = address ? String(address.id || '') : '';
        formFields.label.value = address ? (address.label || '') : '';
        formFields.name.value = address ? (address.recipient_name || '') : '';
        formFields.phone.value = address ? (address.contact_number || '') : '';
        formFields.street.value = address ? (address.house_street || '') : '';

        formFields.city.value = address ? (address.city || '') : '';
        renderBarangayOptions(formFields.area, formFields.city.value, areas);
        formFields.area.value = address ? String(address.barangay_id || '') : '';

        formFields.isDefault.checked = !!(address && Number(address.is_default) === 1);
    }

    function renderAddressSelectionList(container, addresses, selectedAddressId) {
        if (!container) {
            return;
        }

        if (!addresses.length) {
            container.innerHTML =
                '<div class="border rounded-4 bg-light p-4 text-center">' +
                '<h2 class="h5 mb-2">No saved addresses</h2>' +
                '<p class="text-secondary mb-0">Add a delivery address to continue with checkout.</p>' +
                '</div>';
            return;
        }

        container.innerHTML = addresses.map(function (address) {
            var isSelected = Number(address.id) === Number(selectedAddressId || 0);
            return '' +
                '<article class="border rounded-4 p-3' + (isSelected ? ' border-success bg-light' : '') + '" data-address-id="' + Number(address.id) + '">' +
                '<div class="d-flex justify-content-between align-items-center gap-3">' +
                '<div>' +
                '<div class="d-flex align-items-center gap-2 mb-1">' +
                '<h3 class="h6 mb-0">' + global.UI.escapeHtml(address.label || 'Saved Address') + '</h3>' +
                (Number(address.is_default) === 1 ? '<span class="badge text-bg-success">Default</span>' : '') +
                (isSelected ? '<span class="badge text-bg-dark">Selected</span>' : '') +
                '</div>' +
                '<div class="text-secondary small mt-1">' + global.UI.escapeHtml(address.recipient_name || '') + ' &bull; ' + global.UI.escapeHtml(address.contact_number || '') + '</div>' +
                '<div class="text-secondary small mt-1">' + global.UI.escapeHtml(address.house_street || '') + '</div>' +
                '<div class="small text-secondary">' + global.UI.escapeHtml(address.city || '') + '</div>' +
                '</div>' +
                '<button type="button" class="btn btn-outline-secondary btn-sm flex-shrink-0" data-action="edit">Edit</button>' +
                '</div>' +
                '</article>';
        }).join('');
    }

    async function bootCheckoutPage() {
        if (!await global.Auth.requireAuth(['customer'])) {
            return;
        }

        var params = new URLSearchParams(global.location.search);
        var pageMessage = document.getElementById('pageMessage');
        var selectedAddressCard = document.getElementById('selectedAddressCard');
        var editAddressBtn = document.getElementById('editAddressBtn');
        var addressSelectionModal = document.getElementById('addressSelectionModal');
        var clearSelectedAddressBtn = document.getElementById('clearSelectedAddressBtn');
        var openAddAddressBtn = document.getElementById('openAddAddressBtn');
        var addressEditModal = document.getElementById('addressEditModal');
        var addressEditModalTitle = document.getElementById('addressEditModalTitle');
        var addressEditModalSubtitle = document.getElementById('addressEditModalSubtitle');
        var addressSelectionList = document.getElementById('addressSelectionList');
        var addressModalMessage = document.getElementById('addressModalMessage');
        var addressEditMessage = document.getElementById('addressEditMessage');
        var addressEditForm = document.getElementById('addressEditForm');
        var saveAddressEditBtn = document.getElementById('saveAddressEditBtn');
        var useThisAddressBtn = document.getElementById('useThisAddressBtn');
        var setDefaultAddressBtn = document.getElementById('setDefaultAddressBtn');
        var deleteAddressBtn = document.getElementById('deleteAddressBtn');
        var itemEditModal = document.getElementById('checkoutItemEditModal');
        var itemEditTitle = document.getElementById('checkoutItemEditTitle');
        var itemEditMessage = document.getElementById('checkoutItemEditMessage');
        var itemEditForm = document.getElementById('checkoutItemEditForm');
        var saveItemEditBtn = document.getElementById('saveCheckoutItemEditBtn');
        var summary = document.getElementById('checkoutSummary');
        var deliveryDateInput = document.getElementById('deliveryDateInput');
        var timeSlotSelect = document.getElementById('timeSlotSelect');
        var submitBtn = document.getElementById('submitBtn');
        var redeemRewardsToggle = document.getElementById('redeemRewardsToggle');
        var rewardCheckoutMessage = document.getElementById('rewardCheckoutMessage');
        var rewardCatalogSummary = document.getElementById('rewardCatalogSummary');
        var rewardCatalogList = document.getElementById('rewardCatalogList');
        var checkoutSuccessModal = document.getElementById('checkoutSuccessModal');
        var checkoutSuccessOrderText = document.getElementById('checkoutSuccessOrderText');
        var returnToProductsBtn = document.getElementById('returnToProductsBtn');
        var pageRequestController = new AbortController();
        var guard = global.UI.createAsyncGuard();
        var initialAddressId = Number(params.get('address_id') || 0);
        var buyNowState = {
            productId: Number(params.get('product_id') || 0),
            quantity: Number(params.get('quantity') || 0),
            purchaseType: normalizePurchaseType(params.get('purchase_type') || 'EXCHANGE')
        };
        var state = {
            status: 'init',
            error: null,
            addresses: [],
            serviceAreas: [],
            cart: { items: [], total: 0 },
            settings: { delivery_fee: 0 },
            buyNowProduct: null,
            rewardCatalog: { products: [], available_redemptions: 0 },
            redeemRewards: false,
            purchaseType: buyNowState.purchaseType,
            selectedCartItemIds: [],
            selectedAddressId: initialAddressId > 0 ? initialAddressId : null,
            didExplicitlyClearAddress: false,
            reopenAddressSelectionOnEditClose: false,
            addressEditMode: 'edit',
            currentEditAddressId: null,
            completedOrderId: null,
            successModalVisible: false
        };
        var editFields = {
            id: document.getElementById('addressEditId'),
            label: document.getElementById('addressEditLabel'),
            name: document.getElementById('addressEditName'),
            phone: document.getElementById('addressEditPhone'),
            street: document.getElementById('addressEditStreet'),
            area: document.getElementById('addressEditBarangayId'),
            city: document.getElementById('addressEditCity'),
            isDefault: document.getElementById('addressEditDefault')
        };
        var itemEditFields = {
            cartItemId: document.getElementById('checkoutItemEditProductId'),
            source: document.getElementById('checkoutItemEditSource'),
            quantity: document.getElementById('checkoutItemEditQuantity'),
            purchaseTypeInputs: document.querySelectorAll('input[name="checkoutItemEditPurchaseType"]')
        };

        if (!selectedAddressCard || !editAddressBtn || !summary || !deliveryDateInput || !timeSlotSelect || !submitBtn || !addressSelectionModal || !addressEditModal || !itemEditModal || !itemEditForm || !checkoutSuccessModal || !checkoutSuccessOrderText || !returnToProductsBtn || !redeemRewardsToggle || !rewardCatalogList) {
            return;
        }

        global.UI.bindLogout('logoutBtn');
        global.CustomerShellUI.bindHeaderName();

        function todayDateValue() {
            var now = new Date();
            var year = String(now.getFullYear());
            var month = String(now.getMonth() + 1).padStart(2, '0');
            var day = String(now.getDate()).padStart(2, '0');
            return year + '-' + month + '-' + day;
        }

        function initializeScheduleControls() {
            var today = todayDateValue();
            deliveryDateInput.min = today;
            if (!deliveryDateInput.value) {
                deliveryDateInput.value = today;
            }
        }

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

        function setAddressModalMessage(type, text) {
            global.UI.setAlert(addressModalMessage, type, text);
        }

        function setAddressEditMessage(type, text) {
            global.UI.setAlert(addressEditMessage, type, text);
        }

        function setRewardMessage(type, text) {
            global.UI.setAlert(rewardCheckoutMessage, type, text);
        }

        function setItemEditMessage(type, text) {
            global.UI.setAlert(itemEditMessage, type, text);
        }

        function normalizePurchaseType(value) {
            var normalized = String(value || '').toUpperCase();
            return normalized === 'PURCHASE' ? 'PURCHASE' : 'EXCHANGE';
        }

        function getItemEditPurchaseType() {
            var selected = Array.prototype.find.call(itemEditFields.purchaseTypeInputs, function (input) {
                return input.checked;
            });

            return normalizePurchaseType(selected ? selected.value : 'EXCHANGE');
        }

        function syncItemEditPurchaseType(value) {
            var normalized = normalizePurchaseType(value);
            Array.prototype.forEach.call(itemEditFields.purchaseTypeInputs, function (input) {
                input.checked = normalizePurchaseType(input.value) === normalized;
            });
            
            var exchangeReminder = document.getElementById('exchangeReminder');
            if (exchangeReminder) {
                exchangeReminder.classList.toggle('d-none', normalized !== 'EXCHANGE');
            }
        }

        function findSelectedCartItem(cartItemId) {
            var items = state.cart && Array.isArray(state.cart.items) ? state.cart.items : [];
            return items.find(function (item) {
                return Number(item.id || 0) === Number(cartItemId);
            }) || null;
        }

        function openItemEditModal(source, cartItemId) {
            var quantity = 1;
            var maxQuantity = 1;
            var purchaseType = state.purchaseType;
            var title = 'Edit Item';

            if (source === 'buy-now') {
                quantity = Number(buyNowState.quantity || 1);
                maxQuantity = Number(state.buyNowProduct && state.buyNowProduct.stock_quantity || 1);
                purchaseType = state.purchaseType;
                title = buyNowProductName();
            } else {
                var item = findSelectedCartItem(cartItemId);
                if (!item) {
                    setMessage('danger', 'Unable to find that checkout item.');
                    return;
                }

                quantity = Number(item.quantity || 1);
                maxQuantity = Number(item.stock_quantity || 1);
                purchaseType = item.purchase_type || 'EXCHANGE';
                title = item.product_name || 'Checkout item';
            }

            itemEditTitle.textContent = title;
            itemEditFields.cartItemId.value = String(cartItemId || 0);
            itemEditFields.source.value = source;
            itemEditFields.quantity.value = String(Math.max(1, quantity));
            itemEditFields.quantity.max = String(maxQuantity);
            syncItemEditPurchaseType(purchaseType);
            setItemEditMessage('', '');
            global.CoreModal.show(itemEditModal);
        }

        function buyNowProductName() {
            return state.buyNowProduct && state.buyNowProduct.name
                ? state.buyNowProduct.name
                : 'Buy Now Item';
        }

        function getSelectedAddress() {
            if (state.selectedAddressId == null) {
                return null;
            }

            return state.addresses.find(function (address) {
                return Number(address.id) === Number(state.selectedAddressId);
            }) || null;
        }

        function resolveSelectedAddress() {
            var selectedAddress = getSelectedAddress();
            if (selectedAddress) {
                renderSelectedAddress(selectedAddressCard, selectedAddress);
                return;
            }

            if (state.didExplicitlyClearAddress) {
                state.selectedAddressId = null;
                renderSelectedAddress(selectedAddressCard, null);
                return;
            }

            var defaultAddress = state.addresses.find(function (address) {
                return Number(address.is_default) === 1;
            }) || null;

            state.selectedAddressId = defaultAddress ? Number(defaultAddress.id) : null;
            renderSelectedAddress(selectedAddressCard, defaultAddress);
        }

        function filterSelectedCartItems(cart) {
            var allItems = cart && Array.isArray(cart.items) ? cart.items : [];
            var selectedIds = readSelection();

            if (!Array.isArray(selectedIds)) {
                selectedIds = allItems.map(function (item) {
                    return Number(item.id || 0);
                }).filter(function (cartItemId) {
                    return cartItemId > 0;
                });
            }

            state.selectedCartItemIds = selectedIds.filter(function (cartItemId) {
                return allItems.some(function (item) {
                    return Number(item.id || 0) === cartItemId;
                });
            });

            writeSelection(state.selectedCartItemIds);

            return {
                items: allItems,
                total: cart && typeof cart.total !== 'undefined' ? cart.total : 0
            };
        }

        function renderCheckout() {
            resolveSelectedAddress();
            state.purchaseType = normalizePurchaseType(buyNowState.purchaseType || state.purchaseType);
            renderSummary(summary, state.cart, state.selectedCartItemIds, buyNowState, state.buyNowProduct, state.rewardCatalog, state.redeemRewards, state.purchaseType, state.settings);
            renderRewardCatalog(rewardCatalogList, rewardCatalogSummary, state.rewardCatalog, state.redeemRewards);
            redeemRewardsToggle.checked = state.redeemRewards;
            submitBtn.disabled = state.completedOrderId !== null
                || state.successModalVisible
                || ((!buyNowState.productId && state.selectedCartItemIds.length === 0) || !getSelectedAddress() || !deliveryDateInput.value);
        }

        function showSuccessModal(orderId, orderNumber) {
            state.completedOrderId = Number(orderId || 0) > 0 ? Number(orderId) : null;
            state.successModalVisible = true;
            state.selectedCartItemIds = [];
            state.redeemRewards = false;
            state.cart = { items: [], total: 0 };
            state.rewardCatalog = { products: [], available_redemptions: 0 };
            clearSelection();
            renderCheckout();
            setMessage('', '');
            setRewardMessage('', '');

            var orderLabel = orderNumber || (state.completedOrderId !== null ? 'ORD-' + state.completedOrderId : null);
            checkoutSuccessOrderText.textContent = orderLabel
                ? orderLabel + ' is confirmed.'
                : 'Your order is confirmed.';

            global.CoreModal.hide(addressSelectionModal);
            global.CoreModal.hide(addressEditModal);
            global.CoreModal.show(checkoutSuccessModal);
        }

        function renderAddressSelection() {
            renderAddressSelectionList(addressSelectionList, state.addresses, state.selectedAddressId);
        }

        async function refreshAddresses() {
            state.addresses = await listAddresses(requestOptions());

            if (state.selectedAddressId != null && !getSelectedAddress()) {
                state.selectedAddressId = null;
            }

            renderCheckout();
            renderAddressSelection();
        }

        function openAddressSelectionModal() {
            setAddressModalMessage('', '');
            renderAddressSelection();
            global.CoreModal.show(addressSelectionModal);
        }

        function openAddressEditModal(mode, address) {
            state.addressEditMode = mode;
            state.currentEditAddressId = address ? Number(address.id || 0) : null;
            state.reopenAddressSelectionOnEditClose = true;
            addressEditModalTitle.textContent = mode === 'add' ? 'Add New Delivery Address' : 'Edit Saved Address';
            addressEditModalSubtitle.textContent = mode === 'add'
                ? 'Create a new saved address, then return to the address list.'
                : 'Manage or update this saved address.';
            fillAddressForm(editFields, mode === 'edit' ? address : null, state.serviceAreas);
            setAddressEditMessage('', '');

            // Show/hide action buttons based on mode
            var isEdit = mode === 'edit';
            var actionBtnsContainer = global.document.querySelector('#addressEditModal .modal-footer > div:first-of-type');
            if (useThisAddressBtn) {
                useThisAddressBtn.classList.toggle('d-none', !isEdit);
                if (isEdit && address) {
                    var alreadySelected = Number(state.selectedAddressId) === Number(address.id || 0);
                    useThisAddressBtn.disabled = alreadySelected;
                    useThisAddressBtn.textContent = alreadySelected ? 'Currently Selected' : 'Use This Address';
                }
            }
            if (setDefaultAddressBtn) {
                setDefaultAddressBtn.classList.toggle('d-none', !isEdit);
                if (isEdit && address) {
                    setDefaultAddressBtn.disabled = Number(address.is_default) === 1;
                }
            }
            if (deleteAddressBtn) {
                deleteAddressBtn.classList.toggle('d-none', !isEdit);
            }
            // Also hide the <hr> separator when in add mode
            var hrSep = global.document.querySelector('#addressEditModal .modal-footer hr');
            if (hrSep) {
                hrSep.classList.toggle('d-none', !isEdit);
            }

            global.CoreModal.hide(addressSelectionModal);
            global.setTimeout(function () {
                global.CoreModal.show(addressEditModal);
            }, 150);
        }

        function closeAddressEditModal() {
            global.CoreModal.hide(addressEditModal);
        }

        async function loadPage() {
            var runId = guard.startRun();
            state.status = 'loading';
            state.error = null;
            global.UI.setAlert(pageMessage, '', '');
            if (summary) {
                summary.innerHTML =
                    '<div class="d-grid gap-3 skeleton-loader">' +
                    '<div class="border rounded-4 p-3 bg-white">' +
                    '<div class="skeleton-line mb-2" style="width: 35%; height: 14px;"></div>' +
                    '<div class="skeleton-line mb-1" style="width: 55%; height: 20px;"></div>' +
                    '<div class="skeleton-line mb-1" style="width: 45%; height: 14px;"></div>' +
                    '<div class="skeleton-line" style="width: 50%; height: 14px;"></div>' +
                    '</div>' +
                    '<div class="border-top pt-3">' +
                    '<div class="d-flex justify-content-between mb-2">' +
                    '<div class="skeleton-line" style="width: 60px; height: 14px;"></div>' +
                    '<div class="skeleton-line" style="width: 80px; height: 14px;"></div>' +
                    '</div>' +
                    '<div class="d-flex justify-content-between mb-2">' +
                    '<div class="skeleton-line" style="width: 80px; height: 14px;"></div>' +
                    '<div class="skeleton-line" style="width: 60px; height: 14px;"></div>' +
                    '</div>' +
                    '<div class="d-flex justify-content-between align-items-center">' +
                    '<div class="skeleton-line" style="width: 80px; height: 14px;"></div>' +
                    '<div class="skeleton-line" style="width: 100px; height: 28px;"></div>' +
                    '</div>' +
                    '</div>' +
                    '</div>';
            }

            try {
                var results = await Promise.all([
                    listAddresses(requestOptions()),
                    listServiceAreas(requestOptions()),
                    getCustomerSettings(requestOptions()),
                    getRewardCatalog(requestOptions()),
                    buyNowState.productId > 0 && buyNowState.quantity > 0
                        ? listProducts(requestOptions())
                        : Promise.resolve([]),
                    buyNowState.productId > 0 && buyNowState.quantity > 0
                        ? Promise.resolve({ items: [], total: 0 })
                        : getCartSummary(requestOptions())
                ]);

                if (!guard.isRunActive(runId)) {
                    return;
                }

                state.addresses = results[0];
                state.serviceAreas = results[1];
                state.settings = results[2] || { delivery_fee: 0 };
                state.rewardCatalog = results[3];
                state.buyNowProduct = Array.isArray(results[4])
                    ? results[4].find(function (product) {
                        return Number(product.id || 0) === Number(buyNowState.productId);
                    }) || null
                    : null;
                state.cart = filterSelectedCartItems(results[5]);
                renderCityOptions(editFields.city, state.serviceAreas);
                renderCheckout();
                state.status = 'success';
                global.UI.setRequestState(pageMessage, 'success');
            } catch (error) {
                if (!guard.isRunActive(runId) || global.API.isAbortError(error)) {
                    return;
                }

                state.status = 'error';
                state.error = error;
                global.UI.setRequestState(pageMessage, 'error', global.AppUI.getErrorMessage(error), loadPage);
            }
        }

        submitBtn.addEventListener('click', async function () {
            setMessage('', '');
            setRewardMessage('', '');
            global.UI.setButtonLoading(submitBtn, true, 'Placing...');

            try {
                var selectedAddress = getSelectedAddress();
                if (!selectedAddress) {
                    throw new Error('Choose a delivery address before placing checkout.');
                }

                if (!deliveryDateInput.value) {
                    throw new Error('Choose a delivery date before placing checkout.');
                }

                var payload;
                if (buyNowState.productId > 0 && buyNowState.quantity > 0) {
                    var buyNowPayload = {
                        product_id: buyNowState.productId,
                        quantity: buyNowState.quantity,
                        purchase_type: state.purchaseType,
                        address_id: Number(selectedAddress.id),
                        delivery_date: deliveryDateInput.value,
                        time_slot: timeSlotSelect.value,
                        payment_method: 'COD'
                    };

                    if (state.redeemRewards) {
                        buyNowPayload.redeem_rewards = true;
                    }

                    payload = await buyNow(buyNowPayload, requestOptions());
                } else {
                    if (!state.selectedCartItemIds.length) {
                        throw new Error('Select at least one cart item before checking out.');
                    }

                    var checkoutPayload = {
                        address_id: Number(selectedAddress.id),
                        delivery_date: deliveryDateInput.value,
                        time_slot: timeSlotSelect.value,
                        selected_cart_item_ids: state.selectedCartItemIds.slice()
                    };

                    if (state.redeemRewards) {
                        checkoutPayload.redeem_rewards = true;
                    }

                    payload = await checkout(checkoutPayload, requestOptions());
                }

                showSuccessModal(payload.order_id, payload.order_number);
            } catch (error) {
                if (global.API.isAbortError(error)) {
                    return;
                }

                setMessage('danger', global.AppUI.getErrorMessage(error));
            } finally {
                global.UI.setButtonLoading(submitBtn, false);
            }
        });

        redeemRewardsToggle.addEventListener('change', function () {
            state.redeemRewards = !!redeemRewardsToggle.checked;
            if (!state.redeemRewards) {
                setRewardMessage('', '');
            }
            renderCheckout();
        });

        deliveryDateInput.addEventListener('change', renderCheckout);
        timeSlotSelect.addEventListener('change', renderCheckout);

        summary.addEventListener('click', function (event) {
            var button = event.target.closest('button[data-action="edit-checkout-item"]');
            if (!button) {
                return;
            }

            openItemEditModal(
                button.getAttribute('data-source') || 'cart',
                Number(
                    button.getAttribute(
                        button.getAttribute('data-source') === 'buy-now'
                            ? 'data-product-id'
                            : 'data-cart-item-id'
                    ) || 0
                )
            );
        });

        Array.prototype.forEach.call(itemEditFields.purchaseTypeInputs, function (input) {
            input.addEventListener('change', function () {
                if (input.checked) {
                    syncItemEditPurchaseType(input.value);
                }
            });
        });

        itemEditForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            setItemEditMessage('', '');

            var source = itemEditFields.source.value || 'cart';
            var cartItemId = Number(itemEditFields.cartItemId.value || 0);
            var quantity = Number(itemEditFields.quantity.value || 0);
            var maxQuantity = Number(itemEditFields.quantity.max || 0);
            var purchaseType = getItemEditPurchaseType();

            if ((source !== 'buy-now' && cartItemId <= 0) || !Number.isInteger(quantity) || quantity <= 0) {
                setItemEditMessage('danger', 'Enter a valid quantity.');
                return;
            }

            if (quantity > maxQuantity) {
                setItemEditMessage('danger', 'Cannot order more than available stock.');
                return;
            }

            global.UI.setButtonLoading(saveItemEditBtn, true, 'Saving...');

            try {
                if (source === 'buy-now') {
                    buyNowState.quantity = quantity;
                    buyNowState.purchaseType = purchaseType;
                    state.purchaseType = purchaseType;
                } else {
                    var nextCart = await updateCartItem({
                        cart_item_id: cartItemId,
                        quantity: quantity,
                        purchase_type: purchaseType
                    }, requestOptions());
                    state.cart = filterSelectedCartItems(nextCart);
                }

                renderCheckout();
                global.CoreModal.hide(itemEditModal);
                setMessage('success', 'Checkout item updated.');
            } catch (error) {
                if (global.API.isAbortError(error)) {
                    return;
                }

                setItemEditMessage('danger', global.AppUI.getErrorMessage(error));
            } finally {
                global.UI.setButtonLoading(saveItemEditBtn, false);
            }
        });

        editAddressBtn.addEventListener('click', openAddressSelectionModal);

        clearSelectedAddressBtn.addEventListener('click', function () {
            state.selectedAddressId = null;
            state.didExplicitlyClearAddress = true;
            renderCheckout();
            renderAddressSelection();
            setAddressModalMessage('success', 'Delivery address cleared. Choose a saved address to continue.');
        });

        openAddAddressBtn.addEventListener('click', function () {
            openAddressEditModal('add', null);
        });

        addressSelectionList.addEventListener('click', async function (event) {
            var button = event.target.closest('button[data-action]');
            if (!button) {
                return;
            }

            var card = button.closest('[data-address-id]');
            var addressId = Number(card && card.getAttribute('data-address-id') || 0);
            var action = button.getAttribute('data-action');
            var address = state.addresses.find(function (item) {
                return Number(item.id) === addressId;
            }) || null;

            if (!address) {
                return;
            }

            if (action === 'edit') {
                openAddressEditModal('edit', address);
            }
        });

        editFields.city.addEventListener('change', function () {
            renderBarangayOptions(editFields.area, editFields.city.value, state.serviceAreas);
        });

        addressEditModal.addEventListener('click', async function (event) {
            var actionButton = event.target.closest('[data-action]');
            if (!actionButton) {
                return;
            }

            var action = actionButton.getAttribute('data-action');

            if (action === 'back-to-address-list' || action === 'cancel-address-edit') {
                closeAddressEditModal();
                return;
            }

            var addressId = state.currentEditAddressId;
            if (!addressId || addressId <= 0) {
                return;
            }

            if (action === 'use-this-address') {
                state.selectedAddressId = addressId;
                state.didExplicitlyClearAddress = false;
                renderCheckout();
                closeAddressEditModal();
                return;
            }

            if (action === 'delete-address' && !global.confirm('Delete this saved address?')) {
                return;
            }

            try {
                global.UI.setButtonLoading(actionButton, true, 'Working...');
                setAddressEditMessage('', '');

                if (action === 'set-default-address') {
                    await setDefaultAddress(addressId, requestOptions());
                    await refreshAddresses();
                    // Re-sync the disabled state on the button
                    if (setDefaultAddressBtn) {
                        setDefaultAddressBtn.disabled = true;
                    }
                    setAddressEditMessage('success', 'Default address updated successfully.');
                    return;
                }

                if (action === 'delete-address') {
                    if (Number(state.selectedAddressId) === addressId) {
                        state.selectedAddressId = null;
                    }
                    await deleteAddress(addressId, requestOptions());
                    state.currentEditAddressId = null;
                    await refreshAddresses();
                    closeAddressEditModal();
                    return;
                }
            } catch (error) {
                if (global.API.isAbortError(error)) {
                    return;
                }

                setAddressEditMessage('danger', global.AppUI.getErrorMessage(error));
            } finally {
                global.UI.setButtonLoading(actionButton, false);
            }
        });

        addressEditModal.addEventListener('hidden.bs.modal', function () {
            if (!state.reopenAddressSelectionOnEditClose) {
                return;
            }

            state.reopenAddressSelectionOnEditClose = false;
            global.setTimeout(function () {
                openAddressSelectionModal();
            }, 150);
        });

        checkoutSuccessModal.addEventListener('shown.bs.modal', function () {
            state.successModalVisible = true;
            renderCheckout();
        });

        checkoutSuccessModal.addEventListener('hidden.bs.modal', function () {
            state.successModalVisible = false;
            renderCheckout();
        });

        returnToProductsBtn.addEventListener('click', function () {
            global.location.href = '/pages/customer/products.html';
        });

        addressEditForm.addEventListener('submit', async function (event) {
            event.preventDefault();
            setAddressEditMessage('', '');
            global.UI.setButtonLoading(saveAddressEditBtn, true, 'Saving...');

            try {
                var payload = {
                    label: editFields.label.value,
                    recipient_name: editFields.name.value,
                    contact_number: editFields.phone.value,
                    house_street: editFields.street.value,
                    barangay_id: Number(editFields.area.value || 0),
                    is_default: editFields.isDefault.checked
                };
                var savedAddress;

                if (state.addressEditMode === 'add') {
                    savedAddress = await createAddress(payload, requestOptions());
                } else {
                    var addressId = Number(editFields.id.value || 0);
                    if (addressId <= 0) {
                        throw new Error('Invalid address.');
                    }

                    savedAddress = await updateAddress(addressId, payload, requestOptions());
                }

                await refreshAddresses();
                if (state.addressEditMode === 'add') {
                    setAddressModalMessage('success', 'New address added. Choose it from the list to use it for checkout.');
                }
                if (savedAddress && Number(savedAddress.id || 0) > 0 && Number(savedAddress.is_default) === 1) {
                    state.selectedAddressId = Number(savedAddress.id);
                    state.didExplicitlyClearAddress = false;
                    renderCheckout();
                }
                closeAddressEditModal();
            } catch (error) {
                if (global.API.isAbortError(error)) {
                    return;
                }

                setAddressEditMessage('danger', global.AppUI.getErrorMessage(error));
            } finally {
                global.UI.setButtonLoading(saveAddressEditBtn, false);
            }
        });

        initializeScheduleControls();
        loadPage();
        global.addEventListener('beforeunload', cleanupPage);
        global.addEventListener('pagehide', cleanupPage);
    }

    bootCheckoutPage();
})(window);
