import type { ProductItem } from '../data/catalog';
import {
  buildSkuQrPayload,
  generateSkuQrMatrix,
  type SkuQrPayloadMode,
} from './skuQr';

export interface ScannedLookupResult {
  matched: ProductItem | null;
  extractedToken: string;
  format: 'sku' | 'inventory' | 'url' | 'search';
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function parseScannedSkuPayload(
  rawInput: string,
  products: ProductItem[]
): ScannedLookupResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { matched: null, extractedToken: '', format: 'search' };
  }

  // 1. Inventory tag format: EMB-001|BDT:520|QTY:19|Uno R3 SMD
  if (trimmed.includes('|')) {
    const firstToken = trimmed.split('|')[0].trim().toUpperCase();
    const matched =
      products.find((p) => p.sku.toUpperCase() === firstToken) ?? null;
    return { matched, extractedToken: firstToken, format: 'inventory' };
  }

  // 2. Product URL format: https://electromartbd.bd/arduino-uno-r3-bangladesh
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('electromartbd.bd/')) {
    const slug = trimmed
      .replace(/^https?:\/\/[^/]+\//i, '')
      .replace(/^electromartbd\.bd\//i, '')
      .replace(/^product\//i, '')
      .split(/[?#]/)[0]
      .trim()
      .toLowerCase();
    const matched =
      products.find((p) => p.u.toLowerCase() === slug || p.sku.toLowerCase() === slug) ?? null;
    return { matched, extractedToken: slug, format: 'url' };
  }

  // 3. Exact SKU match (case-insensitive, supports with/without hyphen)
  const upper = trimmed.toUpperCase();
  const compactUpper = upper.replace(/[^A-Z0-9]/g, '');
  const exactSku = products.find(
    (p) =>
      p.sku.toUpperCase() === upper ||
      p.sku.toUpperCase().replace(/[^A-Z0-9]/g, '') === compactUpper
  );
  if (exactSku) {
    return { matched: exactSku, extractedToken: exactSku.sku, format: 'sku' };
  }

  // 4. Fallback fuzzy title/slug lookup
  const lower = trimmed.toLowerCase();
  const fuzzy =
    products.find(
      (p) =>
        p.title.toLowerCase().includes(lower) ||
        p.n.toLowerCase().includes(lower) ||
        p.u.toLowerCase().includes(lower)
    ) ?? null;

  return { matched: fuzzy, extractedToken: trimmed, format: 'search' };
}

export interface BatchQrSheetOptions {
  mode: SkuQrPayloadMode;
  columns: 2 | 3;
  copiesPerSku?: number;
}

export function buildBatchQrSheetSvg(
  products: ProductItem[],
  options: BatchQrSheetOptions
): string {
  const copies = Math.max(1, Math.min(4, Math.round(options.copiesPerSku ?? 1)));
  const expanded: ProductItem[] = [];
  for (const product of products) {
    for (let c = 0; c < copies; c += 1) {
      expanded.push(product);
    }
  }

  const cols = options.columns;
  const pageWidth = 794;
  const marginX = 28;
  const headerHeight = 64;
  const gap = 12;
  const cardWidth = Math.floor((pageWidth - marginX * 2 - gap * (cols - 1)) / cols);
  const cardHeight = cols === 2 ? 148 : 132;
  const rows = Math.max(1, Math.ceil(expanded.length / cols));
  const totalHeight = Math.max(
    420,
    headerHeight + rows * cardHeight + Math.max(0, rows - 1) * gap + 36
  );
  const dateTag = new Date().toISOString().slice(0, 10);

  const cardsMarkup = expanded
    .map((product, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = marginX + col * (cardWidth + gap);
      const y = headerHeight + row * (cardHeight + gap);

      const payload = buildSkuQrPayload(product, options.mode);
      const matrix = generateSkuQrMatrix(payload, 2);
      const qrTotal = matrix.size + matrix.quietZone * 2;
      const qrBox = cols === 2 ? 106 : 86;
      const qrX = x + 12;
      const qrY = y + Math.floor((cardHeight - qrBox) / 2);
      const scale = qrBox / qrTotal;

      const textX = qrX + qrBox + 12;
      const maxTitleChars = cols === 2 ? 24 : 16;
      const shortTitle =
        product.title.length > maxTitleChars
          ? `${product.title.slice(0, maxTitleChars - 1)}…`
          : product.title;

      return `
  <g>
    <rect x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="2" fill="#FFFFFF" stroke="#101214" stroke-width="1.2"/>
    <rect x="${x}" y="${y}" width="${cardWidth}" height="4" fill="#F2541B"/>
    <rect x="${qrX}" y="${qrY}" width="${qrBox}" height="${qrBox}" fill="#FFFFFF" stroke="#D5D7D2" stroke-width="1"/>
    <g transform="translate(${qrX}, ${qrY}) scale(${scale.toFixed(4)})">
      <rect width="${qrTotal}" height="${qrTotal}" fill="#FFFFFF"/>
      <path d="${matrix.pathData}" fill="#101214" shape-rendering="crispEdges"/>
    </g>
    <text x="${textX}" y="${y + 32}" font-family="'IBM Plex Mono', monospace" font-size="${cols === 2 ? 17 : 14}" font-weight="700" fill="#101214">${escapeXml(product.sku)}</text>
    <text x="${textX}" y="${y + 52}" font-family="'IBM Plex Sans', sans-serif" font-size="${cols === 2 ? 12 : 10.5}" font-weight="600" fill="#101214">${escapeXml(shortTitle)}</text>
    <text x="${textX}" y="${y + 70}" font-family="'IBM Plex Mono', monospace" font-size="10" fill="#5A6068">${escapeXml(product.group)}</text>
    <line x1="${textX}" y1="${y + cardHeight - 40}" x2="${x + cardWidth - 12}" y2="${y + cardHeight - 40}" stroke="#EAEAE6" stroke-width="1"/>
    <text x="${textX}" y="${y + cardHeight - 20}" font-family="'IBM Plex Mono', monospace" font-size="12" font-weight="700" fill="#101214">BDT ${product.p}</text>
    <text x="${x + cardWidth - 12}" y="${y + cardHeight - 20}" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="10" fill="#5A6068">QTY ${product.stockCount}</text>
  </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${pageWidth}" height="${totalHeight}" viewBox="0 0 ${pageWidth} ${totalHeight}">
  <rect width="${pageWidth}" height="${totalHeight}" fill="#F7F7F4"/>
  <rect x="${marginX}" y="16" width="${pageWidth - marginX * 2}" height="34" fill="#101214" rx="2"/>
  <text x="${marginX + 14}" y="38" font-family="'IBM Plex Mono', monospace" font-size="12" font-weight="700" fill="#FFFFFF">ELECTROMARTBD · WAREHOUSE BATCH QR SHEET</text>
  <text x="${pageWidth - marginX - 14}" y="38" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="11" fill="#FF6428">${expanded.length} LABELS · MODE:${escapeXml(options.mode.toUpperCase())} · ${dateTag}</text>
${cardsMarkup}
</svg>`;
}
