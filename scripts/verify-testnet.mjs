#!/usr/bin/env node
// Read-only Stellar testnet check. No keys, no signing, no funds.
// Usage: node scripts/verify-testnet.mjs [G-address] [tx-hash]
const H = 'https://horizon-testnet.stellar.org';
const get = async (p) => { const r = await fetch(H + p); if (!r.ok) throw new Error(p + ' -> HTTP ' + r.status); return r.json(); };
const root = await get('/');
console.log('network_passphrase:', root.network_passphrase);
console.log('horizon_version:   ', root.horizon_version);
const ledgers = await get('/ledgers?order=desc&limit=1');
const l = ledgers._embedded.records[0];
console.log('latest_ledger:     ', l.sequence, 'closed_at', l.closed_at, 'tx_count', l.successful_transaction_count);
const fees = await get('/fee_stats');
console.log('base_fee_mode:     ', fees.fee_charged.mode, 'stroops');
const [addr, hash] = process.argv.slice(2);
if (addr) {
  const a = await get('/accounts/' + encodeURIComponent(addr));
  console.log('account', addr, 'balances', JSON.stringify(a.balances));
}
if (hash) {
  const tx = await get('/transactions/' + encodeURIComponent(hash));
  console.log('tx', tx.hash, 'successful', tx.successful, 'ledger', tx.ledger, 'memo', tx.memo || '(none)');
}
console.log('OK: Stellar testnet reachable and readable.');
