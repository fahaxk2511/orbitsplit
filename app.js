'use strict';
const H = 'https://horizon-testnet.stellar.org';
const COLORS = ['#ffd166', '#8ef0c1', '#8ecbff', '#ff9db1', '#c4a7ff', '#ffb86b'];
let people = [{ name: 'Ana', address: '' }, { name: 'Ben', address: '' }, { name: 'Cy', address: '' }];
let expenses = [
  { payer: 'Ana', amountXlm: '90', label: 'Dinner' },
  { payer: 'Ben', amountXlm: '30', label: 'Taxi' },
];
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function network() {
  try {
    const r = await fetch(H + '/ledgers?order=desc&limit=1'); const j = await r.json();
    const l = j._embedded.records[0];
    $('net').textContent = '● Stellar testnet live · ledger #' + l.sequence;
  } catch { $('net').textContent = '○ testnet unreachable (demo data still works offline)'; }
}
function render() {
  $('people').innerHTML = people.map((p, i) =>
    `<span class="chip"><span class="avatar" style="background:${COLORS[i % 6]}">${esc(p.name[0] || '?')}</span>${esc(p.name)}${p.address ? ' · ' + esc(p.address.slice(0, 6)) + '…' : ''}<button data-del-person="${i}" title="remove">✕</button></span>`).join('');
  $('epayer').innerHTML = people.map(p => `<option>${esc(p.name)}</option>`).join('');
  $('expenses').innerHTML = expenses.map((e, i) =>
    `<div class="exp"><span>${esc(e.label)} — paid by ${esc(e.payer)}</span><b>${esc(e.amountXlm)} XLM <button class="link" data-del-exp="${i}">✕</button></b></div>`).join('') || '<p class="hint">No expenses yet.</p>';
  let r;
  try { r = OrbitSplit.settle(people, expenses); } catch (e) { $('payments').innerHTML = '<p class="hint">' + esc(e.message) + '</p>'; return; }
  $('total').textContent = 'total ' + r.totalXlm + ' XLM';
  $('balances').innerHTML = r.balances.map(b =>
    `<div class="bal">${esc(b.name)}<br><b class="${b.netXlm.startsWith('-') ? 'neg' : 'pos'}">${b.netXlm.startsWith('-') ? '' : '+'}${esc(b.netXlm)} XLM</b></div>`).join('');
  $('payments').innerHTML = r.payments.length ? r.payments.map((p, i) => {
    const uri = OrbitSplit.isG(p.destination) ? OrbitSplit.paymentUri(p) : '';
    return `<div class="pay"><span><b>${esc(p.from)}</b> → <b>${esc(p.to)}</b></span><span class="amt">${esc(p.amountXlm)} XLM</span>
      ${uri ? `<a href="${esc(uri)}">Pay with wallet (SEP-7)</a>` : '<span class="hint">add ' + esc(p.to) + '’s G-address to enable wallet payment</span>'}
      <span class="mono">${esc(p.destination || '')} memo: ${esc(p.memo)}</span>
      <span class="row" style="margin:0"><input placeholder="paste tx hash to verify" id="hash${i}"><button data-verify="${i}">Verify on testnet</button></span>
      <span id="v${i}"></span></div>`;
  }).join('') : '<p class="hint">🎉 Everyone is even — nothing to settle.</p>';
  window._payments = r.payments;
}
document.addEventListener('click', async (e) => {
  const dp = e.target.dataset.delPerson, de = e.target.dataset.delExp, vf = e.target.dataset.verify;
  if (dp !== undefined) { people.splice(+dp, 1); render(); }
  if (de !== undefined) { expenses.splice(+de, 1); render(); }
  if (vf !== undefined) {
    const p = window._payments[+vf], hash = $('hash' + vf).value.trim(), out = $('v' + vf);
    if (!/^[0-9a-f]{64}$/i.test(hash)) { out.textContent = 'Enter a 64-char tx hash.'; return; }
    out.textContent = 'Checking Horizon…';
    try {
      const j = await (await fetch(`${H}/transactions/${hash}/operations`)).json();
      const v = OrbitSplit.verifyOperations(j, p);
      out.innerHTML = v.ok ? `<span class="verified">✓ Verified on testnet: ${esc(v.amount)} XLM → ${esc(v.to.slice(0, 8))}…</span>`
        : '✗ No matching payment in that transaction.';
    } catch { out.textContent = 'Could not reach Horizon testnet.'; }
  }
});
$('addPerson').onclick = () => {
  const name = $('pname').value.trim(), address = $('paddr').value.trim();
  if (!name) return; if (address && !OrbitSplit.isG(address)) { $('fundStatus').textContent = 'That is not a valid G-address.'; return; }
  people.push({ name, address }); $('pname').value = $('paddr').value = ''; render();
};
$('addExpense').onclick = () => {
  const amountXlm = $('eamount').value.trim(); if (!amountXlm) return;
  expenses.push({ payer: $('epayer').value, amountXlm, label: $('elabel').value.trim() || 'Expense' });
  $('elabel').value = $('eamount').value = ''; render();
};
$('fund').onclick = async () => {
  const addr = $('paddr').value.trim();
  if (!OrbitSplit.isG(addr)) { $('fundStatus').textContent = 'Paste a valid G-address first (create it in your own wallet).'; return; }
  $('fundStatus').textContent = 'Asking Friendbot…';
  try {
    const r = await fetch('https://friendbot.stellar.org/?addr=' + encodeURIComponent(addr));
    const j = await r.json();
    $('fundStatus').textContent = r.ok ? '✓ Funded with 10,000 test XLM. Tx: ' + (j.hash || '') : 'Friendbot: ' + (j.detail || 'already funded?');
  } catch { $('fundStatus').textContent = 'Friendbot unreachable.'; }
};
render(); network(); setInterval(network, 15000);
