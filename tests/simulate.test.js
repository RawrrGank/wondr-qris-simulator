import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildNotifications } from '../src/scenarios.js';
import { getPaid, recordPaid } from '../src/store.js';

test('success dinamis: partnerRef terisi, status 00, amount "x.00"', () => {
  const [b] = buildNotifications({ type: 'dynamic', partnerReferenceNo: 'PR1', amount: 10000 });
  assert.equal(b.originalPartnerReferenceNo, 'PR1');
  assert.equal(b.latestTransactionStatus, '00');
  assert.equal(b.amount.value, '10000.00');
  assert.equal(b.amount.currency, 'IDR');
});

test('success statis: partnerRef kosong, nmid di additionalInfo', () => {
  const [b] = buildNotifications({ type: 'static', nmid: 'ID100', amount: 5000 });
  assert.equal(b.originalPartnerReferenceNo, '');
  assert.equal(b.additionalInfo.nmid, 'ID100');
});

test('mismatch: nominal callback beda dari tagihan (QR-13)', () => {
  const [b] = buildNotifications({ type: 'dynamic', partnerReferenceNo: 'PR1', amount: 10000, scenario: 'mismatch' });
  assert.notEqual(b.amount.value, '10000.00');
});

test('failed: status non-00 (QR-15)', () => {
  const [b] = buildNotifications({ type: 'dynamic', partnerReferenceNo: 'PR1', amount: 10000, scenario: 'failed' });
  assert.notEqual(b.latestTransactionStatus, '00');
});

test('double: dua body dengan referenceNo berbeda (BC-16)', () => {
  const bodies = buildNotifications({ type: 'dynamic', partnerReferenceNo: 'PR1', amount: 10000, scenario: 'double' });
  assert.equal(bodies.length, 2);
  assert.notEqual(bodies[0].originalReferenceNo, bodies[1].originalReferenceNo);
});

test('store inquiry mempertahankan paidTime yang dikontrol pemanggil', () => {
  const paidTime = '2026-12-08T12:00:00.000Z';
  recordPaid('PR-PAID-TIME', { amount: 10000, referenceNo: 'SIM-PAID-TIME', paidTime, status: '00' });
  assert.equal(getPaid('PR-PAID-TIME').paidTime, paidTime);
});

test('store inquiry memberi paidTime saat tidak diberikan', () => {
  const before = Date.now();
  recordPaid('PR-PAID-TIME-DEFAULT', { amount: 10000, referenceNo: 'SIM-PAID-TIME-DEFAULT', status: '00' });
  const paidTime = Date.parse(getPaid('PR-PAID-TIME-DEFAULT').paidTime);
  assert.ok(paidTime >= before && paidTime <= Date.now());
});
