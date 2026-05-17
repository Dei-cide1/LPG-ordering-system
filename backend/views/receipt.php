<?php
declare(strict_types=1);

/**
 * Receipt View
 * 
 * Variables expected:
 * @var array $order The order details
 * @var array $transaction The transaction details (if any)
 * @var array $items The order items
 */

$businessName = env_value('BUSINESS_NAME', 'AJ Trading');
$businessAddress = env_value('BUSINESS_ADDRESS', 'Dau, Mabalacat, Pampanga');
$businessPhone = env_value('BUSINESS_PHONE', '09123456789');

$orderNumber = $order['order_number'] ?? ('#' . $order['id']);
$transactionNumber = $transaction['transaction_number'] ?? 'N/A';
$receiptDate = date('F j, Y, g:i a');
$deliveryDate = date('F j, Y', strtotime((string)$order['delivery_date']));

?>
<!-- DBG:additional_charge=<?= htmlspecialchars((string)($order['additional_charge'] ?? 'MISSING')) ?> missing_empty_qty=<?= htmlspecialchars((string)($order['missing_empty_qty'] ?? 'MISSING')) ?> reconciliation_status=<?= htmlspecialchars((string)($order['reconciliation_status'] ?? 'MISSING')) ?> -->
<?php

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Receipt - <?= htmlspecialchars($orderNumber) ?></title>
    <style>
        body {
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            color: #333;
            margin: 0;
            padding: 20px;
            background-color: #f9f9f9;
        }
        .receipt-container {
            max-width: 600px;
            margin: 0 auto;
            background: #fff;
            padding: 30px;
            border-radius: 8px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        }
        .header {
            text-align: center;
            border-bottom: 2px solid #eee;
            padding-bottom: 20px;
            margin-bottom: 20px;
        }
        .header h1 {
            margin: 0 0 5px 0;
            color: #2c3e50;
        }
        .header p {
            margin: 0;
            color: #7f8c8d;
            font-size: 14px;
        }
        .receipt-title {
            text-align: center;
            font-size: 20px;
            font-weight: bold;
            margin-bottom: 20px;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        .meta-info {
            display: flex;
            justify-content: space-between;
            margin-bottom: 30px;
            font-size: 14px;
        }
        .meta-info div {
            margin-bottom: 5px;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
        }
        th, td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #eee;
        }
        th {
            background-color: #f8f9fa;
            font-weight: 600;
            color: #2c3e50;
        }
        .text-right {
            text-align: right;
        }
        .totals {
            margin-top: 20px;
            border-top: 2px solid #eee;
            padding-top: 20px;
        }
        .totals-row {
            display: flex;
            justify-content: space-between;
            margin-bottom: 10px;
            font-size: 16px;
        }
        .totals-row.grand-total {
            font-size: 20px;
            font-weight: bold;
            color: #2c3e50;
            border-top: 1px solid #eee;
            padding-top: 10px;
            margin-top: 10px;
        }
        .footer {
            text-align: center;
            margin-top: 40px;
            font-size: 14px;
            color: #7f8c8d;
        }
        .print-btn {
            display: block;
            width: 200px;
            margin: 30px auto 0;
            padding: 10px 20px;
            background-color: #3498db;
            color: #fff;
            text-align: center;
            text-decoration: none;
            border-radius: 4px;
            cursor: pointer;
            border: none;
            font-size: 16px;
        }
        .print-btn:hover {
            background-color: #2980b9;
        }
        @media print {
            body {
                background-color: #fff;
                padding: 0;
            }
            .receipt-container {
                box-shadow: none;
                padding: 0;
            }
            .print-btn {
                display: none;
            }
        }
        .status-badge {
            display: inline-block;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 12px;
            font-weight: bold;
            background-color: #e8f5e9;
            color: #2e7d32;
        }
        .status-badge.unpaid {
            background-color: #fff3e0;
            color: #e65100;
        }
    </style>
