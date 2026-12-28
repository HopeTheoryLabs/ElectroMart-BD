import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_PRODUCTS } from '../data/catalog';
import { matchDriveImagesToProducts, parseDriveCatalogContent } from './driveCatalog';

test('matchDriveImagesToProducts maps rover hero, SKUs, and component keywords accurately', () => {
  const files = [
    { id: 'f1', name: 'electromart-rover-hero.jpg', mimeType: 'image/jpeg' },
    { id: 'f2', name: 'EMB-001_arduino_photo.png', mimeType: 'image/png' },
    { id: 'f3', name: 'esp32_devkit_topview.webp', mimeType: 'image/webp' },
    { id: 'f4', name: 'sg90-micro-servo.jpg', mimeType: 'image/jpeg' },
    { id: 'f5', name: 'notes.pdf', mimeType: 'application/pdf' },
  ];

  const matches = matchDriveImagesToProducts(files, BASE_PRODUCTS);
  assert.equal(matches.length, 4);
  assert.equal(matches[0].target, 'hero');
  assert.equal(matches[1].target, 0); // EMB-001 -> Uno R3
  assert.equal(matches[2].target, 4); // ESP32
  assert.equal(matches[3].target, 23); // SG90
});

test('parseDriveCatalogContent parses both JSON manifests and CSV sheets into ProductItems', () => {
  const jsonText = JSON.stringify({
    products: [
      { sku: 'DRV-ESP-CAM', name: 'ESP32-CAM WiFi Module', category: 'Boards', price: 890, stock: 14 },
      { name: 'Invalid zero price', price: 0 },
    ],
  });

  const fromJson = parseDriveCatalogContent(jsonText, 'catalog.json', 200);
  assert.equal(fromJson.length, 1);
  assert.equal(fromJson[0].i, 200);
  assert.equal(fromJson[0].sku, 'DRV-ESP-CAM');
  assert.equal(fromJson[0].group, 'Boards');
  assert.equal(fromJson[0].p, 890);
  assert.equal(fromJson[0].source, 'drive');

  const csvText = [
    'SKU,Product Name,Category,Price (BDT),Stock,In The Box',
    'DRV-101,MPU6050 6-Axis Gyro Sensor,Sensors,220,25,1x MPU6050 module + header pins',
    'DRV-102,4WD Smart Robot Chassis,Robotics,980,8,Acrylic chassis + 4 TT motors',
  ].join('\n');

  const fromCsv = parseDriveCatalogContent(csvText, 'inventory.csv', 300);
  assert.equal(fromCsv.length, 2);
  assert.equal(fromCsv[0].title, 'MPU6050 6-Axis Gyro Sensor');
  assert.equal(fromCsv[0].group, 'Sensors');
  assert.equal(fromCsv[0].p, 220);
  assert.equal(fromCsv[1].group, 'Robotics');
  assert.equal(fromCsv[1].p, 980);
});
