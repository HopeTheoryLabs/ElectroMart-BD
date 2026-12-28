import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Moon, ShoppingBag, Sun } from 'lucide-react';
import type { User } from 'firebase/auth';
import { ALL_PRODUCTS, BASE_PRODUCTS, type ProductItem } from './data/catalog';
import { CartProvider, useCart } from './context/CartContext';
import {
  cancelPendingOrder,
  clearWorkspaceAccessToken,
  createPersistedOrder,
  deleteSavedBom,
  fetchInventoryStockMap,
  fetchSavedBoms,
  fetchUserOrders,
  isStoreAdminUser,
  loadUserAccountState,
  saveProjectBom,
  saveUserAccountState,
  signInWithGoogleWorkspace,
  signOutAccount,
  subscribeToAuth,
  updateOrderFulfillmentStatus,
  upsertInventoryStock,
  type SavedBomRecord,
} from './lib/firebase';
import {
  buildBomSheetRows,
  buildCatalogSheetRows,
  buildOrdersSheetRows,
  createSpreadsheetWithRows,
  deleteDriveFile,
  uploadFileToDrive,
  WorkspaceAuthError,
  type DriveFileItem,
} from './lib/workspaceApi';
import type { OrderStatus, StoreOrder } from './utils/commerce';
import {
  applyThemeToDocument,
  readStoredTheme,
  toggleThemeMode,
  type ThemeMode,
} from './utils/theme';
import { CircuitEMark } from './components/BrandMark';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { CompareModal } from './components/CompareModal';
import { ConfirmDialog, type ConfirmDialogConfig } from './components/ConfirmDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InvoicePreviewModal } from './components/InvoicePreviewModal';
import { OrdersAndAccountView } from './components/OrdersAndAccountView';
import { PhotoStudioView } from './components/PhotoStudioView';
import { ProductDetailDrawer } from './components/ProductDetailDrawer';
import { ProjectPlannerView } from './components/ProjectPlannerView';
import { StorefrontCatalog } from './components/StorefrontCatalog';
import { WarehouseToolsModal, type WarehouseModalTab } from './components/WarehouseToolsModal';
import { WorkspaceHubView } from './components/WorkspaceHubView';

type ActiveTab = 'catalog' | 'projects' | 'studio' | 'workspace' | 'orders';

const GUEST_SHORTLIST_KEY = 'electromartbd_guest_shortlist_v1';
const GUEST_ORDERS_KEY = 'electromartbd_guest_orders_v1';
const GUEST_BOMS_KEY = 'electromartbd_guest_boms_v1';
const STOCK_OVERRIDES_KEY = 'electromartbd_stock_overrides_v1';

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [driveProducts, setDriveProducts] = useState<ProductItem[]>([]);
  const [stockOverrides, setStockOverrides] = useState<Record<string, number>>(() =>
    loadJsonStorage<Record<string, number>>(STOCK_OVERRIDES_KEY, {})
  );

  useEffect(() => {
    let active = true;
    void fetchInventoryStockMap().then((remoteStock) => {
      if (!active || Object.keys(remoteStock).length === 0) return;
      setStockOverrides((prev) => ({ ...prev, ...remoteStock }));
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STOCK_OVERRIDES_KEY, JSON.stringify(stockOverrides));
    } catch {
      // Ignore storage quota errors
    }
  }, [stockOverrides]);

  const applyStockOverride = useCallback(
    (item: ProductItem): ProductItem => {
      const override = stockOverrides[item.sku];
      return typeof override === 'number' ? { ...item, stockCount: override } : item;
    },
    [stockOverrides]
  );

  const catalogProducts = useMemo(
    () => [...BASE_PRODUCTS, ...driveProducts].map(applyStockOverride),
    [driveProducts, applyStockOverride]
  );

  const productLookup = useMemo<Record<number, ProductItem>>(() => {
    const map: Record<number, ProductItem> = {};
    for (const p of ALL_PRODUCTS) map[p.i] = applyStockOverride(p);
    for (const p of driveProducts) map[p.i] = applyStockOverride(p);
    return map;
  }, [driveProducts, applyStockOverride]);

  const handleSetLocalStock = useCallback((sku: string, nextStock: number) => {
    setStockOverrides((prev) => ({
      ...prev,
      [sku]: Math.max(0, Math.min(99999, Math.round(nextStock))),
    }));
  }, []);

  return (
    <ErrorBoundary>
      <CartProvider productLookup={productLookup}>
        <StorefrontShell
          catalogProducts={catalogProducts}
          productLookup={productLookup}
          driveProducts={driveProducts}
          onAddDriveProducts={(items) => setDriveProducts((prev) => [...prev, ...items])}
          onResetDriveProducts={() => setDriveProducts([])}
          onSetLocalStock={handleSetLocalStock}
        />
      </CartProvider>
    </ErrorBoundary>
  );
}

