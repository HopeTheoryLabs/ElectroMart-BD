import React, { useState } from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Heart,
  LogOut,
  Package,
  ShoppingCart,
  Trash2,
  Truck,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ProductItem } from '../data/catalog';
import type { SavedBomRecord } from '../lib/firebase';
import {
  FULFILLMENT_STAGES,
  formatBdt,
  type OrderStatus,
  type StoreOrder,
} from '../utils/commerce';
import { GoogleSignInButton } from './BrandMark';

interface OrdersAndAccountViewProps {
  user: User | null;
  isSigningIn: boolean;
  canManageFulfillment: boolean;
  orders: StoreOrder[];
  shortlist: Set<number>;
  productLookup: Record<number, ProductItem>;
  savedBoms: SavedBomRecord[];
  onSignIn: () => void;
  onSignOut: () => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus, trackingCode?: string) => Promise<void>;
  onOpenInvoice: (order: StoreOrder) => void;
  onSelectProduct: (productId: number) => void;
  onAddMultipleToCart: (productIds: number[]) => void;
  onDeleteSavedBom: (bomId: string) => Promise<void>;
  onExportOrdersToSheets: () => void;
}

const STAGE_ORDER: Array<Exclude<OrderStatus, 'cancelled'>> = [
  'pending',
  'confirmed',
  'packed',
  'dispatched',
  'delivered',
];

