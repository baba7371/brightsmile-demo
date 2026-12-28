/**
 * Netlify Background / Event-Driven Form Handler (C2, C3)
 * Automatically invoked by Netlify on every verified form submission (`submission-created`).
 * All secrets come from process.env ONLY. Logs contain lead_id and per-channel status only — NEVER PII.
 */

import crypto from 'node:crypto';

const truncate = (val, max) =>
  String(val ?? '')
    .trim()
    .slice(0, max);

/**
 * Normalise Indian mobile number to +91 E.164 format.
 * Returns empty string if input does not look like a plausible 10-digit Indian mobile number.
 */
export function normaliseIndianPhone(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (/^(\d)\1+$/.test(digits)) return '';
  let ten = '';
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    ten = digits;
  } else if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    ten = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    ten = digits.slice(2);
  }
  return ten ? `+91${ten}` : '';
}

function formatIstTimestamp(date) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

function createLeadId() {
  return `ld-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex')}`;
}

const REQUEST_TIMEOUT_MS = 8000;

async function postJson(url, payload, headers = {}, options = {}) {
  const { checkOkFalse = false, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    if (checkOkFalse && typeof res.text === 'function') {
      const txt = await res.text();
      if (txt) {
        try {
          const parsed = JSON.parse(txt);
          if (parsed && parsed.ok === false) {
            throw new Error('apps_script_ok_false');
          }
        } catch (err) {
          if (err?.message === 'apps_script_ok_false') throw err;
        }
      }
    }
    return res.status;
  } finally {
    clearTimeout(timer);
  }
}

function redactSummary(lead, channels, hasSchedulingNote = false) {
  return {
    lead_id: lead.lead_id,
    dry_run: true,
    channels,
    payload_preview: {
      lead_id: lead.lead_id,
      timestamp_ist: lead.timestamp_ist,
      name_len: lead.name.length,
      phone_format: lead.phone ? '+91**********' : '(invalid)',
      visit_type: lead.visit_type || '(none)',
      time_slot: lead.time_slot || '(none)',
      preferred_date: lead.preferred_date || '(none)',
      service: lead.service || '(none)',
      has_message: Boolean(hasSchedulingNote),
      utm_source: lead.utm_source || '(direct)',
      language: lead.language,
      consent_version: lead.consent_version,
    },
  };
}

async function sendEmailAlert({ provider, apiKey, from, to, webhookUrl, subject, text }) {
  if (provider === 'resend') {
    return postJson(
      'https://api.resend.com/emails',
      { from, to: [to], subject, text },
      { Authorization: `Bearer ${apiKey}` }
    );
  }
  if (provider === 'brevo') {
    return postJson(
      'https://api.brevo.com/v3/smtp/email',
      { sender: { email: from }, to: [{ email: to }], subject, textContent: text },
      { 'api-key': apiKey }
    );
  }
  if (provider === 'webhook' && webhookUrl) {
    return postJson(webhookUrl, { from, to, subject, text });
  }
  throw new Error('unsupported_email_provider');
}

