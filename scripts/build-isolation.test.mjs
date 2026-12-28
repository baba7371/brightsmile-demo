import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { resolveSiteConfig } from './build.mjs';
import { buildOgCoverSvg, generateOgCover } from './build-doctor.mjs';
import sharp from 'sharp';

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

describe('per-client og-cover generator', () => {
  it('renders only the clinic name (no slogan) into a 1200x630 JPEG', async () => {
    const svg = buildOgCoverSvg('Station Road Dental Clinic', '#14453D');
    assert.ok(svg.includes('Station Road Dental Clinic'));
    const textNodes = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
    assert.deepEqual(textNodes, ['Station Road Dental Clinic']);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'og-cover-'));
    try {
      const outPath = path.join(tmp, 'og-cover.jpg');
      await generateOgCover('Station Road Dental Clinic', outPath, '#14453D');
      const meta = await sharp(outPath).metadata();
      assert.equal(meta.format, 'jpeg');
      assert.equal(meta.width, 1200);
      assert.equal(meta.height, 630);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('dental schedule holidays & closed-day handling', () => {
  it('stores ISO holiday dates and unambiguous Sunday closed day in site.dental.config.json', () => {
    const cfg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'site.dental.config.json'), 'utf8'));
    assert.ok(Array.isArray(cfg.holidays) && cfg.holidays.length >= 1);
    for (const h of cfg.holidays) {
      assert.match(h.date, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(h.name && h.nameHi);
    }
    assert.deepEqual(cfg.closedDays, ['Sunday']);
    assert.deepEqual(cfg.closedDaysHi, ['रविवार']);
  });

  it('uses root-absolute paths on 404 and keeps placeholder WA links on #request-appointment', () => {
    const html404 = fs.readFileSync(path.resolve(process.cwd(), 'dist', '404.html'), 'utf8');
    assert.ok(html404.includes('href="/css/'));
    assert.ok(html404.includes('href="/"'));
    assert.ok(!html404.includes('href="index.html'));
    const js = fs.readFileSync(path.resolve(process.cwd(), 'js', 'doctor.js'), 'utf8');
    assert.ok(js.includes("if (CONFIG.waIsPlaceholder) return '#request-appointment'"));
  });
});
