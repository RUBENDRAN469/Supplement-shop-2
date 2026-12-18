import { formatInr } from '@/utils/formatters';
import { getOrderStatusMeta } from '@/utils/orderStatus';

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function downloadOrderInvoiceHtml(invoice) {
  if (!invoice) return;

  const statusMeta = getOrderStatusMeta(invoice.orderStatus);
  const rowsHtml = (invoice.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E5E5;">
          <strong>${escapeHtml(item.productName)}</strong><br/>
          <span style="color:#555555;font-size:12px;">${escapeHtml(item.brandName)} · ${escapeHtml(item.flavour)} · ${escapeHtml(item.sizeLabel)} (SKU: ${escapeHtml(item.sku)})</span>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E5E5;text-align:center;">${Number(item.quantity)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E5E5;text-align:right;">${escapeHtml(formatInr(item.unitPriceInr))}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #E5E5E5;text-align:right;"><strong>${escapeHtml(formatInr(item.lineSubtotalInr))}</strong></td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(invoice.invoiceNumber)} — Aurea Nutrition</title>
</head>
<body style="font-family:Inter,Arial,sans-serif;background:#F5F5F5;color:#171717;margin:0;padding:32px;">
  <div style="max-width:780px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E5E5;border-radius:16px;padding:32px;">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #EAB308;padding-bottom:20px;">
      <div>
        <h1 style="margin:0;font-size:24px;color:#171717;">Aurea Nutrition</h1>
        <p style="margin:4px 0 0;font-size:12px;color:#555555;">${escapeHtml(invoice.seller?.dispatchLocation || 'Bengaluru, India')}</p>
      </div>
      <div style="text-align:right;">
        <p style="margin:0;font-size:18px;font-weight:700;">ORDER INVOICE</p>
        <p style="margin:4px 0 0;font-size:12px;color:#555555;">Invoice #: ${escapeHtml(invoice.invoiceNumber)}</p>
        <p style="margin:2px 0 0;font-size:12px;color:#555555;">Order #: ${escapeHtml(invoice.orderNumber)}</p>
        <p style="margin:2px 0 0;font-size:12px;color:#555555;">Date: ${escapeHtml(new Date(invoice.issuedAt).toLocaleString())}</p>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;gap:24px;margin:24px 0;font-size:13px;">
      <div>
        <p style="margin:0 0 6px;font-weight:700;text-transform:uppercase;font-size:11px;color:#555555;">Bill / Ship To</p>
        <p style="margin:0;line-height:1.5;">
          <strong>${escapeHtml(invoice.deliveryAddress?.fullName)}</strong><br/>
          ${escapeHtml(invoice.deliveryAddress?.street)}<br/>
          ${escapeHtml(invoice.deliveryAddress?.city)}, ${escapeHtml(invoice.deliveryAddress?.state)} — ${escapeHtml(invoice.deliveryAddress?.pincode)}<br/>
          Mobile: +91 ${escapeHtml(invoice.deliveryAddress?.phone)}
        </p>
      </div>
      <div style="text-align:right;">
        <p style="margin:0 0 6px;font-weight:700;text-transform:uppercase;font-size:11px;color:#555555;">Payment & Status</p>
        <p style="margin:0;line-height:1.6;">
          Order Status: <strong>${escapeHtml(statusMeta.label)}</strong><br/>
          Payment Method: ${escapeHtml(String(invoice.payment?.method || 'razorpay').toUpperCase())} (${escapeHtml(invoice.payment?.mode || 'test')})<br/>
          Payment Status: <strong>${escapeHtml(String(invoice.payment?.status || 'pending').toUpperCase())}</strong><br/>
          ${invoice.payment?.razorpayPaymentId ? `Payment ID: ${escapeHtml(invoice.payment.razorpayPaymentId)}` : ''}
        </p>
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:16px;">
      <thead>
        <tr style="background:#FFF6C7;text-align:left;">
          <th style="padding:10px 8px;border-bottom:1px solid #E5E5E5;">Item & Variant</th>
          <th style="padding:10px 8px;border-bottom:1px solid #E5E5E5;text-align:center;">Qty</th>
          <th style="padding:10px 8px;border-bottom:1px solid #E5E5E5;text-align:right;">Unit Price</th>
          <th style="padding:10px 8px;border-bottom:1px solid #E5E5E5;text-align:right;">Subtotal</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div style="margin-top:24px;margin-left:auto;max-width:280px;font-size:13px;line-height:1.8;">
      <div style="display:flex;justify-content:space-between;"><span>Items Subtotal:</span><strong>${escapeHtml(formatInr(invoice.pricing?.subtotalInr))}</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>Shipping Charges:</span><span>${invoice.pricing?.shippingConfigured ? escapeHtml(formatInr(invoice.pricing.shippingChargeInr)) : 'Pending rule (₹0)'}</span></div>
      <div style="display:flex;justify-content:space-between;border-top:2px solid #171717;margin-top:8px;padding-top:8px;font-size:16px;">
        <strong>Final Total:</strong><strong>${escapeHtml(formatInr(invoice.pricing?.totalAmountInr))}</strong>
      </div>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${invoice.invoiceNumber || `INV-${invoice.orderNumber}`}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
