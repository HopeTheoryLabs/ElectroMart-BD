import { CATEGORIES, CATEGORY_IMAGES, type CatalogCategory, type ProductItem } from '../data/catalog';

export interface DriveAssetLike {
  id: string;
  name: string;
  mimeType: string;
}

export interface DriveImageMatch {
  target: 'hero' | number;
  targetLabel: string;
  fileId: string;
  fileName: string;
  reason: string;
}

const HERO_KEYWORDS = ['rover', 'hero', 'banner', 'cover', 'robot-hero', 'electromart-hero'];

const PRODUCT_KEYWORDS: Array<{ id: number; tokens: string[] }> = [
  { id: 0, tokens: ['uno', 'arduino-uno', 'unor3', 'atmega328'] },
  { id: 4, tokens: ['esp32', 'wroom', 'esp-32'] },
  { id: 22, tokens: ['hcsr04', 'hc-sr04', 'ultrasonic', 'distance-sensor'] },
  { id: 23, tokens: ['sg90', 'servo', 'micro-servo'] },
  { id: 28, tokens: ['l298n', 'l298', 'motor-driver'] },
  { id: 21, tokens: ['dht11', 'dht-11', 'climate-sensor'] },
  { id: 41, tokens: ['oled', 'ssd1306', '0.96'] },
  { id: 12, tokens: ['breadboard', '830'] },
  { id: 13, tokens: ['jumper', 'm2m', 'male-to-male'] },
  { id: 47, tokens: ['rfid', 'rc522', 'mfrc522'] },
  { id: 46, tokens: ['weather', 'dht22'] },
  { id: 48, tokens: ['obstacle', 'robot-kit', '2wd'] },
];

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Automatically maps real Google Drive image files to matching ElectroMartBD
 * storefront slots (hero banner or specific SKU/product listings) by filename.
 */
export function matchDriveImagesToProducts(
  files: DriveAssetLike[],
  products: ProductItem[]
): DriveImageMatch[] {
  const imageFiles = files.filter((f) => f.mimeType.startsWith('image/'));
  const matches: DriveImageMatch[] = [];
  const claimedTargets = new Set<string>();

  for (const file of imageFiles) {
    const baseName = file.name.replace(/\.[^.]+$/, '');
    const lower = baseName.toLowerCase();
    const compact = normalizeToken(baseName);

    // 1. Check for Hero / Rover image
    if (!claimedTargets.has('hero') && HERO_KEYWORDS.some((kw) => lower.includes(kw))) {
      claimedTargets.add('hero');
      matches.push({
        target: 'hero',
        targetLabel: 'Storefront Hero Banner',
        fileId: file.id,
        fileName: file.name,
        reason: 'Matched hero/rover filename',
      });
      continue;
    }

    // 2. Check exact SKU match (e.g. EMB-001, emb005)
    const skuMatch = products.find((p) => {
      const normalizedSku = normalizeToken(p.sku);
      return compact.includes(normalizedSku) && !claimedTargets.has(String(p.i));
    });
    if (skuMatch) {
      claimedTargets.add(String(skuMatch.i));
      matches.push({
        target: skuMatch.i,
        targetLabel: `${skuMatch.title} (${skuMatch.sku})`,
        fileId: file.id,
        fileName: file.name,
        reason: `Matched SKU ${skuMatch.sku}`,
      });
      continue;
    }

    // 3. Check curated hardware keywords
    let keywordMatchedProduct: ProductItem | undefined;
    for (const rule of PRODUCT_KEYWORDS) {
      if (
        !claimedTargets.has(String(rule.id)) &&
        rule.tokens.some((tok) => lower.includes(tok) || compact.includes(normalizeToken(tok)))
      ) {
        keywordMatchedProduct = products.find((p) => p.i === rule.id);
        if (keywordMatchedProduct) break;
      }
    }
    if (keywordMatchedProduct) {
      claimedTargets.add(String(keywordMatchedProduct.i));
      matches.push({
        target: keywordMatchedProduct.i,
        targetLabel: `${keywordMatchedProduct.title} (${keywordMatchedProduct.sku})`,
        fileId: file.id,
        fileName: file.name,
        reason: 'Matched component keyword',
      });
      continue;
    }

    // 4. Fallback: match against product slug or multi-token title overlap
    const slugMatch = products.find((p) => {
      if (claimedTargets.has(String(p.i))) return false;
      const slugCompact = normalizeToken(p.u);
      return slugCompact.length >= 6 && (compact.includes(slugCompact) || slugCompact.includes(compact) && compact.length >= 6);
    });
    if (slugMatch) {
      claimedTargets.add(String(slugMatch.i));
      matches.push({
        target: slugMatch.i,
        targetLabel: `${slugMatch.title} (${slugMatch.sku})`,
        fileId: file.id,
        fileName: file.name,
        reason: 'Matched product slug',
      });
    }
  }

  return matches;
}

