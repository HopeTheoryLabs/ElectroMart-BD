import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_PRODUCTS, PRODUCT_BY_ID } from '../data/catalog';
import {
  applyBulkPricingToLines,
  calculateFullCheckoutSummary,
  evaluatePromoCode,
  getBulkDiscountPercent,
} from './pricing';
import { buildBatchQrSheetSvg, parseScannedSkuPayload } from './warehouseOps';
import { extractComparisonProfile, getCompatibleProducts } from './recommendations';
import { buildOrderQrPayload, buildPrintableInvoiceHtml } from './invoice';
import type { StoreOrder } from './commerce';

test('bulk tier pricing applies 5% at 5+ units and 10% at 10+ units', () => {
  assert.equal(getBulkDiscountPercent(1), 0);
  assert.equal(getBulkDiscountPercent(4), 0);
  assert.equal(getBulkDiscountPercent(5), 5);
  assert.equal(getBulkDiscountPercent(9), 5);
  assert.equal(getBulkDiscountPercent(10), 10);

  const summary = applyBulkPricingToLines([
    { productId: 1, sku: 'EMB-001', title: 'Uno R3 SMD', unitPrice: 520, quantity: 5, lineTotal: 2600 },
    { productId: 23, sku: 'EMB-023', title: 'HC-SR04', unitPrice: 110, quantity: 10, lineTotal: 1100 },
  ]);

  assert.equal(summary.rawSubtotal, 3700);
  assert.equal(summary.lines[0].lineTotal, 2470);
  assert.equal(summary.lines[0].bulkDiscountPct, 5);
  assert.equal(summary.lines[1].lineTotal, 990);
  assert.equal(summary.lines[1].bulkDiscountPct, 10);
  assert.equal(summary.bulkSavings, 240);
  assert.equal(summary.netSubtotal, 3460);
});

test('promo codes validate thresholds, zones, and stack cleanly with bulk savings', () => {
  const invalidMin = evaluatePromoCode('STUDENT10', 300, 'dhaka');
  assert.equal(invalidMin.valid, false);
  assert.ok(invalidMin.error);

  const student = evaluatePromoCode('student10', 1000, 'dhaka');
  assert.equal(student.valid, true);
  assert.equal(student.discountAmount, 100);

  const dhakaOutside = evaluatePromoCode('DHAKAFREE', 600, 'outside');
  assert.equal(dhakaOutside.valid, false);

  const dhakaValid = calculateFullCheckoutSummary(
    [{ productId: 1, sku: 'EMB-001', title: 'Uno R3 SMD', unitPrice: 520, quantity: 1, lineTotal: 520 }],
    'DHAKAFREE',
    'dhaka'
  );
  assert.equal(dhakaValid.deliveryFee, 0);
  assert.equal(dhakaValid.isFreeDelivery, true);
  assert.equal(dhakaValid.grandTotal, 520);

  const robotics = calculateFullCheckoutSummary(
    [{ productId: 1, sku: 'EMB-001', title: 'Uno R3 SMD', unitPrice: 520, quantity: 4, lineTotal: 2080 }],
    'ROBOTICS150',
    'outside'
  );
  assert.equal(robotics.promoDiscount, 150);
  assert.equal(robotics.deliveryFee, 130);
  assert.equal(robotics.grandTotal, 2080 - 150 + 130);
});

test('parseScannedSkuPayload parses raw SKU, inventory tag, and product URL formats', () => {
  const raw = parseScannedSkuPayload('EMB-001', ALL_PRODUCTS);
  assert.equal(raw.format, 'sku');
  assert.equal(raw.matched?.i, 0);

  const inv = parseScannedSkuPayload('EMB-023|BDT:110|QTY:37|HC-SR04 Distance Sensor', ALL_PRODUCTS);
  assert.equal(inv.format, 'inventory');
  assert.equal(inv.matched?.i, 22);

  const url = parseScannedSkuPayload('https://electromartbd.bd/arduino-uno-r3-bangladesh', ALL_PRODUCTS);
  assert.equal(url.format, 'url');
  assert.equal(url.matched?.i, 0);
});

test('buildBatchQrSheetSvg generates valid multi-label XML SVG with requested copies', () => {
  const items = [PRODUCT_BY_ID[0], PRODUCT_BY_ID[22]];
  const svg = buildBatchQrSheetSvg(items, { mode: 'inventory', columns: 2, copiesPerSku: 2 });
  assert.match(svg, /^<\?xml version="1\.0"/);
  assert.match(svg, /4 LABELS · MODE:INVENTORY/);
  assert.match(svg, /EMB-001/);
  assert.match(svg, /EMB-023/);
});

test('getCompatibleProducts returns 3 non-duplicate safe hardware pairings and comparison specs', () => {
  const uno = PRODUCT_BY_ID[0];
  const suggestions = getCompatibleProducts(uno, ALL_PRODUCTS, 3);
  assert.equal(suggestions.length, 3);
  assert.ok(suggestions.every((s) => s.product.i !== uno.i && !s.product.safetyBlocked));

  const profile = extractComparisonProfile(PRODUCT_BY_ID[41]);
  assert.ok(profile.interfaceBus.includes('I2C'));
  assert.ok(profile.bulkTier.includes('5+ units'));
});

test('buildPrintableInvoiceHtml renders escaped commercial invoice with scannable order QR', () => {
  const order: StoreOrder = {
    id: 'ord_test_1',
    orderNumber: 'EMB-20261228-4401',
    ownerId: 'guest',
    customerName: 'Arefin <Lab & Robotics>',
    phone: '01712345678',
    address: 'BUET ECE Building, Dhaka',
    deliveryZone: 'dhaka',
    paymentMethod: 'bkash',
    paymentRef: 'TRX9921BD',
    promoCode: 'STUDENT10',
    discountAmount: 100,
    bulkSavings: 50,
    trackingCode: 'STEADFAST-9920',
    itemsSubtotal: 1000,
    deliveryFee: 70,
    grandTotal: 970,
    status: 'packed',
    items: [
      { productId: 1, sku: 'EMB-001', title: 'Uno R3 SMD', unitPrice: 520, quantity: 2, lineTotal: 1040 },
    ],
    createdAtIso: '2026-12-28T10:00:00.000Z',
  };

  assert.equal(buildOrderQrPayload(order), 'ORD|EMB-20261228-4401|BDT:970|PACKED');
  const html = buildPrintableInvoiceHtml(order);
  assert.ok(html.includes('EMB-20261228-4401'));
  assert.ok(html.includes('Arefin &lt;Lab &amp; Robotics&gt;'));
  assert.ok(html.includes('STEADFAST-9920'));
  assert.ok(html.includes('STUDENT10'));
  assert.ok(html.includes('<svg viewBox='));
});
