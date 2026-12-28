import type { ProductItem } from '../data/catalog';

export interface CompatibleSuggestion {
  product: ProductItem;
  reason: string;
}

// Curated hardware pairing graph keyed by 0-indexed product ID -> paired IDs + engineering reason
const HARDWARE_PAIRINGS: Record<number, Array<{ id: number; reason: string }>> = {
  // 0: Arduino Uno R3 SMD (EMB-001)
  0: [
    { id: 12, reason: '830-point prototyping breadboard' },
    { id: 22, reason: 'HC-SR04 ultrasonic ranging sensor' },
    { id: 23, reason: 'SG90 9g micro servo actuator' },
  ],
  // 4: ESP32 Development Board (EMB-005)
  4: [
    { id: 41, reason: 'I2C 0.96″ OLED telemetry screen' },
    { id: 21, reason: 'DHT11 IoT climate sensor' },
    { id: 12, reason: 'Solderless prototyping board' },
  ],
  // 22: HC-SR04 Ultrasonic Distance Sensor (EMB-023)
  22: [
    { id: 0, reason: '5V Arduino Uno microcontroller' },
    { id: 23, reason: 'Pan-sweep SG90 servo mount' },
    { id: 41, reason: 'Live distance OLED readout' },
  ],
  // 23: SG90 Micro Servo (EMB-024)
  23: [
    { id: 0, reason: 'PWM servo controller board' },
    { id: 22, reason: 'Obstacle-scanning ultrasonic pair' },
    { id: 28, reason: 'Dual H-bridge motor driver' },
  ],
  // 28: L298N Motor Driver (EMB-029)
  28: [
    { id: 0, reason: 'PWM speed & direction controller' },
    { id: 22, reason: 'Autonomous obstacle avoidance sensor' },
    { id: 23, reason: 'Steering / radar sweep servo' },
  ],
  // 21: DHT11 Climate Sensor (EMB-022)
  21: [
    { id: 4, reason: 'Wi-Fi ESP32 telemetry logger' },
    { id: 41, reason: 'Local temp & humidity display' },
    { id: 12, reason: 'Quick sensor breadboard rig' },
  ],
  // 41: 0.96" OLED Display (EMB-042)
  41: [
    { id: 4, reason: '3.3V I2C ESP32 host board' },
    { id: 0, reason: 'Arduino Uno I2C readout' },
    { id: 21, reason: 'Live environmental sensor feed' },
  ],
  // 12: 830-Point Breadboard (EMB-013)
  12: [
    { id: 0, reason: 'Arduino Uno starter MCU' },
    { id: 4, reason: 'ESP32 Wi-Fi / BLE MCU' },
    { id: 22, reason: 'Ultrasonic distance module' },
  ],
  // 46: Environmental Monitoring Kit (EMB-047)
  46: [
    { id: 12, reason: '830-point sensor test breadboard' },
    { id: 13, reason: 'Male-to-male jumper wire bundle' },
    { id: 20, reason: 'DC-DC USB power charging module' },
  ],
  // 48: Obstacle-Avoiding Robot Kit (EMB-049)
  48: [
    { id: 0, reason: 'Add Arduino Uno R3 controller' },
    { id: 23, reason: 'Extra SG90 ultrasonic sweep servo' },
    { id: 41, reason: 'Add OLED status telemetry display' },
  ],
  // 49: Obstacle-Avoiding Robot Kit + Uno (EMB-049-UNO)
  49: [
    { id: 23, reason: 'SG90 ultrasonic pan servo' },
    { id: 41, reason: 'OLED speed & obstacle display' },
    { id: 12, reason: 'Expansion breadboard for sensors' },
  ],
  // 47: RFID Access Kit (EMB-048)
  47: [
    { id: 0, reason: 'Arduino Uno R3 controller' },
    { id: 23, reason: 'SG90 door-lock actuator servo' },
    { id: 41, reason: 'Access-granted OLED screen' },
  ],
  // 50: RFID Access Kit + Uno (EMB-048-UNO)
  50: [
    { id: 23, reason: 'SG90 smart-lock gate servo' },
    { id: 41, reason: 'Card UID status display' },
    { id: 12, reason: 'Prototyping expansion board' },
  ],
};

