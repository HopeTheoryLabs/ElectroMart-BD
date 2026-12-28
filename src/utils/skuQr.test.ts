import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSkuQrPayload,
  buildWarehouseLabelSvg,
  generateSkuQrMatrix,
} from './skuQr';

const SAMPLE_PRODUCT = {
  sku: 'EMB-001',
  title: 'Uno R3 SMD',
  group: 'Boards' as const,
  p: 520,
  stockCount: 19,
  u: 'product/arduino-uno-r3-smd-version',
};

test('buildSkuQrPayload formats sku, inventory tag, and product url modes cleanly', () => {
  assert.equal(buildSkuQrPayload(SAMPLE_PRODUCT, 'sku'), 'EMB-001');
  assert.equal(
    buildSkuQrPayload(SAMPLE_PRODUCT, 'inventory'),
    'EMB-001|BDT:520|QTY:19|Uno R3 SMD'
  );
  assert.equal(
    buildSkuQrPayload(SAMPLE_PRODUCT, 'url'),
    'https://electromartbd.bd/product/arduino-uno-r3-smd-version'
  );
});

test('generateSkuQrMatrix produces valid ISO QR module matrix and SVG path runs', () => {
  const matrix = generateSkuQrMatrix('EMB-001');
  assert.ok(matrix.size >= 21, 'QR version 1+ must be at least 21x21 modules');
  assert.equal(matrix.quietZone, 3);
  assert.equal(matrix.payload, 'EMB-001');
  assert.ok(matrix.pathData.startsWith('M'), 'SVG path data must start with move command');
  assert.ok(matrix.pathData.length > 100, 'SVG path data must contain dark modules');
});

test('buildWarehouseLabelSvg renders self-contained label SVG and escapes XML characters', () => {
  const svg = buildWarehouseLabelSvg(
    {
      ...SAMPLE_PRODUCT,
      sku: 'EMB-042',
      title: '0.96" OLED <I2C> & Module',
    },
    'sku'
  );
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes('EMB-042'));
  assert.ok(svg.includes('0.96&quot; OLED &lt;I2C&gt; &amp; Module'));
  assert.ok(svg.includes('৳520'));
  assert.ok(svg.endsWith('</svg>'));
});
