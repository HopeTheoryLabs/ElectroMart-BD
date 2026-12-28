import React, { useEffect } from 'react';
import { Plus, Scale, Trash2, X } from 'lucide-react';
import type { ProductItem } from '../data/catalog';
import { formatBdt } from '../utils/commerce';
import { extractComparisonProfile } from '../utils/recommendations';
import { ProductVisual } from './ProductVisual';

interface CompareModalProps {
  isOpen: boolean;
  products: ProductItem[];
  driveProductImages: Record<number, string>;
  onClose: () => void;
  onRemoveProduct: (productId: number) => void;
  onClearAll: () => void;
  onAddToCart: (productId: number) => void;
  onInspectProduct: (productId: number) => void;
}

export function CompareModal({
  isOpen,
  products,
  driveProductImages,
  onClose,
  onRemoveProduct,
  onClearAll,
  onAddToCart,
  onInspectProduct,
}: CompareModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const lowestPrice = products.length > 0 ? Math.min(...products.map((p) => p.p)) : 0;
  const profiles = products.map((p) => ({ product: p, spec: extractComparisonProfile(p) }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101214]/65 dark:bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      data-testid="compare-modal"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-5xl max-h-[90vh] bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#D5D7D2] dark:border-[#252932] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Scale className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
            <h2
              id="compare-modal-title"
              className="text-base font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-tight"
            >
              Side-by-Side Component Comparison ({products.length}/4)
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {products.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="h-8 px-3 rounded-[2px] border border-[#D5D7D2] dark:border-[#2E3440] text-xs font-semibold text-[#5A6068] dark:text-[#9198A4] hover:text-red-600 dark:hover:text-red-400"
              >
                Clear all
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close component comparison"
              className="w-8 h-8 rounded-[2px] border border-[#D5D7D2] dark:border-[#2E3440] text-[#101214] dark:text-[#F3F4F6] hover:border-[#101214] dark:hover:border-[#555E6E] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-auto flex-1 p-6">
          {products.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#5A6068] dark:text-[#9198A4]">
              Pin up to 4 components from the catalog grid to compare electrical specs, bulk tiers, and live stock side by side.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr>
                    <th className="w-36 p-3 border border-[#D5D7D2] dark:border-[#252932] bg-[#FAFAF8] dark:bg-[#14171C] font-mono text-[11px] text-[#5A6068] dark:text-[#9198A4] align-top">
                      Parameter
                    </th>
                    {profiles.map(({ product }) => (
                      <th
                        key={product.i}
                        className="min-w-[200px] p-3 border border-[#D5D7D2] dark:border-[#252932] bg-white dark:bg-[#111317] align-top"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-mono text-[11px] text-[#5A6068] dark:text-[#9198A4]">
                              {product.sku} · {product.group}
                            </span>
                            <button
                              type="button"
                              onClick={() => onRemoveProduct(product.i)}
                              aria-label={`Remove ${product.title} from comparison`}
                              className="text-[#5A6068] hover:text-red-600 dark:hover:text-red-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="h-28 bg-white dark:bg-[#14171C] border border-[#EAEAE6] dark:border-[#20242C] rounded-[2px] overflow-hidden">
                            <ProductVisual
                              product={product}
                              driveImageUrl={driveProductImages[product.i]}
                              compact
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onInspectProduct(product.i);
                              onClose();
                            }}
                            className="text-left text-sm font-bold text-[#101214] dark:text-[#F3F4F6] hover:text-[#C93E0E] dark:hover:text-[#FF6428] leading-snug block"
                          >
                            {product.title}
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-[#101214] dark:text-[#D5DAE3]">
                  <tr>
                    <td className="p-3 border border-[#D5D7D2] dark:border-[#252932] bg-[#FAFAF8] dark:bg-[#14171C] font-mono text-[#5A6068] dark:text-[#9198A4]">
                      Unit Price
                    </td>
                    {profiles.map(({ product }) => (
                      <td
                        key={product.i}
                        className="p-3 border border-[#D5D7D2] dark:border-[#252932] font-mono font-bold text-sm tabular-nums"
                      >
                        <span>{formatBdt(product.p)}</span>
                        {products.length > 1 && product.p === lowestPrice && (
                          <span className="ml-2 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                            Lowest
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 border border-[#D5D7D2] dark:border-[#252932] bg-[#FAFAF8] dark:bg-[#14171C] font-mono text-[#5A6068] dark:text-[#9198A4]">
                      Bulk Tiers
                    </td>
                    {profiles.map(({ product, spec }) => (
                      <td
                        key={product.i}
                        className="p-3 border border-[#D5D7D2] dark:border-[#252932] font-mono text-[11px]"
                      >
                        {spec.bulkTier}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 border border-[#D5D7D2] dark:border-[#252932] bg-[#FAFAF8] dark:bg-[#14171C] font-mono text-[#5A6068] dark:text-[#9198A4]">
                      Live Stock
                    </td>
                    {profiles.map(({ product }) => (
                      <td
                        key={product.i}
                        className="p-3 border border-[#D5D7D2] dark:border-[#252932] font-mono"
                      >
                        {product.safetyBlocked
                          ? 'Safety verification required'
                          : product.stockCount > 0
                            ? `${product.stockCount} units in Dhaka`
                            : 'Out of stock'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 border border-[#D5D7D2] dark:border-[#252932] bg-[#FAFAF8] dark:bg-[#14171C] font-mono text-[#5A6068] dark:text-[#9198A4]">
                      Voltage / Rail
                    </td>
                    {profiles.map(({ product, spec }) => (
                      <td
                        key={product.i}
                        className="p-3 border border-[#D5D7D2] dark:border-[#252932] font-mono"
                      >
                        {spec.voltage}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 border border-[#D5D7D2] dark:border-[#252932] bg-[#FAFAF8] dark:bg-[#14171C] font-mono text-[#5A6068] dark:text-[#9198A4]">
                      Interface
                    </td>
                    {profiles.map(({ product, spec }) => (
                      <td
                        key={product.i}
                        className="p-3 border border-[#D5D7D2] dark:border-[#252932] font-mono"
                      >
                        {spec.interfaceBus}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 border border-[#D5D7D2] dark:border-[#252932] bg-[#FAFAF8] dark:bg-[#14171C] font-mono text-[#5A6068] dark:text-[#9198A4]">
                      Primary Spec
                    </td>
                    {profiles.map(({ product, spec }) => (
                      <td
                        key={product.i}
                        className="p-3 border border-[#D5D7D2] dark:border-[#252932] leading-relaxed"
                      >
                        {spec.keySpec}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 border border-[#D5D7D2] dark:border-[#252932] bg-[#FAFAF8] dark:bg-[#14171C] font-mono text-[#5A6068] dark:text-[#9198A4]">
                      In the Box
                    </td>
                    {profiles.map(({ product }) => (
                      <td
                        key={product.i}
                        className="p-3 border border-[#D5D7D2] dark:border-[#252932] leading-relaxed"
                      >
                        {product.box || 'Single hardware component'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 border border-[#D5D7D2] dark:border-[#252932] bg-[#FAFAF8] dark:bg-[#14171C] font-mono text-[#5A6068] dark:text-[#9198A4]">
                      Action
                    </td>
                    {profiles.map(({ product }) => (
                      <td key={product.i} className="p-3 border border-[#D5D7D2] dark:border-[#252932]">
                        <button
                          type="button"
                          disabled={product.safetyBlocked}
                          onClick={() => onAddToCart(product.i)}
                          className="w-full h-9 px-3 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-bold hover:bg-[#F2541B] dark:hover:bg-[#FF6428] hover:text-[#101214] inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add to cart</span>
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
