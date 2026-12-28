import QRCode from 'qrcode';
import type { ProductItem } from '../data/catalog';
import { formatBdt } from './commerce';

export type SkuQrPayloadMode = 'sku' | 'inventory' | 'url';

export interface SkuQrMatrix {
  size: number;
  quietZone: number;
  pathData: string;
  payload: string;
  version: number;
}

/**
 * Formats the warehouse-scannable payload string for a given product SKU.
 */
export function buildSkuQrPayload(
  product: Pick<ProductItem, 'sku' | 'title' | 'p' | 'stockCount' | 'u'>,
  mode: SkuQrPayloadMode
): string {
  const cleanSku = product.sku.trim();
  if (mode === 'sku') {
    return cleanSku;
  }
  if (mode === 'inventory') {
    const safeTitle = product.title.replace(/\|/g, '-').trim();
    return `${cleanSku}|BDT:${product.p}|QTY:${product.stockCount}|${safeTitle}`;
  }
  const cleanSlug = product.u.replace(/^\/+/, '');
  return `https://electromartbd.bd/${cleanSlug}`;
}

/**
 * Synchronously generates an ISO/IEC 18004 QR matrix (ECC-M) and optimized SVG path
 * for crisp React JSX rendering without raw HTML injection.
 */
export function generateSkuQrMatrix(
  payload: string,
  quietZone = 3
): SkuQrMatrix {
  const normalized = payload.trim() || 'EMB-000';
  const qr = QRCode.create(normalized, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const commands: string[] = [];

  for (let row = 0; row < size; row++) {
    let runStart = -1;
    for (let col = 0; col <= size; col++) {
      const isDark = col < size ? Boolean(qr.modules.get(row, col)) : false;
      if (isDark && runStart === -1) {
        runStart = col;
      } else if (!isDark && runStart !== -1) {
        const width = col - runStart;
        commands.push(`M${runStart + quietZone} ${row + quietZone}h${width}v1h-${width}z`);
        runStart = -1;
      }
    }
  }

  return {
    size,
    quietZone,
    pathData: commands.join(''),
    payload: normalized,
    version: qr.version,
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates a self-contained vector thermal warehouse label SVG (520x240)
 * containing the scannable QR code on a pure white quiet zone + SKU, title, and BDT price.
 */
export function buildWarehouseLabelSvg(
  product: Pick<ProductItem, 'sku' | 'title' | 'group' | 'p' | 'stockCount' | 'u'>,
  mode: SkuQrPayloadMode
): string {
  const payload = buildSkuQrPayload(product, mode);
  const matrix = generateSkuQrMatrix(payload, 3);
  const totalModules = matrix.size + matrix.quietZone * 2;
  const qrPixelBox = 196;
  const scale = qrPixelBox / totalModules;
  const truncatedTitle =
    product.title.length > 34 ? `${product.title.slice(0, 33)}…` : product.title;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="240" viewBox="0 0 520 240">`,
    `<rect width="520" height="240" fill="#FFFFFF"/>`,
    `<rect x="8" y="8" width="504" height="224" fill="none" stroke="#101214" stroke-width="2"/>`,
    `<rect x="22" y="22" width="${qrPixelBox}" height="${qrPixelBox}" fill="#FFFFFF"/>`,
    `<g transform="translate(22 22) scale(${scale.toFixed(6)})">`,
    `<path d="${matrix.pathData}" fill="#101214"/>`,
    `</g>`,
    `<line x1="234" y1="22" x2="234" y2="218" stroke="#D5D7D2" stroke-width="1"/>`,
    `<text x="252" y="48" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600" fill="#5A6068">ELECTROMARTBD · WAREHOUSE SKU</text>`,
    `<text x="252" y="84" font-family="IBM Plex Mono, monospace" font-size="28" font-weight="700" fill="#101214">${escapeXml(product.sku)}</text>`,
    `<text x="252" y="114" font-family="IBM Plex Sans, sans-serif" font-size="14" font-weight="600" fill="#101214">${escapeXml(truncatedTitle)}</text>`,
    `<text x="252" y="138" font-family="IBM Plex Mono, monospace" font-size="12" fill="#5A6068">${escapeXml(product.group)} · Stock ${product.stockCount}</text>`,
    `<line x1="252" y1="158" x2="496" y2="158" stroke="#D5D7D2" stroke-width="1"/>`,
    `<text x="252" y="186" font-family="IBM Plex Mono, monospace" font-size="20" font-weight="700" fill="#101214">${escapeXml(formatBdt(product.p))}</text>`,
    `<text x="252" y="208" font-family="IBM Plex Mono, monospace" font-size="10" fill="#5A6068">QR V${matrix.version} · ECC-M · ${escapeXml(mode.toUpperCase())}</text>`,
    `</svg>`,
  ].join('');
}

/**
 * Generates a high-DPI PNG data URL of the product SKU QR code for direct label downloads.
 */
export async function generateSkuQrPngDataUrl(
  payload: string,
  width = 512
): Promise<string> {
  return QRCode.toDataURL(payload.trim() || 'EMB-000', {
    errorCorrectionLevel: 'M',
    margin: 3,
    width,
    color: {
      dark: '#101214',
      light: '#FFFFFF',
    },
  });
}