</head>
<body>
    <div class="receipt-container">
        <div class="header">
            <h1><?= htmlspecialchars($businessName) ?></h1>
            <p><?= htmlspecialchars($businessAddress) ?></p>
            <p><?= htmlspecialchars($businessPhone) ?></p>
        </div>

        <div class="receipt-title">Official Receipt</div>

        <div class="meta-info">
            <div>
                <div><strong>Order No:</strong> <?= htmlspecialchars($orderNumber) ?></div>
                <div><strong>Transaction No:</strong> <?= htmlspecialchars($transactionNumber) ?></div>
                <div><strong>Date Issued:</strong> <?= htmlspecialchars($receiptDate) ?></div>
            </div>
            <div class="text-right">
                <div><strong>Billed To:</strong> <?= htmlspecialchars($order['delivery_name']) ?></div>
                <div><strong>Delivery Date:</strong> <?= htmlspecialchars($deliveryDate) ?></div>
                <div>
                    <strong>Payment Status:</strong> 
                    <?php $paymentStatus = $transaction['payment_status'] ?? 'Unpaid'; ?>
                    <span class="status-badge <?= strtolower($paymentStatus) ?>"><?= htmlspecialchars($paymentStatus) ?></span>
                </div>
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    <th>Item</th>
                    <th>Qty</th>
                    <th class="text-right">Price</th>
                    <th class="text-right">Amount</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($items as $item): ?>
                <tr>
                    <td>
                        <?= htmlspecialchars($item['product_name'] ?? 'Product') ?>
                        <?php if (($item['purchase_type'] ?? '') === 'EXCHANGE'): ?>
                            <br><small style="color: #7f8c8d;">(Exchange)</small>
                        <?php endif; ?>
                    </td>
                    <td><?= (int) $item['quantity'] ?></td>
                    <td class="text-right">PHP <?= number_format((float) $item['unit_price'], 2) ?></td>
                    <td class="text-right">PHP <?= number_format((float) $item['subtotal'], 2) ?></td>
                </tr>
                <?php endforeach; ?>
            </tbody>
        </table>

        <?php
            $missingQty      = (int)   ($order['missing_empty_qty']  ?? 0);
            $additionalCharge = (float) ($order['additional_charge']  ?? 0.0);
            $finalTotal       = (float) $order['total_amount'] + $additionalCharge;
        ?>

        <div class="totals">
            <div class="totals-row">
                <span>Subtotal</span>
                <span>PHP <?= number_format((float) $order['total_amount'], 2) ?></span>
            </div>
            <?php if ($additionalCharge > 0): ?>
            <div class="totals-row" style="color: #c0392b;">
                <span>
                    Missing Cylinder Charge
                    <small style="display:block;font-size:12px;color:#999;">
                        <?= $missingQty ?> missing cylinder<?= $missingQty !== 1 ? 's' : '' ?> × charge difference
                    </small>
                </span>
                <span>+ PHP <?= number_format($additionalCharge, 2) ?></span>
            </div>
            <?php endif; ?>
            <div class="totals-row grand-total">
                <span>Total Collected</span>
                <span>PHP <?= number_format($finalTotal, 2) ?></span>
            </div>
        </div>

        <div class="footer">
            <p>Thank you for your business!</p>
            <p>For inquiries, please contact <?= htmlspecialchars($businessPhone) ?></p>
        </div>

        <button class="print-btn" id="downloadBtn">Download JPEG Receipt</button>
    </div>

    <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
    <script>
        function downloadReceipt() {
            var btn = document.getElementById('downloadBtn');
            if (btn) btn.style.display = 'none'; // Hide button before capture
            
            html2canvas(document.querySelector('.receipt-container'), {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff'
            }).then(function(canvas) {
                var link = document.createElement('a');
                link.download = 'Receipt_<?= htmlspecialchars(str_replace('#', '', $orderNumber)) ?>.jpg';
                link.href = canvas.toDataURL('image/jpeg', 0.9);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                
                if (btn) btn.style.display = 'block'; // Show button again
            }).catch(function(err) {
                console.error('Error generating receipt image:', err);
                if (btn) btn.style.display = 'block';
                alert('Failed to generate receipt image.');
            });
        }

        // Auto-download when the receipt page loads
        window.addEventListener('load', function() {
            setTimeout(downloadReceipt, 500); // slight delay to ensure fonts/layout are ready
        });

        document.getElementById('downloadBtn').addEventListener('click', downloadReceipt);
    </script>
</body>
</html>