export function OrdersAndAccountView({
  user,
  isSigningIn,
  canManageFulfillment,
  orders,
  shortlist,
  productLookup,
  savedBoms,
  onSignIn,
  onSignOut,
  onCancelOrder,
  onUpdateOrderStatus,
  onOpenInvoice,
  onSelectProduct,
  onAddMultipleToCart,
  onDeleteSavedBom,
  onExportOrdersToSheets,
}: OrdersAndAccountViewProps) {
  const [banglaHelp, setBanglaHelp] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});

  const shortlistItems = Array.from(shortlist)
    .map((id) => productLookup[id])
    .filter(Boolean);

  const filteredOrders =
    statusFilter === 'all'
      ? orders
      : orders.filter((order) => order.status === statusFilter);

  const handleStageAdvance = async (
    order: StoreOrder,
    nextStatus: OrderStatus,
    trackingOverride?: string
  ) => {
    setBusyOrderId(order.id);
    try {
      await onUpdateOrderStatus(order.id, nextStatus, trackingOverride);
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="space-y-10">
      {/* Account Summary Banner */}
      <section className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
            {user ? 'Synced with Firebase Cloud' : 'Local Guest Session · Fulfillment Simulator Ready'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-[-0.025em]">
            {user ? `Account · ${user.displayName || user.email}` : 'Orders, Fulfillment & Store Policies'}
          </h1>
          <p className="text-sm text-[#5A6068] dark:text-[#9198A4]">
            {user
              ? `${user.email} · Live order fulfillment stages, commercial PDF invoices, cart, shortlist, and BOMs sync automatically.`
              : 'Track fulfillment stages, print commercial PDF invoices, or sign in with Google to sync orders and inventory to Firestore.'}
          </p>
        </div>

        <div className="shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="h-10 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          ) : (
            <GoogleSignInButton
              onClick={onSignIn}
              disabled={isSigningIn}
              label={isSigningIn ? 'Signing in…' : 'Sign in with Google'}
            />
          )}
        </div>
      </section>

      {/* Placed Orders & Fulfillment Ledger */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-tight flex items-center gap-2">
            <Package className="w-5 h-5 text-[#5A6068] dark:text-[#9198A4]" aria-hidden="true" />
            <span>Orders &amp; Fulfillment Pipeline ({orders.length})</span>
          </h2>
          {orders.length > 0 && (
            <button
              type="button"
              onClick={onExportOrdersToSheets}
              className="h-9 px-3.5 rounded-[2px] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
              <span>Export orders to Sheets</span>
            </button>
          )}
        </div>

        {/* Stage Filter Strip */}
        {orders.length > 0 && (
          <div className="flex items-center gap-5 overflow-x-auto border-b border-[#D5D7D2] dark:border-[#252932] text-xs">
            {(
              [
                ['all', 'All'],
                ['pending', 'Pending'],
                ['confirmed', 'Confirmed'],
                ['packed', 'Packed'],
                ['dispatched', 'Dispatched'],
                ['delivered', 'Delivered'],
                ['cancelled', 'Cancelled'],
              ] as const
            ).map(([stageId, label]) => {
              const count =
                stageId === 'all'
                  ? orders.length
                  : orders.filter((o) => o.status === stageId).length;
              const active = statusFilter === stageId;
              return (
                <button
                  key={stageId}
                  type="button"
                  onClick={() => setStatusFilter(stageId)}
                  className={`pb-2.5 border-b-2 inline-flex items-baseline gap-1.5 whitespace-nowrap transition-colors ${
                    active
                      ? 'border-[#F2541B] text-[#101214] dark:text-[#F3F4F6] font-semibold'
                      : 'border-transparent text-[#5A6068] dark:text-[#9198A4] hover:text-[#101214] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  <span>{label}</span>
                  <span className="font-mono text-[11px] opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {filteredOrders.length === 0 ? (
          <div className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-10 text-center text-sm text-[#5A6068] dark:text-[#9198A4]">
            {orders.length === 0
              ? 'No orders placed yet. Add components to your cart and complete checkout to test fulfillment stages and printable PDF invoices.'
              : 'No orders currently in this fulfillment stage.'}
          </div>
        ) : (
          <div className="divide-y divide-[#D5D7D2] dark:divide-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] bg-white dark:bg-[#111317]">
            {filteredOrders.map((order) => {
              const stageIdx =
                order.status === 'cancelled'
                  ? -1
                  : STAGE_ORDER.indexOf(order.status as Exclude<OrderStatus, 'cancelled'>);
              const nextStage =
                stageIdx >= 0 && stageIdx < STAGE_ORDER.length - 1
                  ? STAGE_ORDER[stageIdx + 1]
                  : null;
              const trackingDraft = trackingDrafts[order.id] ?? order.trackingCode ?? '';

              return (
                <article
                  key={order.id}
                  data-testid={`order-card-${order.orderNumber}`}
                  className="p-5 sm:p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAEAE6] dark:border-[#20242C] pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-sm font-mono font-bold text-[#101214] dark:text-[#F3F4F6]">
                          {order.orderNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-[2px] font-mono text-[11px] font-semibold uppercase ${
                            order.status === 'cancelled'
                              ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/50'
                              : order.status === 'delivered'
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/50'
                                : 'bg-[#FBF6F3] dark:bg-[#211712] text-[#C93E0E] dark:text-[#FF6428] border border-[#E8C5B3] dark:border-[#573321]'
                          }`}
                        >
                          {order.status}
                        </span>
                        {order.promoCode && (
                          <span className="px-2 py-0.5 rounded-[2px] bg-[#F2F2EF] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#2E3440] font-mono text-[11px] text-[#101214] dark:text-[#D5DAE3]">
                            Promo: {order.promoCode}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#5A6068] dark:text-[#9198A4]">
                        {order.createdAtIso.slice(0, 10)} · {order.customerName} ·{' '}
                        <span className="font-mono">{order.phone}</span> ·{' '}
                        {order.deliveryZone === 'dhaka' ? 'Dhaka Metro' : 'Outside Dhaka'}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-base font-mono font-bold tabular-nums text-[#101214] dark:text-[#F3F4F6]">
                          {formatBdt(order.grandTotal)}
                        </div>
                        {order.trackingCode && (
                          <div className="text-[11px] font-mono text-[#C93E0E] dark:text-[#FF6428]">
                            TRK: {order.trackingCode}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        data-testid={`invoice-btn-${order.orderNumber}`}
                        onClick={() => onOpenInvoice(order)}
                        className="h-9 px-3.5 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-bold hover:bg-[#F2541B] dark:hover:bg-[#FF6428] hover:text-[#101214] inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Invoice PDF</span>
                      </button>
                    </div>
                  </div>

                  {/* 5-Stage Fulfillment Progress Stepper */}
                  {order.status !== 'cancelled' && (
                    <div
                      className="grid grid-cols-5 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]"
                      aria-label="Order fulfillment stages"
                    >
                      {FULFILLMENT_STAGES.map((stage, idx) => {
                        const completed = idx <= stageIdx;
                        const isCurrent = idx === stageIdx;
                        return (
                          <div
                            key={stage.id}
                            className={`px-2.5 py-2 text-[11px] flex items-center gap-1.5 ${
                              isCurrent
                                ? 'bg-[#101214] dark:bg-[#F2541B] text-white dark:text-[#101214] font-bold'
                                : completed
                                  ? 'bg-[#FBF6F3] dark:bg-[#211712] text-[#C93E0E] dark:text-[#FF6428] font-semibold'
                                  : 'bg-[#FAFAF8] dark:bg-[#14171C] text-[#5A6068] dark:text-[#9198A4]'
                            }`}
                          >
                            {completed ? (
                              <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                            ) : (
                              <span className="font-mono text-[10px]">0{idx + 1}</span>
                            )}
                            <span className="truncate">{stage.shortLabel}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Line Items */}
                  <div className="space-y-1.5 text-sm">
                    {order.items.map((item) => (
                      <div
                        key={item.productId}
                        className="flex items-center justify-between text-xs text-[#5A6068] dark:text-[#9198A4]"
                      >
                        <span>
                          {item.quantity} ×{' '}
                          <strong className="text-[#101214] dark:text-[#F3F4F6]">{item.title}</strong>{' '}
                          <span className="font-mono">({item.sku})</span>
                          {item.bulkDiscountPct ? (
                            <span className="ml-1.5 font-mono text-emerald-700 dark:text-emerald-400">
                              −{item.bulkDiscountPct}% bulk
                            </span>
                          ) : null}
                        </span>
                        <span className="font-mono tabular-nums text-[#101214] dark:text-[#F3F4F6]">
                          {formatBdt(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Warehouse Ops Fulfillment Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EAEAE6] dark:border-[#20242C] text-xs">
                    <span className="text-[#5A6068] dark:text-[#9198A4]">
                      Ship to: {order.address} · Payment: {order.paymentMethod.toUpperCase()}
                      {order.paymentRef ? ` (${order.paymentRef})` : ''}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      {canManageFulfillment && order.status !== 'cancelled' && (
                        <>
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="text"
                              aria-label={`Courier tracking code for ${order.orderNumber}`}
                              placeholder="Courier tracking ID"
                              value={trackingDraft}
                              onChange={(e) =>
                                setTrackingDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }))
                              }
                              className="h-8 w-44 px-2.5 rounded-[2px] bg-[#FAFAF8] dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] font-mono text-[11px] text-[#101214] dark:text-[#F3F4F6]"
                            />
                            {nextStage && (
                              <button
                                type="button"
                                disabled={busyOrderId === order.id}
                                data-testid={`advance-order-${order.orderNumber}`}
                                onClick={() =>
                                  void handleStageAdvance(
                                    order,
                                    nextStage,
                                    trackingDraft.trim() || undefined
                                  )
                                }
                                className="h-8 px-3 rounded-[2px] bg-[#F2541B] text-[#101214] text-xs font-bold hover:bg-[#FF6428] inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                              >
                                <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {busyOrderId === order.id
                                    ? 'Updating…'
                                    : `Mark ${nextStage}`}
                                </span>
                              </button>
                            )}
                          </div>
                        </>
                      )}

                      {order.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={async () => {
                            setBusyOrderId(order.id);
                            try {
                              await onCancelOrder(order.id);
                            } finally {
                              setBusyOrderId(null);
                            }
                          }}
                          className="h-8 px-2.5 text-red-700 dark:text-red-400 hover:underline font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cancel</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved Shortlist & Saved Project BOMs Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
        <section className="bg-white dark:bg-[#111317] p-6 space-y-4">
          <h2 className="text-base font-bold text-[#101214] dark:text-[#F3F4F6] flex items-center gap-2">
            <Heart className="w-4 h-4 text-[#F2541B]" aria-hidden="true" />
            <span>Saved Parts Shortlist ({shortlistItems.length})</span>
          </h2>
          {shortlistItems.length === 0 ? (
            <p className="text-sm text-[#5A6068] dark:text-[#9198A4]">
              Use the bookmark heart on any component card to shortlist it here.
            </p>
          ) : (
            <div className="divide-y divide-[#D5D7D2] dark:divide-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
              {shortlistItems.map((item) => (
                <div key={item.i} className="px-4 py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(item.i)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="text-sm font-semibold text-[#101214] dark:text-[#F3F4F6] hover:text-[#C93E0E] dark:hover:text-[#FF6428] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs font-mono text-[#5A6068] dark:text-[#9198A4]">
                      {item.sku} · Stock {item.stockCount}
                    </div>
                  </button>
                  <span className="text-sm font-mono font-bold tabular-nums text-[#101214] dark:text-[#F3F4F6] shrink-0">
                    {formatBdt(item.p)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-[#111317] p-6 space-y-4">
          <h2 className="text-base font-bold text-[#101214] dark:text-[#F3F4F6]">
            Saved Project BOMs ({savedBoms.length})
          </h2>
          {savedBoms.length === 0 ? (
            <p className="text-sm text-[#5A6068] dark:text-[#9198A4]">
              Save any configured kit or custom bundle from the Project Planner to reuse it later.
            </p>
          ) : (
            <div className="divide-y divide-[#D5D7D2] dark:divide-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
              {savedBoms.map((bom) => (
                <div key={bom.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#101214] dark:text-[#F3F4F6] truncate">
                      {bom.title}
                    </div>
                    <div className="text-xs text-[#5A6068] dark:text-[#9198A4] font-mono tabular-nums">
                      {bom.componentIds.length} parts · {formatBdt(bom.totalBdt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAddMultipleToCart(bom.componentIds)}
                      className="h-8 px-3 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-semibold hover:bg-[#F2541B] dark:hover:bg-[#FF6428] hover:text-[#101214] inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add all</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteSavedBom(bom.id)}
                      aria-label={`Delete saved BOM ${bom.title}`}
                      className="w-8 h-8 rounded-[2px] border border-[#D5D7D2] dark:border-[#252932] text-[#5A6068] dark:text-[#9198A4] hover:text-red-600 dark:hover:text-red-400 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bilingual Delivery & Returns Policy (English / বাংলা) */}
      <section className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
        <div className="p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#D5D7D2] dark:border-[#252932]">
          <div>
            <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
              ElectroMartBD · Dhaka Dispatch Policy
            </div>
            <h2 className="text-xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-tight mt-0.5">
              {banglaHelp ? 'ডেলিভারি, পেমেন্ট ও রিটার্ন নীতিমালা' : 'Delivery, Payment & Returns Guide'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setBanglaHelp((prev) => !prev)}
            className="h-9 px-4 rounded-[2px] border border-[#101214] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] whitespace-nowrap"
          >
            {banglaHelp ? 'Read in English' : 'বাংলায় দেখুন'}
          </button>
        </div>

        {banglaHelp ? (
          <div
            className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#D5D7D2] dark:divide-[#252932] text-sm text-[#5A6068] dark:text-[#9198A4] leading-relaxed"
            lang="bn"
          >
            <div className="p-6 sm:p-8">
              <h3 className="font-bold text-[#101214] dark:text-[#F3F4F6] mb-1.5">ডেলিভারি ও পেমেন্ট</h3>
              <p>ঢাকায় সাধারণত ১–৩ দিন, ঢাকার বাইরে ৩–৫ দিন। ডেলিভারি চার্জ ও ক্যাশ অন ডেলিভারির সুবিধা অর্ডারের সময় নিশ্চিত করুন।</p>
            </div>
            <div className="p-6 sm:p-8">
              <h3 className="font-bold text-[#101214] dark:text-[#F3F4F6] mb-1.5">পণ্য ফেরত ও ওয়ারেন্টি</h3>
              <p>ভুল বা ত্রুটিযুক্ত পণ্য পেলে ৩ দিনের মধ্যে হোয়াটসঅ্যাপে (+880 1577-098376) জানান। প্যাকেট ও আনবক্সিং ভিডিও সংরক্ষণ করুন।</p>
            </div>
            <div className="p-6 sm:p-8">
              <h3 className="font-bold text-[#101214] dark:text-[#F3F4F6] mb-1.5">প্রজেক্ট সহায়তা</h3>
              <p>আপনার প্রজেক্ট আইডিয়া, বিদ্যমান বোর্ড ও বাজেট প্রজেক্ট প্ল্যানারে লিখুন—সঠিক পার্টস তালিকা তৈরি হয়ে যাবে।</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#D5D7D2] dark:divide-[#252932] text-sm text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
            <div className="p-6 sm:p-8">
              <h3 className="font-bold text-[#101214] dark:text-[#F3F4F6] mb-1.5">
                Delivery &amp; Cash on Delivery
              </h3>
              <p>Typically 1–3 business days inside Dhaka Metro (৳70) and 3–5 days nationwide (৳130). Free standard shipping over ৳3,000.</p>
            </div>
            <div className="p-6 sm:p-8">
              <h3 className="font-bold text-[#101214] dark:text-[#F3F4F6] mb-1.5">
                3-Day Return Window
              </h3>
              <p>Report wrong, damaged, or defective items via WhatsApp (+880 1577-098376) within 3 days with unboxing proof. Do not solder components before checking.</p>
            </div>
            <div className="p-6 sm:p-8">
              <h3 className="font-bold text-[#101214] dark:text-[#F3F4F6] mb-1.5">
                University &amp; Lab Quotes
              </h3>
              <p>Need formal quotations for university robotics labs or senior capstones? Export your BOM to Google Sheets or print a commercial PDF invoice from any order.</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
