import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  Minus,
  Plus,
  Printer,
  QrCode,
  ScanLine,
  Square,
  X,
} from 'lucide-react';
import type { ProductItem } from '../data/catalog';
import { formatBdt } from '../utils/commerce';
import {
  buildSkuQrPayload,
  generateSkuQrMatrix,
  type SkuQrPayloadMode,
} from '../utils/skuQr';
import { buildBatchQrSheetSvg, parseScannedSkuPayload } from '../utils/warehouseOps';
import { ProductVisual } from './ProductVisual';

export type WarehouseModalTab = 'scanner' | 'batch';

interface WarehouseToolsModalProps {
  isOpen: boolean;
  initialTab: WarehouseModalTab;
  products: ProductItem[];
  filteredProducts: ProductItem[];
  shortlist: Set<number>;
  driveProductImages: Record<number, string>;
  onClose: () => void;
  onSelectProduct: (productId: number) => void;
  onQuickAdd: (productId: number) => void;
  onAdjustStock: (product: ProductItem, nextStock: number) => Promise<void>;
}

const SAMPLE_SCANS = [
  'EMB-001',
  'EMB-023|BDT:110|QTY:37|HC-SR04 Distance Sensor',
  'https://electromartbd.bd/arduino-uno-r3-bangladesh',
];

