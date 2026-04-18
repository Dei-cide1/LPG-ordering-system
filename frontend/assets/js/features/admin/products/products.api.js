(function (global) {
    'use strict';

    function listProducts() {
        return global.API.get('admin/products').then(function (response) {
            return global.UI.payloadOf(response).products || [];
        });
    }

    function createProduct(payload) {
        return global.API.post('admin/products', payload).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateProduct(productId, payload) {
        return global.API.put('admin/products/' + productId, payload).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function deleteProduct(productId) {
        return global.API.del('admin/products/' + productId, {}).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function uploadImage(productId, file) {
        var uploadData = new FormData();
        uploadData.append('image', file);

        return global.API.request('admin/products/' + productId + '/image', {
            method: 'POST',
            body: uploadData
        }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateStock(productId, stockQuantity) {
        return global.API.patch('admin/products', {
            action: 'stock',
            product_id: productId,
            stock_quantity: Number(stockQuantity || 0)
        }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    function updateStatus(productId, status) {
        return global.API.patch('admin/products', {
            action: 'status',
            product_id: productId,
            status: status
        }).then(function (response) {
            return global.UI.payloadOf(response);
        });
    }

    global.AdminProductsApi = {
        listProducts: listProducts,
        createProduct: createProduct,
        updateProduct: updateProduct,
        deleteProduct: deleteProduct,
        uploadImage: uploadImage,
        updateStock: updateStock,
        updateStatus: updateStatus
    };
})(window);
