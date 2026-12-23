// OrbitSplit core: pure, dependency-free, runs in browser and Node.
// Money is handled in integer stroops (1 XLM = 10^7 stroops) to avoid float drift.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OrbitSplit = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const STROOPS = 10000000n;

  function toStroops(xlm) {
    const s = String(xlm).trim();
    if (!/^\d+(\.\d{1,7})?$/.test(s)) throw new Error('amount must be a positive XLM value with <=7 decimals: ' + xlm);
    const [whole, frac = ''] = s.split('.');
    return BigInt(whole) * STROOPS + BigInt((frac + '0000000').slice(0, 7));
  }
  function fromStroops(v) {
    const neg = v < 0n; const a = neg ? -v : v;
    const whole = a / STROOPS; const frac = String(a % STROOPS).padStart(7, '0').replace(/0+$/, '');
    return (neg ? '-' : '') + whole.toString() + (frac ? '.' + frac : '');
  }
  const isG = (a) => typeof a === 'string' && /^G[A-Z2-7]{55}$/.test(a.trim());

  // expenses: [{payer, amountXlm, label, sharedBy:[names]}]; people: [{name, address?}]
  function settle(people, expenses) {
    if (!people.length) throw new Error('add at least one person');
    const names = new Set(people.map(p => p.name));
    const bal = new Map(people.map(p => [p.name, 0n])); // + = should receive
    let total = 0n;
    for (const e of expenses) {
      if (!names.has(e.payer)) throw new Error('unknown payer: ' + e.payer);
      const sharers = (e.sharedBy && e.sharedBy.length ? e.sharedBy : people.map(p => p.name));
      sharers.forEach(n => { if (!names.has(n)) throw new Error('unknown sharer: ' + n); });
      const amt = toStroops(e.amountXlm); total += amt;
      bal.set(e.payer, bal.get(e.payer) + amt);
      const share = amt / BigInt(sharers.length);
      let remainder = amt - share * BigInt(sharers.length); // give leftover stroops to first sharers, deterministically
      sharers.forEach(n => {
        let s = share; if (remainder > 0n) { s += 1n; remainder -= 1n; }
        bal.set(n, bal.get(n) - s);
      });
    }
    // Greedy minimum-transfer matching: largest debtor pays largest creditor.
    const debtors = [...bal].filter(([, v]) => v < 0n).map(([name, v]) => ({ name, amt: -v })).sort((a, b) => (b.amt > a.amt ? 1 : -1));
    const creditors = [...bal].filter(([, v]) => v > 0n).map(([name, v]) => ({ name, amt: v })).sort((a, b) => (b.amt > a.amt ? 1 : -1));
    const addr = Object.fromEntries(people.map(p => [p.name, (p.address || '').trim()]));
    const payments = []; let i = 0, j = 0;
    while (i < debtors.length && j < creditors.length) {
      const pay = debtors[i].amt < creditors[j].amt ? debtors[i].amt : creditors[j].amt;
      if (pay > 0n) payments.push({
        from: debtors[i].name, to: creditors[j].name,
        amountXlm: fromStroops(pay), amountStroops: pay.toString(),
        destination: addr[creditors[j].name] || '',
        memo: ('OrbitSplit ' + debtors[i].name + '->' + creditors[j].name).slice(0, 28),
      });
      debtors[i].amt -= pay; creditors[j].amt -= pay;
      if (debtors[i].amt === 0n) i++; if (creditors[j].amt === 0n) j++;
    }
    return {
      totalXlm: fromStroops(total),
      balances: [...bal].map(([name, v]) => ({ name, netXlm: fromStroops(v) })),
      payments,
    };
  }

  // SEP-7 payment URI: a Stellar wallet (e.g. Freighter/Varial) opens and signs it.
  // The app itself never sees a secret key.
  function paymentUri(p) {
    if (!isG(p.destination)) throw new Error('destination must be a Stellar G-address');
    const q = new URLSearchParams({ destination: p.destination, amount: p.amountXlm, memo: p.memo, memo_type: 'MEMO_TEXT' });
    return 'web+stellar:pay?' + q.toString();
  }

  // Check a Horizon operations payload really contains the expected payment.
  function verifyOperations(ops, expected) {
    const list = (ops && ops._embedded && ops._embedded.records) || ops || [];
    const hit = list.find(o => o.type === 'payment' && o.asset_type === 'native'
      && o.to === expected.destination
      && toStroops(o.amount) === toStroops(expected.amountXlm));
    return hit ? { ok: true, from: hit.from, to: hit.to, amount: hit.amount } : { ok: false };
  }

  return { toStroops, fromStroops, isG, settle, paymentUri, verifyOperations };
});
