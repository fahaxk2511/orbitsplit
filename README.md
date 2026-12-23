# OrbitSplit ◉

**Split a group bill, settle it in XLM on Stellar — without ever handing your secret key to an app.**

Built for **Stellar Hacks: Full Orbit** (DoraHacks). Testnet demo; no real money.

## Who it's for
Roommates, trip groups, and small teams who already share expenses and want settlement that is
fast, cheap, and *provable* — instead of "trust me, I paid you back."

## What it does
1. **People** — add names and (optionally) Stellar G-addresses. No testnet account? One click
   funds a G-address with 10,000 test XLM via Friendbot.
2. **Expenses** — who paid, how much (XLM, up to 7 decimals), shared by whom.
3. **Settle up** — a greedy minimum-transfer plan (fewest payments), computed in integer
   stroops so no fraction of a lumen is lost to float rounding. Each payment becomes a
   **SEP-7 `web+stellar:pay`** link that the payer's own wallet (e.g. Freighter/Varial) signs.
4. **Verify** — paste the transaction hash; OrbitSplit queries Horizon testnet and confirms the
   exact amount reached the exact destination. A green ✓ means it really happened on-chain.

The header shows the live Stellar testnet ledger, refreshed every 15s.

## How to run
No dependencies, no build step, no environment variables, no secrets.

```bash
npm start          # serves http://localhost:8000  (python3 -m http.server 8000)
npm test           # unit tests for the settlement engine
npm run verify     # read-only check that Stellar testnet is reachable
# optional: node scripts/verify-testnet.mjs <G-address> <tx-hash>
```

Or simply open `index.html` in a browser (live ledger/Friendbot/verify need internet).

## Try the full loop on testnet (free)
1. Create a keypair in your own Stellar wallet set to **testnet** (keep the secret to yourself).
2. In OrbitSplit, paste the G-address and click *fund it free via Friendbot*.
3. Add that person as a payee, add an expense someone else "paid", and pay the settlement
   link from a second funded testnet account in your wallet.
4. Paste the resulting tx hash into OrbitSplit → ✓ Verified on testnet.

## On-chain evidence
- Network: Stellar **testnet** (`Test SDF Network ; September 2015`), Horizon
  `https://horizon-testnet.stellar.org`.
- Demo account / transaction hashes: _to be added after the submitter's own testnet payment_
  (the app never holds keys, so this step is done by the account owner in their wallet).
- No smart contract is required by the hackathon rules — "contract IDs **or** transaction
  hashes"; OrbitSplit uses native XLM payments + SEP-7 + Horizon verification.

## Design choices / honesty box
- **No secret-key input anywhere** — signing stays in the user's wallet via SEP-7. This is a
  feature, not a gap.
- Amounts are XLM-denominated; fiat conversion and mainnet are future work, not mocked here.
- Settlement is greedy minimum-transfer (optimal for the common small-group case; exact
  minimum is NP-hard in general and unnecessary at this scale).
- Everything above runs today; nothing in the UI is a placeholder.

## Layout
```
index.html  styles.css  app.js     UI (vanilla JS)
lib/split.js                       settlement engine (browser + Node, zero deps)
test/split.test.mjs                node --test suite
scripts/verify-testnet.mjs         read-only Horizon testnet check
```

MIT licensed.
