import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ExternalLink,
  HardDrive,
  Heart,
  Layers,
  PackageCheck,
  Plus,
  Scale,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ProductItem } from '../data/catalog';
import { formatBdt, formatBdtBangla } from '../utils/commerce';
import { getCompatibleProducts } from '../utils/recommendations';
import { ProductVisual } from './ProductVisual';
import { SkuQrPanel } from './SkuQrPanel';

interface ProductDetailDrawerProps {
  productId: number | null;
  allProducts: ProductItem[];
  productLookup: Record<number, ProductItem>;
  driveProductImages: Record<number, string>;
  shortlist: Set<number>;
  compareIds: Set<number>;
  onClose: () => void;
  onSelectProduct: (productId: number) => void;
  onAddToCart: (productId: number) => void;
  onQuickAddKeepOpen: (productId: number) => void;
  onToggleShortlist: (productId: number) => void;
  onToggleCompare: (productId: number) => void;
  onAdjustStock: (product: ProductItem, nextStock: number) => Promise<void>;
  onOpenStudioForProduct: (product: ProductItem) => void;
  onAssignDriveImageForProduct: (productId: number) => void;
}

export function ProductDetailDrawer({
  productId,
  allProducts,
  productLookup,
  driveProductImages,
  shortlist,
  compareIds,
  onClose,
  onSelectProduct,
  onAddToCart,
  onQuickAddKeepOpen,
  onToggleShortlist,
  onToggleCompare,
  onAdjustStock,
  onOpenStudioForProduct,
  onAssignDriveImageForProduct,
}: ProductDetailDrawerProps) {
  const [withUno, setWithUno] = useState(false);
  const [stockDraft, setStockDraft] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  useEffect(() => {
    if (productId === 49 || productId === 50) {
      setWithUno(true);
    } else {
      setWithUno(false);
    }
  }, [productId]);

  useEffect(() => {
    if (productId === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [productId, onClose]);

  const isRobotKit = productId === 48 || productId === 49;
  const isRfidKit = productId === 47 || productId === 50;
  const hasUnoToggle = isRobotKit || isRfidKit;

  const resolvedId =
    productId === null
      ? null
      : isRobotKit
        ? withUno
          ? 49
          : 48
        : isRfidKit
          ? withUno
            ? 50
            : 47
          : productId;

  const product = resolvedId !== null ? productLookup[resolvedId] : undefined;

  useEffect(() => {
    if (product) {
      setStockDraft(String(product.stockCount));
    }
  }, [product]);

  const compatibleSuggestions = useMemo(
    () => (product ? getCompatibleProducts(product, allProducts, 3) : []),
    [product, allProducts]
  );

  if (productId === null || !product) return null;

  const baseId = product.baseId ?? product.i;
  const isSaved = shortlist.has(baseId);
  const isCompared = compareIds.has(baseId);
  const driveImg = driveProductImages[product.i] || driveProductImages[baseId];

  const handleStockAdjust = async (nextCount: number) => {
    const clamped = Math.max(0, Math.min(99999, Math.round(nextCount)));
    setSavingStock(true);
    try {
      await onAdjustStock(product, clamped);
      setStockDraft(String(clamped));
    } finally {
      setSavingStock(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#101214]/55 dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-drawer-title"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-xl bg-white dark:bg-[#111317] h-full overflow-y-auto flex flex-col border-l border-[#D5D7D2] dark:border-[#252932]">
        <div className="sticky top-0 z-10 bg-white dark:bg-[#111317] border-b border-[#D5D7D2] dark:border-[#252932] px-6 h-14 flex items-center justify-between gap-4">
          <div className="text-xs font-mono text-[#5A6068] dark:text-[#9198A4] truncate">
            {product.sku} · {product.group}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleCompare(baseId)}
              aria-label={isCompared ? `Remove ${product.title} from comparison` : `Compare ${product.title}`}
              aria-pressed={isCompared}
              title={isCompared ? 'Pinned for comparison' : 'Pin to compare'}
              className={`w-8 h-8 rounded-[2px] border flex items-center justify-center transition-colors ${
                isCompared
                  ? 'bg-[#101214] dark:bg-[#F2541B] border-[#101214] dark:border-[#F2541B] text-[#FF6428] dark:text-[#101214]'
                  : 'border-[#D5D7D2] dark:border-[#2E3440] text-[#5A6068] dark:text-[#9198A4] hover:border-[#101214] dark:hover:border-[#555E6E]'
              }`}
            >
              <Scale className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleShortlist(baseId)}
              aria-label={isSaved ? `Remove ${product.title} from shortlist` : `Save ${product.title} to shortlist`}
              aria-pressed={isSaved}
              className="w-8 h-8 rounded-[2px] border border-[#D5D7D2] dark:border-[#2E3440] text-[#101214] dark:text-[#F3F4F6] hover:border-[#101214] dark:hover:border-[#555E6E] flex items-center justify-center transition-colors"
            >
              <Heart
                className={`w-4 h-4 ${isSaved ? 'fill-[#F2541B] text-[#F2541B]' : 'text-[#5A6068] dark:text-[#9198A4]'}`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="w-8 h-8 rounded-[2px] border border-[#D5D7D2] dark:border-[#2E3440] text-[#101214] dark:text-[#F3F4F6] hover:border-[#101214] dark:hover:border-[#555E6E] flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 flex-1">
          <div className="aspect-[4/3] w-full rounded-[2px] overflow-hidden bg-white dark:bg-[#14171C] border border-[#D5D7D2] dark:border-[#252932]">
            <ProductVisual product={product} driveImageUrl={driveImg} />
          </div>

          {/* Contiguous Purchase Module */}
          <div className="space-y-4">
            <div>
              <h2
                id="pdp-drawer-title"
                className="text-2xl font-extrabold text-[#101214] dark:text-[#F3F4F6] leading-snug tracking-[-0.02em]"
              >
                {product.n}
              </h2>
              <div className="mt-3 pt-3 border-t border-[#EAEAE6] dark:border-[#20242C] flex items-baseline justify-between gap-4">
                <span className="text-2xl font-bold font-mono tabular-nums text-[#101214] dark:text-[#F3F4F6]">
                  {formatBdt(product.p)}
                </span>
                <span
                  data-testid="pdp-live-stock"
                  className={`text-xs font-mono ${
                    product.stockCount === 0
                      ? 'text-red-600 dark:text-red-400 font-semibold'
                      : 'text-[#5A6068] dark:text-[#9198A4]'
                  }`}
                >
                  {product.safetyBlocked
                    ? 'Safety review required'
                    : product.stockCount === 0
                      ? 'Out of stock · Restock required'
                      : `In stock (${product.stockCount}) · Dhaka dispatch`}
                </span>
              </div>
              {!product.safetyBlocked && (
                <div className="mt-2 text-[11px] font-mono text-[#5A6068] dark:text-[#9198A4] flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-[#C93E0E] dark:text-[#FF6428] font-semibold">Bulk tiers:</span>
                  <span>5+ units {formatBdt(Math.round(product.p * 0.95))} (−5%)</span>
                  <span aria-hidden="true">·</span>
                  <span>10+ units {formatBdt(Math.round(product.p * 0.9))} (−10%)</span>
                </div>
              )}
            </div>

            {hasUnoToggle && (
              <div className="space-y-2.5 pt-3 border-t border-[#EAEAE6] dark:border-[#20242C]">
                <div className="text-xs font-medium text-[#5A6068] dark:text-[#9198A4]">
                  Select kit configuration
                </div>
                <div
                  className="grid grid-cols-2 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]"
                  role="group"
                  aria-label="Arduino Uno bundle option"
                >
                  <button
                    type="button"
                    aria-pressed={!withUno}
                    onClick={() => setWithUno(false)}
                    className={`h-10 px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      !withUno
                        ? 'bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214]'
                        : 'bg-white dark:bg-[#111317] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    Without Arduino
                  </button>
                  <button
                    type="button"
                    aria-pressed={withUno}
                    onClick={() => setWithUno(true)}
                    className={`h-10 px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      withUno
                        ? 'bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214]'
                        : 'bg-white dark:bg-[#111317] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    With Arduino Uno
                  </button>
                </div>
                <div className="text-xs text-[#5A6068] dark:text-[#9198A4]" lang="bn">
                  {withUno ? 'আরডুইনো উনোসহ' : 'আরডুইনো ছাড়া'} ·{' '}
                  <span className="font-mono font-semibold text-[#101214] dark:text-[#F3F4F6]">
                    {formatBdtBangla(product.p)}
                  </span>
                </div>
              </div>
            )}

            {product.warning && (
              <div
                className={`rounded-[2px] border p-4 text-sm leading-relaxed flex items-start gap-3 ${
                  product.safetyBlocked
                    ? 'bg-red-50/70 dark:bg-red-950/30 border-red-300 dark:border-red-900/60 text-red-950 dark:text-red-200'
                    : 'bg-[#FBF6F3] dark:bg-[#211712] border-[#E8C5B3] dark:border-[#573321] text-[#101214] dark:text-[#F3F4F6]'
                }`}
              >
                {product.safetyBlocked ? (
                  <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div>
                  <div className="text-xs font-bold mb-0.5">
                    {product.safetyBlocked ? 'Safety block — verification required' : 'Verify before ordering'}
                  </div>
                  <p className="text-xs text-[#5A6068] dark:text-[#C4CAD4]">{product.warning}</p>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              {product.safetyBlocked ? (
                <button
                  type="button"
                  disabled
                  className="flex-1 h-11 px-5 rounded-[2px] bg-[#EAEAE6] dark:bg-[#181B20] text-[#5A6068] dark:text-[#9198A4] text-xs font-semibold cursor-not-allowed whitespace-nowrap"
                >
                  Direct cart add disabled for safety
                </button>
              ) : (
                <button
                  type="button"
                  disabled={product.stockCount <= 0}
                  onClick={() => onAddToCart(product.i)}
                  className="flex-1 h-11 px-5 rounded-[2px] bg-[#F2541B] text-[#101214] text-sm font-bold hover:bg-[#FF6428] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {product.stockCount <= 0
                      ? 'Out of stock'
                      : `Add to cart · ${formatBdt(product.p)}`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onAssignDriveImageForProduct(baseId);
                  onClose();
                }}
                className="h-11 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] text-xs font-semibold hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <HardDrive className="w-3.5 h-3.5 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
                <span>Drive photo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenStudioForProduct(product);
                  onClose();
                }}
                className="h-11 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] text-xs font-semibold hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Studio</span>
              </button>
            </div>
          </div>

          <div className="border-t border-[#D5D7D2] dark:border-[#252932] pt-5 space-y-5">
            <SkuQrPanel product={product} />

            {/* Live Warehouse Inventory Adjustment */}
            <section
              className="border border-[#D5D7D2] dark:border-[#252932] bg-[#FAFAF8] dark:bg-[#14171C] rounded-[2px] p-4 space-y-3"
              aria-label="Live warehouse inventory control"
              data-testid="pdp-stock-control"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#101214] dark:text-[#F3F4F6]">
                  <PackageCheck className="w-3.5 h-3.5 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
                  <span>Live Inventory Stock</span>
                </div>
                <span className="text-[11px] font-mono text-[#5A6068] dark:text-[#9198A4]">
                  {product.sku} · {product.stockCount} on shelf
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[-5, -1, +1, +5, +10].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    disabled={savingStock}
                    onClick={() => void handleStockAdjust(product.stockCount + delta)}
                    className="h-8 px-2.5 rounded-[2px] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] font-mono text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:border-[#F2541B] disabled:opacity-50"
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                ))}
                <div className="flex items-center gap-1.5 ml-auto">
                  <input
                    type="number"
                    min={0}
                    max={99999}
                    aria-label="Set exact stock count"
                    value={stockDraft}
                    onChange={(e) => setStockDraft(e.target.value)}
                    className="w-16 h-8 px-2 rounded-[2px] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] font-mono text-xs text-[#101214] dark:text-[#F3F4F6]"
                  />
                  <button
                    type="button"
                    disabled={savingStock}
                    onClick={() => void handleStockAdjust(Number(stockDraft || 0))}
                    className="h-8 px-3 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-semibold hover:bg-[#F2541B] hover:text-[#101214] disabled:opacity-50"
                  >
                    {savingStock ? '…' : 'Set'}
                  </button>
                </div>
              </div>
            </section>

            <div>
              <h3 className="text-xs font-mono font-semibold text-[#5A6068] dark:text-[#9198A4] mb-1.5">
                Package contents
              </h3>
              <p className="text-sm text-[#101214] dark:text-[#D5DAE3] leading-relaxed">
                {product.box || 'Single component listing — confirm headers, cables, or pack quantity before dispatch.'}
              </p>
            </div>

            {product.list.length > 0 && (
              <div>
                <h3 className="text-xs font-mono font-semibold text-[#5A6068] dark:text-[#9198A4] mb-2">
                  Technical specifications
                </h3>
                <ul className="divide-y divide-[#EAEAE6] dark:divide-[#20242C] border-y border-[#EAEAE6] dark:border-[#20242C] text-sm text-[#101214] dark:text-[#D5DAE3]">
                  {product.list.map((spec, idx) => (
                    <li key={idx} className="py-2 flex items-start gap-3">
                      <span className="text-[#C93E0E] dark:text-[#FF6428] font-mono text-xs mt-0.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{spec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Compatibility Suggestions ("Pairs Well With") */}
            {compatibleSuggestions.length > 0 && (
              <div data-testid="pdp-compatible-parts" className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-[#5A6068] dark:text-[#9198A4]">
                  <Layers className="w-3.5 h-3.5 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
                  <span>Compatible Hardware · Pairs Well With</span>
                </div>
                <div className="divide-y divide-[#D5D7D2] dark:divide-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
                  {compatibleSuggestions.map(({ product: paired, reason }) => (
                    <div
                      key={paired.i}
                      className="p-3 flex items-center justify-between gap-3 bg-[#FAFAF8] dark:bg-[#14171C]"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectProduct(paired.i)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                      >
                        <div className="w-11 h-11 rounded-[2px] bg-white border border-[#D5D7D2] dark:border-[#252932] overflow-hidden shrink-0">
                          <ProductVisual
                            product={paired}
                            driveImageUrl={driveProductImages[paired.i]}
                            compact
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#101214] dark:text-[#F3F4F6] group-hover:text-[#C93E0E] dark:group-hover:text-[#FF6428] truncate">
                            {paired.title}
                          </div>
                          <div className="text-[11px] text-[#5A6068] dark:text-[#9198A4] truncate">
                            {reason}
                          </div>
                          <div className="text-[11px] font-mono text-[#101214] dark:text-[#D5DAE3] font-semibold mt-0.5">
                            {paired.sku} · {formatBdt(paired.p)}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAddKeepOpen(paired.i)}
                        aria-label={`Add compatible ${paired.title} to cart`}
                        className="h-8 px-2.5 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-semibold hover:bg-[#F2541B] hover:text-[#101214] inline-flex items-center gap-1 shrink-0"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        <span>Add</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-between text-xs text-[#5A6068] dark:text-[#9198A4]">
              <span className="font-mono">Ref: {product.u}</span>
              <a
                href={`https://electromartbd.bd/${product.u}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#C93E0E] dark:text-[#FF6428] hover:underline inline-flex items-center gap-1 font-semibold whitespace-nowrap"
              >
                <span>Live reference</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
