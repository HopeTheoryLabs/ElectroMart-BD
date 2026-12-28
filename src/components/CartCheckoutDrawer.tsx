import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCopy,
  FileSpreadsheet,
  FileText,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ProductItem } from '../data/catalog';
import { useCart } from '../context/CartContext';
import {
  BD_DISTRICTS,
  buildOrderEnquiryMessage,
  FREE_DELIVERY_THRESHOLD_BDT,
  formatBdt,
  generateOrderNumber,
  STANDARD_DELIVERY_FEES,
  validateShippingDetails,
  type DeliveryZone,
  type PaymentMethod,
  type StoreOrder,
} from '../utils/commerce';
import { calculateFullCheckoutSummary, PROMO_CODES } from '../utils/pricing';
import { ProductVisual } from './ProductVisual';

type CheckoutStep = 'cart' | 'shipping' | 'confirmation';

const SAVED_SHIPPING_KEY = 'electromartbd_last_shipping_v1';

interface SavedShippingPrefs {
  fullName?: string;
  email?: string;
  phone?: string;
  postalCode?: string;
  address?: string;
  zone?: DeliveryZone;
}

function loadSavedShipping(): SavedShippingPrefs {
  try {
    const raw = localStorage.getItem(SAVED_SHIPPING_KEY);
    return raw ? (JSON.parse(raw) as SavedShippingPrefs) : {};
  } catch {
    return {};
  }
}

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  user: User | null;
  productLookup: Record<number, ProductItem>;
  driveProductImages: Record<number, string>;
  hasWorkspaceToken: boolean;
  onClose: () => void;
  onPlaceOrder: (order: StoreOrder) => Promise<void>;
  onOpenInvoice: (order: StoreOrder) => void;
  onExportCartToSheets: () => void;
  onSaveInvoiceToDrive: (order: StoreOrder) => void;
}

