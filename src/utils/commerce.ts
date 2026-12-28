import {
  BASE_PRODUCTS,
  DISTANCE_METER_IDS,
  PRODUCT_BY_ID,
  type CatalogCategory,
  type ProductItem,
} from '../data/catalog';

export type SortMode = 'featured' | 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc';
export type DeliveryZone = 'dhaka' | 'outside';
export type PaymentMethod = 'cod' | 'bkash' | 'nagad';
export type OrderStatus = 'pending' | 'confirmed' | 'packed' | 'dispatched' | 'delivered' | 'cancelled';

export const FULFILLMENT_STAGES: ReadonlyArray<{
  id: Exclude<OrderStatus, 'cancelled'>;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  { id: 'pending', label: 'Order Placed', shortLabel: 'Pending', description: 'Awaiting warehouse confirmation' },
  { id: 'confirmed', label: 'Confirmed', shortLabel: 'Confirmed', description: 'Stock verified & queued for picking' },
  { id: 'packed', label: 'Packed', shortLabel: 'Packed', description: 'QR-checked & sealed for courier' },
  { id: 'dispatched', label: 'Dispatched', shortLabel: 'Dispatched', description: 'Handed to Dhaka / nationwide courier' },
  { id: 'delivered', label: 'Delivered', shortLabel: 'Delivered', description: 'Received by customer' },
];

export interface CartMap {
  [productId: number]: number;
}

export type CartAction =
  | { type: 'ADD_ITEM'; productId: number; quantity?: number }
  | { type: 'UPDATE_QTY'; productId: number; delta: number }
  | { type: 'SET_QTY'; productId: number; quantity: number }
  | { type: 'REMOVE_ITEM'; productId: number }
  | { type: 'ADD_MULTIPLE'; productIds: number[] }
  | { type: 'CLEAR_CART' }
  | { type: 'HYDRATE_MERGE'; remoteCart: CartMap };

export interface CatalogFilterOptions {
  inStockOnly?: boolean;
  maxPriceBdt?: number | null;
}

export interface ShippingDetails {
  fullName: string;
  email?: string;
  phone: string;
  district?: string;
  postalCode?: string;
  address: string;
  area: DeliveryZone;
  paymentMethod: PaymentMethod;
  paymentRef?: string;
  notes?: string;
}

export interface OrderLineItem {
  productId: number;
  sku: string;
  title: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  bulkDiscountPct?: number;
}

export interface StoreOrder {
  id: string;
  orderNumber: string;
  ownerId: string;
  customerName: string;
  email?: string;
  phone: string;
  district?: string;
  postalCode?: string;
  address: string;
  deliveryZone: DeliveryZone;
  paymentMethod: PaymentMethod;
  paymentRef?: string;
  promoCode?: string;
  discountAmount?: number;
  bulkSavings?: number;
  trackingCode?: string;
  itemsSubtotal: number;
  deliveryFee: number;
  grandTotal: number;
  status: OrderStatus;
  items: OrderLineItem[];
  notes?: string;
  createdAtIso: string;
}

export const STANDARD_DELIVERY_FEES: Record<DeliveryZone, number> = {
  dhaka: 70,
  outside: 130,
};

export const FREE_DELIVERY_THRESHOLD_BDT = 3000;

export const BD_DISTRICTS: Record<DeliveryZone, string[]> = {
  dhaka: [
    'Dhaka — Dhanmondi / New Market',
    'Dhaka — Mirpur / Pallabi',
    'Dhaka — Uttara / Airport',
    'Dhaka — Gulshan / Banani / Mohakhali',
    'Dhaka — Motijheel / Paltan / Ramna',
    'Dhaka — Mohammadpur / Lalmatia',
    'Dhaka — Badda / Bashundhara / Rampura',
    'Dhaka — Savar / Keraniganj',
  ],
  outside: [
    'Chattogram',
    'Sylhet',
    'Rajshahi',
    'Khulna',
    'Gazipur',
    'Narayanganj',
    'Cumilla',
    'Mymensingh',
    'Rangpur',
    'Barishal',
    'Bogura',
    'Jashore',
  ],
};

