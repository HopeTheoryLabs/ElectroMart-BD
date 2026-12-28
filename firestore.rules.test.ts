import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const draftPath = path.resolve(process.cwd(), 'DRAFT_firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

function loadRules(): string {
  const target = fs.existsSync(rulesPath) ? rulesPath : draftPath;
  return fs.readFileSync(target, 'utf8');
}

test('security rules enforce default-deny catch-all and rules_version 2', () => {
  const rules = loadRules();
  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('security rules cover every collection in firebase-blueprint.json', () => {
  const rules = loadRules();
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
    firestore: Record<string, unknown>;
  };
  for (const collectionPath of Object.keys(blueprint.firestore)) {
    const cleanPath = collectionPath.replace(/^\//, '');
    assert.ok(
      rules.includes(`match /${cleanPath}`),
      `Missing match block for blueprint path: ${collectionPath}`
    );
  }
});

test('Dirty Dozen protections: PII isolation, email verification, strict keys, terminal state lock, and list scoping', () => {
  const rules = loadRules();
  // Email verification check for writes & bootstrapped admin
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  // No blanket reads
  assert.doesNotMatch(rules, /allow read:\s*if isSignedIn\(\);/);
  assert.doesNotMatch(rules, /allow list:\s*if isSignedIn\(\);/);
  // Strict hasOnly + affectedKeys
  assert.match(rules, /hasOnly\(\[/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\[/);
  // Terminal state lock on orders
  assert.match(rules, /existing\(\)\.status == 'pending'/);
  assert.match(rules, /incoming\(\)\.status == 'cancelled'/);
  // Server timestamp enforcement
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  // Path ID validation
  assert.match(rules, /isValidId\(orderId\)/);
  assert.match(rules, /isValidId\(userId\)/);
  assert.match(rules, /isValidId\(bomId\)/);
  assert.match(rules, /isValidId\(sku\)/);
  // Fulfillment packed stage & inventory stock validation
  assert.match(rules, /'packed'/);
  assert.match(rules, /isValidInventoryStock\(incoming\(\), sku\)/);
});
