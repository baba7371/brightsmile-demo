#!/usr/bin/env node
/**
 * End-to-end client onboarding script.
 * Reads a filled onboarding CSV row, writes clients/<slug>.json,
 * runs the client build (with compliance + freshness + required-elements checks),
 * runs check-private, and prints a go-live checklist.
 *
 * Usage:
 *   node scripts/new-client.mjs --csv=path/to/clinic.csv [--slug=<slug>] [--allow-stale]
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv, rowToDoctorConfig } from './onboarding-to-config.mjs';

const args = process.argv.slice(2);
const getArg = (prefix) => {
  const hit = args.find((a) => a.startsWith(`${prefix}=`));
  return hit ? hit.slice(prefix.length + 1) : '';
};

const csvPath = getArg('--csv');
const slugArg = getArg('--slug');
const allowStale = args.includes('--allow-stale');

if (!csvPath || !fs.existsSync(csvPath)) {
  console.error('Usage: node scripts/new-client.mjs --csv=<path.csv> [--slug=<slug>] [--allow-stale]');
  process.exit(1);
}

const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
if (!rows.length) {
  console.error('[new-client] ERROR: CSV has no data rows.');
  process.exit(1);
}

const row = slugArg ? rows.find((r) => String(r.slug || '').trim() === slugArg) : rows[0];
if (!row) {
  console.error(`[new-client] ERROR: No CSV row found for slug="${slugArg}".`);
  process.exit(1);
}

const { slug, config } = rowToDoctorConfig(row);
const clientsDir = path.join(process.cwd(), 'clients');
fs.mkdirSync(clientsDir, { recursive: true });
const outPath = path.join(clientsDir, `${slug}.json`);
fs.writeFileSync(outPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
console.log(`[new-client] 1/3 Wrote ${outPath}`);

const buildArgs = ['scripts/build.mjs', '--mode=client', `--slug=${slug}`];
if (allowStale) buildArgs.push('--allow-stale');
execFileSync(process.execPath, buildArgs, { stdio: 'inherit' });
console.log(`[new-client] 2/3 Client build + compliance checks PASSED for "${slug}"`);

execFileSync(process.execPath, ['scripts/check-private.mjs'], { stdio: 'inherit' });
console.log('[new-client] 3/3 Private-data scan PASSED');

console.log(`
=== GO-LIVE CHECKLIST FOR "${slug}" ===
[ ] 1. Verify signed docs/CLIENT-APPROVAL.md matches approval.version (${config.approval.version}) and date (${config.approval.approvedOn}).
[ ] 2. Confirm doctor registration council/number on the official register.
[ ] 3. Create a dedicated Netlify site for this client (never share one site across clients).
[ ] 4. Set Netlify Environment Variables:
       EMAIL_PROVIDER, EMAIL_API_KEY, EMAIL_FROM, EMAIL_TO (default alert)
       Optional: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, SHEET_WEBHOOK_URL, SHEET_SECRET, AGENCY_ALERT_CHAT_ID
[ ] 5. Deploy: netlify deploy --prod --dir=dist --functions=netlify/functions
[ ] 6. Enable Netlify Form detection (Forms -> Enable form detection -> redeploy).
[ ] 7. Connect the client's own domain (client owns registrar account).
[ ] 8. Submit one real test enquiry, verify email alert arrives without medical notes, and delete the test row.
[ ] 9. Print and hand over clinic-card.html (A5 QR card) after scanning the QR code on a phone.
`);