export function CartCheckoutDrawer({
  isOpen,
  user,
  productLookup,
  driveProductImages,
  hasWorkspaceToken,
  onClose,
  onPlaceOrder,
  onOpenInvoice,
  onExportCartToSheets,
  onSaveInvoiceToDrive,
}: CartCheckoutDrawerProps) {
  const { lineItems, updateQty, removeItem, clearCart } = useCart();

  const savedPrefs = loadSavedShipping();

  const [step, setStep] = useState<CheckoutStep>('cart');
  const [zone, setZone] = useState<DeliveryZone>(savedPrefs.zone || 'dhaka');
  const [district, setDistrict] = useState<string>(BD_DISTRICTS[savedPrefs.zone || 'dhaka'][0]);
  const [feeMode, setFeeMode] = useState<'standard' | 'quote' | 'custom'>('standard');
  const [customFees, setCustomFees] = useState<Record<DeliveryZone, string>>({
    dhaka: '',
    outside: '',
  });
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoRaw, setAppliedPromoRaw] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [paymentRef, setPaymentRef] = useState('');
  const [fullName, setFullName] = useState(savedPrefs.fullName || user?.displayName || '');
  const [email, setEmail] = useState(savedPrefs.email || user?.email || '');
  const [phone, setPhone] = useState(savedPrefs.phone || '');
  const [postalCode, setPostalCode] = useState(savedPrefs.postalCode || '');
  const [address, setAddress] = useState(savedPrefs.address || '');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<StoreOrder | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  useEffect(() => {
    if (user?.displayName && !fullName) setFullName(user.displayName);
    if (user?.email && !email) setEmail(user.email);
  }, [user, fullName, email]);

  useEffect(() => {
    setDistrict(BD_DISTRICTS[zone][0]);
  }, [zone]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (step === 'confirmation') {
          setConfirmedOrder(null);
          setStep('cart');
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, step, onClose]);

  if (!isOpen) return null;

  const customNumeric =
    feeMode === 'quote'
      ? null
      : feeMode === 'custom'
        ? customFees[zone].trim() === ''
          ? null
          : Number(customFees[zone])
        : undefined;

  const pricing = calculateFullCheckoutSummary(
    lineItems,
    appliedPromoRaw,
    zone,
    customNumeric
  );
  const freeProgressPct = Math.min(
    100,
    Math.round((pricing.netSubtotal / FREE_DELIVERY_THRESHOLD_BDT) * 100)
  );

  const handleClose = () => {
    if (step === 'confirmation') {
      setConfirmedOrder(null);
      setStep('cart');
    }
    onClose();
  };

  const handleApplyPromo = (codeOverride?: string) => {
    const nextCode = (codeOverride ?? promoInput).trim().toUpperCase();
    setPromoInput(nextCode);
    setAppliedPromoRaw(nextCode);
  };

  const handleClearPromo = () => {
    setPromoInput('');
    setAppliedPromoRaw('');
  };

  const handleCopyEnquiry = async () => {
    const text = buildOrderEnquiryMessage(
      pricing.pricedLines,
      zone,
      pricing.isQuoteOnly ? null : pricing.deliveryFee
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2500);
    } catch {
      setCopiedMsg(false);
    }
  };

  const handleCopyReceipt = async () => {
    if (!confirmedOrder) return;
    const summary = [
      `ElectroMartBD Order Confirmation #${confirmedOrder.orderNumber}`,
      `Recipient: ${confirmedOrder.customerName} (${confirmedOrder.phone})`,
      `Delivery: ${confirmedOrder.address}`,
      `Payment: ${confirmedOrder.paymentMethod.toUpperCase()}${confirmedOrder.paymentRef ? ` · Ref ${confirmedOrder.paymentRef}` : ''}`,
      ...(confirmedOrder.promoCode ? [`Promo: ${confirmedOrder.promoCode}`] : []),
      ...confirmedOrder.items.map(
        (i) => `• ${i.quantity} × ${i.title} [${i.sku}] = ${formatBdt(i.lineTotal)}`
      ),
      `Total: ${formatBdt(confirmedOrder.grandTotal)}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2500);
    } catch {
      setCopiedReceipt(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (pricing.pricedLines.length === 0) return;

    const validationErrors = validateShippingDetails({
      fullName,
      email,
      phone,
      district,
      postalCode,
      address,
      area: zone,
      paymentMethod,
      paymentRef,
      notes,
    });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      try {
        localStorage.setItem(
          SAVED_SHIPPING_KEY,
          JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            postalCode: postalCode.trim(),
            address: address.trim(),
            zone,
          })
        );
      } catch {
        // Ignore storage errors
      }

      const orderNumber = generateOrderNumber();
      const fullAddress = `${address.trim()}${district ? `, ${district}` : ''}${postalCode.trim() ? `-${postalCode.trim()}` : ''}`;
      const order: StoreOrder = {
        id: `ord_${Date.now()}_${Math.floor(Math.random() * 9000 + 1000)}`,
        orderNumber,
        ownerId: user?.uid || 'guest',
        customerName: fullName.trim(),
        email: email.trim() || undefined,
        phone: phone.trim(),
        district,
        postalCode: postalCode.trim() || undefined,
        address: fullAddress,
        deliveryZone: zone,
        paymentMethod,
        paymentRef: paymentRef.trim() || undefined,
        promoCode: pricing.appliedPromoCode || undefined,
        discountAmount: pricing.promoDiscount > 0 ? pricing.promoDiscount : undefined,
        bulkSavings: pricing.bulkSavings > 0 ? pricing.bulkSavings : undefined,
        itemsSubtotal: pricing.netSubtotal,
        deliveryFee: pricing.deliveryFee,
        grandTotal: pricing.grandTotal,
        status: 'pending',
        items: pricing.pricedLines,
        notes: notes.trim() || undefined,
        createdAtIso: new Date().toISOString(),
      };
      await onPlaceOrder(order);
      setConfirmedOrder(order);
      clearCart();
      setAppliedPromoRaw('');
      setPromoInput('');
      setStep('confirmation');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to place order right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepsMeta: Array<{ id: CheckoutStep; num: string; label: string }> = [
    { id: 'cart', num: '01', label: 'Cart' },
    { id: 'shipping', num: '02', label: 'Shipping' },
    { id: 'confirmation', num: '03', label: 'Confirmed' },
  ];

  const inputClass =
    'w-full h-10 px-3 rounded-[2px] bg-white dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] text-sm text-[#101214] dark:text-[#F3F4F6] placeholder:text-[#787F8A] dark:placeholder:text-[#6B7280] focus:border-[#101214] dark:focus:border-[#FF6428] focus:outline-none';

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#101214]/55 dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
    >
      <div className="absolute inset-0" onClick={handleClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-xl bg-white dark:bg-[#111317] h-full overflow-y-auto flex flex-col border-l border-[#D5D7D2] dark:border-[#252932]">
        {/* Sticky Drawer Header + Architectural 3-Step Strip */}
        <div className="sticky top-0 z-10 bg-white dark:bg-[#111317] border-b border-[#D5D7D2] dark:border-[#252932] px-6 py-4 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-4 h-4 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
              <h2 id="cart-drawer-title" className="text-lg font-extrabold text-[#101214] dark:text-[#F3F4F6] tracking-tight">
                {step === 'confirmation'
                  ? 'Order Confirmed'
                  : step === 'shipping'
                    ? 'Shipping & Payment'
                    : 'Shopping Cart'}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close shopping cart"
              className="w-8 h-8 rounded-[2px] border border-[#D5D7D2] dark:border-[#2E3440] text-[#101214] dark:text-[#F3F4F6] hover:border-[#101214] dark:hover:border-[#555E6E] flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className="grid grid-cols-3 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]"
            aria-label="Checkout progress"
          >
            {stepsMeta.map((s) => {
              const isCurrent = step === s.id;
              const isCompleted =
                (s.id === 'cart' && (step === 'shipping' || step === 'confirmation')) ||
                (s.id === 'shipping' && step === 'confirmation');
              return (
                <div
                  key={s.id}
                  className={`px-3 py-2 text-xs font-semibold flex items-center gap-2 ${
                    isCurrent
                      ? 'bg-[#101214] dark:bg-[#F2541B] text-white dark:text-[#101214]'
                      : isCompleted
                        ? 'bg-[#FBF6F3] dark:bg-[#211712] text-[#C93E0E] dark:text-[#FF6428]'
                        : 'bg-[#F2F2EF] dark:bg-[#181B20] text-[#5A6068] dark:text-[#9198A4]'
                  }`}
                >
                  <span className="font-mono">{s.num}</span>
                  <span>{s.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-6 flex-1 space-y-6">
          {/* STEP 3: ORDER CONFIRMATION */}
          {step === 'confirmation' && confirmedOrder ? (
            <div className="space-y-6" data-testid="order-confirmation-view">
              <div className="bg-[#F2F2EF] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-base font-bold text-[#101214] dark:text-[#F3F4F6]">
                      Order #{confirmedOrder.orderNumber} Confirmed
                    </div>
                    <p className="text-xs text-[#5A6068] dark:text-[#9198A4] mt-1 leading-relaxed">
                      Inventory updated and shipment queued ({pricing.etaText}).{' '}
                      {user
                        ? 'Synced to your ElectroMartBD Firestore account.'
                        : 'Saved to your browser session. Sign in with Google to sync across devices.'}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#D5D7D2] dark:border-[#252932] grid grid-cols-2 gap-3.5 text-xs">
                  <div>
                    <div className="text-[#5A6068] dark:text-[#9198A4]">Recipient</div>
                    <div className="font-semibold text-[#101214] dark:text-[#F3F4F6] mt-0.5">
                      {confirmedOrder.customerName}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#5A6068] dark:text-[#9198A4]">Mobile</div>
                    <div className="font-mono font-semibold text-[#101214] dark:text-[#F3F4F6] mt-0.5">
                      {confirmedOrder.phone}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-[#5A6068] dark:text-[#9198A4]">Shipping Address</div>
                    <div className="font-medium text-[#101214] dark:text-[#F3F4F6] mt-0.5">
                      {confirmedOrder.address}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#5A6068] dark:text-[#9198A4]">Payment Method</div>
                    <div className="font-semibold text-[#101214] dark:text-[#F3F4F6] mt-0.5">
                      {confirmedOrder.paymentMethod === 'cod'
                        ? 'Cash on Delivery'
                        : confirmedOrder.paymentMethod.toUpperCase()}
                      {confirmedOrder.paymentRef ? ` · ${confirmedOrder.paymentRef}` : ''}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#5A6068] dark:text-[#9198A4]">Total Payable</div>
                    <div className="font-mono font-bold text-[#101214] dark:text-[#F3F4F6] mt-0.5 tabular-nums text-sm">
                      {formatBdt(confirmedOrder.grandTotal)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-mono font-semibold text-[#5A6068] dark:text-[#9198A4]">
                    Itemized Receipt
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopyReceipt}
                    className="text-xs font-semibold text-[#C93E0E] dark:text-[#FF6428] hover:underline inline-flex items-center gap-1"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copiedReceipt ? 'Copied receipt' : 'Copy receipt'}</span>
                  </button>
                </div>
                <div className="divide-y divide-[#D5D7D2] dark:divide-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
                  {confirmedOrder.items.map((item) => (
                    <div key={item.productId} className="px-4 py-3 flex items-center justify-between text-sm">
                      <div>
                        <div className="font-medium text-[#101214] dark:text-[#F3F4F6]">{item.title}</div>
                        <div className="text-xs text-[#5A6068] dark:text-[#9198A4] font-mono">
                          {item.quantity} × {formatBdt(item.unitPrice)} · {item.sku}
                          {item.bulkDiscountPct ? ` · −${item.bulkDiscountPct}% bulk` : ''}
                        </div>
                      </div>
                      <div className="font-mono font-semibold tabular-nums text-[#101214] dark:text-[#F3F4F6]">
                        {formatBdt(item.lineTotal)}
                      </div>
                    </div>
                  ))}
                  <div className="px-4 py-3 bg-[#F2F2EF] dark:bg-[#181B20] space-y-1 text-xs">
                    <div className="flex justify-between text-[#5A6068] dark:text-[#9198A4]">
                      <span>Items subtotal</span>
                      <span className="font-mono tabular-nums">{formatBdt(confirmedOrder.itemsSubtotal)}</span>
                    </div>
                    {confirmedOrder.discountAmount && confirmedOrder.discountAmount > 0 ? (
                      <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                        <span>Promo ({confirmedOrder.promoCode})</span>
                        <span className="font-mono tabular-nums">
                          −{formatBdt(confirmedOrder.discountAmount)}
                        </span>
                      </div>
                    ) : null}
                    <div className="flex justify-between text-[#5A6068] dark:text-[#9198A4]">
                      <span>Delivery ({confirmedOrder.deliveryZone === 'dhaka' ? 'Dhaka Metro' : 'Outside Dhaka'})</span>
                      <span className="font-mono tabular-nums">
                        {confirmedOrder.deliveryFee === 0 ? 'Free' : formatBdt(confirmedOrder.deliveryFee)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-[#101214] dark:text-[#F3F4F6] pt-1.5 border-t border-[#D5D7D2] dark:border-[#252932]">
                      <span>Grand total</span>
                      <span className="font-mono tabular-nums">{formatBdt(confirmedOrder.grandTotal)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenInvoice(confirmedOrder)}
                  className="flex-1 h-11 px-4 rounded-[2px] bg-[#F2541B] text-[#101214] text-xs font-bold hover:bg-[#FF6428] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Print / PDF Invoice</span>
                </button>
                {hasWorkspaceToken && (
                  <button
                    type="button"
                    onClick={() => onSaveInvoiceToDrive(confirmedOrder)}
                    className="h-11 px-4 rounded-[2px] border border-[#101214] dark:border-[#363C47] text-[#101214] dark:text-[#F3F4F6] text-xs font-semibold hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] transition-colors whitespace-nowrap"
                  >
                    Save to Drive
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 h-11 px-4 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-bold hover:bg-[#252932] dark:hover:bg-white transition-colors whitespace-nowrap"
                >
                  Continue browsing
                </button>
              </div>
            </div>
          ) : lineItems.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <p className="text-base font-bold text-[#101214] dark:text-[#F3F4F6]">
                Your shopping cart is empty
              </p>
              <p className="text-sm text-[#5A6068] dark:text-[#9198A4] max-w-sm mx-auto">
                Add components from the hardware catalog or configure a kit bundle in the Project Planner.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="h-10 px-6 bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-bold rounded-[2px] hover:bg-[#F2541B] dark:hover:bg-[#FF6428] hover:text-[#101214] transition-colors"
              >
                Browse components
              </button>
            </div>
          ) : step === 'cart' ? (
            /* STEP 1: CART REVIEW WITH BULK TIERS & PROMO CODES */
            <>
              {/* Free Delivery Progress Bar */}
              <div className="bg-[#F2F2EF] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#101214] dark:text-[#F3F4F6] inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
                    {pricing.isFreeDelivery
                      ? 'Free standard delivery unlocked'
                      : `Add ${formatBdt(pricing.amountToFreeDelivery)} more for free delivery`}
                  </span>
                  <span className="font-mono tabular-nums text-[#5A6068] dark:text-[#9198A4]">
                    {freeProgressPct}%
                  </span>
                </div>
                <div className="h-1 w-full bg-[#D5D7D2] dark:bg-[#252932] overflow-hidden">
                  <div
                    className="h-full bg-[#F2541B] transition-all duration-300"
                    style={{ width: `${freeProgressPct}%` }}
                  />
                </div>
              </div>

              {/* Line Items with Automatic Bulk Tier Badges */}
              <div className="divide-y divide-[#D5D7D2] dark:divide-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
                {pricing.pricedLines.map((item) => {
                  const prod = productLookup[item.productId];
                  const nextTierNeed =
                    item.quantity < 5 ? 5 - item.quantity : item.quantity < 10 ? 10 - item.quantity : 0;
                  const nextTierPct = item.quantity < 5 ? 5 : 10;

                  return (
                    <div key={item.productId} className="p-4 flex items-center gap-3.5">
                      {prod && (
                        <div className="w-16 h-16 rounded-[2px] border border-[#D5D7D2] dark:border-[#252932] overflow-hidden bg-white shrink-0">
                          <ProductVisual
                            product={prod}
                            driveImageUrl={driveProductImages[prod.i]}
                            compact
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm text-[#101214] dark:text-[#F3F4F6] truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-[#5A6068] dark:text-[#9198A4] font-mono mt-0.5 flex flex-wrap items-center gap-x-2">
                          <span>
                            {item.sku} · {formatBdt(item.unitPrice)} each
                          </span>
                          {item.bulkDiscountPct ? (
                            <span
                              data-testid={`bulk-badge-${item.sku}`}
                              className="text-emerald-700 dark:text-emerald-400 font-semibold"
                            >
                              −{item.bulkDiscountPct}% bulk
                            </span>
                          ) : nextTierNeed <= 4 ? (
                            <span className="text-[#C93E0E] dark:text-[#FF6428]">
                              +{nextTierNeed} for {nextTierPct}% off
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-2 flex items-center gap-3">
                          <div className="inline-flex items-center border border-[#B8BCB5] dark:border-[#363C47] rounded-[2px] overflow-hidden">
                            <button
                              type="button"
                              onClick={() => updateQty(item.productId, -1)}
                              aria-label={`Decrease quantity of ${item.title}`}
                              className="w-7 h-7 flex items-center justify-center text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#181B20]"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-8 text-center text-xs font-mono font-semibold tabular-nums text-[#101214] dark:text-[#F3F4F6] border-x border-[#D5D7D2] dark:border-[#252932]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(item.productId, 1)}
                              aria-label={`Increase quantity of ${item.title}`}
                              className="w-7 h-7 flex items-center justify-center text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#181B20]"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.productId)}
                            aria-label={`Remove ${item.title} from cart`}
                            className="text-xs text-[#5A6068] dark:text-[#9198A4] hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-mono font-bold tabular-nums text-[#101214] dark:text-[#F3F4F6]">
                          {formatBdt(item.lineTotal)}
                        </div>
                        {item.bulkDiscountPct ? (
                          <div className="text-[11px] font-mono line-through text-[#9198A4]">
                            {formatBdt(item.unitPrice * item.quantity)}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Promo Code Module */}
              <div className="border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-4 space-y-2.5 bg-[#FAFAF8] dark:bg-[#14171C]">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="promo-code-input"
                    className="font-semibold text-[#101214] dark:text-[#F3F4F6] inline-flex items-center gap-1.5"
                  >
                    <Tag className="w-3.5 h-3.5 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
                    <span>Promo &amp; Student Lab Codes</span>
                  </label>
                  {pricing.appliedPromoCode && (
                    <button
                      type="button"
                      onClick={handleClearPromo}
                      className="text-[11px] font-semibold text-red-700 dark:text-red-400 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    id="promo-code-input"
                    data-testid="promo-code-input"
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Enter STUDENT10, ROBOTICS150, or DHAKAFREE"
                    className="flex-1 h-9 px-3 rounded-[2px] bg-white dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] font-mono text-xs text-[#101214] dark:text-[#F3F4F6] uppercase focus:border-[#F2541B] focus:outline-none"
                  />
                  <button
                    type="button"
                    data-testid="apply-promo-btn"
                    onClick={() => handleApplyPromo()}
                    className="h-9 px-4 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-bold hover:bg-[#F2541B] hover:text-[#101214] whitespace-nowrap"
                  >
                    Apply
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PROMO_CODES.map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => handleApplyPromo(p.code)}
                      title={p.description}
                      className={`px-2 py-0.5 rounded-[2px] border font-mono text-[11px] transition-colors ${
                        pricing.appliedPromoCode === p.code
                          ? 'bg-[#101214] dark:bg-[#F2541B] text-white dark:text-[#101214] border-[#101214] dark:border-[#F2541B] font-bold'
                          : 'bg-white dark:bg-[#181B20] border-[#D5D7D2] dark:border-[#2E3440] text-[#5A6068] dark:text-[#9198A4] hover:border-[#101214] dark:hover:border-[#FF6428]'
                      }`}
                    >
                      {p.code} ({p.label})
                    </button>
                  ))}
                </div>
                {pricing.promoMessage && (
                  <p
                    data-testid="promo-success-msg"
                    className="text-xs font-medium text-emerald-700 dark:text-emerald-400"
                  >
                    {pricing.promoMessage}
                  </p>
                )}
                {pricing.promoError && (
                  <p className="text-xs text-red-600 dark:text-red-400">{pricing.promoError}</p>
                )}
              </div>

              {/* Delivery Estimator & Pricing Breakdown */}
              <div className="space-y-4 bg-[#F2F2EF] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-5">
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[#5A6068] dark:text-[#9198A4]">
                    <span>Raw items subtotal</span>
                    <span className="font-mono tabular-nums">{formatBdt(pricing.rawSubtotal)}</span>
                  </div>
                  {pricing.bulkSavings > 0 && (
                    <div
                      data-testid="bulk-savings-row"
                      className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-semibold"
                    >
                      <span>Bulk tier savings (5+ / 10+ units)</span>
                      <span className="font-mono tabular-nums">−{formatBdt(pricing.bulkSavings)}</span>
                    </div>
                  )}
                  {pricing.promoDiscount > 0 && (
                    <div
                      data-testid="promo-savings-row"
                      className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-semibold"
                    >
                      <span>Promo discount ({pricing.appliedPromoCode})</span>
                      <span className="font-mono tabular-nums">−{formatBdt(pricing.promoDiscount)}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#D5D7D2] dark:border-[#252932]">
                  <div>
                    <label htmlFor="delivery-zone-select" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                      Delivery zone
                    </label>
                    <select
                      id="delivery-zone-select"
                      value={zone}
                      onChange={(e) => setZone(e.target.value as DeliveryZone)}
                      className={inputClass}
                    >
                      <option value="dhaka">Dhaka Metro ({formatBdt(STANDARD_DELIVERY_FEES.dhaka)})</option>
                      <option value="outside">Outside Dhaka ({formatBdt(STANDARD_DELIVERY_FEES.outside)})</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="fee-mode-select" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                      Shipping pricing mode
                    </label>
                    <select
                      id="fee-mode-select"
                      value={feeMode}
                      onChange={(e) => setFeeMode(e.target.value as 'standard' | 'quote' | 'custom')}
                      className={inputClass}
                    >
                      <option value="standard">Standard courier rate</option>
                      <option value="custom">Test custom courier fee</option>
                      <option value="quote">Request custom shop quote</option>
                    </select>
                  </div>
                </div>

                {feeMode === 'custom' && (
                  <div>
                    <label htmlFor="custom-fee-input" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                      Sample delivery fee in BDT ({zone === 'dhaka' ? 'Dhaka' : 'Outside Dhaka'})
                    </label>
                    <input
                      id="custom-fee-input"
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      placeholder="e.g. 88"
                      value={customFees[zone]}
                      onChange={(e) =>
                        setCustomFees((prev) => ({
                          ...prev,
                          [zone]: e.target.value,
                        }))
                      }
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                )}

                <div className="pt-3 border-t border-[#D5D7D2] dark:border-[#252932] flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[#101214] dark:text-[#F3F4F6]">
                      {pricing.isQuoteOnly ? 'Estimated subtotal' : 'Estimated total'}
                    </div>
                    <div className="text-xs text-[#5A6068] dark:text-[#9198A4]">{pricing.etaText}</div>
                  </div>
                  <span
                    data-testid="cart-grand-total"
                    className="text-lg font-mono font-bold tabular-nums text-[#101214] dark:text-[#F3F4F6]"
                  >
                    {formatBdt(pricing.grandTotal)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyEnquiry}
                    className="h-8 px-3 text-xs font-medium text-[#101214] dark:text-[#F3F4F6] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] rounded-[2px] hover:border-[#101214] dark:hover:border-[#555E6E] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copiedMsg ? 'Copied quote' : 'Copy WhatsApp quote'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportCartToSheets}
                    className="h-8 px-3 text-xs font-medium text-[#101214] dark:text-[#F3F4F6] bg-white dark:bg-[#111317] border border-[#B8BCB5] dark:border-[#363C47] rounded-[2px] hover:border-[#101214] dark:hover:border-[#555E6E] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#C93E0E] dark:text-[#FF6428]" aria-hidden="true" />
                    <span>Export BOM to Sheets</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={clearCart}
                  className="h-11 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#5A6068] dark:text-[#9198A4] hover:text-red-700 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-900 whitespace-nowrap"
                >
                  Clear cart
                </button>
                <button
                  type="button"
                  onClick={() => setStep('shipping')}
                  className="flex-1 h-11 px-5 rounded-[2px] bg-[#F2541B] text-[#101214] text-sm font-bold hover:bg-[#FF6428] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <span>Proceed to shipping</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            /* STEP 2: SHIPPING DETAILS & PAYMENT */
            <form onSubmit={handleSubmitOrder} noValidate className="space-y-4">
              <div className="flex items-center justify-between bg-[#F2F2EF] dark:bg-[#181B20] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] px-4 py-3 text-xs">
                <div>
                  <span className="font-semibold text-[#101214] dark:text-[#F3F4F6]">
                    {pricing.pricedLines.reduce((s, i) => s + i.quantity, 0)} items
                  </span>
                  <span className="text-[#5A6068] dark:text-[#9198A4]">
                    {' '}· {zone === 'dhaka' ? 'Dhaka Metro' : 'Outside Dhaka'}
                    {pricing.appliedPromoCode ? ` · ${pricing.appliedPromoCode}` : ''}
                  </span>
                </div>
                <div className="font-mono font-bold text-[#101214] dark:text-[#F3F4F6] tabular-nums">
                  {formatBdt(pricing.grandTotal)}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="checkout-name" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                    Full Name *
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Tanvir Ahmed"
                    className={inputClass}
                  />
                  {errors.fullName && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.fullName}</p>}
                </div>

                <div>
                  <label htmlFor="checkout-phone" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                    Bangladesh Mobile *
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01712345678"
                    className={`${inputClass} font-mono`}
                  />
                  {errors.phone && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.phone}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="checkout-email" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                    Email (optional)
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@university.edu.bd"
                    className={inputClass}
                  />
                  {errors.email && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.email}</p>}
                </div>

                <div>
                  <label htmlFor="checkout-postal" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                    Postal Code (optional)
                  </label>
                  <input
                    id="checkout-postal"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="1205"
                    className={`${inputClass} font-mono`}
                  />
                  {errors.postalCode && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.postalCode}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="shipping-zone-select" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                    Delivery Zone
                  </label>
                  <select
                    id="shipping-zone-select"
                    value={zone}
                    onChange={(e) => setZone(e.target.value as DeliveryZone)}
                    className={inputClass}
                  >
                    <option value="dhaka">Dhaka Metro ({formatBdt(STANDARD_DELIVERY_FEES.dhaka)})</option>
                    <option value="outside">Outside Dhaka ({formatBdt(STANDARD_DELIVERY_FEES.outside)})</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="checkout-district" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                    Area / District
                  </label>
                  <select
                    id="checkout-district"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className={inputClass}
                  >
                    {BD_DISTRICTS[zone].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="checkout-address" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                  Street Address / University Hall *
                </label>
                <textarea
                  id="checkout-address"
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House, road, apartment, or BUET/DU/NSU hall"
                  className="w-full px-3 py-2 rounded-[2px] bg-white dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] text-sm text-[#101214] dark:text-[#F3F4F6] placeholder:text-[#787F8A] dark:placeholder:text-[#6B7280] focus:border-[#101214] dark:focus:border-[#FF6428] focus:outline-none"
                />
                {errors.address && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.address}</p>}
              </div>

              <div>
                <span className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1.5">
                  Payment Method
                </span>
                <div className="grid grid-cols-3 gap-px bg-[#D5D7D2] dark:bg-[#252932] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px]">
                  {(
                    [
                      ['cod', 'Cash on Delivery'],
                      ['bkash', 'bKash'],
                      ['nagad', 'Nagad'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={paymentMethod === value}
                      onClick={() => setPaymentMethod(value)}
                      className={`h-10 px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        paymentMethod === value
                          ? 'bg-[#101214] dark:bg-[#F2541B] text-white dark:text-[#101214]'
                          : 'bg-white dark:bg-[#181B20] text-[#101214] dark:text-[#D5DAE3] hover:bg-[#F2F2EF] dark:hover:bg-[#22262E]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {paymentMethod !== 'cod' && (
                <div>
                  <label htmlFor="checkout-payment-ref" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                    Simulated {paymentMethod === 'bkash' ? 'bKash' : 'Nagad'} Transaction ID (optional)
                  </label>
                  <input
                    id="checkout-payment-ref"
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="e.g. TXN8K4291BD"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              )}

              <div>
                <label htmlFor="checkout-notes" className="block text-xs font-medium text-[#5A6068] dark:text-[#9198A4] mb-1">
                  Order Notes (optional)
                </label>
                <input
                  id="checkout-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Confirm CH340 USB cable, 5V Pro Mini variant, etc."
                  className={inputClass}
                />
              </div>

              {submitError && (
                <div className="p-3 rounded-[2px] bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
                  {submitError}
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="h-11 px-4 rounded-[2px] border border-[#B8BCB5] dark:border-[#363C47] text-xs font-semibold text-[#101214] dark:text-[#F3F4F6] hover:bg-[#F2F2EF] dark:hover:bg-[#181B20] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-11 px-5 rounded-[2px] bg-[#F2541B] text-[#101214] text-sm font-bold hover:bg-[#FF6428] transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {submitting
                    ? 'Confirming order…'
                    : `Place order · ${formatBdt(pricing.grandTotal)}`}
                </button>
              </div>
            </form>
          )}
        </div>
      </aside>
    </div>
  );
}
