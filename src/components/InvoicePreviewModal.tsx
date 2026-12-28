import React, { useEffect, useMemo } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { formatBdt, type StoreOrder } from '../utils/commerce';
import { buildOrderQrPayload, buildPrintableInvoiceHtml } from '../utils/invoice';
import { generateSkuQrMatrix } from '../utils/skuQr';

interface InvoicePreviewModalProps {
  order: StoreOrder | null;
  onClose: () => void;
}

export function InvoicePreviewModal({ order, onClose }: InvoicePreviewModalProps) {
  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [order, onClose]);

  const qrPayload = useMemo(() => (order ? buildOrderQrPayload(order) : ''), [order]);
  const qrMatrix = useMemo(
    () => (qrPayload ? generateSkuQrMatrix(qrPayload, 2) : null),
    [qrPayload]
  );

  if (!order || !qrMatrix) return null;

  const viewBox = qrMatrix.size + qrMatrix.quietZone * 2;

  const handleDownloadHtml = () => {
    const html = buildPrintableInvoiceHtml(order);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ElectroMartBD-Invoice-${order.orderNumber}.html`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101214]/70 dark:bg-black/80 invoice-print-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
      data-testid="invoice-preview-modal"
    >
      <div className="absolute inset-0 print:hidden" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-3xl max-h-[92vh] bg-white text-[#101214] border border-[#101214] rounded-[2px] flex flex-col overflow-hidden print:max-h-none print:border-none print:max-w-none">
        {/* Non-printable Action Bar */}
        <div className="px-6 py-3.5 bg-[#101214] text-white flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="text-xs font-mono">
            Invoice &amp; Packing Slip · <span className="text-[#FF6428]">{order.orderNumber}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="h-8 px-3 rounded-[2px] border border-[#464E5D] text-xs font-semibold hover:border-white inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download HTML</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-8 px-3.5 rounded-[2px] bg-[#F2541B] text-[#101214] text-xs font-bold hover:bg-[#FF6428] inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice preview"
              className="w-8 h-8 rounded-[2px] border border-[#464E5D] hover:border-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Swiss-Grid Invoice Sheet (Always High-Contrast Black on White) */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 bg-white text-[#101214] print:overflow-visible print:p-0">
          <div className="flex flex-wrap items-start justify-between gap-6 pb-5 border-b-2 border-[#101214]">
            <div>
              <h2 id="invoice-modal-title" className="text-2xl font-extrabold tracking-tight font-display">
                ElectroMart<span className="text-[#F2541B]">BD</span>
              </h2>
              <p className="text-xs text-[#5A6068] mt-1">
                Industrial Electronics &amp; Hardware Studio · Dhaka, Bangladesh
              </p>
              <p className="text-xs font-mono text-[#5A6068] mt-0.5">
                +880 1577-098376 · electromartbd.bd
              </p>
            </div>

            <div className="flex items-start gap-4">
              <div className="text-right">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#5A6068]">
                  Commercial Invoice
                </div>
                <div className="text-base font-mono font-bold mt-0.5">{order.orderNumber}</div>
                <div className="text-xs font-mono text-[#5A6068]">
                  Issued: {order.createdAtIso.slice(0, 10)}
                </div>
                <div className="text-xs font-mono font-bold text-[#C93E0E] mt-1">
                  STAGE: {order.status.toUpperCase()}
                </div>
              </div>
              <div className="w-20 h-20 border border-[#101214] p-1 bg-white shrink-0">
                <svg
                  viewBox={`0 0 ${viewBox} ${viewBox}`}
                  className="w-full h-full block"
                  shapeRendering="crispEdges"
                  role="img"
                  aria-label={`Order verification QR code for ${order.orderNumber}`}
                >
                  <rect width={viewBox} height={viewBox} fill="#FFFFFF" />
                  <path d={qrMatrix.pathData} fill="#101214" />
                </svg>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-5 border-b border-[#D5D7D2] text-xs">
            <div className="space-y-1">
              <div className="font-mono uppercase tracking-wider text-[10px] text-[#5A6068]">
                Ship To / Recipient
              </div>
              <div className="text-sm font-bold">{order.customerName}</div>
              <div className="font-mono">{order.phone}</div>
              <div className="text-[#374151] leading-relaxed">{order.address}</div>
              <div className="text-[#5A6068]">
                {order.deliveryZone === 'dhaka'
                  ? 'Dhaka Metro Courier (1–3 days)'
                  : 'Nationwide Courier (3–5 days)'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="font-mono uppercase tracking-wider text-[10px] text-[#5A6068]">
                Payment &amp; Dispatch
              </div>
              <div className="text-sm font-bold">
                {order.paymentMethod === 'cod'
                  ? 'Cash on Delivery (COD)'
                  : order.paymentMethod.toUpperCase()}
              </div>
              {order.paymentRef && <div className="font-mono">TrxID: {order.paymentRef}</div>}
              {order.trackingCode && (
                <div className="font-mono font-semibold text-[#C93E0E]">
                  Tracking: {order.trackingCode}
                </div>
              )}
              {order.promoCode && (
                <div className="font-mono text-emerald-700">Promo: {order.promoCode}</div>
              )}
              {order.notes && <div className="text-[#5A6068] pt-1">Note: {order.notes}</div>}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#F7F7F4] border-b-2 border-[#101214] font-mono text-[11px] uppercase">
                  <th className="py-2 px-2 text-left w-10">#</th>
                  <th className="py-2 px-2 text-left w-28">SKU</th>
                  <th className="py-2 px-2 text-left">Component</th>
                  <th className="py-2 px-2 text-right w-14">Qty</th>
                  <th className="py-2 px-2 text-right w-24">Unit</th>
                  <th className="py-2 px-2 text-right w-24">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAE6]">
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td className="py-2.5 px-2 font-mono text-[#5A6068]">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-2.5 px-2 font-mono font-semibold">{item.sku}</td>
                    <td className="py-2.5 px-2">
                      <div className="font-semibold">{item.title}</div>
                      {item.bulkDiscountPct ? (
                        <div className="text-[11px] text-emerald-700 font-mono">
                          Bulk tier discount: {item.bulkDiscountPct}% off
                        </div>
                      ) : null}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-right">{item.quantity}</td>
                    <td className="py-2.5 px-2 font-mono text-right">
                      {formatBdt(item.unitPrice)}
                    </td>
                    <td className="py-2.5 px-2 font-mono font-bold text-right">
                      {formatBdt(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ml-auto max-w-xs space-y-1.5 text-xs pt-2">
            <div className="flex justify-between text-[#5A6068]">
              <span>Items subtotal</span>
              <span className="font-mono tabular-nums">{formatBdt(order.itemsSubtotal)}</span>
            </div>
            {order.bulkSavings && order.bulkSavings > 0 ? (
              <div className="flex justify-between text-emerald-700">
                <span>Bulk tier savings (included)</span>
                <span className="font-mono tabular-nums">−{formatBdt(order.bulkSavings)}</span>
              </div>
            ) : null}
            {order.discountAmount && order.discountAmount > 0 ? (
              <div className="flex justify-between text-emerald-700">
                <span>Promo ({order.promoCode || 'PROMO'})</span>
                <span className="font-mono tabular-nums">−{formatBdt(order.discountAmount)}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-[#5A6068]">
              <span>Delivery ({order.deliveryZone === 'dhaka' ? 'Dhaka Metro' : 'Outside Dhaka'})</span>
              <span className="font-mono tabular-nums">
                {order.deliveryFee === 0 ? 'Free' : formatBdt(order.deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between text-base font-extrabold pt-2 border-t-2 border-[#101214]">
              <span>Grand Total</span>
              <span className="font-mono tabular-nums">{formatBdt(order.grandTotal)}</span>
            </div>
          </div>

          <div className="pt-4 border-t border-[#D5D7D2] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A6068]">
            <span className="font-mono">{qrPayload}</span>
            <span>3-day replacement window with unboxing video · +880 1577-098376</span>
          </div>
        </div>
      </div>
    </div>
  );
}
