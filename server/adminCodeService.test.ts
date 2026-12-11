import test from 'node:test';
import assert from 'node:assert/strict';
import { AdminCodeService } from './adminCodeService.ts';

test('AdminCodeService supports unclaimed first-run setup, atomic lock, scrypt verification, and rate limiting', () => {
  const service = new AdminCodeService({
    sessionSecret: 'test-session-secret',
    getEnvCode: () => '',
  });

  assert.equal(service.getMode(), 'unclaimed');

  // Cannot verify before setup
  const premature = service.verifyCode('CNX-2026', 'ip-1', 1000);
  assert.equal(premature.ok, false);
  if (!premature.ok) assert.equal(premature.status, 409);

  // Rejects too-short code
  const tooShort = service.setupInitialCode('12', 1000);
  assert.equal(tooShort.ok, false);
  if (!tooShort.ok) assert.equal(tooShort.status, 400);

  // First-run setup succeeds and issues valid HMAC token
  const setup = service.setupInitialCode('CNX-ADMIN-99', 1000);
  assert.equal(setup.ok, true);
  assert.equal(service.getMode(), 'claimed');
  if (setup.ok) {
    assert.equal(service.verifyToken(setup.token, 2000), true);
    assert.equal(service.verifyToken(`${setup.token}tampered`, 2000), false);
    assert.equal(service.verifyToken(setup.token, setup.expiresAt + 1), false);
  }

  // Second setup is locked (409 Conflict)
  const secondSetup = service.setupInitialCode('OTHER-CODE', 2000);
  assert.equal(secondSetup.ok, false);
  if (!secondSetup.ok) assert.equal(secondSetup.status, 409);

  // Wrong code is rejected (401)
  const badVerify = service.verifyCode('WRONG-CODE', 'ip-2', 2000);
  assert.equal(badVerify.ok, false);
  if (!badVerify.ok) assert.equal(badVerify.status, 401);

  // Valid code succeeds
  const okVerify = service.verifyCode('CNX-ADMIN-99', 'ip-2', 2000);
  assert.equal(okVerify.ok, true);
  if (okVerify.ok) {
    assert.equal(service.verifyToken(okVerify.token, 3000), true);
  }

  // Brute-force rate limit triggers after 8 consecutive failed attempts
  for (let i = 0; i < 8; i++) {
    service.verifyCode('BAD', 'ip-brute', 5000 + i);
  }
  const locked = service.verifyCode('CNX-ADMIN-99', 'ip-brute', 6000);
  assert.equal(locked.ok, false);
  if (!locked.ok) assert.equal(locked.status, 429);
});

test('AdminCodeService prioritizes configured ADMIN_ACCESS_CODE environment secret over claimed hash', () => {
  let envValue = '';
  const service = new AdminCodeService({
    sessionSecret: 'test-session-secret',
    getEnvCode: () => envValue,
  });

  service.setupInitialCode('FALLBACK-CODE', 1000);
  assert.equal(service.getMode(), 'claimed');

  envValue = 'SECRET-ENV-2026';
  assert.equal(service.getMode(), 'env');

  const fallbackRejected = service.verifyCode('FALLBACK-CODE', 'ip-env', 2000);
  assert.equal(fallbackRejected.ok, false);

  const envAccepted = service.verifyCode('SECRET-ENV-2026', 'ip-env', 2000);
  assert.equal(envAccepted.ok, true);
});

test('AdminCodeService validates configured 123456 access code and rejects wrong codes', () => {
  const service = new AdminCodeService({
    sessionSecret: 'test-session-secret',
    getEnvCode: () => '123456',
  });

  assert.equal(service.getMode(), 'env');

  const wrong = service.verifyCode('654321', 'ip-admin', 1000);
  assert.equal(wrong.ok, false);
  if (!wrong.ok) assert.equal(wrong.status, 401);

  const valid = service.verifyCode('123456', 'ip-admin', 2000);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(service.verifyToken(valid.token, 2500), true);
  }
});

test('AdminCodeService enforces 20-second token expiration when tokenTtlMs is 20000', () => {
  const service = new AdminCodeService({
    sessionSecret: 'test-session-secret',
    getEnvCode: () => '123456',
    tokenTtlMs: 20_000,
  });

  const issuedAt = 10_000;
  const result = service.verifyCode('123456', 'ip-ttl', issuedAt);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.expiresAt, issuedAt + 20_000);
    assert.equal(service.verifyToken(result.token, issuedAt + 19_999), true);
    assert.equal(service.verifyToken(result.token, issuedAt + 20_000), false);
  }
});
