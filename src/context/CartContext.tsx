import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { PRODUCT_BY_ID, type ProductItem } from '../data/catalog';
import {
  calculateSubtotal,
  cartReducer,
  getCartCount,
  getCartLineItems,
  type CartAction,
  type CartMap,
  type OrderLineItem,
} from '../utils/commerce';

const GUEST_CART_KEY = 'electromartbd_guest_cart_v1';

function loadStoredCart(): CartMap {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    return raw ? (JSON.parse(raw) as CartMap) : {};
  } catch {
    return {};
  }
}

interface CartContextValue {
  cart: CartMap;
  cartCount: number;
  subtotal: number;
  lineItems: OrderLineItem[];
  dispatch: React.Dispatch<CartAction>;
  addItem: (productId: number, quantity?: number) => void;
  updateQty: (productId: number, delta: number) => void;
  setQty: (productId: number, quantity: number) => void;
  removeItem: (productId: number) => void;
  addMultiple: (productIds: number[]) => void;
  clearCart: () => void;
  mergeRemoteCart: (remoteCart: CartMap) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

interface CartProviderProps {
  productLookup?: Record<number, ProductItem>;
  children: React.ReactNode;
}

export function CartProvider({ productLookup = PRODUCT_BY_ID, children }: CartProviderProps) {
  const reducer = useCallback(
    (state: CartMap, action: CartAction) => cartReducer(state, action, productLookup),
    [productLookup]
  );

  const [cart, dispatch] = useReducer(reducer, undefined, loadStoredCart);

  useEffect(() => {
    try {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  const addItem = useCallback((productId: number, quantity: number = 1) => {
    dispatch({ type: 'ADD_ITEM', productId, quantity });
  }, []);

  const updateQty = useCallback((productId: number, delta: number) => {
    dispatch({ type: 'UPDATE_QTY', productId, delta });
  }, []);

  const setQty = useCallback((productId: number, quantity: number) => {
    dispatch({ type: 'SET_QTY', productId, quantity });
  }, []);

  const removeItem = useCallback((productId: number) => {
    dispatch({ type: 'REMOVE_ITEM', productId });
  }, []);

  const addMultiple = useCallback((productIds: number[]) => {
    dispatch({ type: 'ADD_MULTIPLE', productIds });
  }, []);

  const clearCart = useCallback(() => {
    dispatch({ type: 'CLEAR_CART' });
  }, []);

  const mergeRemoteCart = useCallback((remoteCart: CartMap) => {
    dispatch({ type: 'HYDRATE_MERGE', remoteCart });
  }, []);

  const cartCount = useMemo(() => getCartCount(cart), [cart]);
  const lineItems = useMemo(() => getCartLineItems(cart, productLookup), [cart, productLookup]);
  const subtotal = useMemo(() => calculateSubtotal(cart, productLookup), [cart, productLookup]);

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      cartCount,
      subtotal,
      lineItems,
      dispatch,
      addItem,
      updateQty,
      setQty,
      removeItem,
      addMultiple,
      clearCart,
      mergeRemoteCart,
    }),
    [cart, cartCount, subtotal, lineItems, addItem, updateQty, setQty, removeItem, addMultiple, clearCart, mergeRemoteCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
