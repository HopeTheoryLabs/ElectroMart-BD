import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  HardDrive,
  Heart,
  Plus,
  QrCode,
  RotateCcw,
  Scale,
  ScanLine,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  CATEGORIES,
  HERO_IMAGE,
  type CatalogCategory,
  type ProductItem,
} from '../data/catalog';
import {
  filterAndSortCatalog,
  formatBdt,
  type SortMode,
} from '../utils/commerce';
import { ProductVisual } from './ProductVisual';

interface StorefrontCatalogProps {
  products: ProductItem[];
  shortlist: Set<number>;
  compareIds: Set<number>;
  heroImageOverride?: string;
  driveProductImages: Record<number, string>;
  hasWorkspaceToken: boolean;
  onSelectProduct: (productId: number) => void;
  onQuickAdd: (productId: number) => void;
  onToggleShortlist: (productId: number) => void;
  onToggleCompare: (productId: number) => void;
  onOpenCompareModal: () => void;
  onClearCompare: () => void;
  onOpenWarehouseTools: (tab: 'scanner' | 'batch', filteredProducts: ProductItem[]) => void;
  onNavigateProjects: () => void;
  onNavigateWorkspace: () => void;
  onNavigateOrders: () => void;
}

export function StorefrontCatalog({
  products,
  shortlist,
  compareIds,
  heroImageOverride,
  driveProductImages,
  hasWorkspaceToken,
  onSelectProduct,
  onQuickAdd,
  onToggleShortlist,
  onToggleCompare,
  onOpenCompareModal,
  onClearCompare,
  onOpenWarehouseTools,
  onNavigateProjects,
  onNavigateWorkspace,
  onNavigateOrders,
}: StorefrontCatalogProps) {
  const [category, setCategory] = useState<CatalogCategory>('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [onlyShortlist, setOnlyShortlist] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filtered = filterAndSortCatalog(products, category, query, sort, {
    inStockOnly,
    maxPriceBdt: maxPrice,
  }).filter((item) => (onlyShortlist ? shortlist.has(item.i) : true));

  const hasActiveFilter =
    query.trim().length > 0 ||
    category !== 'All' ||
    sort !== 'featured' ||
    onlyShortlist ||
    inStockOnly ||
    maxPrice !== null;

  const isExpanded = showAll || hasActiveFilter;
  const displayedProducts = isExpanded ? filtered : filtered.slice(0, 8);
  const activeHeroSrc = heroImageOverride || HERO_IMAGE;

  const handleReset = () => {
    setCategory('All');
    setQuery('');
    setSort('featured');
    setOnlyShortlist(false);
    setInStockOnly(false);
    setMaxPrice(null);
    setShowAll(false);
  };

  return (
    <div className="space-y-12">
      {/* Section 1: Asymmetric Industrial Studio Hero Specification Plate */}
      <section className="bg-[#0D0F12] text-[#F3F4F6] border border-[#22262E] rounded-[2px] overflow-hidden studio-blueprint-grid">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[380px] lg:h-[460px]">
          <div className="lg:col-span-5 p-7 sm:p-9 lg:p-10 flex flex-col justify-between lg:border-r lg:border-[#22262E] relative z-10">
            <div className="space-y-5">
              <div className="flex items-center gap-3 text-xs font-mono text-[#9198A4]">
                <span className="text-[#FF6428] font-semibold">01</span>
                <span aria-hidden="true">/</span>
                <span>Featured Robotics Kit</span>
              </div>

              <h1 className="text-4xl sm:text-5xl font-extrabold leading-[1.03] tracking-[-0.03em] text-[#F3F4F6]">
                Build your first{' '}
                <span className="text-[#FF6428]">robot.</span>
              </h1>

              <p className="text-sm sm:text-[15px] text-[#B0B7C3] leading-relaxed max-w-md">
                Configure the obstacle-avoiding rover kit with or without Arduino Uno, inspect every mechanical and sensor component, and order with direct Dhaka dispatch.
              </p>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                <button
                  type="button"
                  onClick={() => onSelectProduct(48)}
                  className="h-11 px-6 rounded-[2px] bg-[#F2541B] text-[#101214] text-sm font-bold hover:bg-[#FF6428] transition-colors inline-flex items-center gap-2.5 whitespace-nowrap"
                >
                  <span>Explore Rover Kit</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onNavigateProjects}
                  className="py-2 text-sm font-medium text-[#D5DAE3] hover:text-white border-b border-[#3A404B] hover:border-[#FF6428] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Project Planner</span>
                  <ArrowUpRight className="w-4 h-4 text-[#9198A4]" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Quiet Specification Footer inside Hero Left Column */}
            <div className="mt-8 pt-5 border-t border-[#22262E] grid grid-cols-3 gap-4 text-xs">
              <div>
                <div className="text-[#7D8593]">Chassis</div>
                <div className="font-mono font-medium text-[#F3F4F6] mt-0.5">2WD Acrylic</div>
              </div>
              <div>
                <div className="text-[#7D8593]">Ranging</div>
                <div className="font-mono font-medium text-[#F3F4F6] mt-0.5">HC-SR04</div>
              </div>
              <div>
                <div className="text-[#7D8593]">Base Kit</div>
                <div className="font-mono font-semibold tabular-nums text-[#FF6428] mt-0.5">
                  {formatBdt(1550)}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[260px] lg:min-h-full overflow-hidden bg-[#090B0E]">
            <img
              src={activeHeroSrc}
              alt="Obstacle-avoiding Arduino rover robot concept with ultrasonic sensor and orange wheels"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div
              className="hidden lg:block absolute inset-y-0 left-0 w-24 pointer-events-none"
              style={{
                background: 'linear-gradient(to right, #0D0F12 0%, rgba(13,15,18,0) 100%)',
              }}
              aria-hidden="true"
            />
            <div
              className="absolute inset-x-0 bottom-0 h-24 pointer-events-none"
              style={{
                background: 'linear-gradient(to top, rgba(9,11,14,0.85) 0%, rgba(9,11,14,0) 100%)',
              }}
              aria-hidden="true"
            />
            <div className="absolute bottom-5 left-6 right-6 flex items-end justify-between gap-4 z-10 text-xs">
              <div className="font-mono text-[#B0B7C3]">
                EMB-048 · 01 Rover Concept
              </div>
              <div className="text-right">
                <span className="text-[#9198A4] mr-2">Starting at</span>
                <span className="font-mono font-bold tabular-nums text-white text-sm">
                  {formatBdt(1550)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Component Inventory Control Bar & Precision Hairline Matrix */}
      <section id="catalog-grid" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#5A6068] dark:text-[#9198A4]">
              Hardware Inventory · {products.length} verified Bangladesh SKUs
            </div>
            <h2 className="text-2xl sm:text-[1.85rem] font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-[-0.025em] mt-0.5">
              {hasActiveFilter
                ? `${filtered.length} matching component${filtered.length === 1 ? '' : 's'}`
                : 'Component catalog'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <button
              type="button"
              data-testid="open-sku-scanner-btn"
              onClick={() => onOpenWarehouseTools('scanner', filtered)}
              className="h-8 px-3 rounded-[2px] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] hover:border-[#101214] dark:hover:border-[#FF6428] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ScanLine className="w-3.5 h-3.5 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
              <span>SKU Scan</span>
            </button>
            <button
              type="button"
              data-testid="open-batch-qr-btn"
              onClick={() => onOpenWarehouseTools('batch', filtered)}
              className="h-8 px-3 rounded-[2px] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] hover:border-[#101214] dark:hover:border-[#FF6428] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
              <span>Batch QR</span>
            </button>
            <button
              type="button"
              onClick={onNavigateWorkspace}
              className="h-8 px-2.5 text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <HardDrive className="w-3.5 h-3.5 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
              <span>{hasWorkspaceToken ? 'Drive connected' : 'Sync Drive'}</span>
            </button>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleReset}
                className="text-[#C93E0E] dark:text-[#FF6428] font-semibold hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset filters</span>
              </button>
            )}
          </div>
        </div>

        {/* Border-Joined Enterprise Filter & Search Console */}
        <div className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] flex flex-col lg:flex-row lg:items-stretch divide-y lg:divide-y-0 lg:divide-x divide-[#D5D7D2] dark:divide-[#252932]">
          <div className="flex-1 relative flex items-center min-w-0">
            <Search
              className="w-4 h-4 text-[#5A6068] dark:text-[#9198A4] absolute left-4 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="catalog-search" className="sr-only">
              Search boards, sensors, kits, or SKUs
            </label>
            <input
              ref={searchRef}
              id="catalog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search boards, sensors, kits, or SKU (ESP32, HC-SR04, RFID, SG90)…"
              className="w-full h-11 pl-11 pr-12 bg-transparent text-sm text-[#101214] dark:text-[#F3F4F6] placeholder:text-[#787F8A] dark:placeholder:text-[#6B7280] focus:outline-none"
            />
            <kbd
              aria-hidden="true"
              className="hidden sm:inline-flex items-center justify-center absolute right-3.5 w-6 h-6 text-[11px] font-mono text-[#5A6068] dark:text-[#9198A4] bg-[#F2F2EF] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#2E3440] rounded-[2px]"
            >
              /
            </kbd>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-stretch divide-x divide-[#D5D7D2] dark:divide-[#252932] shrink-0">
            <div className="flex items-center">
              <label htmlFor="price-cap-filter" className="sr-only">
                Filter by maximum price
              </label>
              <select
                id="price-cap-filter"
                value={maxPrice === null ? 'all' : String(maxPrice)}
                onChange={(e) =>
                  setMaxPrice(e.target.value === 'all' ? null : Number(e.target.value))
                }
                className="h-11 px-3.5 bg-white dark:bg-[#111317] text-xs font-medium text-[#101214] dark:text-[#F3F4F6] focus:outline-none cursor-pointer"
              >
                <option value="all">Any price</option>
                <option value="200">Under ৳200</option>
                <option value="500">Under ৳500</option>
                <option value="1000">Under ৳1,000</option>
                <option value="2000">Under ৳2,000</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setInStockOnly((prev) => !prev)}
              aria-pressed={inStockOnly}
              className={`h-11 px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                inStockOnly
                  ? 'bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214]'
                  : 'bg-white dark:bg-[#111317] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
              }`}
            >
              In stock
            </button>

            <button
              type="button"
              onClick={() => setOnlyShortlist((prev) => !prev)}
              aria-pressed={onlyShortlist}
              className={`h-11 px-4 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                onlyShortlist
                  ? 'bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214]'
                  : 'bg-white dark:bg-[#111317] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  onlyShortlist ? 'fill-[#F2541B] text-[#F2541B]' : ''
                }`}
                aria-hidden="true"
              />
              <span className="font-mono tabular-nums">Saved ({shortlist.size})</span>
            </button>

            <div className="flex items-center">
              <label htmlFor="catalog-sort" className="sr-only">
                Sort components
              </label>
              <select
                id="catalog-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
                className="h-11 px-3.5 bg-white dark:bg-[#111317] text-xs font-medium text-[#101214] dark:text-[#F3F4F6] focus:outline-none cursor-pointer"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to high</option>
                <option value="price-desc">Price: High to low</option>
                <option value="name-asc">Name: A to Z</option>
                <option value="name-desc">Name: Z to A</option>
              </select>
            </div>
          </div>
        </div>

        {/* Clean Architectural Category Underline Strip (Zero Pill Clutter) */}
        <div
          className="flex items-center gap-6 overflow-x-auto border-b border-[#D5D7D2] dark:border-[#252932]"
          role="tablist"
          aria-label="Component categories"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            const count =
              cat === 'All'
                ? products.length
                : products.filter((p) => p.group === cat).length;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setCategory(cat);
                  setShowAll(false);
                }}
                className={`pb-3 pt-1 text-[13px] border-b-2 transition-colors inline-flex items-baseline gap-1.5 whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#F2541B] text-[#101214] dark:text-[#F3F4F6] font-semibold'
                    : 'border-transparent text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6] font-medium'
                }`}
              >
                <span>{cat}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-70">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Exposed 1px Hairline Product Matrix */}
        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] py-16 px-6 text-center space-y-3">
            <p className="text-base font-bold text-[#101214] dark:text-[#F3F4F6]">
              No matching components found
            </p>
            <p className="text-sm text-[#5A6068] dark:text-[#9198A4]">
              Try searching for “ESP32”, “RFID”, “servo”, or clear your active price and category filters.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-2 h-10 px-5 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-semibold hover:bg-[#F2541B] dark:hover:bg-[#FF6428] dark:hover:text-[#101214] transition-colors"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <>
            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]"
              data-testid="product-grid"
            >
              {displayedProducts.map((product) => (
                <ProductCard
                  key={product.i}
                  product={product}
                  driveImageUrl={driveProductImages[product.i]}
                  isSaved={shortlist.has(product.i)}
                  isCompared={compareIds.has(product.i)}
                  onSelect={() => onSelectProduct(product.i)}
                  onQuickAdd={() =>
                    (product.i >= 46 && product.i <= 50) || product.safetyBlocked
                      ? onSelectProduct(product.i)
                      : onQuickAdd(product.i)
                  }
                  onToggleShortlist={() => onToggleShortlist(product.i)}
                  onToggleCompare={() => onToggleCompare(product.i)}
                />
              ))}
            </div>

            {!isExpanded && filtered.length > displayedProducts.length && (
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="h-11 px-8 rounded-[2px] bg-white dark:bg-[#111317] border border-[#101214] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] text-xs font-bold hover:bg-[#101214] dark:hover:bg-[#F3F4F6] hover:text-white dark:hover:text-[#101214] transition-colors whitespace-nowrap"
                >
                  Show all {filtered.length} components
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Section 3: Distance Meter BOM Callout & Dispatch Specification Matrix */}
      <section className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
        <div className="p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-[#D5D7D2] dark:border-[#252932]">
          <div className="space-y-2 max-w-xl">
            <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
              02 · Interactive Bill of Materials
            </div>
            <h3 className="text-2xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-[-0.02em]">
              Already have an Arduino Uno on your bench?
            </h3>
            <p className="text-sm text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
              Open the Digital Distance Meter checklist, exclude any part you already own, and add only the remaining components (from ৳625 without Uno) directly to your procurement cart.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={onNavigateProjects}
              className="h-11 px-6 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-bold hover:bg-[#F2541B] dark:hover:bg-[#FF6428] hover:text-[#101214] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <span>Configure Distance Meter BOM</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onNavigateOrders}
              className="py-2 text-xs font-semibold text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6] border-b border-transparent hover:border-[#101214] dark:hover:border-[#F3F4F6] transition-colors whitespace-nowrap"
            >
              Delivery & returns
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 divide-x-0 sm:divide-x divide-[#D5D7D2] dark:divide-[#252932]">
          <div className="p-5 sm:p-6">
            <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6] font-mono tabular-nums">
              1–3 Days
            </div>
            <div className="text-xs text-[#5A6068] dark:text-[#9198A4] mt-1">
              Dhaka Metro dispatch · ৳70 flat
            </div>
          </div>
          <div className="p-5 sm:p-6">
            <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6] font-mono tabular-nums">
              3–5 Days
            </div>
            <div className="text-xs text-[#5A6068] dark:text-[#9198A4] mt-1">
              Nationwide courier · ৳130 COD
            </div>
          </div>
          <div className="p-5 sm:p-6">
            <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6] font-mono tabular-nums">
              ৳3,000+
            </div>
            <div className="text-xs text-[#5A6068] dark:text-[#9198A4] mt-1">
              Free standard shipping across BD
            </div>
          </div>
          <div className="p-5 sm:p-6">
            <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6] font-mono">
              Safety Verified
            </div>
            <div className="text-xs text-[#5A6068] dark:text-[#9198A4] mt-1">
              Recycled cells & kit versions flagged
            </div>
          </div>
        </div>
      </section>
      {/* Sticky Comparison Tray when 1+ parts pinned */}
      {compareIds.size > 0 && (
        <div
          data-testid="compare-tray"
          className="sticky bottom-4 z-20 bg-[#101214] dark:bg-[#181B20] text-white border border-[#363C47] rounded-[2px] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xl"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono font-bold text-[#FF6428] inline-flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Compare ({compareIds.size}/4)</span>
            </span>
            {Array.from(compareIds).map((id) => {
              const p = products.find((item) => item.i === id);
              if (!p) return null;
              return (
                <span
                  key={id}
                  className="px-2 py-0.5 rounded-[2px] bg-[#1E222A] border border-[#363C47] font-mono text-[11px] text-[#E5E7EB]"
                >
                  {p.sku}
                </span>
              );
            })}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClearCompare}
              className="h-8 px-3 rounded-[2px] border border-[#464E5D] text-xs font-semibold text-[#D5DAE3] hover:text-white"
            >
              Clear
            </button>
            <button
              type="button"
              data-testid="open-compare-matrix-btn"
              onClick={onOpenCompareModal}
              className="h-8 px-4 rounded-[2px] bg-[#F2541B] text-[#101214] text-xs font-bold hover:bg-[#FF6428]"
            >
              Compare Matrix
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ProductCard({
  product,
  driveImageUrl,
  isSaved,
  isCompared,
  onSelect,
  onQuickAdd,
  onToggleShortlist,
  onToggleCompare,
}: {
  product: ProductItem;
  driveImageUrl?: string;
  isSaved: boolean;
  isCompared: boolean;
  onSelect: () => void;
  onQuickAdd: () => void;
  onToggleShortlist: () => void;
  onToggleCompare: () => void;
}) {
  const needsReview = (product.i >= 46 && product.i <= 50) || product.safetyBlocked;
  const hasStudioVisual =
    Boolean(driveImageUrl) || typeof product.spriteIndex === 'number' || product.hasPhoto;

  return (
    <article className="group bg-white dark:bg-[#111317] flex flex-col transition-colors hover:bg-[#FAFAF8] dark:hover:bg-[#15181E]">
      <div className="relative aspect-square bg-white dark:bg-[#14171C] overflow-hidden border-b border-[#EAEAE6] dark:border-[#20242C]">
        <button
          type="button"
          onClick={onSelect}
          className="w-full h-full block text-left"
          aria-label={`Inspect ${product.n}`}
        >
          {hasStudioVisual ? (
            <ProductVisual product={product} driveImageUrl={driveImageUrl} />
          ) : (
            <div className="w-full h-full bg-[#F7F7F4] dark:bg-[#14171C] p-5 flex flex-col justify-between text-left">
              <div className="text-[11px] font-mono text-[#5A6068] dark:text-[#9198A4]">
                {product.sku} · {product.group}
              </div>
              <div className="space-y-1.5">
                <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6] line-clamp-3 leading-snug">
                  {product.n}
                </div>
                {product.list[0] && (
                  <p className="text-xs text-[#5A6068] dark:text-[#9198A4] line-clamp-2 leading-relaxed">
                    {product.list[0]}
                  </p>
                )}
              </div>
              <div className="text-[11px] font-mono text-[#C93E0E] dark:text-[#FF6428] font-medium">
                Inspect specification →
              </div>
            </div>
          )}
        </button>

        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleCompare}
            aria-label={isCompared ? `Remove ${product.title} from comparison` : `Compare ${product.title}`}
            aria-pressed={isCompared}
            title={isCompared ? 'Pinned to compare' : 'Compare specs'}
            className={`w-8 h-8 rounded-[2px] border flex items-center justify-center transition-colors ${
              isCompared
                ? 'bg-[#101214] dark:bg-[#F2541B] border-[#101214] dark:border-[#F2541B] text-[#FF6428] dark:text-[#101214]'
                : 'bg-white/95 dark:bg-[#111317]/95 border-[#D5D7D2] dark:border-[#2E3440] text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-white hover:border-[#101214] dark:hover:border-[#555E6E]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleShortlist}
            aria-label={isSaved ? `Remove ${product.title} from shortlist` : `Save ${product.title} to shortlist`}
            aria-pressed={isSaved}
            className="w-8 h-8 rounded-[2px] bg-white/95 dark:bg-[#111317]/95 border border-[#D5D7D2] dark:border-[#2E3440] flex items-center justify-center text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-white hover:border-[#101214] dark:hover:border-[#555E6E] transition-colors"
          >
            <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#F2541B] text-[#F2541B]' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
        <div className="space-y-1">
          <div className="text-[11px] text-[#5A6068] dark:text-[#9198A4] flex items-center gap-1.5 truncate">
            <span className="font-mono">{product.sku}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.group}</span>
            {product.source === 'drive' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#C93E0E] dark:text-[#FF6428] font-medium">Drive</span>
              </>
            )}
          </div>
          <button type="button" onClick={onSelect} className="text-left block w-full">
            <h3 className="text-[15px] font-semibold text-[#101214] dark:text-[#F3F4F6] leading-snug group-hover:text-[#C93E0E] dark:group-hover:text-[#FF6428] transition-colors line-clamp-2">
              {product.title}
            </h3>
          </button>
          {product.safetyBlocked ? (
            <div className="text-xs text-red-700 dark:text-red-400 inline-flex items-center gap-1 pt-0.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Safety review required</span>
            </div>
          ) : product.stockCount <= 0 ? (
            <div className="text-xs text-red-700 dark:text-red-400 font-medium">
              Out of stock · 0
            </div>
          ) : (
            <div
              className={`text-xs ${
                product.stockCount <= 5
                  ? 'text-[#C93E0E] dark:text-[#FF6428] font-medium'
                  : 'text-[#5A6068] dark:text-[#9198A4]'
              }`}
            >
              {product.i === 48 || product.i === 47
                ? `With or without Uno · ${product.stockCount}`
                : product.stockCount <= 5
                  ? `Low stock · ${product.stockCount}`
                  : `In stock · ${product.stockCount}`}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[#EAEAE6] dark:border-[#20242C] flex items-center justify-between gap-2">
          <span className="text-[15px] font-bold font-mono tabular-nums text-[#101214] dark:text-[#F3F4F6]">
            {formatBdt(product.p)}
          </span>
          <button
            type="button"
            disabled={!needsReview && product.stockCount <= 0}
            onClick={onQuickAdd}
            aria-label={
              needsReview
                ? `Review options for ${product.title}`
                : `Add ${product.title} to cart`
            }
            className={`h-8 px-3 rounded-[2px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
              needsReview
                ? 'border border-[#B8BCB5] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] hover:bg-[#101214] dark:hover:bg-[#F3F4F6] hover:text-white dark:hover:text-[#101214]'
                : 'bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] hover:bg-[#F2541B] dark:hover:bg-[#FF6428] hover:text-[#101214]'
            }`}
          >
            {needsReview ? (
              <span>Configure</span>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
