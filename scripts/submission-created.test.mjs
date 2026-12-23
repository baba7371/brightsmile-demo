import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { handler, normaliseIndianPhone } from '../netlify/functions/submission-created.mjs';

const origEnv = { ...process.env };
const origFetch = globalThis.fetch;

beforeEach(() => {
  process.env = { ...origEnv };
  delete process.env.DRY_RUN;
  delete process.env.EMAIL_PROVIDER;
  delete process.env.EMAIL_API_KEY;
  delete process.env.EMAIL_FROM;
  delete process.env.EMAIL_TO;
  delete process.env.EMAIL_WEBHOOK_URL;
  delete process.env.SHEET_WEBHOOK_URL;
  delete process.env.SHEET_SECRET;
  delete process.env.TELEGRAM_BOT_TOKEN;
  delete process.env.TELEGRAM_CHAT_ID;
  delete process.env.AGENCY_ALERT_CHAT_ID;
  delete process.env.AGENCY_ALERT_EMAIL;
});

afterEach(() => {
  process.env = { ...origEnv };
  globalThis.fetch = origFetch;
});

const SYNTH_PHONE = '9' + '0'.repeat(8) + '1';

describe('normaliseIndianPhone', () => {
  it('normalises valid Indian formats to +91 E.164 and rejects invalid numbers', () => {
    assert.equal(normaliseIndianPhone(SYNTH_PHONE), `+91${SYNTH_PHONE}`);
    assert.equal(normaliseIndianPhone(`0${SYNTH_PHONE}`), `+91${SYNTH_PHONE}`);
    assert.equal(normaliseIndianPhone(`91${SYNTH_PHONE}`), `+91${SYNTH_PHONE}`);
    assert.equal(normaliseIndianPhone(`+91 ${SYNTH_PHONE.slice(0, 5)} ${SYNTH_PHONE.slice(5)}`), `+91${SYNTH_PHONE}`);
    assert.equal(normaliseIndianPhone('0000000000'), '');
    assert.equal(normaliseIndianPhone('1111111111'), '');
    assert.equal(normaliseIndianPhone('12345'), '');
  });
});

describe('submission-created handler', () => {
  it('rejects honeypot hits silently', async () => {
    const res = await handler({
      body: JSON.stringify({ payload: { data: { 'bot-field': 'spam', name: 'Bot', phone: SYNTH_PHONE } } }),
    });
    assert.equal(res.statusCode, 200);
    assert.equal(JSON.parse(res.body).skipped, 'honeypot');
  });

  it('rejects submissions completed in under 2 seconds', async () => {
    const res = await handler({
      body: JSON.stringify({
        payload: { data: { name: 'Too Fast', phone: SYNTH_PHONE, form_loaded_at: String(Date.now() - 500) } },
      }),
    });
    assert.equal(res.statusCode, 200);
    assert.equal(JSON.parse(res.body).skipped, 'too_fast');
  });

  it('truncates long inputs and strips free-text message in doctor mode logs', async () => {
    process.env.DRY_RUN = 'true';
    const res = await handler({
      body: JSON.stringify({
        payload: {
          form_name: 'doctor-appointment',
          data: {
            template: 'doctor-appointment',
            name: 'A'.repeat(120),
            phone: SYNTH_PHONE,
            visit_type: 'Follow-up',
            message: 'PRIVATE_MEDICAL_SYMPTOM_TEXT',
            form_loaded_at: String(Date.now() - 5000),
          },
        },
      }),
    });
    assert.equal(res.statusCode, 200);
    assert.ok(!res.body.includes('PRIVATE_MEDICAL_SYMPTOM_TEXT'));
    const parsed = JSON.parse(res.body);
    assert.equal(parsed.payload_preview.name_len, 80);
    assert.equal(parsed.payload_preview.has_message, false);
  });

  it('sends default email alert via configured provider (resend)', async () => {
    process.env.EMAIL_PROVIDER = 'resend';
    process.env.EMAIL_API_KEY = 're_dummy_key';
    process.env.EMAIL_FROM = 'alerts@clinic.example';
    process.env.EMAIL_TO = 'desk@clinic.example';

    const calls = [];
    globalThis.fetch = async (url, opts) => {
      calls.push({ url, opts });
      return { ok: true, status: 200 };
    };

    const res = await handler({
      body: JSON.stringify({
        payload: {
          form_name: 'doctor-appointment',
          data: {
            name: 'Sample Caller',
            phone: SYNTH_PHONE,
            visit_type: 'New consultation',
            form_loaded_at: String(Date.now() - 5000),
          },
        },
      }),
    });

    const body = JSON.parse(res.body);
    assert.equal(body.channels.email, 'ok');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.ok(calls[0].opts.headers.Authorization.startsWith('Bearer '));
  });

  it('sends PII-free agency alert when all enabled channels fail', async () => {
    process.env.EMAIL_PROVIDER = 'resend';
    process.env.EMAIL_API_KEY = 're_dummy_key';
    process.env.EMAIL_FROM = 'alerts@clinic.example';
    process.env.EMAIL_TO = 'desk@clinic.example';
    process.env.TELEGRAM_BOT_TOKEN = '123456:dummy';
    process.env.AGENCY_ALERT_CHAT_ID = '999999';

    const calls = [];
    globalThis.fetch = async (url, opts) => {
      calls.push({ url, body: JSON.parse(opts.body) });
      if (url.includes('resend.com')) return { ok: false, status: 500 };
      return { ok: true, status: 200 };
    };

    const res = await handler({
      body: JSON.stringify({
        payload: {
          data: {
            name: 'Hidden Name',
            phone: SYNTH_PHONE,
            form_loaded_at: String(Date.now() - 5000),
          },
        },
      }),
    });

    const body = JSON.parse(res.body);
    assert.equal(body.channels.email, 'failed');
    assert.equal(body.channels.agency_alert, 'sent');
    const tgCall = calls.find((c) => c.url.includes('api.telegram.org'));
    assert.ok(tgCall);
    assert.ok(tgCall.body.text.includes(body.lead_id));
    assert.ok(!tgCall.body.text.includes('Hidden Name'));
    assert.ok(!tgCall.body.text.includes(SYNTH_PHONE));
  });
});
