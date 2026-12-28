#!/usr/bin/env node
/**
 * Unified static site builder -> /dist (legacy standalone dental builder retired).
 *
 * Uses the unified "doctor" template engine (scripts/build-doctor.mjs) for ALL sites:
 *   - Default demo (BrightSmile Dental Care): site.dental.config.json (preset: dental, theme: dental_pine)
 *   - Doctor demo (Arogya Clinic):            site.doctor.config.json (--template=doctor or SITE_TEMPLATE=doctor)
 *   - Any client build:                       clients/<slug>.json (--mode=client --slug=<slug>)
 *
 * Environment variables (keep real contact details out of Git):
 *   SITE_TEMPLATE, SITE_URL, PHONE_E164, PHONE_DISPLAY, WHATSAPP_NUMBER,
 *   DEMO_EMAIL, GRIEVANCE_EMAIL, AGENCY_NAME, AGENCY_EMAIL, SITE_LOCAL_CONFIG
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDoctorSite } from './build-doctor.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

function deepMerge(base, override) {
  if (!override || typeof override !== 'object') return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(override)) {
    if (
      v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      base &&
      typeof base[k] === 'object' &&
      !Array.isArray(base[k])
    ) {
      out[k] = deepMerge(base[k], v);
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function readJsonIfExists(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
}

const isPlaceholder = (val) =>
  typeof val !== 'string' || !val.trim() || /\[[^\]]+\]/.test(val) || /YOUR NUMBER/i.test(val);

const formatIndianDisplay = (e164) => {
  const digits = String(e164 || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return e164;
};

export function resolveSiteConfig({ root = ROOT, mode = 'demo', templateArg = 'dental', slug = '', env = process.env }) {
  let config;
  if (mode === 'client') {
    if (!slug) {
      throw new Error('ERROR: --mode=client requires a client slug (e.g. npm run build:client -- my-clinic)');
    }
    const clientFile = path.join(root, 'clients', `${slug}.json`);
    if (!fs.existsSync(clientFile)) {
      throw new Error(`ERROR: Client config not found: ${clientFile}`);
    }
    config = readJsonIfExists(clientFile);
    config.template = 'doctor';
    config.DEMO_MODE = false;
    config.SHOW_DEMO_RIBBON = false;
    config.SITE_URL = String(config.SITE_URL || '').replace(/\/+$/, '');
    // Client mode strictly ignores site.*.config.local.json and all contact/demo env overrides.
    return config;
  }

  const baseFile = templateArg === 'doctor' ? 'site.doctor.config.json' : 'site.dental.config.json';
  config = readJsonIfExists(path.join(root, baseFile));
  if (!config) {
    throw new Error(`ERROR: Base config not found: ${baseFile}`);
  }
  config.DEMO_MODE = env.DEMO_MODE !== undefined ? env.DEMO_MODE === 'true' : true;
  config.SHOW_DEMO_RIBBON =
    env.SHOW_DEMO_RIBBON !== undefined
      ? env.SHOW_DEMO_RIBBON === 'true'
      : Boolean(config.SHOW_DEMO_RIBBON);

  // Merge gitignored local overrides (demo mode only)
  const localConfigName =
    templateArg === 'doctor' ? 'site.doctor.config.local.json' : 'site.dental.config.local.json';
  const localConfig = readJsonIfExists(path.join(root, localConfigName));
  if (localConfig) config = deepMerge(config, localConfig);

  if (env.SITE_LOCAL_CONFIG) {
    const extCfg = readJsonIfExists(path.resolve(env.SITE_LOCAL_CONFIG));
    if (!extCfg) {
      throw new Error(`ERROR: SITE_LOCAL_CONFIG file not found: ${env.SITE_LOCAL_CONFIG}`);
    }
    config = deepMerge(config, extCfg);
  }

  // Env var overrides (demo mode only — keeps real contact info out of Git)
  if (env.SITE_URL) {
    config.SITE_URL = env.SITE_URL;
  } else if (config.DEMO_MODE && env.URL) {
    config.SITE_URL = env.URL;
  }
  config.SITE_URL = String(config.SITE_URL || '').replace(/\/+$/, '');

  if (env.PHONE_E164 && config.clinic) {
    const rawPh = env.PHONE_E164.trim();
    const digits = rawPh.replace(/\D/g, '');
    const e164 = digits.length === 10 ? `+91${digits}` : rawPh;
    const displayPh = formatIndianDisplay(e164);
    config.clinic = {
      ...config.clinic,
      phone: e164,
      phoneDisplay: isPlaceholder(config.clinic.phoneDisplay) ? displayPh : config.clinic.phoneDisplay,
      contacts: config.clinic.contacts
        ? {
            ...config.clinic.contacts,
            reception: {
              ...(config.clinic.contacts.reception || { label: 'Reception', labelHi: 'रिसेप्शन' }),
              number: e164,
            },
          }
        : config.clinic.contacts,
    };
  }

  if (env.PHONE_DISPLAY && config.clinic) {
    config.clinic = { ...config.clinic, phoneDisplay: env.PHONE_DISPLAY.trim() };
  }

  if (env.WHATSAPP_NUMBER && config.clinic) {
    let waDigits = env.WHATSAPP_NUMBER.replace(/\D/g, '');
    if (waDigits.length === 10) waDigits = `91${waDigits}`;
    config.clinic = {
      ...config.clinic,
      whatsapp: waDigits,
      contacts: config.clinic.contacts
        ? {
            ...config.clinic.contacts,
            whatsapp: {
              ...(config.clinic.contacts.whatsapp || { label: 'WhatsApp', labelHi: 'व्हाट्सएप' }),
              number: waDigits,
            },
          }
        : config.clinic.contacts,
    };
  }

  if (env.DEMO_EMAIL) {
    const em = env.DEMO_EMAIL.trim();
    if (config.clinic) config.clinic = { ...config.clinic, email: em };
    if (config.privacy && isPlaceholder(config.privacy.grievanceContact)) {
      config.privacy = { ...config.privacy, grievanceContact: em };
    }
    if (isPlaceholder(config.agency?.email)) {
      config.agency = { ...config.agency, email: em };
    }
  }

  if (env.GRIEVANCE_EMAIL && config.privacy) {
    config.privacy = { ...config.privacy, grievanceContact: env.GRIEVANCE_EMAIL.trim() };
  }
  if (env.AGENCY_NAME) {
    config.agency = { ...config.agency, name: env.AGENCY_NAME.trim() };
  }
  if (env.AGENCY_EMAIL) {
    config.agency = { ...config.agency, email: env.AGENCY_EMAIL.trim() };
  }

  return config;
}

const isDirectRun =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  const args = process.argv.slice(2);
  const getArg = (prefix) => {
    const hit = args.find((a) => a.startsWith(`${prefix}=`));
    return hit ? hit.slice(prefix.length + 1) : '';
  };
  const hasFlag = (flag) => args.includes(flag);

  const mode = getArg('--mode') || process.env.BUILD_MODE || 'client';
  const templateArg = (getArg('--template') || process.env.SITE_TEMPLATE || 'dental').toLowerCase();
  const slug =
    getArg('--slug') ||
    args.find((a) => !a.startsWith('--')) ||
    process.env.CLIENT_SLUG ||
    '';
  const allowDemoPlaceholders = hasFlag('--allow-demo-placeholders');
  const allowStale = hasFlag('--allow-stale');

  let config;
  try {
    config = resolveSiteConfig({ root: ROOT, mode, templateArg, slug, env: process.env });
  } catch (err) {
    console.error(`[build] ${err.message}`);
    process.exit(1);
  }

  await buildDoctorSite({ ROOT, DIST, config, mode, allowDemoPlaceholders, allowStale });
}
