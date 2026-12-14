// HEP Elektra household (kucanstvo) bill, reproduces https://mojracun.hep.hr/elektra/kalkulator (v3.0.3)
// Prices read 14.12.2026 from the calculator's own endpoint https://mojracun.hep.hr/elektra/v1/api/obracun/cjenik
// Network charges cross-checked with HEP ODS tariff PDF valid from 1.1.2026 (kucanstvo_NTS_01012026.pdf).
// Rounding exactly as the calculator's bundled JS: every amount rounded to 2 decimals, net = sum of rounded amounts,
// VAT = 13% of net (unrounded), total = net + VAT, displayed to the cent.

export const TARIFFS = {
  source: 'https://mojracun.hep.hr/elektra/v1/api/obracun/cjenik',
  sourcePages: [
    'https://mojracun.hep.hr/elektra/kalkulator',
    'https://www.hep.hr/elektra/kucanstvo/tarifne-stavke-cijene/1547',
    'https://www.hep.hr/ods/UserDocsImages/dokumenti/NTS01012026/kucanstvo_NTS_01012026.pdf',
  ],
  // Energy table: HEP page says "u primjeni od 01.11.2025"; network (prijenos, distribucija, mjerna usluga): 1.1.2026.
  // The endpoint itself carries no date; read on 14.12.2026.
  validFrom: { energy: '2025-11-01', network: '2026-01-01', readOn: '2026-12-14' },
  currency: 'EUR',
  vat: 0.13,
  oie: 0.013239,      // EUR/kWh, NN 31/2023, NN 24/2024
  opskrba: 0.982,     // EUR/month supply fee
  models: {
    plavi:  { // single tariff
      proizvodnja:  { vt: 0.091324, nt: 0, snaga: 0 },
      prijenos:     { vt: 0.014716, nt: 0, snaga: 0 },
      distribucija: { vt: 0.037608, nt: 0, snaga: 0 },
      mjernaUsluga: 1.983 },
    bijeli: { // two tariff: VT 7-21h winter / 8-22h summer, NT the rest
      proizvodnja:  { vt: 0.097189, nt: 0.047688, snaga: 0 },
      prijenos:     { vt: 0.021256, nt: 0.008175, snaga: 0 },
      distribucija: { vt: 0.044446, nt: 0.020514, snaga: 0 },
      mjernaUsluga: 1.983 },
    crveni: { // two tariff + billed peak power (EUR/kW/month) -- NOT run through the calculator, from code + PDF
      proizvodnja:  { vt: 0.097189, nt: 0.047688, snaga: 0 },
      prijenos:     { vt: 0.008175, nt: 0.003269, snaga: 2.371 },
      distribucija: { vt: 0.029061, nt: 0.013676, snaga: 4.188 },
      mjernaUsluga: 7.06 },
  },
  // NOT modelled by the calculator: Uredba NN 101/2026, 1.10.2026-31.3.2027, energy above 3000 kWh per 6 months
  // is billed at tariff items +35%. See HEP_FORMULA.md.
  surchargeNotInCalculator: { thresholdKwh: 3000, periodMonths: 6, factor: 1.35, from: '2026-10-01', to: '2027-03-31' },
};

export const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

/**
 * billFor({kwhT1, kwhT2, months, model, networkOnly, kw})
 * model 'plavi': single tariff, use kwhT1 (kWh total). 'bijeli'/'crveni': kwhT1 = VT (high), kwhT2 = NT (low).
 * 'bijeli' is NOT single tariff; if the meter bills one tariff use 'plavi'.
 * networkOnly = calculator's "samo koristenje mreze" switch (no energy, no opskrba, no OIE).
 * kw = billed peak power for 'crveni' (per month price x kw; calculator multiplies kw x price, not x months).
 */
export function billFor({ kwhT1, kwhT2 = 0, months = 1, model = 'plavi', networkOnly = false, kw = 0 } = {}) {
  const t = TARIFFS.models[model];
  if (!t) throw new Error('unknown model ' + model);
  const vt = Number(kwhT1) || 0;
  const nt = model === 'plavi' ? 0 : Number(kwhT2) || 0;
  const qty = vt + nt;
  const lines = [];
  const group = (name, p) => {
    if (name === 'energija' && networkOnly) p = { vt: 0, nt: 0, snaga: 0 };
    let sum = 0;
    const a = round2(vt * p.vt); sum += a;
    lines.push({ name: name + (model === 'plavi' ? '' : ' VT'), qty: vt, unit: 'kWh', price: p.vt, amount: a });
    if (model !== 'plavi') {
      const b = round2(nt * p.nt); sum += b;
      lines.push({ name: name + ' NT', qty: nt, unit: 'kWh', price: p.nt, amount: b });
    }
    if (model === 'crveni' && p.snaga) {
      const c = round2(kw * p.snaga); sum += c;
      lines.push({ name: name + ' snaga', qty: kw, unit: 'kW', price: p.snaga, amount: c });
    }
    return sum;
  };
  group('energija', t.proizvodnja);
  group('prijenos', t.prijenos);
  group('distribucija', t.distribucija);
  lines.push({ name: 'opskrba', qty: months, unit: 'mj', price: networkOnly ? 0 : TARIFFS.opskrba, amount: round2(months * (networkOnly ? 0 : TARIFFS.opskrba)) });
  lines.push({ name: 'mjerno mjesto', qty: months, unit: 'mj', price: t.mjernaUsluga, amount: round2(months * t.mjernaUsluga) });
  const oie = networkOnly ? 0 : TARIFFS.oie;
  lines.push({ name: 'OIE', qty, unit: 'kWh', price: oie, amount: round2(qty * oie) });
  const netRaw = lines.reduce((s, l) => s + l.amount, 0);
  const net = round2(netRaw);
  const vatRaw = TARIFFS.vat * netRaw;
  return { lines, net, vat: round2(vatRaw), total: round2(netRaw + vatRaw) };
}
