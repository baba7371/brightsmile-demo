#!/usr/bin/env node
/**
 * Dry-run smoke test for netlify/functions/submission-created.mjs (C7).
 * Posts a sample synthetic Netlify Forms payload with DRY_RUN=true and prints
 * redacted output (no real PII, no network requests).
 */

import { handler } from '../netlify/functions/submission-created.mjs';

process.env.DRY_RUN = 'true';

const sampleEvent = {
  body: JSON.stringify({
    payload: {
      form_name: 'appointment',
      data: {
        name: 'Sample Visitor',
        phone: '9' + '0'.repeat(8) + '1',
        'preferred-time': 'Evening (5 PM - 8 PM)',
        'preferred-date': '2026-12-28',
        service: 'General Check-up and Cleaning',
        message: 'Testing dry-run lead pipeline',
        utm_source: 'google_business_profile',
        utm_medium: 'organic',
        utm_campaign: 'local_listing',
        landing_path: '/',
        language: 'hi-IN',
        'policy-version': '2026-12-v1',
        consent_time: new Date().toISOString(),
        form_loaded_at: String(Date.now() - 5000),
      },
    },
  }),
};

const result = await handler(sampleEvent);
console.log('[test:lead] Function returned status:', result.statusCode);
console.log('[test:lead] Redacted output:', result.body);