export async function handler(event) {
  const dryRun = process.env.DRY_RUN === 'true';
  let body;
  try {
    body = JSON.parse(event?.body || '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'invalid_json' }) };
  }

  const payload = body?.payload || body || {};
  const data = payload?.data || payload || {};

  // Reject honeypot hits
  if (truncate(data['bot-field'], 100)) {
    console.log(JSON.stringify({ event: 'lead_rejected', reason: 'honeypot' }));
    return { statusCode: 200, body: JSON.stringify({ ok: true, skipped: 'honeypot' }) };
  }

  // Reject submissions completed faster than 2 seconds after page load
  const loadedAtRaw = Number(data.form_loaded_at || 0);
  if (Number.isFinite(loadedAtRaw) && loadedAtRaw > 0) {
    const elapsedMs = Date.now() - loadedAtRaw;
    if (elapsedMs >= 0 && elapsedMs < 2000) {
      console.log(JSON.stringify({ event: 'lead_rejected', reason: 'too_fast' }));
      return { statusCode: 200, body: JSON.stringify({ ok: true, skipped: 'too_fast' }) };
    }
  }

  // Reject submissions without explicit consent (server-side check)
  const rawConsent = data.consent;
  const hasConsent =
    rawConsent === true ||
    /^(?:yes|true|on|1)$/i.test(truncate(rawConsent, 12));
  if (!hasConsent) {
    console.log(JSON.stringify({ event: 'lead_rejected', reason: 'no_consent' }));
    return { statusCode: 200, body: JSON.stringify({ ok: true, skipped: 'no_consent' }) };
  }

  const name = truncate(data.name, 80);
  const rawPhone = truncate(data.phone, 16);
  const phone = normaliseIndianPhone(rawPhone);
  const schedulingNote = truncate(data.message, 200);
  const visitType = truncate(data.visit_type || data['visit-type'], 80);

  if (name.length < 2 || !phone) {
    console.log(JSON.stringify({ event: 'lead_rejected', reason: 'validation_failed' }));
    return { statusCode: 200, body: JSON.stringify({ ok: true, skipped: 'validation_failed' }) };
  }

  const now = new Date();
  const lead = {
    lead_id: createLeadId(),
    timestamp_ist: formatIstTimestamp(now),
    name,
    phone,
    visit_type: visitType,
    time_slot: truncate(data['preferred-time'] || data.time_slot, 40),
    preferred_date: truncate(data['preferred-date'] || data.preferred_date, 20),
    service: truncate(data.service || visitType, 80),
    // Never write free-text scheduling note to logs or the Sheet
    message: '',
    utm_source: truncate(data.utm_source, 80),
    utm_medium: truncate(data.utm_medium, 80),
    utm_campaign: truncate(data.utm_campaign, 80),
    utm_content: truncate(data.utm_content, 80),
    landing_path: truncate(data.landing_path, 120),
    referrer: truncate(data.referrer, 200),
    language: truncate(data.language, 12) || 'en-IN',
    consent_version: truncate(data['policy-version'] || data.consent_version, 24),
    consent_time: truncate(data.consent_time, 40),
    status: 'New',
  };

  const emailProvider = (process.env.EMAIL_PROVIDER || 'resend').trim().toLowerCase();
  const emailTo = (process.env.EMAIL_TO || '').trim();
  const emailFrom = (process.env.EMAIL_FROM || '').trim();
  const emailApiKey = (process.env.EMAIL_API_KEY || '').trim();
  const emailWebhookUrl = (process.env.EMAIL_WEBHOOK_URL || '').trim();
  const emailEnabled =
    emailProvider === 'webhook'
      ? Boolean(emailWebhookUrl && emailTo)
      : Boolean(emailApiKey && emailFrom && emailTo);

  const sheetEnabled = Boolean(process.env.SHEET_WEBHOOK_URL && process.env.SHEET_SECRET);
  const tgEnabled = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
  const waEnabled =
    process.env.ENABLE_WHATSAPP_ALERT === 'true' &&
    Boolean(
      process.env.WHATSAPP_API_TOKEN &&
        process.env.WHATSAPP_PHONE_NUMBER_ID &&
        process.env.OWNER_WHATSAPP_NUMBER &&
        process.env.WHATSAPP_TEMPLATE_NAME
    );

  if (dryRun) {
    const summary = redactSummary(lead, {
      email: emailEnabled ? `would_send:${emailProvider}` : 'disabled_missing_env',
      google_sheet: sheetEnabled ? 'would_send' : 'disabled_missing_env',
      telegram: tgEnabled ? 'would_send' : 'disabled_missing_env',
      whatsapp_cloud: waEnabled ? 'would_send' : 'disabled',
      agency_alert: process.env.AGENCY_ALERT_CHAT_ID || process.env.AGENCY_ALERT_EMAIL ? 'armed' : 'disabled_missing_env',
    }, Boolean(schedulingNote));
    console.log(JSON.stringify(summary));
    return { statusCode: 200, body: JSON.stringify(summary) };
  }

  const tasks = [];
  const taskNames = [];

  // Default Channel: Email alert (includes optional scheduling note; NEVER written to logs)
  if (emailEnabled) {
    taskNames.push('email');
    const emailText = [
      `New appointment request (${lead.lead_id})`,
      `Name: ${lead.name}`,
      `Phone: ${lead.phone}`,
      lead.visit_type ? `Visit Type: ${lead.visit_type}` : lead.service ? `Service: ${lead.service}` : '',
      lead.time_slot ? `Slot: ${lead.time_slot}` : '',
      lead.preferred_date ? `Date: ${lead.preferred_date}` : '',
      schedulingNote ? `Scheduling note: ${schedulingNote}` : '',
      lead.utm_source ? `Source: ${lead.utm_source}` : '',
      `Language: ${lead.language}`,
      `Call: tel:${lead.phone}`,
    ]
      .filter(Boolean)
      .join('\n');

    tasks.push(
      sendEmailAlert({
        provider: emailProvider,
        apiKey: emailApiKey,
        from: emailFrom,
        to: emailTo,
        webhookUrl: emailWebhookUrl,
        subject: `New clinic appointment request (${lead.lead_id})`,
        text: emailText,
      })
    );
  }

  // Optional Channel 1: Google Sheet via Apps Script web app ({ok:false} treated as failure)
  if (sheetEnabled) {
    taskNames.push('google_sheet');
    tasks.push(
      postJson(
        process.env.SHEET_WEBHOOK_URL,
        {
          secret: process.env.SHEET_SECRET,
          ...lead,
        },
        {},
        { checkOkFalse: true }
      )
    );
  }

  // Channel 2: Telegram Bot alert to owner with tap-to-call & tap-to-WhatsApp links
  if (tgEnabled) {
    taskNames.push('telegram');
    const waDigits = lead.phone.replace(/\D/g, '');
    const tgText = [
      `New enquiry (${lead.lead_id})`,
      `Name: ${lead.name}`,
      `Phone: ${lead.phone}`,
      lead.visit_type ? `Visit Type: ${lead.visit_type}` : lead.service ? `Service: ${lead.service}` : '',
      lead.time_slot ? `Slot: ${lead.time_slot}` : '',
      lead.preferred_date ? `Date: ${lead.preferred_date}` : '',
      lead.utm_source ? `Source: ${lead.utm_source}` : '',
      `Lang: ${lead.language}`,
      `Call: tel:${lead.phone}`,
      `WhatsApp: https://wa.me/${waDigits}`,
    ]
      .filter(Boolean)
      .join('\n');

    tasks.push(
      postJson(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        chat_id: process.env.TELEGRAM_CHAT_ID,
        text: tgText,
        disable_web_page_preview: true,
      })
    );
  }

  // Channel 3: WhatsApp Cloud API template message (OFF unless ENABLE_WHATSAPP_ALERT=true)
  if (waEnabled) {
    taskNames.push('whatsapp_cloud');
    tasks.push(
      postJson(
        `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          messaging_product: 'whatsapp',
          to: process.env.OWNER_WHATSAPP_NUMBER.replace(/\D/g, ''),
          type: 'template',
          template: {
            name: process.env.WHATSAPP_TEMPLATE_NAME,
            language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: lead.name },
                  { type: 'text', text: lead.phone },
                  { type: 'text', text: lead.service || 'General enquiry' },
                  { type: 'text', text: lead.time_slot || 'Any time' },
                ],
              },
            ],
          },
        },
        { Authorization: `Bearer ${process.env.WHATSAPP_API_TOKEN}` }
      )
    );
  }

  const results = await Promise.allSettled(tasks);
  const channelStatus = {};
  let anySuccess = false;

  results.forEach((res, i) => {
    const ch = taskNames[i];
    if (res.status === 'fulfilled') {
      channelStatus[ch] = 'ok';
      anySuccess = true;
    } else {
      channelStatus[ch] = 'failed';
    }
  });

  // Fallback: Alert agency with lead_id ONLY (no PII) when zero channels are enabled OR all enabled channels fail
  const zeroChannels = tasks.length === 0;
  if (zeroChannels || !anySuccess) {
    const alertReason = zeroChannels ? 'zero_channels_enabled' : 'all_channels_failed';
    const alertText = zeroChannels
      ? `ALERT: Zero delivery channels enabled for ${lead.lead_id}. Configure Netlify env vars.`
      : `ALERT: All appointment delivery channels failed for ${lead.lead_id}. Check Netlify Forms and function logs.`;
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.AGENCY_ALERT_CHAT_ID) {
      try {
        await postJson(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
          chat_id: process.env.AGENCY_ALERT_CHAT_ID,
          text: alertText,
        });
        channelStatus.agency_alert = 'sent';
      } catch {
        channelStatus.agency_alert = 'failed';
      }
    } else if (process.env.AGENCY_ALERT_EMAIL && emailEnabled) {
      try {
        await sendEmailAlert({
          provider: emailProvider,
          apiKey: emailApiKey,
          from: emailFrom,
          to: process.env.AGENCY_ALERT_EMAIL,
          webhookUrl: emailWebhookUrl,
          subject: `ALERT: Appointment delivery issue (${lead.lead_id})`,
          text: alertText,
        });
        channelStatus.agency_alert = 'sent';
      } catch {
        channelStatus.agency_alert = 'failed';
      }
    }
    console.log(JSON.stringify({ lead_id: lead.lead_id, alert: alertReason, channels: channelStatus }));
    return {
      statusCode: 200,
      body: JSON.stringify({ ok: true, lead_id: lead.lead_id, alert: alertReason, channels: channelStatus }),
    };
  }

  console.log(JSON.stringify({ lead_id: lead.lead_id, channels: channelStatus }));
  return { statusCode: 200, body: JSON.stringify({ ok: true, lead_id: lead.lead_id, channels: channelStatus }) };
}
