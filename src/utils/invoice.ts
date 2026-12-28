import { formatBdt, type StoreOrder } from './commerce';
import { generateSkuQrMatrix } from './skuQr';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOrderQrPayload(order: StoreOrder): string {
  return `ORD|${order.orderNumber}|BDT:${Math.round(order.grandTotal)}|${order.status.toUpperCase()}`;
}

export function buildPrintableInvoiceHtml(order: StoreOrder): string {
  const qrPayload = buildOrderQrPayload(order);
  const qrMatrix = generateSkuQrMatrix(qrPayload, 2);
  const qrViewBox = qrMatrix.size + qrMatrix.quietZone * 2;
  const issuedDate = order.createdAtIso.slice(0, 10);

  const itemRows = order.items
    .map(
      (item, idx) => `
      <tr>
        <td class="mono muted">${String(idx + 1).padStart(2, '0')}</td>
        <td class="mono bold">${escapeHtml(item.sku)}</td>
        <td>
          <div class="bold">${escapeHtml(item.title)}</div>
          ${item.bulkDiscountPct ? `<div class="muted small">Bulk tier applied: ${item.bulkDiscountPct}% off</div>` : ''}
        </td>
        <td class="mono right">${item.quantity}</td>
        <td class="mono right">${escapeHtml(formatBdt(item.unitPrice))}</td>
        <td class="mono right bold">${escapeHtml(formatBdt(item.lineTotal))}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ElectroMartBD Invoice ${escapeHtml(order.orderNumber)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif; color: #101214; background: #F2F2EF; margin: 0; padding: 28px; }
    .sheet { max-width: 820px; margin: 0 auto; background: #FFFFFF; border: 1px solid #101214; padding: 32px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; border-bottom: 2px solid #101214; padding-bottom: 20px; }
    .brand { font-size: 22px; font-weight: 800; letter-spacing: -0.03em; }
    .brand span { color: #F2541B; }
    .mono { font-family: 'IBM Plex Mono', ui-monospace, monospace; }
    .bold { font-weight: 700; }
    .muted { color: #5A6068; }
    .small { font-size: 12px; }
    .right { text-align: right; }
    .meta-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; padding: 18px 0; border-bottom: 1px solid #D5D7D2; font-size: 13px; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #5A6068; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 13px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; padding: 10px 8px; border-bottom: 1.5px solid #101214; background: #F7F7F4; }
    td { padding: 10px 8px; border-bottom: 1px solid #EAEAE6; vertical-align: top; }
    .totals { width: 320px; margin-left: auto; margin-top: 20px; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; }
    .grand { border-top: 2px solid #101214; margin-top: 8px; padding-top: 10px; font-size: 16px; font-weight: 800; }
    .qr-box { width: 92px; height: 92px; border: 1px solid #101214; padding: 4px; background: #FFFFFF; }
    .footer { margin-top: 28px; padding-top: 14px; border-top: 1px solid #D5D7D2; display: flex; justify-content: space-between; font-size: 11px; color: #5A6068; }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .sheet { border: none; padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <div class="brand">ElectroMart<span>BD</span></div>
        <div class="small muted" style="margin-top:4px;">Industrial Electronics &amp; Hardware Studio · Dhaka, Bangladesh</div>
        <div class="small mono muted" style="margin-top:2px;">+880 1577-098376 · electromartbd.bd</div>
      </div>
      <div style="display:flex; align-items:flex-start; gap:16px;">
        <div class="right">
          <div class="label">Commercial Invoice &amp; Packing Slip</div>
          <div class="mono bold" style="font-size:16px;">${escapeHtml(order.orderNumber)}</div>
          <div class="small mono muted">Issued: ${escapeHtml(issuedDate)}</div>
          <div class="small mono bold" style="color:#C93E0E; margin-top:4px;">STAGE: ${escapeHtml(order.status.toUpperCase())}</div>
        </div>
        <div class="qr-box">
          <svg viewBox="0 0 ${qrViewBox} ${qrViewBox}" width="82" height="82" shape-rendering="crispEdges">
            <rect width="${qrViewBox}" height="${qrViewBox}" fill="#FFFFFF" />
            <path d="${qrMatrix.pathData}" fill="#101214" />
          </svg>
        </div>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="label">Ship To / Recipient</div>
        <div class="bold">${escapeHtml(order.customerName)}</div>
        <div class="mono small" style="margin-top:2px;">${escapeHtml(order.phone)}</div>
        <div class="small" style="margin-top:4px;">${escapeHtml(order.address)}</div>
        <div class="small muted" style="margin-top:2px;">Zone: ${order.deliveryZone === 'dhaka' ? 'Dhaka Metro (1–3 days)' : 'Outside Dhaka (3–5 days)'}</div>
      </div>
      <div>
        <div class="label">Payment &amp; Dispatch Details</div>
        <div class="bold">Method: ${escapeHtml(order.paymentMethod === 'cod' ? 'Cash on Delivery (COD)' : order.paymentMethod.toUpperCase())}</div>
        ${order.paymentRef ? `<div class="mono small" style="margin-top:3px;">TrxID: ${escapeHtml(order.paymentRef)}</div>` : ''}
        ${order.trackingCode ? `<div class="mono small" style="margin-top:3px;">Courier Tracking: ${escapeHtml(order.trackingCode)}</div>` : ''}
        ${order.promoCode ? `<div class="mono small" style="margin-top:3px;">Promo Applied: ${escapeHtml(order.promoCode)}</div>` : ''}
        ${order.notes ? `<div class="small muted" style="margin-top:6px;">Note: ${escapeHtml(order.notes)}</div>` : ''}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:42px;">#</th>
          <th style="width:120px;">SKU</th>
          <th>Hardware Component</th>
          <th class="right" style="width:60px;">Qty</th>
          <th class="right" style="width:96px;">Unit</th>
          <th class="right" style="width:108px;">Line Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
      </tbody>
    </table>

    <div class="totals">
      <div class="totals-row">
        <span class="muted">Items Subtotal</span>
        <span class="mono">${escapeHtml(formatBdt(order.itemsSubtotal))}</span>
      </div>
      ${
        order.bulkSavings && order.bulkSavings > 0
          ? `<div class="totals-row">
        <span class="muted">Bulk Tier Savings (included)</span>
        <span class="mono">−${escapeHtml(formatBdt(order.bulkSavings))}</span>
      </div>`
          : ''
      }
      ${
        order.discountAmount && order.discountAmount > 0
          ? `<div class="totals-row">
        <span class="muted">Promo Discount (${escapeHtml(order.promoCode || 'PROMO')})</span>
        <span class="mono">−${escapeHtml(formatBdt(order.discountAmount))}</span>
      </div>`
          : ''
      }
      <div class="totals-row">
        <span class="muted">Delivery (${order.deliveryZone === 'dhaka' ? 'Dhaka Metro' : 'Nationwide'})</span>
        <span class="mono">${order.deliveryFee === 0 ? 'Free' : escapeHtml(formatBdt(order.deliveryFee))}</span>
      </div>
      <div class="totals-row grand">
        <span>Grand Total (BDT)</span>
        <span class="mono">${escapeHtml(formatBdt(order.grandTotal))}</span>
      </div>
    </div>

    <div class="footer">
      <span>Warehouse QR Ref: <span class="mono">${escapeHtml(qrPayload)}</span></span>
      <span>3-day replacement window with unboxing video · +880 1577-098376</span>
    </div>
  </div>
</body>
</html>`;
}
