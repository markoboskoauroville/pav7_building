import test from 'node:test';
import assert from 'node:assert/strict';
import { billFor } from '../public/hep.js';

// Expected values copied from the live HEP calculator (mojracun.hep.hr/elektra/kalkulator v3.0.3), 14.12.2026.
const cases = [
  { n: 'plavi 100',  a: { kwhT1: 100,  model: 'plavi' }, net: 18.64, vat: 2.42, total: 21.06 },
  { n: 'plavi 300',  a: { kwhT1: 300,  model: 'plavi' }, net: 50.02, vat: 6.50, total: 56.52 },
  { n: 'plavi 500',  a: { kwhT1: 500,  model: 'plavi' }, net: 81.40, vat: 10.58, total: 91.98 },
  { n: 'plavi 600',  a: { kwhT1: 600,  model: 'plavi' }, net: 97.08, vat: 12.62, total: 109.70 },
  { n: 'plavi 1000', a: { kwhT1: 1000, model: 'plavi' }, net: 159.85, vat: 20.78, total: 180.63 },
  { n: 'plavi 3600 / 12 mj', a: { kwhT1: 3600, months: 12, model: 'plavi' }, net: 600.38, vat: 78.05, total: 678.43 },
  { n: 'plavi samo mreza 300', a: { kwhT1: 300, model: 'plavi', networkOnly: true }, net: 17.67, vat: 2.30, total: 19.97 },
  { n: 'bijeli 200+100', a: { kwhT1: 200, kwhT2: 100, model: 'bijeli' }, net: 47.15, vat: 6.13, total: 53.28 },
  { n: 'bijeli 660+340', a: { kwhT1: 660, kwhT2: 340, model: 'bijeli' }, net: 149.66, vat: 19.46, total: 169.12 },
  { n: 'bijeli 500+500', a: { kwhT1: 500, kwhT2: 500, model: 'bijeli' }, net: 135.83, vat: 17.66, total: 153.49 },
  { n: 'bijeli 1000+0',  a: { kwhT1: 1000, kwhT2: 0, model: 'bijeli' }, net: 179.10, vat: 23.28, total: 202.38 },
  { n: 'bijeli 8000+7000 / 12 mj', a: { kwhT1: 8000, kwhT2: 7000, months: 12, model: 'bijeli' }, net: 2071.95, vat: 269.35, total: 2341.30 },
];
for (const c of cases) {
  test(c.n, () => {
    const r = billFor(c.a);
    assert.ok(Math.abs(r.net - c.net) <= 0.01, `net ${r.net} vs ${c.net}`);
    assert.ok(Math.abs(r.vat - c.vat) <= 0.01, `vat ${r.vat} vs ${c.vat}`);
    assert.ok(Math.abs(r.total - c.total) <= 0.01, `total ${r.total} vs ${c.total}`);
  });
}
test('line items for plavi 100', () => {
  const r = billFor({ kwhT1: 100 });
  assert.deepEqual(r.lines.map(l => l.amount), [9.13, 1.47, 3.76, 0.98, 1.98, 1.32]);
});
