import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../lib/split.js');

const G = 'G' + 'A'.repeat(55);
test('stroop round-trip, no float drift', () => {
  assert.equal(S.fromStroops(S.toStroops('0.0000001')), '0.0000001');
  assert.equal(S.fromStroops(S.toStroops('123.4567890')), '123.456789');
  assert.throws(() => S.toStroops('1.00000001'));
});
test('three-way dinner settles in <=2 payments, sums to zero', () => {
  const people = [{ name: 'Ana', address: G }, { name: 'Ben' }, { name: 'Cy' }];
  const r = S.settle(people, [
    { payer: 'Ana', amountXlm: '90', label: 'Dinner' },
    { payer: 'Ben', amountXlm: '30', label: 'Taxi' },
  ]);
  assert.equal(r.totalXlm, '120');
  // each owes 40; Ana +50, Ben -10, Cy -40
  assert.deepEqual(r.payments.map(p => [p.from, p.to, p.amountXlm]),
    [['Cy', 'Ana', '40'], ['Ben', 'Ana', '10']]);
});
test('uneven split leaves no lost stroops', () => {
  const people = [{ name: 'A' }, { name: 'B' }, { name: 'C' }];
  const r = S.settle(people, [{ payer: 'A', amountXlm: '10' }]);
  const paid = r.payments.reduce((s, p) => s + S.toStroops(p.amountXlm), 0n);
  assert.equal(S.fromStroops(paid), '6.6666666'); // B,C shares; A keeps own share
});
test('subset sharing + SEP-7 URI + G validation', () => {
  const r = S.settle([{ name: 'A', address: G }, { name: 'B' }, { name: 'C' }],
    [{ payer: 'A', amountXlm: '20', sharedBy: ['A', 'B'] }]);
  assert.equal(r.payments.length, 1);
  assert.match(S.paymentUri(r.payments[0]), /^web\+stellar:pay\?destination=G/);
  assert.equal(S.isG('not-an-address'), false);
  assert.throws(() => S.paymentUri({ destination: 'x', amountXlm: '1', memo: 'm' }));
});
test('verifyOperations matches exact destination+amount only', () => {
  const ops = { _embedded: { records: [{ type: 'payment', asset_type: 'native', from: G, to: G, amount: '40.0000000' }] } };
  assert.equal(S.verifyOperations(ops, { destination: G, amountXlm: '40' }).ok, true);
  assert.equal(S.verifyOperations(ops, { destination: G, amountXlm: '41' }).ok, false);
});