const CATEGORY_COMPLEMENTS: Record<string, string[]> = {
  Boards: ['Sensors', 'Displays & modules', 'Prototyping'],
  Sensors: ['Boards', 'Displays & modules', 'Prototyping'],
  Robotics: ['Boards', 'Power', 'Sensors'],
  'Displays & modules': ['Boards', 'Sensors', 'Prototyping'],
  Power: ['Boards', 'Robotics', 'Prototyping'],
  Prototyping: ['Boards', 'Sensors', 'Power'],
  'Project kits': ['Power', 'Displays & modules', 'Prototyping'],
};

export function getCompatibleProducts(
  product: ProductItem,
  allProducts: ProductItem[],
  maxResults = 3
): CompatibleSuggestion[] {
  const byId = new Map<number, ProductItem>();
  for (const item of allProducts) {
    byId.set(item.i, item);
  }

  const results: CompatibleSuggestion[] = [];
  const seen = new Set<number>([product.i, product.baseId ?? product.i]);

  const curated = HARDWARE_PAIRINGS[product.i] ?? HARDWARE_PAIRINGS[product.baseId ?? -1] ?? [];
  for (const entry of curated) {
    if (results.length >= maxResults) break;
    const candidate = byId.get(entry.id);
    if (candidate && !seen.has(candidate.i) && !candidate.safetyBlocked && candidate.stockCount > 0) {
      results.push({ product: candidate, reason: entry.reason });
      seen.add(candidate.i);
    }
  }

  if (results.length < maxResults) {
    const targetGroups = CATEGORY_COMPLEMENTS[product.group] ?? ['Boards', 'Prototyping', 'Sensors'];
    for (const targetGroup of targetGroups) {
      if (results.length >= maxResults) break;
      const match = allProducts
        .filter(
          (item) =>
            item.group === targetGroup &&
            !seen.has(item.i) &&
            !item.safetyBlocked &&
            item.stockCount > 0
        )
        .sort((a, b) => a.featuredRank - b.featuredRank)[0];

      if (match) {
        results.push({
          product: match,
          reason: `Recommended ${targetGroup.toLowerCase()} pairing`,
        });
        seen.add(match.i);
      }
    }
  }

  return results;
}

export interface ProductComparisonProfile {
  voltage: string;
  interfaceBus: string;
  keySpec: string;
  bulkTier: string;
}

export function extractComparisonProfile(product: ProductItem): ProductComparisonProfile {
  const combined = `${product.n} ${product.box} ${product.list.join(' ')}`;

  const voltageMatch = combined.match(/\b(\d+(?:\.\d+)?\s*(?:–|-|to)?\s*\d*(?:\.\d+)?\s*V(?:DC|AC)?)\b/i);
  const voltage = voltageMatch
    ? voltageMatch[1].replace(/\s+/g, '')
    : product.group === 'Boards'
      ? '5V / 3.3V logic'
      : product.group === 'Sensors'
        ? '3.3V–5V DC'
        : 'Standard bench DC';

  const buses: string[] = [];
  if (/\bi2c\b/i.test(combined)) buses.push('I2C');
  if (/\bspi\b/i.test(combined)) buses.push('SPI');
  if (/\buart|serial|ch340|usb\b/i.test(combined)) buses.push('UART/USB');
  if (/\bpwm|servo\b/i.test(combined)) buses.push('PWM');
  if (/\bwi-?fi|ble|bluetooth|rfid|nrf\b/i.test(combined)) buses.push('RF / Wireless');
  if (/\banalog|adc\b/i.test(combined)) buses.push('Analog');

  const interfaceBus =
    buses.length > 0
      ? buses.slice(0, 3).join(' · ')
      : product.group === 'Power'
        ? 'DC power rail'
        : product.group === 'Prototyping'
          ? '2.54mm pitch'
          : 'Digital GPIO';

  const keySpec = product.list[0] || product.box || 'Verified ElectroMartBD component';
  const bulkTier = `5+ units: ৳${Math.round(product.p * 0.95)} · 10+: ৳${Math.round(product.p * 0.9)}`;

  return {
    voltage,
    interfaceBus,
    keySpec,
    bulkTier,
  };
}
