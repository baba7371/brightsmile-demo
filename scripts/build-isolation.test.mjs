import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { resolveSiteConfig } from './build.mjs';

describe('build.mjs client mode isolation', () => {
  it('ignores site.*.config.local.json and contact env overrides in client mode', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'client-iso-'));
    try {
      fs.mkdirSync(path.join(tmp, 'clients'), { recursive: true });
      const clientPhone = '+91' + '0'.repeat(10);
      const localPhone = '+91' + '1'.repeat(10);
      const envPhone = '+91' + '2'.repeat(10);
      fs.writeFileSync(
        path.join(tmp, 'site.dental.config.local.json'),
        JSON.stringify({
          SITE_URL: 'https://wrong-local.example',
          clinic: { phone: localPhone, whatsapp: '1'.repeat(12), email: 'leak@wrong.example' },
          agency: { name: 'Wrong Agency' },
        })
      );
      fs.writeFileSync(
        path.join(tmp, 'clients', 'real-clinic.json'),
        JSON.stringify({
          SITE_URL: 'https://real-clinic.invalid',
          DEMO_MODE: true,
          SHOW_DEMO_RIBBON: true,
          clinic: { name: 'Real Dental', phone: clientPhone, whatsapp: '910000000000', email: 'owner@real.example' },
          privacy: { grievanceContact: 'owner@real.example' },
          agency: { name: 'Client Agency', email: 'agency@real.example' },
        })
      );

      const resolved = resolveSiteConfig({
        root: tmp,
        mode: 'client',
        templateArg: 'dental',
        slug: 'real-clinic',
        env: {
          SITE_URL: 'https://env-override.example',
          URL: 'https://netlify-env.example',
          PHONE_E164: envPhone,
          PHONE_DISPLAY: '+91 22222 22222',
          WHATSAPP_NUMBER: '2'.repeat(12),
          DEMO_EMAIL: 'override@env.example',
          GRIEVANCE_EMAIL: 'grv@env.example',
          AGENCY_NAME: 'Env Agency',
          AGENCY_EMAIL: 'env@agency.example',
        },
      });

      assert.equal(resolved.DEMO_MODE, false);
      assert.equal(resolved.SHOW_DEMO_RIBBON, false);
      assert.equal(resolved.SITE_URL, 'https://real-clinic.invalid');
      assert.equal(resolved.clinic.phone, clientPhone);
      assert.equal(resolved.clinic.whatsapp, '910000000000');
      assert.equal(resolved.clinic.email, 'owner@real.example');
      assert.equal(resolved.privacy.grievanceContact, 'owner@real.example');
      assert.equal(resolved.agency.name, 'Client Agency');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('throws when client mode has no slug', () => {
    assert.throws(() => resolveSiteConfig({ mode: 'client', slug: '' }), /requires a client slug/i);
  });
});
