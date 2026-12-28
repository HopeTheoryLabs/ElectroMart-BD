import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_PRODUCTS, PRODUCT_BY_ID } from '../data/catalog';
import {
  calculateDeliveryQuote,
  calculateDistanceMeterBundle,
  calculateSubtotal,
  cartReducer,
  filterAndSortCatalog,
  getCartCount,
  updateCartQuantity,
  validateShippingDetails,
} from './commerce';

test('catalog contains exactly 49 base listings plus 2 Uno kit variants with sprite indices', () => {
  assert.equal(BASE_PRODUCTS.length, 49);
  assert.equal(PRODUCT_BY_ID[48].p, 1550);
  assert.equal(PRODUCT_BY_ID[49].p, 2000);
  assert.equal(PRODUCT_BY_ID[47].p, 350);
  assert.equal(PRODUCT_BY_ID[50].p, 850);
  assert.equal(PRODUCT_BY_ID[0].spriteIndex, 0);
  assert.equal(PRODUCT_BY_ID[4].spriteIndex, 1);
  assert.equal(PRODUCT_BY_ID[13].spriteIndex, 8);
});

test('catalog search, category filter, stock/price filters, and sorting modes work cleanly', () => {
  const rfidMatches = filterAndSortCatalog(BASE_PRODUCTS, 'All', 'RFID', 'featured');
  assert.ok(rfidMatches.length >= 1);
  assert.ok(rfidMatches.some((item) => item.i === 47));

  const allItems = filterAndSortCatalog(BASE_PRODUCTS, 'All', '', 'featured');
  assert.equal(allItems.length, 49);

  const asc = filterAndSortCatalog(BASE_PRODUCTS, 'All', '', 'price-asc');
  for (let i = 1; i < asc.length; i++) {
    assert.ok(asc[i].p >= asc[i - 1].p);
  }

  const nameAsc = filterAndSortCatalog(BASE_PRODUCTS, 'Boards', '', 'name-asc');
  assert.ok(nameAsc.length > 0);
  for (let i = 1; i < nameAsc.length; i++) {
    assert.ok(nameAsc[i - 1].title.localeCompare(nameAsc[i].title) <= 0);
  }

  const inStockUnder200 = filterAndSortCatalog(BASE_PRODUCTS, 'All', '', 'featured', {
    inStockOnly: true,
    maxPriceBdt: 200,
  });
  assert.ok(inStockUnder200.every((item) => item.p <= 200 && !item.safetyBlocked && item.stockCount > 0));
});

test('cartReducer handles add, set, increment, remove, bulk add, merge, clear, and safety blocks', () => {
  let state = cartReducer({}, { type: 'ADD_ITEM', productId: 15, quantity: 2 });
  assert.equal(getCartCount(state), 0); // #15 safety-blocked

  state = cartReducer(state, { type: 'ADD_ITEM', productId: 0, quantity: 2 });
  assert.equal(getCartCount(state), 2);
  assert.equal(calculateSubtotal(state), 1040);

  state = cartReducer(state, { type: 'SET_QTY', productId: 4, quantity: 3 });
  assert.equal(state[4], 3);

  state = cartReducer(state, { type: 'REMOVE_ITEM', productId: 0 });
  assert.equal(state[0], undefined);
  assert.equal(getCartCount(state), 3);

  state = cartReducer(state, { type: 'ADD_MULTIPLE', productIds: [22, 23, 15] });
  assert.equal(state[22], 1);
  assert.equal(state[23], 1);
  assert.equal(state[15], undefined);

  state = cartReducer(state, { type: 'HYDRATE_MERGE', remoteCart: { 4: 1, 28: 2 } });
  assert.equal(state[4], 3); // keeps max local/remote
  assert.equal(state[28], 2);

  state = cartReducer(state, { type: 'CLEAR_CART' });
  assert.equal(getCartCount(state), 0);
});

test('safety-blocked recycled 18650 cell (#15) cannot be added directly to cart', () => {
  let cart = updateCartQuantity({}, 15, 1);
  assert.equal(getCartCount(cart), 0);

  cart = updateCartQuantity(cart, 0, 2);
  assert.equal(getCartCount(cart), 2);
  assert.equal(calculateSubtotal(cart), 1040);

  cart = updateCartQuantity(cart, 0, -2);
  assert.equal(getCartCount(cart), 0);
});

test('digital distance meter bundle calculates 1,145 BDT full and 625 BDT without Uno', () => {
  const full = calculateDistanceMeterBundle(new Set());
  assert.equal(full.remainingIds.length, 5);
  assert.equal(full.totalBdt, 1145);

  const withoutUno = calculateDistanceMeterBundle(new Set([0]));
  assert.equal(withoutUno.remainingIds.length, 4);
  assert.equal(withoutUno.totalBdt, 625);

  const ownedAll = calculateDistanceMeterBundle(new Set([0, 22, 24, 12, 13]));
  assert.equal(ownedAll.remainingIds.length, 0);
  assert.equal(ownedAll.totalBdt, 0);
});

test('delivery quote supports standard rates, free shipping threshold, and custom test fee', () => {
  const customTest = calculateDeliveryQuote(625, 'dhaka', 88);
  assert.equal(customTest.grandTotal, 713);

  const quoteOnly = calculateDeliveryQuote(625, 'outside', null);
  assert.equal(quoteOnly.isQuoteOnly, true);
  assert.equal(quoteOnly.grandTotal, 625);

  const standardDhaka = calculateDeliveryQuote(625, 'dhaka');
  assert.equal(standardDhaka.deliveryFee, 70);
  assert.equal(standardDhaka.grandTotal, 695);
  assert.equal(standardDhaka.amountToFreeDelivery, 2375);

  const freeShipping = calculateDeliveryQuote(3500, 'outside');
  assert.equal(freeShipping.isFreeDelivery, true);
  assert.equal(freeShipping.deliveryFee, 0);
  assert.equal(freeShipping.grandTotal, 3500);
  assert.equal(freeShipping.amountToFreeDelivery, 0);
});

test('checkout validation enforces Bangladesh mobile format, address length, email, and postal code', () => {
  const invalid = validateShippingDetails({
    fullName: 'A',
    email: 'not-an-email',
    phone: '12345',
    postalCode: '12',
    address: 'Short',
    area: 'dhaka',
    paymentMethod: 'cod',
  });
  assert.ok(invalid.fullName);
  assert.ok(invalid.email);
  assert.ok(invalid.phone);
  assert.ok(invalid.postalCode);
  assert.ok(invalid.address);

  const valid = validateShippingDetails({
    fullName: 'Nadia Rahman',
    email: 'nadia@buet.ac.bd',
    phone: '+8801712345678',
    postalCode: '1205',
    address: 'House 14, Road 6, Dhanmondi, Dhaka',
    area: 'dhaka',
    paymentMethod: 'bkash',
  });
  assert.equal(Object.keys(valid).length, 0);
});
