import rawProducts from './rawProducts.json';

export type CatalogCategory =
  | 'All'
  | 'Boards'
  | 'Sensors'
  | 'Robotics'
  | 'Displays & modules'
  | 'Power'
  | 'Prototyping'
  | 'Project kits';

export interface RawProduct {
  i: number;
  cat: string;
  n: string;
  u: string;
  p: number;
  s: string;
  box: string;
  detail: string;
  list: string[];
}

export interface ProductItem extends RawProduct {
  sku: string;
  group: Exclude<CatalogCategory, 'All'>;
  title: string;
  featuredRank: number;
  image: string;
  spriteIndex?: number;
  hasPhoto: boolean;
  warning?: string;
  safetyBlocked?: boolean;
  isVariant?: boolean;
  baseId?: number;
  variantLabelEn?: string;
  variantLabelBn?: string;
  stockCount: number;
  source?: 'catalog' | 'drive';
}

// Attached studio assets extracted from ElectroMartBD-Store.html
export const HERO_IMAGE = '/assets/electromart/rover-hero.jpg';
export const SPRITE_SHEET_IMAGE = '/assets/electromart/products-sprite-3x3.jpg';

export const CATEGORY_IMAGES: Record<Exclude<CatalogCategory, 'All'>, string> = {
  Boards: '/src/assets/images/product_boards_mcu_1798381651731.jpg',
  Sensors: '/src/assets/images/product_sensors_modules_1798381651222.jpg',
  Robotics: HERO_IMAGE,
  'Displays & modules': '/src/assets/images/product_sensors_modules_1798381651222.jpg',
  Power: '/src/assets/images/product_power_prototyping_1798381651694.jpg',
  Prototyping: '/src/assets/images/product_power_prototyping_1798381651694.jpg',
  'Project kits': '/src/assets/images/product_rfid_kit_1798381652368.jpg',
};

const CATEGORY_MAP: Record<Exclude<CatalogCategory, 'All'>, number[]> = {
  Boards: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  Sensors: [21, 22, 25, 29, 30, 35, 36, 37],
  Robotics: [23, 28, 31, 32, 33, 34, 42, 45],
  'Displays & modules': [24, 26, 38, 39, 40, 41],
  Power: [14, 15, 18, 19, 20, 27, 43, 44],
  Prototyping: [9, 10, 11, 12, 13, 16, 17],
  'Project kits': [46, 47, 48],
};

export const CATEGORIES: CatalogCategory[] = [
  'All',
  'Boards',
  'Sensors',
  'Robotics',
  'Displays & modules',
  'Power',
  'Prototyping',
  'Project kits',
];

// The 9 studio cutouts in /assets/electromart/products-sprite-3x3.jpg (3x3 row-major order)
export const FEATURED_GALLERY_IDS = [0, 4, 22, 23, 28, 21, 41, 12, 13] as const;

const PHOTO_MATCHED_IDS = new Set([0, 4, 22, 23, 28, 21, 41, 12, 13, 46, 47, 48, 49, 50]);

const SHORT_TITLES: Record<number, string> = {
  0: 'Uno R3 SMD',
  4: 'ESP32 Development Board',
  22: 'HC-SR04 Distance Sensor',
  23: 'SG90 Micro Servo',
  28: 'L298N Motor Driver',
  21: 'DHT11 Climate Sensor',
  41: '0.96″ OLED Display',
  12: '830-Point Breadboard',
  13: 'Male to Male Jumper Wires',
};

export const SAFETY_WARNINGS: Record<number, string> = {
  0: 'Ask which USB chip (CH340G vs ATmega16U2) this board uses and whether a USB-B cable is included. The listing covers one board.',
  15: 'Recycled 18650 lithium cell with variable internal resistance and capacity. Direct online cart addition is disabled pending batch test verification and safety review.',
  46: 'This Weather Monitoring Kit ships with an ESP32 and DHT22 sensor, whereas the legacy tutorial starts with an Arduino Nano and DHT11. Confirm updated wiring pins before powering on.',
  47: 'Reader bundle only (RC522 + card + fob). Building a working RFID door lock also requires a microcontroller board, solenoid/relay latch, LEDs, and resistors.',
  48: 'Base robotics chassis kit without microcontroller. The obstacle-avoiding guide also requires an SG90 servo, ultrasonic mount, battery holder, and tested power supply.',
};

function findCategory(index: number): Exclude<CatalogCategory, 'All'> {
  for (const [group, ids] of Object.entries(CATEGORY_MAP) as Array<
    [Exclude<CatalogCategory, 'All'>, number[]]
  >) {
    if (ids.includes(index)) return group;
  }
  return 'Prototyping';
}

function getProductImage(id: number, group: Exclude<CatalogCategory, 'All'>): string {
  if (id === 48 || id === 49) return HERO_IMAGE;
  if (id === 47 || id === 50) return CATEGORY_IMAGES['Project kits'];
  if (id === 46) return CATEGORY_IMAGES.Sensors;
  return CATEGORY_IMAGES[group];
}

function getDefaultStock(id: number): number {
  if (id === 15) return 0; // safety-blocked recycled cell
  return ((id * 7 + 13) % 34) + 6;
}

