(function (global) {
    'use strict';

    function getDisplayPrice(product) {
        return Number(product.price_with_return || product.price_without_return || 0);
    }

    function setLoading(loadingNode, refreshButton, productGrid, emptyState, isLoading) {
        if (loadingNode) {
            loadingNode.classList.toggle('d-none', !isLoading);
        }

        if (refreshButton) {
            refreshButton.disabled = !!isLoading;
        }

        if (isLoading) {
            if (productGrid) {
                productGrid.classList.add('d-none');
            }

            if (emptyState) {
                emptyState.classList.add('d-none');
            }
        }
    }

    function renderCartSummary(cartCountNode, cartCountBadgeNode, cartTotalNode, cart) {
        var items = cart && Array.isArray(cart.items) ? cart.items : [];
        var total = cart && typeof cart.total !== 'undefined' ? cart.total : 0;
        var itemCount = items.reduce(function (sum, item) {
            return sum + Number(item.quantity || 0);
        }, 0);

        if (cartCountNode) {
            cartCountNode.textContent = itemCount + (itemCount === 1 ? ' item' : ' items');
        }

        if (cartTotalNode) {
            cartTotalNode.textContent = 'Total: ' + global.UI.money(total);
        }

        if (cartCountBadgeNode) {
            cartCountBadgeNode.textContent = String(itemCount);
        }
    }

    function renderRewards(rewardsNodes, progress) {
        var completed = Number(progress && progress.completed_orders || 0);
        var ordersLeft = Number(progress && progress.orders_left || 0);
        var cycleTarget = 5;
        var cycleProgress = completed > 0 && completed % cycleTarget === 0
            ? cycleTarget
            : completed % cycleTarget;
        var progressPercent = Math.min((cycleProgress / cycleTarget) * 100, 100);

        if (rewardsNodes.ratio) {
            rewardsNodes.ratio.textContent = cycleProgress + '/' + cycleTarget;
        }

        if (rewardsNodes.next) {
            rewardsNodes.next.textContent = String(progress && progress.next_reward_at || cycleTarget);
        }

        if (rewardsNodes.progressBar) {
            rewardsNodes.progressBar.style.width = progressPercent + '%';
            if (rewardsNodes.progressBar.parentElement) {
                rewardsNodes.progressBar.parentElement.setAttribute('aria-valuenow', String(cycleProgress));
            }
        }

        if (rewardsNodes.completedLabel) {
            rewardsNodes.completedLabel.textContent = completed + (completed === 1 ? ' completed order' : ' completed orders');
        }

        if (rewardsNodes.remainingLabel) {
            rewardsNodes.remainingLabel.textContent = ordersLeft + (ordersLeft === 1 ? ' left' : ' left');
        }
    }

    function createProductCard(product) {
        var col = document.createElement('div');
        var imageMarkup = product.image
            ? '<img src="' + product.image + '" alt="' + global.UI.escapeHtml(product.name) + '">'
            : '<span class="product-fallback">LPG</span>';

        col.className = 'col-12 col-md-6 col-xl-4';
        col.innerHTML =
            '<article class="product-card h-100" data-product-id="' + product.id + '">' +
                '<button type="button" class="product-card-button h-100" data-action="open-modal">' +
                    '<div class="product-media">' + imageMarkup + '</div>' +
                    '<div class="product-body">' +
                        '<div class="d-flex justify-content-between align-items-start gap-3 mb-2">' +
                            '<div>' +
                                '<h2 class="h5 mb-1">' + global.UI.escapeHtml(product.name) + '</h2>' +
                                '<div class="product-size">' + global.UI.escapeHtml(product.size || 'Standard size') + '</div>' +
                            '</div>' +
                            '<span class="badge text-bg-light border">' + Number(product.stock_quantity || 0) + '</span>' +
                        '</div>' +
                        '<div class="product-price">' + global.UI.money(getDisplayPrice(product)) + '</div>' +
                    '</div>' +
                '</button>' +
            '</article>';

        return col;
    }

    function renderProducts(productGrid, emptyState, products) {
        if (!productGrid || !emptyState) {
            return;
        }

        productGrid.innerHTML = '';

        if (!products.length) {
            productGrid.classList.add('d-none');
            emptyState.classList.remove('d-none');
            return;
        }

        emptyState.classList.add('d-none');
        productGrid.classList.remove('d-none');

        products.forEach(function (product) {
            productGrid.appendChild(createProductCard(product));
        });
    }

    function renderProductModal(modalNodes, product) {
        if (!product) {
            return;
        }

        modalNodes.title.textContent = product.name || 'Product';
        modalNodes.size.textContent = product.size || 'Standard size';
        modalNodes.price.textContent = global.UI.money(getDisplayPrice(product));
        modalNodes.stock.textContent = Number(product.stock_quantity || 0) + ' in stock';
        modalNodes.description.textContent = product.description || 'No product description available.';
        modalNodes.quantity.value = '1';
        modalNodes.returnEmpty.checked = false;
        modalNodes.media.innerHTML = product.image
            ? '<img src="' + product.image + '" alt="' + global.UI.escapeHtml(product.name) + '">'
            : '<span class="product-fallback">LPG</span>';
    }

    function redirectToCheckout(productId, quantity, returnEmpty) {
        var params = new URLSearchParams({
            product_id: String(productId),
            quantity: String(quantity),
            return_empty: returnEmpty ? 'true' : 'false'
        });

        window.location.href = '/frontend/pages/customer/checkout.html?' + params.toString();
    }

    global.CustomerProductsUI = {
        getDisplayPrice: getDisplayPrice,
        setLoading: setLoading,
        renderCartSummary: renderCartSummary,
        renderRewards: renderRewards,
        renderProducts: renderProducts,
        renderProductModal: renderProductModal,
        redirectToCheckout: redirectToCheckout
    };
})(window);
