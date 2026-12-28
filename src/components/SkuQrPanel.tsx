import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, QrCode } from 'lucide-react';
import type { ProductItem } from '../data/catalog';
import {
  buildSkuQrPayload,
  buildWarehouseLabelSvg,
  generateSkuQrMatrix,
  generateSkuQrPngDataUrl,
  type SkuQrPayloadMode,
} from '../utils/skuQr';

interface SkuQrPanelProps {
  product: ProductItem;
}

const PAYLOAD_MODES: Array<{ id: SkuQrPayloadMode; label: string }> = [
  { id: 'sku', label: 'SKU' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'url', label: 'URL' },
];

export function SkuQrPanel({ product }: SkuQrPanelProps) {
  const [mode, setMode] = useState<SkuQrPayloadMode>('sku');
  const [copied, setCopied] = useState(false);
  const [downloadingPng, setDownloadingPng] = useState(false);

  const payload = useMemo(() => buildSkuQrPayload(product, mode), [product, mode]);
  const matrix = useMemo(() => generateSkuQrMatrix(payload, 3), [payload]);
  const totalViewBox = matrix.size + matrix.quietZone * 2;

  const handleCopyPayload = async () => {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadPng = async () => {
    setDownloadingPng(true);
    try {
      const dataUrl = await generateSkuQrPngDataUrl(payload, 512);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${product.sku.toLowerCase()}-qr-${mode}.png`;
      link.click();
    } finally {
      setDownloadingPng(false);
    }
  };

  const handleDownloadLabelSvg = () => {
    const svgMarkup = buildWarehouseLabelSvg(product, mode);
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${product.sku.toLowerCase()}-warehouse-label.svg`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section
      className="border border-[#D5D7D2] dark:border-[#252932] bg-[#FAFAF8] dark:bg-[#14171C] rounded-[2px] overflow-hidden"
      aria-label="Warehouse SKU QR code"
      data-testid="sku-qr-panel"
    >
      <div className="px-4 py-2.5 border-b border-[#D5D7D2] dark:border-[#252932] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#101214] dark:text-[#F3F4F6]">
          <QrCode className="w-3.5 h-3.5 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
          <span>Warehouse SKU QR</span>
        </div>
        <div className="text-[11px] font-mono tabular-nums text-[#5A6068] dark:text-[#9198A4] whitespace-nowrap">
          {product.sku} · V{matrix.version} · ECC-M
        </div>
      </div>

      <div className="p-4 grid grid-cols-1 sm:grid-cols-[132px_1fr] gap-4 items-center">
        {/* High-contrast pure optical scan plate (always dark-on-white for reliable 2D barcode readers) */}
        <div className="w-[132px] h-[132px] mx-auto sm:mx-0 bg-white border border-[#101214] dark:border-[#363C47] rounded-[2px] p-1.5 flex items-center justify-center shrink-0">
          <svg
            viewBox={`0 0 ${totalViewBox} ${totalViewBox}`}
            className="w-full h-full block"
            role="img"
            aria-label={`Scannable QR code for ${product.sku}`}
            shapeRendering="crispEdges"
            data-testid="sku-qr-svg"
          >
            <rect width={totalViewBox} height={totalViewBox} fill="#FFFFFF" />
            <path d={matrix.pathData} fill="#101214" />
          </svg>
        </div>

        <div className="space-y-2.5 min-w-0">
          <div
            className="grid grid-cols-3 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]"
            role="group"
            aria-label="QR code payload format"
          >
            {PAYLOAD_MODES.map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMode(item.id)}
                  className={`h-8 px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214]'
                      : 'bg-white dark:bg-[#111317] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div
            data-testid="sku-qr-payload"
            title={payload}
            className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] px-2.5 py-1.5 font-mono text-[11px] text-[#101214] dark:text-[#E5E7EB] truncate"
          >
            {payload}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyPayload()}
              className="h-8 px-2.5 rounded-[2px] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:border-[#101214] dark:hover:border-[#555E6E] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              type="button"
              disabled={downloadingPng}
              onClick={() => void handleDownloadPng()}
              className="h-8 px-2.5 rounded-[2px] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:border-[#101214] dark:hover:border-[#555E6E] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{downloadingPng ? 'Saving…' : 'QR PNG'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadLabelSvg}
              className="h-8 px-2.5 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-semibold hover:bg-[#F2541B] dark:hover:bg-[#FF6428] hover:text-[#101214] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Label SVG</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
