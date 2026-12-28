import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Heart,
  LogOut,
  Package,
  ShoppingCart,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { PRODUCT_BY_ID } from '../data/catalog';
import type { SavedBomRecord } from '../lib/firebase';
import { formatBdt, type StoreOrder } from '../utils/commerce';
import { GoogleSignInButton } from './BrandMark';

interface OrdersAndAccountViewProps {
  user: User | null;
  isSigningIn: boolean;
  orders: StoreOrder[];
  shortlist: Set<number>;
  savedBoms: SavedBomRecord[];
  onSignIn: () => void;
  onSignOut: () => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onSelectProduct: (productId: number) => void;
  onAddMultipleToCart: (productIds: number[]) => void;
  onDeleteSavedBom: (bomId: string) => Promise<void>;
  onExportOrdersToSheets: () => void;
}

export function OrdersAndAccountView({
  user,
  isSigningIn,
  orders,
  shortlist,
  savedBoms,
  onSignIn,
  onSignOut,
  onCancelOrder,
  onSelectProduct,
  onAddMultipleToCart,
  onDeleteSavedBom,
  onExportOrdersToSheets,
}: OrdersAndAccountViewProps) {
  const [banglaHelp, setBanglaHelp] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const shortlistItems = Array.from(shortlist)
    .map((id) => PRODUCT_BY_ID[id])
    .filter(Boolean);

  return (
    <div className="space-y-10">
      {/* Account Summary Banner */}
      <section className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
            {user ? 'Synced with Firebase Cloud' : 'Local Guest Session'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-[-0.025em]">
            {user ? `Account · ${user.displayName || user.email}` : 'Orders, Shortlist & Store Policies'}
          </h1>
          <p className="text-sm text-[#5A6068] dark:text-[#9198A4]">
            {user
              ? `${user.email} · Cart, shortlist, placed orders, and saved project BOMs persist automatically.`
              : 'Sign in with Google to persist your cart, shortlist, orders, and saved project BOMs across devices.'}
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

      {/* Placed Orders Ledger */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-tight flex items-center gap-2">
            <Package className="w-5 h-5 text-[#5A6068] dark:text-[#9198A4]" aria-hidden="true" />
            <span>Placed Orders ({orders.length})</span>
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

        {orders.length === 0 ? (
          <div className="bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-10 text-center text-sm text-[#5A6068] dark:text-[#9198A4]">
            No orders placed yet. Add components to your cart and complete checkout to generate an order confirmation.
          </div>
        ) : (
          <div className="divide-y divide-[#D5D7D2] dark:divide-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] bg-white dark:bg-[#111317]">
            {orders.map((order) => (
              <article key={order.id} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAEAE6] dark:border-[#20242C] pb-4">
                  <div className="space-y-1">
                    <div className="text-sm font-mono font-bold text-[#101214] dark:text-[#F3F4F6]">
                      {order.orderNumber}
                    </div>
                    <div className="text-xs text-[#5A6068] dark:text-[#9198A4]">
                      {order.createdAtIso.slice(0, 10)} · {order.customerName} ·{' '}
                      <span className="font-mono">{order.phone}</span> ·{' '}
                      {order.deliveryZone === 'dhaka' ? 'Dhaka Metro' : 'Outside Dhaka'}
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="text-base font-mono font-bold tabular-nums text-[#101214] dark:text-[#F3F4F6]">
                      {formatBdt(order.grandTotal)}
                    </div>
                    <div className="text-xs font-mono font-semibold text-[#C93E0E] dark:text-[#FF6428]">
                      Status: {order.status}
                    </div>
                  </div>
                </div>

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
                      </span>
                      <span className="font-mono tabular-nums text-[#101214] dark:text-[#F3F4F6]">
                        {formatBdt(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EAEAE6] dark:border-[#20242C] text-xs text-[#5A6068] dark:text-[#9198A4]">
                  <span>
                    Ship to: {order.address} · Payment: {order.paymentMethod.toUpperCase()}
                  </span>
                  {order.status === 'pending' && (
                    <button
                      type="button"
                      disabled={cancellingId === order.id}
                      onClick={async () => {
                        setCancellingId(order.id);
                        try {
                          await onCancelOrder(order.id);
                        } finally {
                          setCancellingId(null);
                        }
                      }}
                      className="text-red-700 dark:text-red-400 hover:underline font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{cancellingId === order.id ? 'Cancelling…' : 'Cancel pending order'}</span>
                    </button>
                  )}
                </div>
              </article>
            ))}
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
                    <div className="text-xs font-mono text-[#5A6068] dark:text-[#9198A4]">{item.sku}</div>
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
                Delivery & Cash on Delivery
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
                University & Lab Quotes
              </h3>
              <p>Need formal quotations for university robotics labs or senior capstones? Export your BOM directly to Google Sheets from the Cart or Project Planner.</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
