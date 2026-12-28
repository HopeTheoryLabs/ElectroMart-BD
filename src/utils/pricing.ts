import {
  calculateDeliveryQuote,
  formatBdt,
  type DeliveryZone,
  type OrderLineItem,
} from './commerce';

export interface BulkDiscountTier {
  minQty: number;
  discountPct: number;
  label: string;
}

export const BULK_DISCOUNT_TIERS: ReadonlyArray<BulkDiscountTier> = [
  { minQty: 5, discountPct: 5, label: '5–9 units · 5% off' },
  { minQty: 10, discountPct: 10, label: '10+ units · 10% off' },
];

export interface PromoCodeDefinition {
  code: string;
  label: string;
  description: string;
  minSubtotalBdt: number;
  type: 'percent' | 'flat' | 'free-dhaka-shipping';
  value: number;
}

export const PROMO_CODES: ReadonlyArray<PromoCodeDefinition> = [
  {
    code: 'STUDENT10',
    label: '10% off',
    description: 'University & robotics lab discount (min ৳500)',
    minSubtotalBdt: 500,
    type: 'percent',
    value: 10,
  },
  {
    code: 'ROBOTICS150',
    label: '৳150 off',
    description: 'Flat discount on hardware orders ৳1,500+',
    minSubtotalBdt: 1500,
    type: 'flat',
    value: 150,
  },
  {
    code: 'DHAKAFREE',
    label: 'Free Dhaka',
    description: 'Waives ৳70 Dhaka Metro delivery (min ৳300)',
    minSubtotalBdt: 300,
    type: 'free-dhaka-shipping',
    value: 70,
  },
];

export function getBulkDiscountPercent(quantity: number): number {
  if (quantity >= 10) return 10;
  if (quantity >= 5) return 5;
  return 0;
}

export interface PricedLineSummary {
  lines: OrderLineItem[];
  rawSubtotal: number;
  bulkSavings: number;
  netSubtotal: number;
}

export function applyBulkPricingToLines(items: OrderLineItem[]): PricedLineSummary {
  let rawSubtotal = 0;
  let netSubtotal = 0;

  const lines: OrderLineItem[] = items.map((item) => {
    const rawLine = item.unitPrice * item.quantity;
    const bulkDiscountPct = getBulkDiscountPercent(item.quantity);
    const discountedLine = Math.round(rawLine * (1 - bulkDiscountPct / 100));
    rawSubtotal += rawLine;
    netSubtotal += discountedLine;
    return {
      ...item,
      bulkDiscountPct: bulkDiscountPct > 0 ? bulkDiscountPct : undefined,
      lineTotal: discountedLine,
    };
  });

  return {
    lines,
    rawSubtotal,
    bulkSavings: Math.max(0, rawSubtotal - netSubtotal),
    netSubtotal,
  };
}

export interface PromoEvaluation {
  valid: boolean;
  code: string | null;
  discountAmount: number;
  waivesDelivery: boolean;
  message: string | null;
  error: string | null;
}

export function evaluatePromoCode(
  rawCode: string,
  netSubtotal: number,
  zone: DeliveryZone
): PromoEvaluation {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      waivesDelivery: false,
      message: null,
      error: null,
    };
  }

  const promo = PROMO_CODES.find((entry) => entry.code === normalized);
  if (!promo) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      waivesDelivery: false,
      message: null,
      error: `Promo code "${normalized}" is not recognized. Try STUDENT10, ROBOTICS150, or DHAKAFREE.`,
    };
  }

  if (netSubtotal < promo.minSubtotalBdt) {
    return {
      valid: false,
      code: null,
      discountAmount: 0,
      waivesDelivery: false,
      message: null,
      error: `${promo.code} requires a minimum subtotal of ${formatBdt(promo.minSubtotalBdt)}.`,
    };
  }

  if (promo.type === 'free-dhaka-shipping') {
    if (zone !== 'dhaka') {
      return {
        valid: false,
        code: null,
        discountAmount: 0,
        waivesDelivery: false,
        message: null,
        error: 'DHAKAFREE applies to Dhaka Metro deliveries only.',
      };
    }
    return {
      valid: true,
      code: promo.code,
      discountAmount: 0,
      waivesDelivery: true,
      message: `${promo.code} applied · Free Dhaka Metro delivery`,
      error: null,
    };
  }

  const discountAmount =
    promo.type === 'percent'
      ? Math.round((netSubtotal * promo.value) / 100)
      : Math.min(netSubtotal, promo.value);

  return {
    valid: true,
    code: promo.code,
    discountAmount,
    waivesDelivery: false,
    message: `${promo.code} applied · Saved ${formatBdt(discountAmount)}`,
    error: null,
  };
}

export interface CheckoutPricingSummary {
  pricedLines: OrderLineItem[];
  rawSubtotal: number;
  bulkSavings: number;
  netSubtotal: number;
  promoDiscount: number;
  appliedPromoCode: string | null;
  promoMessage: string | null;
  promoError: string | null;
  deliveryFee: number;
  isFreeDelivery: boolean;
  isQuoteOnly: boolean;
  etaText: string;
  amountToFreeDelivery: number;
  grandTotal: number;
}

export function calculateFullCheckoutSummary(
  items: OrderLineItem[],
  rawPromoCode: string,
  zone: DeliveryZone,
  customFeeOverride?: number | null
): CheckoutPricingSummary {
  const bulk = applyBulkPricingToLines(items);
  const promo = evaluatePromoCode(rawPromoCode, bulk.netSubtotal, zone);
  const subtotalAfterPromo = Math.max(0, bulk.netSubtotal - promo.discountAmount);

  const effectiveOverride =
    promo.waivesDelivery && customFeeOverride === undefined ? 0 : customFeeOverride;

  const quote = calculateDeliveryQuote(subtotalAfterPromo, zone, effectiveOverride);

  return {
    pricedLines: bulk.lines,
    rawSubtotal: bulk.rawSubtotal,
    bulkSavings: bulk.bulkSavings,
    netSubtotal: bulk.netSubtotal,
    promoDiscount: promo.discountAmount,
    appliedPromoCode: promo.code,
    promoMessage: promo.message,
    promoError: promo.error,
    deliveryFee: quote.deliveryFee,
    isFreeDelivery: quote.isFreeDelivery || promo.waivesDelivery,
    isQuoteOnly: quote.isQuoteOnly,
    etaText: quote.etaText,
    amountToFreeDelivery: quote.amountToFreeDelivery,
    grandTotal: quote.grandTotal,
  };
}
