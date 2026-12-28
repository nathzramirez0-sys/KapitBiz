// The numbers behind the year chart in Payments. Pure rules, tested in tests/year.test.mjs.

/** Twelve months of a year with the total and the number of payments. rows: { paid_on, amount_php }. */
export function byMonth(year, rows) {
  const months = Array.from({ length: 12 }, (_, i) => ({ month: `${year}-${String(i + 1).padStart(2, '0')}`, total: 0, count: 0 }));
  for (const r of rows) {
    const m = months.find((x) => x.month === String(r.paid_on).slice(0, 7));
    if (!m) continue;
    m.total = Math.round((m.total + Number(r.amount_php)) * 100) / 100;   // centavos stay exact
    m.count += 1;
  }
  return months;
}

/** The value at the top of the chart: a round number (with a round half) that is not below the highest bar. */
export function scaleTop(max) {
  if (!(max > 0)) return 100;
  const unit = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 6, 8, 10].find((n) => n * unit >= max) * unit;
}