const baseCatalog: ProductItem[] = (rawProducts as RawProduct[]).map((item) => {
  const group = findCategory(item.i);
  const spriteIdx = (FEATURED_GALLERY_IDS as readonly number[]).indexOf(item.i);
  return {
    ...item,
    sku: `EMB-${String(item.i + 1).padStart(3, '0')}`,
    group,
    title: SHORT_TITLES[item.i] || item.n,
    featuredRank: spriteIdx >= 0 ? spriteIdx : 10 + item.i,
    image: getProductImage(item.i, group),
    spriteIndex: spriteIdx >= 0 ? spriteIdx : undefined,
    hasPhoto: PHOTO_MATCHED_IDS.has(item.i),
    warning: SAFETY_WARNINGS[item.i],
    safetyBlocked: item.i === 15,
    stockCount: getDefaultStock(item.i),
    source: 'catalog',
  };
});

// Variants 49 (Obstacle Robot + Uno = 2,000 BDT) and 50 (RFID Attendance + Uno = 850 BDT)
const robotBase = baseCatalog[48];
const rfidBase = baseCatalog[47];

const variantCatalog: ProductItem[] = [
  {
    ...robotBase,
    i: 49,
    sku: 'EMB-049-UNO',
    p: 2000,
    title: `${robotBase.title} + Arduino Uno`,
    n: `${robotBase.n} (With Arduino Uno R3)`,
    box: `${robotBase.box}, 1 × Arduino Uno R3 SMD`,
    isVariant: true,
    baseId: 48,
    variantLabelEn: 'With Arduino Uno',
    variantLabelBn: 'আরডুইনো উনোসহ',
    warning:
      'Arduino Uno R3 is included in this bundle. Confirm SG90 servo, ultrasonic bracket, battery holder, and power cells before assembly.',
    stockCount: 12,
  },
  {
    ...rfidBase,
    i: 50,
    sku: 'EMB-048-UNO',
    p: 850,
    title: `${rfidBase.title} + Arduino Uno`,
    n: `${rfidBase.n} (With Arduino Uno R3)`,
    box: `${rfidBase.box}, 1 × Arduino Uno R3 SMD`,
    isVariant: true,
    baseId: 47,
    variantLabelEn: 'With Arduino Uno',
    variantLabelBn: 'আরডুইনো উনোসহ',
    warning:
      'Arduino Uno R3 is included. For a complete door lock build, add a 5V relay module, solenoid latch, LEDs, and 220Ω resistors.',
    stockCount: 18,
  },
];

export const BASE_PRODUCTS: ProductItem[] = baseCatalog;
export const ALL_PRODUCTS: ProductItem[] = [...baseCatalog, ...variantCatalog];

export const PRODUCT_BY_ID: Record<number, ProductItem> = Object.fromEntries(
  ALL_PRODUCTS.map((p) => [p.i, p])
);

export const DISTANCE_METER_IDS = [0, 22, 24, 12, 13] as const;

export interface CuratedProject {
  id: 'robot' | 'meter' | 'weather' | 'rfid';
  code: string;
  name: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Intermediate';
  baseProductId?: number;
  unoVariantId?: number;
  componentIds?: readonly number[];
  image: string;
  notes: string;
}

export const CURATED_PROJECTS: CuratedProject[] = [
  {
    id: 'robot',
    code: 'Project 01 / Robotics',
    name: 'Obstacle-Avoiding Robot',
    subtitle: '2WD rover kit with optional Arduino Uno R3 and bilingual pricing.',
    difficulty: 'Intermediate',
    baseProductId: 48,
    unoVariantId: 49,
    image: HERO_IMAGE,
    notes:
      'Confirm SG90 servo, ultrasonic mount, and battery holder extras before powering motors.',
  },
  {
    id: 'meter',
    code: 'Project 02 / Measurement',
    name: 'Digital Distance Meter',
    subtitle: 'Five-part ultrasonic + LCD bench kit — uncheck components you already own.',
    difficulty: 'Beginner',
    componentIds: DISTANCE_METER_IDS,
    image: CATEGORY_IMAGES.Sensors,
    notes: 'Total for all 5 listed parts is ৳1,145. Excluding Arduino Uno R3 leaves ৳625.',
  },
  {
    id: 'weather',
    code: 'Project 03 / IoT Telemetry',
    name: 'Wi-Fi Weather Station',
    subtitle: 'ESP32 + DHT22 wireless telemetry kit with version safety check.',
    difficulty: 'Intermediate',
    baseProductId: 46,
    image: CATEGORY_IMAGES.Boards,
    notes: 'Uses 3.3V ESP32 logic and DHT22 (confirm wiring against legacy Nano/DHT11 tutorials).',
  },
  {
    id: 'rfid',
    code: 'Project 04 / Access Control',
    name: 'RFID Attendance & Door Lock',
    subtitle: 'RC522 proximity reader kit available standalone or bundled with Arduino Uno.',
    difficulty: 'Beginner',
    baseProductId: 47,
    unoVariantId: 50,
    image: CATEGORY_IMAGES['Project kits'],
    notes: 'Reader bundle only; solenoid latch, relay, LEDs, and resistors are sourced separately.',
  },
];