export function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatBdtBangla(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('bn-BD')}`;
}

export function filterAndSortCatalog(
  products: ProductItem[] = BASE_PRODUCTS,
  category: CatalogCategory = 'All',
  query: string = '',
  sort: SortMode = 'featured',
  options?: CatalogFilterOptions
): ProductItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  const terms = normalizedQuery ? normalizedQuery.split(/\s+/) : [];
  const inStockOnly = Boolean(options?.inStockOnly);
  const maxPriceBdt =
    typeof options?.maxPriceBdt === 'number' && Number.isFinite(options.maxPriceBdt) && options.maxPriceBdt > 0
      ? options.maxPriceBdt
      : null;

  const filtered = products.filter((item) => {
    if (category !== 'All' && item.group !== category) {
      return false;
    }
    if (inStockOnly && (item.safetyBlocked || item.stockCount <= 0)) {
      return false;
    }
    if (maxPriceBdt !== null && item.p > maxPriceBdt) {
      return false;
    }
    if (terms.length === 0) return true;
    const haystack = `${item.n} ${item.group} ${item.title} ${item.u} ${item.sku} ${item.box} ${item.list.join(' ')}`
      .toLowerCase()
      .replace(/[- ]/g, '');
    return terms.every((word) => haystack.includes(word.replace(/[- ]/g, '')));
  });

  return [...filtered].sort((a, b) => {
    if (sort === 'price-asc') return a.p - b.p || a.featuredRank - b.featuredRank;
    if (sort === 'price-desc') return b.p - a.p || a.featuredRank - b.featuredRank;
    if (sort === 'name-asc') return a.title.localeCompare(b.title);
    if (sort === 'name-desc') return b.title.localeCompare(a.title);
    return a.featuredRank - b.featuredRank;
  });
}

export function updateCartQuantity(
  cart: CartMap,
  productId: number,
  delta: number,
  productLookup: Record<number, ProductItem> = PRODUCT_BY_ID
): CartMap {
  const product = productLookup[productId];
  if (!product || product.safetyBlocked) {
    return cart;
  }
  const current = cart[productId] || 0;
  const nextQty = current + delta;
  const next: CartMap = { ...cart };
  if (nextQty <= 0) {
    delete next[productId];
  } else {
    next[productId] = Math.min(nextQty, 99);
  }
  return next;
}

export function cartReducer(
  state: CartMap,
  action: CartAction,
  productLookup: Record<number, ProductItem> = PRODUCT_BY_ID
): CartMap {
  switch (action.type) {
    case 'ADD_ITEM':
      return updateCartQuantity(state, action.productId, Math.max(1, action.quantity ?? 1), productLookup);
    case 'UPDATE_QTY':
      return updateCartQuantity(state, action.productId, action.delta, productLookup);
    case 'SET_QTY': {
      const product = productLookup[action.productId];
      if (!product || product.safetyBlocked) return state;
      const next: CartMap = { ...state };
      const clamped = Math.min(Math.max(Math.round(action.quantity), 0), 99);
      if (clamped <= 0) {
        delete next[action.productId];
      } else {
        next[action.productId] = clamped;
      }
      return next;
    }
    case 'REMOVE_ITEM': {
      if (!(action.productId in state)) return state;
      const next: CartMap = { ...state };
      delete next[action.productId];
      return next;
    }
    case 'ADD_MULTIPLE': {
      let next = state;
      for (const id of action.productIds) {
        next = updateCartQuantity(next, id, 1, productLookup);
      }
      return next;
    }
    case 'CLEAR_CART':
      return {};
    case 'HYDRATE_MERGE': {
      const merged: CartMap = { ...action.remoteCart };
      for (const [idStr, qty] of Object.entries(state)) {
        const id = Number(idStr);
        if (qty > 0 && productLookup[id] && !productLookup[id].safetyBlocked) {
          merged[id] = Math.min(99, Math.max(merged[id] || 0, qty));
        }
      }
      return merged;
    }
    default:
      return state;
  }
}

export function getCartCount(cart: CartMap): number {
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
}

export function getCartLineItems(
  cart: CartMap,
  productLookup: Record<number, ProductItem> = PRODUCT_BY_ID
): OrderLineItem[] {
  return Object.entries(cart)
    .map(([idStr, qty]) => {
      const product = productLookup[Number(idStr)];
      if (!product || qty <= 0) return null;
      return {
        productId: product.i,
        sku: product.sku,
        title: product.title,
        unitPrice: product.p,
        quantity: qty,
        lineTotal: product.p * qty,
      };
    })
    .filter((entry): entry is OrderLineItem => entry !== null);
}

export function calculateSubtotal(
  cart: CartMap,
  productLookup: Record<number, ProductItem> = PRODUCT_BY_ID
): number {
  return getCartLineItems(cart, productLookup).reduce((sum, item) => sum + item.lineTotal, 0);
}

export function calculateDeliveryQuote(
  subtotal: number,
  zone: DeliveryZone,
  customFeeOverride?: number | null
): {
  deliveryFee: number;
  isFreeDelivery: boolean;
  isQuoteOnly: boolean;
  grandTotal: number;
  etaText: string;
  amountToFreeDelivery: number;
} {
  const etaText = zone === 'dhaka' ? '1–3 business days (Dhaka Metro)' : '3–5 business days (Nationwide Courier)';
  const amountToFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD_BDT - subtotal);

  if (subtotal <= 0) {
    return {
      deliveryFee: 0,
      isFreeDelivery: false,
      isQuoteOnly: false,
      grandTotal: 0,
      etaText,
      amountToFreeDelivery: FREE_DELIVERY_THRESHOLD_BDT,
    };
  }
  if (customFeeOverride === null) {
    return {
      deliveryFee: 0,
      isFreeDelivery: false,
      isQuoteOnly: true,
      grandTotal: subtotal,
      etaText,
      amountToFreeDelivery,
    };
  }
  if (typeof customFeeOverride === 'number' && Number.isFinite(customFeeOverride) && customFeeOverride >= 0) {
    const rounded = Math.round(customFeeOverride);
    return {
      deliveryFee: rounded,
      isFreeDelivery: rounded === 0,
      isQuoteOnly: false,
      grandTotal: subtotal + rounded,
      etaText,
      amountToFreeDelivery,
    };
  }
  const isFree = subtotal >= FREE_DELIVERY_THRESHOLD_BDT;
  const standardFee = isFree ? 0 : STANDARD_DELIVERY_FEES[zone];
  return {
    deliveryFee: standardFee,
    isFreeDelivery: isFree,
    isQuoteOnly: false,
    grandTotal: subtotal + standardFee,
    etaText,
    amountToFreeDelivery,
  };
}

export function calculateDistanceMeterBundle(ownedIds: ReadonlySet<number>): {
  remainingIds: number[];
  totalBdt: number;
  ownedCount: number;
} {
  const remainingIds: number[] = DISTANCE_METER_IDS.filter((id) => !ownedIds.has(id));
  const totalBdt = remainingIds.reduce((sum, id) => sum + (PRODUCT_BY_ID[id]?.p ?? 0), 0);
  return {
    remainingIds,
    totalBdt,
    ownedCount: DISTANCE_METER_IDS.length - remainingIds.length,
  };
}

export function validateShippingDetails(details: ShippingDetails): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!details.fullName.trim() || details.fullName.trim().length < 2) {
    errors.fullName = 'Please enter the recipient full name.';
  }
  if (details.email && details.email.trim().length > 0) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())) {
      errors.email = 'Please enter a valid email address or leave it blank.';
    }
  }
  const cleanedPhone = details.phone.replace(/[\s\-()]/g, '');
  if (!/^(\+?88)?01[3-9]\d{8}$/.test(cleanedPhone)) {
    errors.phone = 'Enter a valid Bangladesh mobile number (e.g., 01712345678 or +8801712345678).';
  }
  if (!details.address.trim() || details.address.trim().length < 8) {
    errors.address = 'Please enter a complete street address, holding, or university hall.';
  }
  if (details.postalCode && details.postalCode.trim().length > 0) {
    if (!/^\d{4}$/.test(details.postalCode.trim())) {
      errors.postalCode = 'Bangladesh postal code should be 4 digits (e.g., 1205).';
    }
  }
  return errors;
}

export function generateOrderNumber(now: Date = new Date()): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `EMB-${yyyy}${mm}${dd}-${suffix}`;
}

export function buildOrderEnquiryMessage(
  items: OrderLineItem[],
  zone: DeliveryZone,
  deliveryFee: number | null
): string {
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const lines = [
    `ElectroMartBD Order & Stock Confirmation (${zone === 'dhaka' ? 'Dhaka Metro' : 'Outside Dhaka'}):`,
    ...items.map((item) => `• ${item.quantity} × ${item.title} [${item.sku}] — ${formatBdt(item.lineTotal)}`),
    `Items subtotal: ${formatBdt(subtotal)}`,
    deliveryFee === null
      ? 'Delivery fee: Requested from shop'
      : `Estimated delivery: ${formatBdt(deliveryFee)} · Total: ${formatBdt(subtotal + deliveryFee)}`,
    'Please confirm stock availability and COD eligibility.',
  ];
  return lines.join('\n');
}
