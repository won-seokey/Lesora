import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkLicenses, type LockPackage } from '../scripts/license-policy.ts';

const violations = (path: string, entry: LockPackage) =>
  checkLicenses({ [`node_modules/${path}`]: { version: '1.0.0', ...entry } }).violations.length;

test('license policy accepts permissive licenses and ignores workspaces', () => {
  assert.equal(violations('a', { license: 'MIT' }), 0);
  assert.equal(violations('a', { license: '(Apache-2.0 AND BSD-3-Clause)' }), 0);
  assert.equal(checkLicenses({ '': {}, 'apps/web': {}, 'node_modules/@lesora/web': { link: true } }).checked, 0);
});

test('license policy rejects missing, unreviewed and compound licenses', () => {
  assert.equal(violations('a', {}), 1);
  assert.equal(violations('a', { license: 'AGPL-3.0-only' }), 1);
  assert.equal(violations('a', { license: 'MIT AND GPL-3.0-only' }), 1);
  assert.equal(violations('a', { license: 'MIT OR GPL-3.0-only' }), 1);
});

test('license exceptions are limited to the reviewed package, license and scope', () => {
  assert.equal(violations('a/node_modules/caniuse-lite', { license: 'CC-BY-4.0' }), 0);
  assert.equal(violations('caniuse-lite', { license: 'GPL-3.0-only' }), 1);
  assert.equal(violations('other', { license: 'CC-BY-4.0' }), 1);
  assert.equal(violations('lightningcss', { license: 'MPL-2.0', dev: true }), 0);
  assert.equal(violations('lightningcss', { license: 'MPL-2.0' }), 1);
});
