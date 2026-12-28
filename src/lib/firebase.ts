import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CartMap, OrderStatus, StoreOrder } from '../utils/commerce';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
] as const;

const googleProvider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  googleProvider.addScope(scope);
}

// In-memory Workspace OAuth access token cache (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedWorkspaceToken: string | null = null;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeToAuth(
  onUpdate: (user: User | null, workspaceToken: string | null) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedWorkspaceToken = null;
      onUpdate(null, null);
      return;
    }
    if (!isSigningIn) {
      onUpdate(user, cachedWorkspaceToken);
    }
  });
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string | null;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedWorkspaceToken = credential?.accessToken ?? null;
    return {
      user: result.user,
      accessToken: cachedWorkspaceToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceToken;
}

export function clearWorkspaceAccessToken(): void {
  cachedWorkspaceToken = null;
}

export async function signOutAccount(): Promise<void> {
  cachedWorkspaceToken = null;
  await signOut(auth);
}

export interface PersistedUserData {
  cart: CartMap;
  shortlist: number[];
}

export async function loadUserAccountState(uid: string): Promise<PersistedUserData | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const cart: CartMap = {};
    if (Array.isArray(data.cartEntries)) {
      for (const entry of data.cartEntries) {
        if (entry && typeof entry.productId === 'number' && typeof entry.qty === 'number' && entry.qty > 0) {
          cart[entry.productId] = entry.qty;
        }
      }
    }
    const shortlist: number[] = Array.isArray(data.shortlistIds)
      ? data.shortlistIds.filter((id: unknown): id is number => typeof id === 'number')
      : [];
    return { cart, shortlist };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserAccountState(
  user: User,
  cart: CartMap,
  shortlist: number[]
): Promise<void> {
  const path = `users/${user.uid}`;
  const cartEntries = Object.entries(cart)
    .slice(0, 50)
    .map(([id, qty]) => ({ productId: Number(id), qty: Math.max(1, Math.min(99, qty)) }));
  const shortlistIds = Array.from(new Set(shortlist)).slice(0, 50);

  try {
    const ref = doc(db, 'users', user.uid);
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'ElectroMartBD Customer').slice(0, 120),
        email: (user.email || 'customer@electromartbd.bd').slice(0, 200),
        cartEntries,
        shortlistIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: (user.displayName || 'ElectroMartBD Customer').slice(0, 120),
        cartEntries,
        shortlistIds,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function isStoreAdminUser(user: User | null): boolean {
  return Boolean(user && user.emailVerified && user.email === 'hopetheorylabs@gmail.com');
}

export async function createPersistedOrder(order: StoreOrder): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    await setDoc(doc(db, 'orders', order.id), {
      ownerId: order.ownerId,
      orderNumber: order.orderNumber,
      customerName: order.customerName.slice(0, 120),
      phone: order.phone.slice(0, 20),
      address: order.address.slice(0, 300),
      deliveryZone: order.deliveryZone,
      paymentMethod: order.paymentMethod,
      itemsSubtotal: order.itemsSubtotal,
      deliveryFee: order.deliveryFee,
      grandTotal: order.grandTotal,
      status: 'pending',
      items: order.items.slice(0, 50),
      ...(order.promoCode ? { promoCode: order.promoCode.slice(0, 32) } : {}),
      ...(typeof order.discountAmount === 'number' && order.discountAmount > 0
        ? { discountAmount: Math.round(order.discountAmount) }
        : {}),
      ...(typeof order.bulkSavings === 'number' && order.bulkSavings > 0
        ? { bulkSavings: Math.round(order.bulkSavings) }
        : {}),
      ...(order.paymentRef ? { paymentRef: order.paymentRef.slice(0, 64) } : {}),
      ...(order.trackingCode ? { trackingCode: order.trackingCode.slice(0, 64) } : {}),
      ...(order.notes ? { notes: order.notes.slice(0, 400) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapOrderDoc(docSnap: { id: string; data: () => Record<string, any> }, fallbackUid: string): StoreOrder {
  const d = docSnap.data();
  const createdTs = d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : new Date().toISOString();
  return {
    id: docSnap.id,
    orderNumber: String(d.orderNumber || docSnap.id),
    ownerId: String(d.ownerId || fallbackUid),
    customerName: String(d.customerName || ''),
    phone: String(d.phone || ''),
    address: String(d.address || ''),
    deliveryZone: d.deliveryZone === 'outside' ? 'outside' : 'dhaka',
    paymentMethod: d.paymentMethod === 'bkash' || d.paymentMethod === 'nagad' ? d.paymentMethod : 'cod',
    paymentRef: typeof d.paymentRef === 'string' ? d.paymentRef : undefined,
    promoCode: typeof d.promoCode === 'string' ? d.promoCode : undefined,
    discountAmount: typeof d.discountAmount === 'number' ? d.discountAmount : undefined,
    bulkSavings: typeof d.bulkSavings === 'number' ? d.bulkSavings : undefined,
    trackingCode: typeof d.trackingCode === 'string' ? d.trackingCode : undefined,
    itemsSubtotal: Number(d.itemsSubtotal || 0),
    deliveryFee: Number(d.deliveryFee || 0),
    grandTotal: Number(d.grandTotal || 0),
    status: (d.status as OrderStatus) || 'pending',
    items: Array.isArray(d.items) ? d.items : [],
    notes: typeof d.notes === 'string' ? d.notes : undefined,
    createdAtIso: createdTs,
  };
}

export async function fetchUserOrders(uid: string): Promise<StoreOrder[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, 'orders'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => mapOrderDoc(docSnap, uid));
  } catch {
    try {
      const fallbackQ = query(collection(db, 'orders'), where('ownerId', '==', uid), limit(30));
      const snapshot = await getDocs(fallbackQ);
      return snapshot.docs
        .map((docSnap) => mapOrderDoc(docSnap, uid))
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
  }
}

export async function cancelPendingOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOrderFulfillmentStatus(
  orderId: string,
  status: OrderStatus,
  trackingCode?: string
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (typeof trackingCode === 'string' && trackingCode.trim().length > 0) {
      payload.trackingCode = trackingCode.trim().slice(0, 64);
    }
    await updateDoc(doc(db, 'orders', orderId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchInventoryStockMap(): Promise<Record<string, number>> {
  const path = 'inventory';
  try {
    const q = query(collection(db, 'inventory'), where('stockCount', '>=', 0), limit(100));
    const snapshot = await getDocs(q);
    const result: Record<string, number> = {};
    for (const docSnap of snapshot.docs) {
      const d = docSnap.data();
      if (typeof d.sku === 'string' && typeof d.stockCount === 'number' && d.stockCount >= 0) {
        result[d.sku] = Math.round(d.stockCount);
      }
    }
    return result;
  } catch (error) {
    console.warn('Unable to load Firestore live inventory overrides, using catalog defaults:', error);
    return {};
  }
}

export async function upsertInventoryStock(
  uid: string,
  sku: string,
  productId: number,
  stockCount: number
): Promise<void> {
  const cleanSku = sku.trim().toUpperCase();
  const clamped = Math.max(0, Math.min(99999, Math.round(stockCount)));
  const path = `inventory/${cleanSku}`;
  try {
    const ref = doc(db, 'inventory', cleanSku);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        sku: cleanSku,
        productId: Math.max(1, Math.round(productId)),
        stockCount: clamped,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        stockCount: clamped,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface SavedBomRecord {
  id: string;
  ownerId: string;
  title: string;
  projectType: string;
  componentIds: number[];
  totalBdt: number;
  notes?: string;
  sheetUrl?: string;
  createdAtIso: string;
}

export async function saveProjectBom(
  uid: string,
  bom: Omit<SavedBomRecord, 'id' | 'ownerId' | 'createdAtIso'>
): Promise<SavedBomRecord> {
  const id = `bom_${Date.now()}_${Math.floor(Math.random() * 9000 + 1000)}`;
  const path = `savedBoms/${id}`;
  try {
    await setDoc(doc(db, 'savedBoms', id), {
      ownerId: uid,
      title: bom.title.slice(0, 120),
      projectType: bom.projectType.slice(0, 60),
      componentIds: bom.componentIds.slice(0, 50),
      totalBdt: bom.totalBdt,
      ...(bom.notes ? { notes: bom.notes.slice(0, 600) } : {}),
      ...(bom.sheetUrl ? { sheetUrl: bom.sheetUrl.slice(0, 300) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      ownerId: uid,
      ...bom,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchSavedBoms(uid: string): Promise<SavedBomRecord[]> {
  const path = 'savedBoms';
  try {
    const q = query(collection(db, 'savedBoms'), where('ownerId', '==', uid), limit(30));
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((docSnap) => {
        const d = docSnap.data();
        const createdTs = d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : new Date().toISOString();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId || uid),
          title: String(d.title || 'Untitled BOM'),
          projectType: String(d.projectType || 'Custom'),
          componentIds: Array.isArray(d.componentIds) ? d.componentIds : [],
          totalBdt: Number(d.totalBdt || 0),
          notes: typeof d.notes === 'string' ? d.notes : undefined,
          sheetUrl: typeof d.sheetUrl === 'string' ? d.sheetUrl : undefined,
          createdAtIso: createdTs,
        };
      })
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteSavedBom(bomId: string): Promise<void> {
  const path = `savedBoms/${bomId}`;
  try {
    await deleteDoc(doc(db, 'savedBoms', bomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
