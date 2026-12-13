import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildHttpsRedirectUrl,
  isHttpsRequest,
  resolveTlsServerConfig,
  shouldRedirectToHttps,
} from './httpsConfig.ts';

test('resolveTlsServerConfig returns null when no TLS env vars are set and loads PEM files when provided', () => {
  assert.equal(resolveTlsServerConfig({}), null);

  assert.throws(
    () => resolveTlsServerConfig({ TLS_CERT_PATH: '/tmp/only-cert.pem' }),
    /TLS_CERT_PATH et TLS_KEY_PATH/
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cnx-tls-'));
  try {
    const certFile = path.join(tmpDir, 'cert.pem');
    const keyFile = path.join(tmpDir, 'key.pem');
    const caFile = path.join(tmpDir, 'ca.pem');
    fs.writeFileSync(certFile, 'DUMMY-CERT');
    fs.writeFileSync(keyFile, 'DUMMY-KEY');
    fs.writeFileSync(caFile, 'DUMMY-CA');

    const loaded = resolveTlsServerConfig({
      TLS_CERT_PATH: certFile,
      TLS_KEY_PATH: keyFile,
      TLS_CA_PATH: caFile,
    });
    assert.ok(loaded);
    assert.equal(loaded.cert.toString('utf8'), 'DUMMY-CERT');
    assert.equal(loaded.key.toString('utf8'), 'DUMMY-KEY');
    assert.equal(loaded.ca?.toString('utf8'), 'DUMMY-CA');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('isHttpsRequest, shouldRedirectToHttps, and buildHttpsRedirectUrl behave safely behind proxies', () => {
  assert.equal(
    isHttpsRequest({ secure: false, headers: { 'x-forwarded-proto': 'https' } }),
    true
  );
  assert.equal(
    isHttpsRequest({ secure: true, headers: {} }),
    true
  );
  assert.equal(
    isHttpsRequest({ secure: false, headers: { 'x-forwarded-proto': 'http' } }),
    false
  );

  assert.equal(
    shouldRedirectToHttps(
      { secure: false, method: 'GET', headers: { 'x-forwarded-proto': 'http' } },
      'production'
    ),
    true
  );
  assert.equal(
    shouldRedirectToHttps(
      { secure: false, method: 'GET', headers: { 'x-forwarded-proto': 'http' } },
      'development'
    ),
    false
  );
  assert.equal(
    shouldRedirectToHttps({ secure: false, method: 'GET', headers: {} }, 'production'),
    false
  );

  assert.equal(
    buildHttpsRedirectUrl('example.run.app', '/?admin=1'),
    'https://example.run.app/?admin=1'
  );
  assert.equal(buildHttpsRedirectUrl('bad\r\nhost.com', '/'), null);
});
