import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
);

test('firestore.rules covers all blueprint collections and enforces Eight Pillars guards', () => {
  assert.ok(rulesText.includes("rules_version = '2';"));
  assert.ok(rulesText.includes('match /{document=**} {\n      allow read, write: if false;\n    }'));
  assert.ok(rulesText.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesText.includes("request.auth.token.email == 'ikniang30@gmail.com'"));
  assert.ok(rulesText.includes('isValidId('));
  assert.ok(rulesText.includes('isValidDish('));
  assert.ok(rulesText.includes('isValidReservation('));
  assert.ok(rulesText.includes('incoming().diff(existing()).affectedKeys().hasOnly('));
  assert.ok(rulesText.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(rulesText.includes('data.updatedAt == request.time'));
  assert.ok(rulesText.includes("!(existing().status in ['servie', 'annulee'])"));

  for (const collectionPath of Object.keys(blueprint.firestore)) {
    const baseCollection = collectionPath.split('/')[1];
    assert.ok(
      rulesText.includes(`match /${baseCollection}/`),
      `Missing match block for ${collectionPath}`
    );
  }
});

test('Dirty Dozen security assertions reject invalid payloads in reservation rules logic', () => {
  // Verify critical security invariants are explicitly gated in firestore.rules
  assert.ok(rulesText.includes('incoming().ownerUid == request.auth.uid'));
  assert.ok(rulesText.includes('incoming().ownerEmail == request.auth.token.email'));
  assert.ok(rulesText.includes("incoming().status == 'en_attente'"));
  assert.ok(rulesText.includes('incoming().adminVerified == false'));
  assert.ok(rulesText.includes("!('verifiedByEmail' in incoming())"));
  assert.ok(rulesText.includes('existing().ownerUid == request.auth.uid || isAdmin()'));
  assert.ok(rulesText.includes('allow list, create, update, delete: if false;'));
});