interface StorefrontShellProps {
  catalogProducts: ProductItem[];
  productLookup: Record<number, ProductItem>;
  driveProducts: ProductItem[];
  onAddDriveProducts: (items: ProductItem[]) => void;
  onResetDriveProducts: () => void;
  onSetLocalStock: (sku: string, nextStock: number) => void;
}

function StorefrontShell({
  catalogProducts,
  productLookup,
  driveProducts,
  onAddDriveProducts,
  onResetDriveProducts,
  onSetLocalStock,
}: StorefrontShellProps) {
  const { cart, cartCount, lineItems, addItem, addMultiple, mergeRemoteCart } = useCart();

  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [theme, setTheme] = useState<ThemeMode>(readStoredTheme);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => toggleThemeMode(prev));
  };

  // Auth & Workspace token state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Live Google Drive visual overrides
  const [driveHeroUrl, setDriveHeroUrl] = useState<string | undefined>(undefined);
  const [driveProductImages, setDriveProductImages] = useState<Record<number, string>>({});
  const [workspaceTargetProductId, setWorkspaceTargetProductId] = useState<number | null>(null);

  // Shortlist, Compare, Orders, BOMs
  const [shortlist, setShortlist] = useState<Set<number>>(
    () => new Set(loadJsonStorage<number[]>(GUEST_SHORTLIST_KEY, []))
  );
  const [compareIds, setCompareIds] = useState<Set<number>>(() => new Set());
  const [compareOpen, setCompareOpen] = useState(false);
  const [warehouseTab, setWarehouseTab] = useState<WarehouseModalTab | null>(null);
  const [warehouseFiltered, setWarehouseFiltered] = useState<ProductItem[]>([]);
  const [invoiceOrder, setInvoiceOrder] = useState<StoreOrder | null>(null);

  const [orders, setOrders] = useState<StoreOrder[]>(() =>
    loadJsonStorage<StoreOrder[]>(GUEST_ORDERS_KEY, [])
  );
  const [savedBoms, setSavedBoms] = useState<SavedBomRecord[]>(() =>
    loadJsonStorage<SavedBomRecord[]>(GUEST_BOMS_KEY, [])
  );

  // Drawers, modals, and toast
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [studioProduct, setStudioProduct] = useState<ProductItem | null>(null);
  const [confirmConfig, setConfirmConfig] = useState<ConfirmDialogConfig | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const syncTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuth(async (signedInUser, token) => {
      setUser(signedInUser);
      setWorkspaceToken(token);
      setIsCheckingAuth(false);

      if (signedInUser) {
        try {
          const [accountData, remoteOrders, remoteBoms] = await Promise.all([
            loadUserAccountState(signedInUser.uid),
            fetchUserOrders(signedInUser.uid),
            fetchSavedBoms(signedInUser.uid),
          ]);
          if (accountData) {
            mergeRemoteCart(accountData.cart);
            setShortlist((prev) => new Set([...accountData.shortlist, ...prev]));
          }
          setOrders(remoteOrders);
          setSavedBoms(remoteBoms);
        } catch (err) {
          console.error('Unable to sync Firestore account state:', err);
        }
      }
    });
    return unsubscribe;
  }, [mergeRemoteCart]);

  useEffect(() => {
    try {
      localStorage.setItem(GUEST_SHORTLIST_KEY, JSON.stringify(Array.from(shortlist)));
    } catch {
      // Ignore storage quota errors
    }

    if (!user) return;
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      void saveUserAccountState(user, cart, Array.from(shortlist)).catch((err) => {
        console.error('Deferred account sync failed:', err);
      });
    }, 1200);

    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [cart, shortlist, user]);

  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify(orders));
        localStorage.setItem(GUEST_BOMS_KEY, JSON.stringify(savedBoms));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [orders, savedBoms, user]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const { user: signedInUser, accessToken } = await signInWithGoogleWorkspace();
      setUser(signedInUser);
      setWorkspaceToken(accessToken);
      showToast(`Signed in as ${signedInUser.displayName || signedInUser.email}`);
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setUser(null);
    setWorkspaceToken(null);
    setOrders(loadJsonStorage<StoreOrder[]>(GUEST_ORDERS_KEY, []));
    setSavedBoms(loadJsonStorage<SavedBomRecord[]>(GUEST_BOMS_KEY, []));
    showToast('Signed out');
  };

  const handleQuickAdd = (productId: number) => {
    const product = productLookup[productId];
    if (!product) return;
    if (product.safetyBlocked) {
      showToast('This recycled lithium cell requires manual safety verification.');
      return;
    }
    addItem(productId, 1);
    showToast(`Added ${product.title} to cart`);
  };

  const handleAddMultipleToCart = (productIds: number[]) => {
    const safeIds = productIds.filter(
      (id) => productLookup[id] && !productLookup[id].safetyBlocked
    );
    if (safeIds.length === 0) return;
    addMultiple(safeIds);
    setCartOpen(true);
    showToast(`Added ${safeIds.length} part${safeIds.length === 1 ? '' : 's'} to cart`);
  };

  const handleToggleShortlist = (productId: number) => {
    setShortlist((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  };

  const handleToggleCompare = (productId: number) => {
    setCompareIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
        return next;
      }
      if (next.size >= 4) {
        showToast('Comparison matrix supports up to 4 components at once.');
        return prev;
      }
      next.add(productId);
      return next;
    });
  };

  const handleAdjustStock = async (product: ProductItem, nextStock: number) => {
    const clamped = Math.max(0, Math.min(99999, Math.round(nextStock)));
    onSetLocalStock(product.sku, clamped);
    if (user && isStoreAdminUser(user)) {
      try {
        await upsertInventoryStock(user.uid, product.sku, product.i, clamped);
        showToast(`${product.sku} stock updated to ${clamped} in Firestore`);
        return;
      } catch (err) {
        console.error('Firestore inventory sync failed:', err);
      }
    }
    showToast(`${product.sku} stock updated to ${clamped}`);
  };

  const handlePlaceOrder = async (order: StoreOrder) => {
    if (user) {
      await createPersistedOrder({ ...order, ownerId: user.uid });
    }
    setOrders((prev) => [order, ...prev]);

    // Decrement live inventory counts for ordered quantities
    for (const item of order.items) {
      const product = productLookup[item.productId];
      if (!product) continue;
      const nextStock = Math.max(0, product.stockCount - item.quantity);
      onSetLocalStock(product.sku, nextStock);
      if (user && isStoreAdminUser(user)) {
        void upsertInventoryStock(user.uid, product.sku, product.i, nextStock).catch((err) => {
          console.warn('Deferred stock decrement sync failed:', err);
        });
      }
    }

    showToast(`Order ${order.orderNumber} confirmed`);
  };

  const handleCancelOrder = async (orderId: string) => {
    if (user) {
      await cancelPendingOrder(orderId);
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'cancelled' } : o))
    );
    showToast('Order cancelled');
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    trackingCode?: string
  ) => {
    if (user && isStoreAdminUser(user)) {
      await updateOrderFulfillmentStatus(orderId, status, trackingCode);
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status,
              ...(trackingCode ? { trackingCode } : {}),
            }
          : o
      )
    );
    showToast(`Order marked ${status}`);
  };

  const handleSaveBom = async (
    title: string,
    projectType: string,
    componentIds: number[],
    totalBdt: number
  ) => {
    if (user) {
      const saved = await saveProjectBom(user.uid, {
        title,
        projectType,
        componentIds,
        totalBdt,
      });
      setSavedBoms((prev) => [saved, ...prev]);
      showToast(`Saved "${title}" to your account`);
    } else {
      const localBom: SavedBomRecord = {
        id: `bom_local_${Date.now()}`,
        ownerId: 'guest',
        title,
        projectType,
        componentIds,
        totalBdt,
        createdAtIso: new Date().toISOString(),
      };
      setSavedBoms((prev) => [localBom, ...prev]);
      showToast(`Saved "${title}" locally — sign in to sync across devices`);
    }
  };

  const handleDeleteSavedBom = async (bomId: string) => {
    if (user && !bomId.startsWith('bom_local_')) {
      await deleteSavedBom(bomId);
    }
    setSavedBoms((prev) => prev.filter((b) => b.id !== bomId));
    showToast('Removed saved BOM');
  };

  const requireWorkspaceOrPrompt = (): string | null => {
    if (!workspaceToken) {
      setActiveTab('workspace');
      setAuthNotice('Sign in with Google to use Drive images or export to Google Sheets.');
      return null;
    }
    return workspaceToken;
  };

  const runConfirmedWorkspaceAction = (
    config: Omit<ConfirmDialogConfig, 'onConfirm'>,
    task: (token: string) => Promise<void>
  ) => {
    const token = requireWorkspaceOrPrompt();
    if (!token) return;
    setConfirmConfig({
      ...config,
      onConfirm: async () => {
        setConfirmBusy(true);
        try {
          await task(token);
          setConfirmConfig(null);
        } catch (err) {
          if (err instanceof WorkspaceAuthError) {
            clearWorkspaceAccessToken();
            setWorkspaceToken(null);
            setAuthNotice(err.message);
            setActiveTab('workspace');
          }
          showToast(err instanceof Error ? err.message : 'Workspace operation failed.');
          setConfirmConfig(null);
        } finally {
          setConfirmBusy(false);
        }
      },
    });
  };

  const handleExportCatalogSheet = () => {
    runConfirmedWorkspaceAction(
      {
        title: `Create Google Sheet for ${catalogProducts.length}-SKU Catalog?`,
        description: `This will create a new Google Sheets spreadsheet in your Google Drive containing all ${catalogProducts.length} ElectroMartBD hardware listings, BDT pricing, stock counts, and safety notes.`,
        items: [
          'Title: ElectroMartBD Catalog Inventory',
          `Rows: ${catalogProducts.length} products + 1 header row`,
        ],
        confirmLabel: 'Create Google Sheet',
      },
      async (token) => {
        const sheet = await createSpreadsheetWithRows(
          token,
          `ElectroMartBD Catalog (${new Date().toISOString().slice(0, 10)})`,
          'Catalog',
          buildCatalogSheetRows(catalogProducts)
        );
        showToast(`Created Google Sheet "${sheet.title}"`);
      }
    );
  };

  const handleExportOrdersSheet = () => {
    if (orders.length === 0) {
      showToast('Place at least one order before exporting the orders ledger.');
      return;
    }
    runConfirmedWorkspaceAction(
      {
        title: `Export ${orders.length} Order${orders.length === 1 ? '' : 's'} to Google Sheets?`,
        description:
          'This will create a new Google Sheets ledger in your Google Drive with customer shipping details, payment method, totals, and status for your orders.',
        items: orders.slice(0, 6).map((o) => `${o.orderNumber} — ${o.customerName} (${o.status})`),
        confirmLabel: 'Export Orders Sheet',
      },
      async (token) => {
        const sheet = await createSpreadsheetWithRows(
          token,
          `ElectroMartBD Orders Ledger (${new Date().toISOString().slice(0, 10)})`,
          'Orders',
          buildOrdersSheetRows(orders)
        );
        showToast(`Exported ${orders.length} orders to "${sheet.title}"`);
      }
    );
  };

  const handleExportCartOrBomSheet = (bomTitle?: string, componentIds?: number[]) => {
    const items = componentIds
      ? componentIds
          .map((id) => productLookup[id])
          .filter(Boolean)
          .map((p) => ({
            productId: p.i,
            sku: p.sku,
            title: p.title,
            unitPrice: p.p,
            quantity: 1,
            lineTotal: p.p,
          }))
      : lineItems;

    if (items.length === 0) {
      showToast('Add at least one component before exporting a BOM to Google Sheets.');
      return;
    }

    const title = bomTitle || `ElectroMartBD Cart BOM (${new Date().toISOString().slice(0, 10)})`;
    runConfirmedWorkspaceAction(
      {
        title: 'Create BOM Spreadsheet in Google Sheets?',
        description: `This will create a new Google Sheet named "${title}" containing ${items.length} hardware line items and BDT pricing.`,
        items: items.slice(0, 8).map((i) => `${i.quantity} × ${i.title} (${i.sku})`),
        confirmLabel: 'Create BOM Sheet',
      },
      async (token) => {
        const sheet = await createSpreadsheetWithRows(
          token,
          title,
          'BOM',
          buildBomSheetRows(title, items)
        );
        showToast(`Created BOM Sheet "${sheet.title}"`);
      }
    );
  };

  const handleSaveInvoiceToDrive = (order: StoreOrder) => {
    const fileName = `ElectroMartBD-Invoice-${order.orderNumber}.txt`;
    const body = [
      `ElectroMartBD Order Invoice — ${order.orderNumber}`,
      `Date: ${order.createdAtIso}`,
      `Recipient: ${order.customerName} (${order.phone})`,
      `Address: ${order.address} [${order.deliveryZone === 'dhaka' ? 'Dhaka Metro' : 'Outside Dhaka'}]`,
      `Payment: ${order.paymentMethod.toUpperCase()}`,
      '',
      'Line Items:',
      ...order.items.map((i) => `- ${i.quantity}x ${i.title} [${i.sku}] = BDT ${i.lineTotal}`),
      '',
      `Items Subtotal: BDT ${order.itemsSubtotal}`,
      `Delivery Fee: BDT ${order.deliveryFee}`,
      `Grand Total: BDT ${order.grandTotal}`,
    ].join('\n');

    runConfirmedWorkspaceAction(
      {
        title: `Save Invoice ${order.orderNumber} to Google Drive?`,
        description: `This will upload "${fileName}" to your Google Drive root folder.`,
        items: [fileName, `Total: ৳${order.grandTotal.toLocaleString('en-US')}`],
        confirmLabel: 'Save to Drive',
      },
      async (token) => {
        await uploadFileToDrive(token, fileName, 'text/plain', body);
        showToast(`Saved ${fileName} to Google Drive`);
      }
    );
  };

  const handleUploadStoreSummaryToDrive = () => {
    const fileName = `ElectroMartBD-Store-Manifest-${new Date().toISOString().slice(0, 10)}.json`;
    const manifest = JSON.stringify(
      {
        store: 'ElectroMartBD',
        generatedAt: new Date().toISOString(),
        catalogCount: catalogProducts.length,
        activeCartItems: lineItems,
        recentOrders: orders.slice(0, 20),
      },
      null,
      2
    );

    runConfirmedWorkspaceAction(
      {
        title: 'Upload Store Manifest to Google Drive?',
        description: `This will create "${fileName}" in your Google Drive containing your current cart BOM and recent order summary.`,
        items: [fileName],
        confirmLabel: 'Upload File',
      },
      async (token) => {
        await uploadFileToDrive(token, fileName, 'application/json', manifest);
        showToast(`Uploaded ${fileName} to Google Drive`);
      }
    );
  };

  const handleSavePhotoToDrive = (fileName: string, dataUrl: string) => {
    runConfirmedWorkspaceAction(
      {
        title: 'Save Generated Studio Photo to Google Drive?',
        description: `This will upload the generated studio image "${fileName}" to your Google Drive.`,
        items: [fileName],
        confirmLabel: 'Save Image to Drive',
      },
      async (token) => {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        await uploadFileToDrive(token, fileName, blob.type || 'image/png', blob);
        showToast(`Saved "${fileName}" to Google Drive`);
      }
    );
  };

  const handleRequestDeleteDriveFile = (file: DriveFileItem, onDeleted: () => void) => {
    runConfirmedWorkspaceAction(
      {
        title: `Delete "${file.name}" from Google Drive?`,
        description:
          'This permanently deletes the selected file from your Google Drive. This action cannot be undone.',
        items: [`${file.name} (${file.id})`],
        confirmLabel: 'Delete File',
        destructive: true,
      },
      async (token) => {
        await deleteDriveFile(token, file.id);
        onDeleted();
        showToast(`Deleted "${file.name}" from Google Drive`);
      }
    );
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'catalog', label: 'Catalog' },
    { id: 'projects', label: 'Projects' },
    { id: 'studio', label: 'Studio' },
    { id: 'workspace', label: 'Drive & Sheets' },
    { id: 'orders', label: 'Orders' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F2EF] dark:bg-[#0A0B0D] text-[#101214] dark:text-[#F3F4F6] transition-colors duration-200">
      {/* Precision 3-Zone Architectural Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0D0F12]/95 backdrop-blur-sm border-b border-[#D5D7D2] dark:border-[#252932]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6 sm:gap-8">
          {/* Zone 1: Single-line Architectural Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('catalog');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 text-[17px] font-extrabold tracking-[-0.03em] text-[#101214] dark:text-[#F3F4F6] whitespace-nowrap shrink-0"
          >
            <CircuitEMark className="w-6 h-5 shrink-0" />
            <span className="font-display">
              ElectroMart<span className="text-[#F2541B]">BD</span>
            </span>
          </button>

          {/* Zone 2: 5 Full-Height Architectural Text Links */}
          <nav
            className="hidden md:flex items-center h-full gap-8 text-[13px] font-medium text-[#5A6068] dark:text-[#9198A4]"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`h-full inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#101214] dark:text-[#F3F4F6] font-semibold border-[#F2541B]'
                      : 'border-transparent hover:text-[#101214] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Machined Rocker Theme Switch + Split Architectural Cart Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              data-testid="theme-toggle"
              onClick={handleToggleTheme}
              className="relative inline-flex items-center h-9 w-[66px] rounded-[2px] p-[3px] bg-[#EAEAE6] dark:bg-[#181B20] border border-[#B8BCB5] dark:border-[#363C47] hover:border-[#101214] dark:hover:border-[#555E6E] transition-colors shrink-0"
            >
              <span className="sr-only">Dark mode</span>
              <span className="grid grid-cols-2 w-full h-full items-center justify-items-center pointer-events-none">
                <Sun
                  className={`w-3.5 h-3.5 transition-colors ${
                    theme === 'dark' ? 'text-[#626A78]' : 'text-[#C93E0E]'
                  }`}
                  aria-hidden="true"
                />
                <Moon
                  className={`w-3.5 h-3.5 transition-colors ${
                    theme === 'dark' ? 'text-[#FF6428]' : 'text-[#6B7280]'
                  }`}
                  aria-hidden="true"
                />
              </span>
              <span
                aria-hidden="true"
                className={`absolute top-[3px] left-[3px] w-[29px] h-[28px] rounded-[1px] bg-white dark:bg-[#0D0F12] border border-[#B8BCB5] dark:border-[#464E5D] transition-transform duration-150 ease-out flex items-center justify-center ${
                  theme === 'dark' ? 'translate-x-[29px]' : 'translate-x-0'
                }`}
              >
                {theme === 'dark' ? (
                  <Moon className="w-3.5 h-3.5 text-[#FF6428]" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-[#C93E0E]" />
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping cart with ${cartCount} items`}
              className="h-9 rounded-[2px] bg-[#101214] dark:bg-[#181B20] text-white border border-[#101214] dark:border-[#363C47] hover:border-[#F2541B] dark:hover:border-[#FF6428] transition-colors inline-flex items-stretch overflow-hidden whitespace-nowrap shrink-0"
            >
              <span className="px-3 inline-flex items-center gap-2 text-xs font-semibold">
                <ShoppingBag className="w-3.5 h-3.5 text-[#FF6428]" aria-hidden="true" />
                <span>Cart</span>
              </span>
              <span className="px-2.5 bg-[#F2541B] text-[#101214] font-mono font-semibold text-xs inline-flex items-center justify-center tabular-nums min-w-[32px]">
                {String(cartCount).padStart(2, '0')}
              </span>
            </button>
          </div>
        </div>

        {/* Compact Architectural Mobile Navigation Row */}
        <nav
          className="md:hidden border-t border-[#D5D7D2] dark:border-[#252932] px-3 h-10 flex items-center justify-between gap-1 overflow-x-auto bg-[#FAFAF8] dark:bg-[#0D0F12]"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`h-full px-2.5 text-xs font-semibold border-b-2 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'border-[#F2541B] text-[#101214] dark:text-[#F3F4F6]'
                    : 'border-transparent text-[#5A6068] dark:text-[#9198A4]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Architectural Container */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9">
        {activeTab === 'catalog' && (
          <StorefrontCatalog
            products={catalogProducts}
            shortlist={shortlist}
            compareIds={compareIds}
            heroImageOverride={driveHeroUrl}
            driveProductImages={driveProductImages}
            hasWorkspaceToken={Boolean(workspaceToken)}
            onSelectProduct={(id) => setSelectedProductId(id)}
            onQuickAdd={handleQuickAdd}
            onToggleShortlist={handleToggleShortlist}
            onToggleCompare={handleToggleCompare}
            onOpenCompareModal={() => setCompareOpen(true)}
            onClearCompare={() => setCompareIds(new Set())}
            onOpenWarehouseTools={(tab, filtered) => {
              setWarehouseFiltered(filtered);
              setWarehouseTab(tab);
            }}
            onNavigateProjects={() => setActiveTab('projects')}
            onNavigateWorkspace={() => {
              setWorkspaceTargetProductId(null);
              setActiveTab('workspace');
            }}
            onNavigateOrders={() => setActiveTab('orders')}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectPlannerView
            onAddMultipleToCart={handleAddMultipleToCart}
            onSelectProduct={(id) => setSelectedProductId(id)}
            onSaveBomToAccount={(title, type, ids, total) =>
              void handleSaveBom(title, type, ids, total)
            }
            onExportBomToSheets={(title, ids) => handleExportCartOrBomSheet(title, ids)}
          />
        )}

        {activeTab === 'studio' && (
          <PhotoStudioView
            initialProduct={studioProduct}
            hasWorkspaceToken={Boolean(workspaceToken)}
            onSavePhotoToDrive={handleSavePhotoToDrive}
          />
        )}

        {activeTab === 'workspace' && (
          <WorkspaceHubView
            isCheckingAuth={isCheckingAuth}
            user={user}
            workspaceToken={workspaceToken}
            isSigningIn={isSigningIn}
            authNotice={authNotice}
            products={catalogProducts}
            preselectedProductId={workspaceTargetProductId}
            driveHeroAssigned={Boolean(driveHeroUrl)}
            driveAssignedCount={Object.keys(driveProductImages).length}
            driveImportedCount={driveProducts.length}
            ordersCount={orders.length}
            cartCount={cartCount}
            onSignIn={handleGoogleSignIn}
            onTokenExpired={() => {
              clearWorkspaceAccessToken();
              setWorkspaceToken(null);
            }}
            onAssignDriveHero={(blobUrl, fileName) => {
              setDriveHeroUrl(blobUrl);
              showToast(`Hero updated from Drive: ${fileName}`);
            }}
            onAssignDriveProductImage={(productId, blobUrl, fileName) => {
              setDriveProductImages((prev) => ({ ...prev, [productId]: blobUrl }));
              showToast(`Product photo updated from Drive: ${fileName}`);
            }}
            onImportDriveProducts={(items, sourceName) => {
              onAddDriveProducts(items);
              showToast(`Imported ${items.length} products from ${sourceName}`);
            }}
            onResetDriveMedia={() => {
              setDriveHeroUrl(undefined);
              setDriveProductImages({});
              onResetDriveProducts();
              showToast('Restored default ElectroMartBD studio images');
            }}
            onExportCatalogSheet={handleExportCatalogSheet}
            onExportOrdersSheet={handleExportOrdersSheet}
            onExportCartSheet={() => handleExportCartOrBomSheet()}
            onUploadStoreSummaryToDrive={handleUploadStoreSummaryToDrive}
            onRequestDeleteDriveFile={handleRequestDeleteDriveFile}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersAndAccountView
            user={user}
            isSigningIn={isSigningIn}
            canManageFulfillment={!user || isStoreAdminUser(user)}
            orders={orders}
            shortlist={shortlist}
            productLookup={productLookup}
            savedBoms={savedBoms}
            onSignIn={handleGoogleSignIn}
            onSignOut={() => void handleSignOut()}
            onCancelOrder={handleCancelOrder}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onOpenInvoice={(order) => setInvoiceOrder(order)}
            onSelectProduct={(id) => setSelectedProductId(id)}
            onAddMultipleToCart={handleAddMultipleToCart}
            onDeleteSavedBom={handleDeleteSavedBom}
            onExportOrdersToSheets={handleExportOrdersSheet}
          />
        )}
      </main>

      {/* Architectural Storefront Footer */}
      <footer className="border-t border-[#D5D7D2] dark:border-[#252932] bg-white dark:bg-[#0D0F12] mt-14">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5A6068] dark:text-[#9198A4]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <CircuitEMark className="w-5 h-4" />
            <span className="font-display font-bold text-[#101214] dark:text-[#F3F4F6]">
              ElectroMartBD
            </span>
            <span aria-hidden="true">·</span>
            <span>Dhaka, Bangladesh</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">+880 1577-098376</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className="hover:text-[#101214] dark:hover:text-[#F3F4F6] transition-colors whitespace-nowrap"
            >
              Delivery & Returns
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('workspace')}
              className="hover:text-[#101214] dark:hover:text-[#F3F4F6] transition-colors whitespace-nowrap"
            >
              Drive & Sheets
            </button>
            <a
              href="https://electromartbd.bd/shop"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono hover:text-[#101214] dark:hover:text-[#F3F4F6] transition-colors whitespace-nowrap"
            >
              electromartbd.bd
            </a>
          </div>
        </div>
      </footer>

      {/* Drawers & Modals */}
      <ProductDetailDrawer
        productId={selectedProductId}
        allProducts={catalogProducts}
        productLookup={productLookup}
        driveProductImages={driveProductImages}
        shortlist={shortlist}
        compareIds={compareIds}
        onClose={() => setSelectedProductId(null)}
        onSelectProduct={(id) => setSelectedProductId(id)}
        onAddToCart={(id) => {
          handleQuickAdd(id);
          setSelectedProductId(null);
          setCartOpen(true);
        }}
        onQuickAddKeepOpen={handleQuickAdd}
        onToggleShortlist={handleToggleShortlist}
        onToggleCompare={handleToggleCompare}
        onAdjustStock={handleAdjustStock}
        onOpenStudioForProduct={(product) => {
          setStudioProduct(product);
          setActiveTab('studio');
        }}
        onAssignDriveImageForProduct={(id) => {
          setWorkspaceTargetProductId(id);
          setActiveTab('workspace');
        }}
      />

      <CartCheckoutDrawer
        isOpen={cartOpen}
        user={user}
        productLookup={productLookup}
        driveProductImages={driveProductImages}
        hasWorkspaceToken={Boolean(workspaceToken)}
        onClose={() => setCartOpen(false)}
        onPlaceOrder={handlePlaceOrder}
        onOpenInvoice={(order) => setInvoiceOrder(order)}
        onExportCartToSheets={() => {
          setCartOpen(false);
          handleExportCartOrBomSheet();
        }}
        onSaveInvoiceToDrive={handleSaveInvoiceToDrive}
      />

      <WarehouseToolsModal
        isOpen={warehouseTab !== null}
        initialTab={warehouseTab ?? 'scanner'}
        products={catalogProducts}
        filteredProducts={warehouseFiltered.length > 0 ? warehouseFiltered : catalogProducts}
        shortlist={shortlist}
        driveProductImages={driveProductImages}
        onClose={() => setWarehouseTab(null)}
        onSelectProduct={(id) => setSelectedProductId(id)}
        onQuickAdd={handleQuickAdd}
        onAdjustStock={handleAdjustStock}
      />

      <CompareModal
        isOpen={compareOpen}
        products={Array.from(compareIds)
          .map((id) => productLookup[id])
          .filter(Boolean)}
        driveProductImages={driveProductImages}
        onClose={() => setCompareOpen(false)}
        onRemoveProduct={(id) =>
          setCompareIds((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          })
        }
        onClearAll={() => {
          setCompareIds(new Set());
          setCompareOpen(false);
        }}
        onAddToCart={(id) => {
          handleQuickAdd(id);
          setCompareOpen(false);
          setCartOpen(true);
        }}
        onInspectProduct={(id) => setSelectedProductId(id)}
      />

      <InvoicePreviewModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />

      <ConfirmDialog
        config={confirmConfig}
        busy={confirmBusy}
        onClose={() => {
          if (!confirmBusy) setConfirmConfig(null);
        }}
      />

      {/* Crisp Architectural Status Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#101214] dark:bg-[#181B20] text-[#F3F4F6] text-xs font-medium px-4 py-3 rounded-[2px] border border-[#363C47] shadow-xl max-w-sm print:hidden"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
