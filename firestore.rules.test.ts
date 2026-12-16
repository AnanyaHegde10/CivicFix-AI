import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

test('rules file uses v2 and includes default deny catch-all', () => {
  assert.ok(rulesText.includes("rules_version = '2';"));
  assert.ok(rulesText.includes('allow read, write: if false;'));
});

test('citizen role is locked and officer creation is admin-only', () => {
  assert.ok(rulesText.includes("data.role == 'citizen'"));
  assert.ok(rulesText.includes('incoming().role == existing().role'));
  assert.ok(rulesText.includes('match /officers/{userId}'));
  assert.ok(rulesText.includes('allow create: if isAdmin()'));
});

test('verified email and server timestamps are enforced', () => {
  assert.ok(rulesText.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesText.includes('incoming().createdAt == request.time'));
  assert.ok(rulesText.includes('incoming().updatedAt == request.time'));
});

test('private reporter subcollection blocks list and non-owner reads', () => {
  assert.ok(rulesText.includes('match /private/{docId}'));
  assert.ok(rulesText.includes('allow list: if false;'));
  assert.ok(rulesText.includes('isOfficerOrAdmin()'));
  assert.ok(rulesText.includes('getAfter('));
});

test('list queries require explicit limit and resolved status is locked', () => {
  assert.ok(rulesText.includes('request.query.limit <= 100'));
  assert.ok(rulesText.includes("existing().status != 'Resolved'"));
});