function normalizeCategory(raw: unknown): Exclude<CatalogCategory, 'All'> {
  if (typeof raw !== 'string') return 'Prototyping';
  const cleaned = raw.trim().toLowerCase();
  const valid = CATEGORIES.filter((c): c is Exclude<CatalogCategory, 'All'> => c !== 'All');
  const exact = valid.find((c) => c.toLowerCase() === cleaned);
  if (exact) return exact;
  if (cleaned.includes('board') || cleaned.includes('mcu') || cleaned.includes('arduino') || cleaned.includes('esp')) return 'Boards';
  if (cleaned.includes('sensor')) return 'Sensors';
  if (cleaned.includes('robot') || cleaned.includes('motor') || cleaned.includes('servo')) return 'Robotics';
  if (cleaned.includes('display') || cleaned.includes('lcd') || cleaned.includes('oled') || cleaned.includes('module')) return 'Displays & modules';
  if (cleaned.includes('power') || cleaned.includes('battery') || cleaned.includes('buck')) return 'Power';
  if (cleaned.includes('kit') || cleaned.includes('project')) return 'Project kits';
  return 'Prototyping';
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parses a JSON or CSV product list stored in the user's Google Drive into
 * ElectroMartBD ProductItem entries ready to merge into the live catalog.
 */
export function parseDriveCatalogContent(
  text: string,
  fileName: string,
  startingId: number = 100
): ProductItem[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const isJson = fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{');
  const rows: Array<{
    sku?: string;
    name: string;
    category?: string;
    price: number;
    stock?: number;
    box?: string;
    specs?: string[];
  }> = [];

  if (isJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
    const list: unknown[] = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' && parsed !== null
        ? ((parsed as Record<string, unknown>).products as unknown[]) ||
          ((parsed as Record<string, unknown>).items as unknown[]) ||
          ((parsed as Record<string, unknown>).catalog as unknown[]) ||
          []
        : [];

    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const name = String(obj.name ?? obj.title ?? obj.n ?? obj.productName ?? '').trim();
      const rawPrice = Number(obj.price ?? obj.p ?? obj.priceBdt ?? obj.unitPrice ?? 0);
      if (!name || !Number.isFinite(rawPrice) || rawPrice <= 0) continue;
      const specs = Array.isArray(obj.specs)
        ? obj.specs.map(String)
        : Array.isArray(obj.list)
          ? obj.list.map(String)
          : obj.description
            ? [String(obj.description)]
            : [];
      rows.push({
        sku: obj.sku ? String(obj.sku).trim() : undefined,
        name,
        category: String(obj.category ?? obj.group ?? obj.cat ?? 'Prototyping'),
        price: Math.round(rawPrice),
        stock: Number.isFinite(Number(obj.stock ?? obj.stockCount)) ? Number(obj.stock ?? obj.stockCount) : 15,
        box: obj.box ? String(obj.box) : undefined,
        specs,
      });
    }
  } else {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];
    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const nameIdx = headers.findIndex((h) => h.includes('name') || h.includes('title') || h.includes('product'));
    const priceIdx = headers.findIndex((h) => h.includes('price') || h.includes('bdt'));
    const catIdx = headers.findIndex((h) => h.includes('cat') || h.includes('group'));
    const skuIdx = headers.findIndex((h) => h.includes('sku'));
    const stockIdx = headers.findIndex((h) => h.includes('stock') || h.includes('qty'));
    const boxIdx = headers.findIndex((h) => h.includes('box') || h.includes('desc'));

    if (nameIdx < 0 || priceIdx < 0) return [];

    for (let r = 1; r < lines.length; r++) {
      const cells = parseCsvLine(lines[r]);
      const name = (cells[nameIdx] || '').trim();
      const price = Number((cells[priceIdx] || '').replace(/[^0-9.]/g, ''));
      if (!name || !Number.isFinite(price) || price <= 0) continue;
      rows.push({
        sku: skuIdx >= 0 && cells[skuIdx] ? cells[skuIdx].trim() : undefined,
        name,
        category: catIdx >= 0 ? cells[catIdx] : 'Prototyping',
        price: Math.round(price),
        stock: stockIdx >= 0 && Number.isFinite(Number(cells[stockIdx])) ? Number(cells[stockIdx]) : 15,
        box: boxIdx >= 0 ? cells[boxIdx] : undefined,
      });
    }
  }

  return rows.map((row, idx) => {
    const id = startingId + idx;
    const group = normalizeCategory(row.category);
    const slug = row.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return {
      i: id,
      cat: group,
      n: row.name,
      u: slug || `drive-item-${id}`,
      p: row.price,
      s: '',
      box: row.box || 'Imported from Google Drive catalog file.',
      detail: '',
      list: row.specs && row.specs.length > 0 ? row.specs : [`Imported from Google Drive (${fileName})`],
      sku: row.sku || `DRV-${String(idx + 1).padStart(3, '0')}`,
      group,
      title: row.name,
      featuredRank: 9 + idx * 0.01,
      image: CATEGORY_IMAGES[group],
      hasPhoto: true,
      stockCount: Math.max(0, Math.round(row.stock ?? 15)),
      source: 'drive',
    };
  });
}
