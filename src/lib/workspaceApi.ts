import type { ProductItem } from '../data/catalog';
import type { OrderLineItem, StoreOrder } from '../utils/commerce';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  size?: string;
}

export interface SheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheetNames: string[];
}

export class WorkspaceAuthError extends Error {
  status: number;
  constructor(message: string, status: number = 401) {
    super(message);
    this.name = 'WorkspaceAuthError';
    this.status = status;
  }
}

async function workspaceFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw new WorkspaceAuthError(
      'Your Google Workspace session expired or needs Drive/Sheets permissions. Please reconnect with Google.',
      res.status
    );
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Google Workspace API error (${res.status}): ${body.slice(0, 220)}`);
  }
  return res;
}

export async function listDriveFiles(
  accessToken: string,
  searchQuery?: string,
  filterMode: 'all' | 'images' | 'catalog' = 'all'
): Promise<DriveFileItem[]> {
  const filters = ['trashed = false'];
  if (filterMode === 'images') {
    filters.push("mimeType contains 'image/'");
  } else if (filterMode === 'catalog') {
    filters.push(
      "(mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'application/json' or mimeType = 'text/csv' or name contains '.json' or name contains '.csv')"
    );
  }
  if (searchQuery && searchQuery.trim()) {
    const escaped = searchQuery.trim().replace(/'/g, "\\'");
    filters.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    pageSize: '30',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink,thumbnailLink,size)',
    q: filters.join(' and '),
  });
  const res = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

/**
 * Fetches an authenticated image binary from Google Drive and returns an
 * object URL safe for rendering inside sandboxed iframes.
 */
export async function fetchDriveFileBlobUrl(
  accessToken: string,
  fileId: string
): Promise<string> {
  const res = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken
  );
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

/**
 * Reads a JSON, CSV, or plain text file from Google Drive (or exports a Google Sheet as CSV).
 */
export async function fetchDriveFileText(
  accessToken: string,
  file: Pick<DriveFileItem, 'id' | 'mimeType'>
): Promise<string> {
  if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
    const res = await workspaceFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/csv`,
      accessToken
    );
    return res.text();
  }
  const res = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
    accessToken
  );
  return res.text();
}

export async function readSpreadsheetPreview(
  accessToken: string,
  spreadsheetId: string
): Promise<{ title: string; sheetName: string; rows: string[][] }> {
  const metaRes = await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties.title`,
    accessToken
  );
  const meta = (await metaRes.json()) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };
  const title = meta.properties?.title || 'Untitled Spreadsheet';
  const firstSheet = meta.sheets?.[0]?.properties?.title;
  if (!firstSheet) {
    return { title, sheetName: 'Empty', rows: [] };
  }
  const range = `'${firstSheet.replace(/'/g, "''")}'!A1:H25`;
  const valRes = await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    accessToken
  );
  const valData = (await valRes.json()) as { values?: string[][] };
  return {
    title,
    sheetName: firstSheet,
    rows: valData.values ?? [],
  };
}

export async function createSpreadsheetWithRows(
  accessToken: string,
  title: string,
  sheetTabName: string,
  rows: (string | number)[][]
): Promise<SheetMetadata> {
  const createRes = await workspaceFetch('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      properties: { title },
      sheets: [{ properties: { title: sheetTabName } }],
    }),
  });
  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const range = `'${sheetTabName.replace(/'/g, "''")}'!A1`;
  await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: rows }),
    }
  );

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title || title,
    spreadsheetUrl: created.spreadsheetUrl,
    sheetNames: (created.sheets ?? []).map((s) => s.properties?.title || sheetTabName),
  };
}

export function buildCatalogSheetRows(products: ProductItem[]): (string | number)[][] {
  return [
    ['SKU', 'Product Name', 'Category', 'Price (BDT)', 'Stock', 'In The Box', 'Safety Note', 'Storefront Slug'],
    ...products.map((p) => [
      p.sku,
      p.n,
      p.group,
      p.p,
      p.stockCount,
      p.box || 'Confirm pack contents',
      p.warning || 'Standard',
      p.u,
    ]),
  ];
}

export function buildOrdersSheetRows(orders: StoreOrder[]): (string | number)[][] {
  return [
    [
      'Order Number',
      'Date',
      'Customer',
      'Phone',
      'Delivery Zone',
      'Payment',
      'Items Subtotal (BDT)',
      'Delivery Fee (BDT)',
      'Grand Total (BDT)',
      'Status',
      'Line Items',
    ],
    ...orders.map((o) => [
      o.orderNumber,
      o.createdAtIso.slice(0, 10),
      o.customerName,
      o.phone,
      o.deliveryZone === 'dhaka' ? 'Dhaka Metro' : 'Outside Dhaka',
      o.paymentMethod.toUpperCase(),
      o.itemsSubtotal,
      o.deliveryFee,
      o.grandTotal,
      o.status,
      o.items.map((item) => `${item.quantity}x ${item.title}`).join('; '),
    ]),
  ];
}

export function buildBomSheetRows(
  bomTitle: string,
  items: OrderLineItem[]
): (string | number)[][] {
  const subtotal = items.reduce((s, item) => s + item.lineTotal, 0);
  return [
    ['Project BOM', bomTitle, '', '', ''],
    ['SKU', 'Component Name', 'Qty', 'Unit Price (BDT)', 'Line Total (BDT)'],
    ...items.map((item) => [item.sku, item.title, item.quantity, item.unitPrice, item.lineTotal]),
    ['', 'Estimated Parts Total (BDT)', '', '', subtotal],
  ];
}

export async function uploadFileToDrive(
  accessToken: string,
  fileName: string,
  mimeType: string,
  content: string | Blob
): Promise<DriveFileItem> {
  const metadata = { name: fileName, mimeType };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', typeof content === 'string' ? new Blob([content], { type: mimeType }) : content);

  const res = await workspaceFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink',
    accessToken,
    {
      method: 'POST',
      body: form,
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}
