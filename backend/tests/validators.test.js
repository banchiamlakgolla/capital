import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../src/utils/password.js';
import { isSafeExternalUrl, isSafeMediaUrl, isUuid, slugify } from '../src/utils/validators.js';

test('slugify creates clean URL-safe slugs', () => {
  assert.equal(slugify('Free Airdrops & Crypto Tips!'), 'free-airdrops-crypto-tips');
  assert.equal(slugify('  Hello   World  '), 'hello-world');
});

test('isSafeExternalUrl accepts http/https and rejects dangerous schemes', () => {
  assert.equal(isSafeExternalUrl('https://play.google.com/store/apps/details?id=org.telegram.messenger'), true);
  assert.equal(isSafeExternalUrl('http://example.org/path'), true);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('sms:8186?body=OK'), false);
  assert.equal(isSafeExternalUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeExternalUrl('file:///etc/passwd'), false);
  assert.equal(isSafeExternalUrl(''), false);
});

test('isSafeMediaUrl allows /uploads paths without traversal', () => {
  assert.equal(isSafeMediaUrl('/uploads/1234-abc.webp'), true);
  assert.equal(isSafeMediaUrl('/uploads/../secret.env'), false);
  assert.equal(isSafeMediaUrl('https://cdn.example.com/a.png'), true);
  assert.equal(isSafeMediaUrl('javascript:void(0)'), false);
});

test('isUuid validates RFC 4122 UUIDs', () => {
  assert.equal(isUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isUuid('not-a-uuid'), false);
});

test('scrypt password hashing verifies correct password and rejects wrong one', async () => {
  const hash = await hashPassword('StrongPass123!');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(await verifyPassword('StrongPass123!', hash), true);
  assert.equal(await verifyPassword('WrongPass', hash), false);
});