export function WarehouseToolsModal({
  isOpen,
  initialTab,
  products,
  filteredProducts,
  shortlist,
  driveProductImages,
  onClose,
  onSelectProduct,
  onQuickAdd,
  onAdjustStock,
}: WarehouseToolsModalProps) {
  const [tab, setTab] = useState<WarehouseModalTab>(initialTab);
  const [scanInput, setScanInput] = useState('');
  const [customStockInput, setCustomStockInput] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  // Batch QR state
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set([0, 4, 22, 23, 28, 41]));
  const [payloadMode, setPayloadMode] = useState<SkuQrPayloadMode>('sku');
  const [columns, setColumns] = useState<2 | 3>(2);
  const [copies, setCopies] = useState<number>(1);
  const scanInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (tab === 'scanner') {
      window.setTimeout(() => scanInputRef.current?.focus(), 60);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, tab, onClose]);

  const scanResult = useMemo(
    () => parseScannedSkuPayload(scanInput, products),
    [scanInput, products]
  );

  useEffect(() => {
    if (scanResult.matched) {
      setCustomStockInput(String(scanResult.matched.stockCount));
    }
  }, [scanResult.matched]);

  const selectedBatchProducts = useMemo(
    () => products.filter((p) => selectedIds.has(p.i)),
    [products, selectedIds]
  );

  if (!isOpen) return null;

  const handleStockUpdate = async (product: ProductItem, nextCount: number) => {
    const clamped = Math.max(0, Math.min(99999, Math.round(nextCount)));
    setSavingStock(true);
    try {
      await onAdjustStock(product, clamped);
      setCustomStockInput(String(clamped));
    } finally {
      setSavingStock(false);
    }
  };

  const applyBatchPreset = (preset: 'filtered' | 'shortlist' | 'low-stock' | 'top6') => {
    if (preset === 'filtered') {
      setSelectedIds(new Set(filteredProducts.slice(0, 16).map((p) => p.i)));
    } else if (preset === 'shortlist') {
      setSelectedIds(new Set(Array.from(shortlist)));
    } else if (preset === 'low-stock') {
      setSelectedIds(new Set(products.filter((p) => p.stockCount <= 12).map((p) => p.i)));
    } else {
      setSelectedIds(new Set(products.slice(0, 6).map((p) => p.i)));
    }
  };

  const toggleBatchItem = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDownloadBatchSvg = () => {
    if (selectedBatchProducts.length === 0) return;
    const svg = buildBatchQrSheetSvg(selectedBatchProducts, {
      mode: payloadMode,
      columns,
      copiesPerSku: copies,
    });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `electromartbd-batch-qr-${selectedBatchProducts.length}skus.svg`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101214]/65 dark:bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="warehouse-tools-title"
      data-testid="warehouse-tools-modal"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#D5D7D2] dark:border-[#252932] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h2
              id="warehouse-tools-title"
              className="text-base font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-tight"
            >
              Warehouse Operations
            </h2>
            <div
              className="inline-flex border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] overflow-hidden"
              role="tablist"
              aria-label="Warehouse tool mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'scanner'}
                onClick={() => setTab('scanner')}
                className={`h-8 px-3 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  tab === 'scanner'
                    ? 'bg-[#101214] dark:bg-[#F2541B] text-white dark:text-[#101214]'
                    : 'bg-white dark:bg-[#181B20] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
                }`}
              >
                <ScanLine className="w-3.5 h-3.5" aria-hidden="true" />
                <span>SKU Scanner</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'batch'}
                onClick={() => setTab('batch')}
                className={`h-8 px-3 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border-l border-[#D5D7D2] dark:border-[#252932] ${
                  tab === 'batch'
                    ? 'bg-[#101214] dark:bg-[#F2541B] text-white dark:text-[#101214]'
                    : 'bg-white dark:bg-[#181B20] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Batch QR Sheet</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close warehouse tools"
            className="w-8 h-8 rounded-[2px] border border-[#D5D7D2] dark:border-[#2E3440] text-[#101214] dark:text-[#F3F4F6] hover:border-[#101214] dark:hover:border-[#555E6E] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {tab === 'scanner' ? (
            <div className="space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="sku-scanner-input"
                  className="block text-xs font-mono font-semibold text-[#5A6068] dark:text-[#9198A4]"
                >
                  Scan with 2D USB/Bluetooth reader or paste SKU / inventory QR payload
                </label>
                <div className="flex gap-2">
                  <input
                    ref={scanInputRef}
                    id="sku-scanner-input"
                    data-testid="sku-scanner-input"
                    type="text"
                    value={scanInput}
                    onChange={(e) => setScanInput(e.target.value)}
                    placeholder="e.g. EMB-001 or EMB-023|BDT:110|QTY:37|HC-SR04"
                    className="flex-1 h-11 px-3.5 rounded-[2px] bg-[#FAFAF8] dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] font-mono text-sm text-[#101214] dark:text-[#F3F4F6] focus:border-[#F2541B] focus:outline-none"
                  />
                  {scanInput && (
                    <button
                      type="button"
                      onClick={() => setScanInput('')}
                      className="h-11 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <span className="text-[#5A6068] dark:text-[#9198A4]">Test payloads:</span>
                  {SAMPLE_SCANS.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setScanInput(sample)}
                      className="px-2 py-1 rounded-[2px] bg-[#F2F2EF] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#2E3440] font-mono text-[11px] text-[#101214] dark:text-[#D5DAE3] hover:border-[#F2541B] transition-colors truncate max-w-[260px]"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>

              {scanResult.matched ? (
                <div
                  data-testid="sku-scan-result"
                  className="border border-[#101214] dark:border-[#363C47] bg-[#FAFAF8] dark:bg-[#14171C] rounded-[2px] p-5 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-20 h-20 rounded-[2px] bg-white border border-[#D5D7D2] dark:border-[#252932] overflow-hidden shrink-0">
                        <ProductVisual
                          product={scanResult.matched}
                          driveImageUrl={driveProductImages[scanResult.matched.i]}
                          compact
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428] font-semibold">
                          Matched ({scanResult.format.toUpperCase()}) · {scanResult.matched.sku}
                        </div>
                        <h3 className="text-lg font-extrabold text-[#101214] dark:text-[#F3F4F6] truncate">
                          {scanResult.matched.n}
                        </h3>
                        <div className="text-xs font-mono text-[#5A6068] dark:text-[#9198A4] mt-0.5">
                          {formatBdt(scanResult.matched.p)} · Live stock:{' '}
                          <strong className="text-[#101214] dark:text-[#F3F4F6]">
                            {scanResult.matched.stockCount} units
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProduct(scanResult.matched!.i);
                          onClose();
                        }}
                        className="h-9 px-3.5 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:border-[#101214] dark:hover:border-[#555E6E]"
                      >
                        Inspect SKU
                      </button>
                      {!scanResult.matched.safetyBlocked && (
                        <button
                          type="button"
                          onClick={() => onQuickAdd(scanResult.matched!.i)}
                          className="h-9 px-3.5 rounded-[2px] bg-[#F2541B] text-[#101214] text-xs font-bold hover:bg-[#FF6428] inline-flex items-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add to cart</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live Stock Adjustment Strip */}
                  <div className="pt-4 border-t border-[#D5D7D2] dark:border-[#252932] flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-mono text-[#5A6068] dark:text-[#9198A4]">
                      Quick Warehouse Stock Adjustment
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {[-5, -1, +1, +5, +10].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          disabled={savingStock}
                          onClick={() =>
                            void handleStockUpdate(
                              scanResult.matched!,
                              scanResult.matched!.stockCount + delta
                            )
                          }
                          className="h-8 px-2.5 rounded-[2px] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] font-mono text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:border-[#F2541B] disabled:opacity-50"
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </button>
                      ))}
                      <div className="flex items-center gap-1.5 ml-1">
                        <input
                          type="number"
                          min={0}
                          max={99999}
                          aria-label="Exact stock quantity"
                          value={customStockInput}
                          onChange={(e) => setCustomStockInput(e.target.value)}
                          className="w-20 h-8 px-2 rounded-[2px] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] font-mono text-xs text-[#101214] dark:text-[#F3F4F6]"
                        />
                        <button
                          type="button"
                          disabled={savingStock}
                          onClick={() =>
                            void handleStockUpdate(
                              scanResult.matched!,
                              Number(customStockInput || 0)
                            )
                          }
                          className="h-8 px-3 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-semibold hover:bg-[#F2541B] hover:text-[#101214] disabled:opacity-50"
                        >
                          {savingStock ? 'Saving…' : 'Set'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : scanInput.trim().length > 0 ? (
                <div className="border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-8 text-center text-sm text-[#5A6068] dark:text-[#9198A4]">
                  No catalog SKU matched <span className="font-mono font-semibold text-[#101214] dark:text-[#F3F4F6]">{scanResult.extractedToken}</span>.
                </div>
              ) : (
                <div className="border border-dashed border-[#B8BCB5] dark:border-[#363C47] rounded-[2px] p-8 text-center space-y-2">
                  <ScanLine className="w-7 h-7 text-[#C93E0E] dark:text-[#FF6428] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#101214] dark:text-[#F3F4F6]">
                    Ready for warehouse barcode or QR scan
                  </p>
                  <p className="text-xs text-[#5A6068] dark:text-[#9198A4] max-w-md mx-auto">
                    Point any USB/Bluetooth 2D scanner at an ElectroMartBD SKU sticker, or click a test payload above to inspect and update live stock instantly.
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* BATCH QR LABEL SHEET BUILDER */
            <div className="space-y-5">
              {/* Configuration Controls */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-[#FAFAF8] dark:bg-[#14171C] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-4">
                <div>
                  <div className="text-[11px] font-mono text-[#5A6068] dark:text-[#9198A4] mb-1.5">
                    Quick Selection
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        ['top6', 'Top 6'],
                        ['filtered', `Filtered (${Math.min(16, filteredProducts.length)})`],
                        ['low-stock', 'Low stock'],
                        ['shortlist', `Saved (${shortlist.size})`],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => applyBatchPreset(id)}
                        className="px-2 py-1 text-[11px] font-semibold rounded-[2px] bg-white dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#2E3440] text-[#101214] dark:text-[#F3F4F6] hover:border-[#F2541B]"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="batch-qr-mode"
                    className="block text-[11px] font-mono text-[#5A6068] dark:text-[#9198A4] mb-1.5"
                  >
                    QR Payload Format
                  </label>
                  <select
                    id="batch-qr-mode"
                    value={payloadMode}
                    onChange={(e) => setPayloadMode(e.target.value as SkuQrPayloadMode)}
                    className="w-full h-9 px-2.5 rounded-[2px] bg-white dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-medium text-[#101214] dark:text-[#F3F4F6]"
                  >
                    <option value="sku">SKU only (EMB-001)</option>
                    <option value="inventory">Inventory tag (SKU|BDT|QTY)</option>
                    <option value="url">Product URL</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="batch-qr-cols"
                    className="block text-[11px] font-mono text-[#5A6068] dark:text-[#9198A4] mb-1.5"
                  >
                    Sheet Density (A4)
                  </label>
                  <select
                    id="batch-qr-cols"
                    value={String(columns)}
                    onChange={(e) => setColumns(Number(e.target.value) === 3 ? 3 : 2)}
                    className="w-full h-9 px-2.5 rounded-[2px] bg-white dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-medium text-[#101214] dark:text-[#F3F4F6]"
                  >
                    <option value="2">2 Cols · Large Bin</option>
                    <option value="3">3 Cols · Compact</option>
                  </select>
                </div>

                <div>
                  <div className="text-[11px] font-mono text-[#5A6068] dark:text-[#9198A4] mb-1.5">
                    Copies per SKU
                  </div>
                  <div className="inline-flex items-center border border-[#B8BCB5] dark:border-[#363C47] rounded-[2px] h-9 bg-white dark:bg-[#181B20]">
                    <button
                      type="button"
                      onClick={() => setCopies((c) => Math.max(1, c - 1))}
                      aria-label="Decrease label copies"
                      className="w-9 h-full flex items-center justify-center text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#22262E]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-10 text-center font-mono text-xs font-bold text-[#101214] dark:text-[#F3F4F6]">
                      {copies}×
                    </span>
                    <button
                      type="button"
                      onClick={() => setCopies((c) => Math.min(4, c + 1))}
                      aria-label="Increase label copies"
                      className="w-9 h-full flex items-center justify-center text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#22262E]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* SKU Picker Checklist + Live Preview Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] max-h-[340px] overflow-y-auto divide-y divide-[#EAEAE6] dark:divide-[#20242C]">
                  {products.map((item) => {
                    const checked = selectedIds.has(item.i);
                    return (
                      <button
                        key={item.i}
                        type="button"
                        onClick={() => toggleBatchItem(item.i)}
                        className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-[#FAFAF8] dark:hover:bg-[#181B20] transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-[#F2541B] shrink-0" aria-hidden="true" />
                          ) : (
                            <Square className="w-4 h-4 text-[#9198A4] shrink-0" aria-hidden="true" />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] font-mono text-[#5A6068] dark:text-[#9198A4]">
                              {item.sku} · Qty {item.stockCount}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] shrink-0">
                          {formatBdt(item.p)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-7 space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono text-[#5A6068] dark:text-[#9198A4]">
                    <span>
                      Sheet Preview · {selectedBatchProducts.length * copies} label
                      {selectedBatchProducts.length * copies === 1 ? '' : 's'}
                    </span>
                    <span>ISO/IEC 18004 · ECC-M</span>
                  </div>

                  {selectedBatchProducts.length === 0 ? (
                    <div className="border border-dashed border-[#B8BCB5] dark:border-[#363C47] rounded-[2px] p-10 text-center text-xs text-[#5A6068] dark:text-[#9198A4]">
                      Select one or more SKUs on the left to generate a printable warehouse label sheet.
                    </div>
                  ) : (
                    <div
                      className={`grid gap-2.5 max-h-[300px] overflow-y-auto p-3 bg-[#F2F2EF] dark:bg-[#0D0F12] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] ${
                        columns === 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
                      }`}
                    >
                      {selectedBatchProducts.slice(0, 12).map((item) => {
                        const payload = buildSkuQrPayload(item, payloadMode);
                        const matrix = generateSkuQrMatrix(payload, 2);
                        const vb = matrix.size + matrix.quietZone * 2;
                        return (
                          <div
                            key={item.i}
                            className="bg-white text-[#101214] border border-[#101214] rounded-[2px] p-2.5 flex items-center gap-2.5"
                          >
                            <svg
                              viewBox={`0 0 ${vb} ${vb}`}
                              className="w-14 h-14 shrink-0 block border border-[#EAEAE6]"
                              shapeRendering="crispEdges"
                            >
                              <rect width={vb} height={vb} fill="#FFFFFF" />
                              <path d={matrix.pathData} fill="#101214" />
                            </svg>
                            <div className="min-w-0 flex-1">
                              <div className="font-mono text-xs font-bold truncate">{item.sku}</div>
                              <div className="text-[11px] font-semibold truncate">{item.title}</div>
                              <div className="font-mono text-[10px] text-[#5A6068] mt-1">
                                {formatBdt(item.p)} · QTY {item.stockCount}
                                {copies > 1 ? ` · ×${copies}` : ''}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={selectedBatchProducts.length === 0}
                      onClick={() => window.print()}
                      className="h-10 px-4 rounded-[2px] border border-[#101214] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] inline-flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Print Preview</span>
                    </button>
                    <button
                      type="button"
                      disabled={selectedBatchProducts.length === 0}
                      onClick={handleDownloadBatchSvg}
                      className="h-10 px-5 rounded-[2px] bg-[#F2541B] text-[#101214] text-xs font-bold hover:bg-[#FF6428] inline-flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download A4 Batch SVG ({selectedBatchProducts.length * copies})</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
