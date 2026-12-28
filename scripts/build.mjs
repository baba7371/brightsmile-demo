#!/usr/bin/env node
/**
 * Production static builder (A1–A4, B1–B7, D3, D5, E1–E3, F1).
 *
 * Modes:
 *   node scripts/build.mjs --mode=demo                  (fails if phone/WA/email still placeholder)
 *   node scripts/build.mjs --mode=demo --allow-demo-placeholders  (repo CI dry check only)
 *   node scripts/build.mjs --mode=client --slug=<slug>  (fails on ANY placeholder/.example/YOUR NUMBER)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

// Parse CLI args
const args = process.argv.slice(2);
const getArg = (prefix) => {
  const hit = args.find((a) => a.startsWith(prefix + '='));
  return hit ? hit.slice(prefix.length + 1) : '';
};
const hasFlag = (flag) => args.includes(flag);

const mode = getArg('--mode') || process.env.BUILD_MODE || 'demo';
const templateArg = getArg('--template') || process.env.SITE_TEMPLATE || '';
const slug =
  getArg('--slug') ||
  args.find((a) => !a.startsWith('--')) ||
  process.env.CLIENT_SLUG ||
  '';
const allowDemoPlaceholders = hasFlag('--allow-demo-placeholders');
const allowStale = hasFlag('--allow-stale');

// Deep-merge helper (plain objects only)
function deepMerge(base, override) {
  if (!override || typeof override !== 'object') return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(override)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base && typeof base[k] === 'object' && !Array.isArray(base[k])) {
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

// A1: Load and deep-merge config layers
const baseConfigName = templateArg === 'doctor' ? 'site.doctor.config.json' : 'site.config.json';
let config = JSON.parse(fs.readFileSync(path.join(ROOT, baseConfigName), 'utf8'));

if (mode === 'client') {
  if (!slug) {
    console.error('[build] ERROR: --mode=client requires a client slug (e.g. npm run build:client -- my-clinic)');
    process.exit(1);
  }
  const clientFile = path.join(ROOT, 'clients', `${slug}.json`);
  if (!fs.existsSync(clientFile)) {
    console.error(`[build] ERROR: Client config not found: ${clientFile}`);
    process.exit(1);
  }
  const clientOverride = readJsonIfExists(clientFile);
  if (clientOverride.template === 'doctor') {
    config = clientOverride;
  } else {
    config = deepMerge(config, clientOverride);
  }
  config.DEMO_MODE = false;
  config.SHOW_DEMO_RIBBON = false;
} else {
  config.DEMO_MODE = process.env.DEMO_MODE !== undefined ? process.env.DEMO_MODE === 'true' : true;
  config.SHOW_DEMO_RIBBON =
    process.env.SHOW_DEMO_RIBBON !== undefined ? process.env.SHOW_DEMO_RIBBON === 'true' : Boolean(config.SHOW_DEMO_RIBBON);
}

// Merge local override (gitignored) & optional external SITE_LOCAL_CONFIG
const localConfigName =
  config.template === 'doctor' || templateArg === 'doctor'
    ? 'site.doctor.config.local.json'
    : 'site.config.local.json';
const localConfig = readJsonIfExists(path.join(ROOT, localConfigName));
if (localConfig) config = deepMerge(config, localConfig);

if (process.env.SITE_LOCAL_CONFIG) {
  const extCfg = readJsonIfExists(path.resolve(process.env.SITE_LOCAL_CONFIG));
  if (!extCfg) {
    console.error(`[build] ERROR: SITE_LOCAL_CONFIG file not found: ${process.env.SITE_LOCAL_CONFIG}`);
    process.exit(1);
  }
  config = deepMerge(config, extCfg);
}

if (process.env.SITE_URL) {
  config.SITE_URL = process.env.SITE_URL;
} else if ((config.template === 'doctor' || templateArg === 'doctor') && config.DEMO_MODE && process.env.URL) {
  config.SITE_URL = process.env.URL;
}
config.SITE_URL = String(config.SITE_URL || '').replace(/\/+$/, '');

// Helper checks
const isPlaceholder = (val) =>
  typeof val !== 'string' || !val.trim() || /\[[^\]]+\]/.test(val) || /YOUR NUMBER/i.test(val);

const isRegPlaceholder = (val) => {
  if (typeof val !== 'string' || !val.trim()) return true;
  const v = val.trim();
  return (
    /\[[^\]]+\]/.test(v) ||
    /YOUR\s+(?:NUMBER|COUNCIL|REG)/i.test(v) ||
    /\b(?:TBD|TBC|TODO|N\/?A|SAMPLE|EXAMPLE|PLACEHOLDER)\b/i.test(v) ||
    /X{3,}/i.test(v) ||
    /^(?:[A-Z]{2,5}-)?0+$/i.test(v)
  );
};

// Optional Netlify / CI environment-variable overrides (keeps real contact details out of Git)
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

if (process.env.PHONE_E164) {
  const rawPh = process.env.PHONE_E164.trim();
  const digits = rawPh.replace(/\D/g, '');
  const e164 = digits.length === 10 ? `+91${digits}` : rawPh;
  const displayPh = formatIndianDisplay(e164);
  config.PHONE_E164 = e164;
  if (isPlaceholder(config.contact?.phoneDisplay)) {
    config.contact = { ...config.contact, phoneDisplay: displayPh };
  }
  if (config.clinic) {
    config.clinic = {
      ...config.clinic,
      phone: e164,
      phoneDisplay: isPlaceholder(config.clinic.phoneDisplay) ? displayPh : config.clinic.phoneDisplay,
      contacts: config.clinic.contacts
        ? {
            ...config.clinic.contacts,
            reception: {
              ...(config.clinic.contacts.reception || { label: 'Reception' }),
              number: e164,
            },
          }
        : config.clinic.contacts,
    };
  }
}
if (process.env.PHONE_DISPLAY) {
  const pd = process.env.PHONE_DISPLAY.trim();
  config.contact = { ...config.contact, phoneDisplay: pd };
  if (config.clinic) {
    config.clinic = { ...config.clinic, phoneDisplay: pd };
  }
}
if (process.env.WHATSAPP_NUMBER) {
  let waDigits = process.env.WHATSAPP_NUMBER.replace(/\D/g, '');
  if (waDigits.length === 10) waDigits = `91${waDigits}`;
  config.WHATSAPP_NUMBER = waDigits;
  if (config.clinic) {
    config.clinic = {
      ...config.clinic,
      whatsapp: waDigits,
      contacts: config.clinic.contacts
        ? {
            ...config.clinic.contacts,
            whatsapp: {
              ...(config.clinic.contacts.whatsapp || { label: 'WhatsApp' }),
              number: waDigits,
            },
          }
        : config.clinic.contacts,
    };
  }
}
if (process.env.DEMO_EMAIL) {
  const em = process.env.DEMO_EMAIL.trim();
  config.DEMO_EMAIL = em;
  if (isPlaceholder(config.contact?.grievanceEmail)) {
    config.contact = { ...config.contact, grievanceEmail: em };
  }
  if (config.clinic) {
    config.clinic = { ...config.clinic, email: em };
  }
  if (config.privacy && isPlaceholder(config.privacy.grievanceContact)) {
    config.privacy = { ...config.privacy, grievanceContact: em };
  }
  if (isPlaceholder(config.agency?.email)) {
    config.agency = { ...config.agency, email: em };
  }
}
if (process.env.GRIEVANCE_EMAIL) {
  const ge = process.env.GRIEVANCE_EMAIL.trim();
  config.contact = { ...config.contact, grievanceEmail: ge };
  if (config.privacy) {
    config.privacy = { ...config.privacy, grievanceContact: ge };
  }
}
if (process.env.AGENCY_NAME) {
  config.agency = { ...config.agency, name: process.env.AGENCY_NAME.trim() };
}
if (process.env.AGENCY_EMAIL) {
  config.agency = { ...config.agency, email: process.env.AGENCY_EMAIL.trim() };
}

if (config.template === 'doctor' || templateArg === 'doctor') {
  const { buildDoctorSite } = await import('./build-doctor.mjs');
  await buildDoctorSite({ ROOT, DIST, config, mode, allowDemoPlaceholders, allowStale });
  process.exit(0);
}

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// A4: Strict pre-build checks in demo mode
if (mode === 'demo' && !allowDemoPlaceholders) {
  const missingCritical = [];
  if (isPlaceholder(config.PHONE_E164)) missingCritical.push('PHONE_E164');
  if (isPlaceholder(config.WHATSAPP_NUMBER)) missingCritical.push('WHATSAPP_NUMBER');
  if (isPlaceholder(config.DEMO_EMAIL) || /\.example$/i.test(config.DEMO_EMAIL)) {
    missingCritical.push('DEMO_EMAIL');
  }
  if (missingCritical.length) {
    console.error(
      `[build:demo] FAILED: critical contact values are still placeholders: ${missingCritical.join(', ')}.\n` +
        'Set them via Netlify env vars (PHONE_E164, WHATSAPP_NUMBER, DEMO_EMAIL), site.config.local.json, or SITE_LOCAL_CONFIG.'
    );
    process.exit(1);
  }
  // Warn on non-critical sample fields
  if (isRegPlaceholder(config.doctor?.regCouncil)) {
    console.warn('[build:demo] WARN: doctor.regCouncil is still a sample value.');
  }
  if (isRegPlaceholder(config.doctor?.regNo)) {
    console.warn('[build:demo] WARN: doctor.regNo is still a sample value.');
  }
  if (isPlaceholder(config.agency?.name)) {
    console.warn('[build:demo] WARN: agency.name is still a sample value.');
  }
}

// Fail client builds immediately if doctor registration council or number is a placeholder
if (mode === 'client') {
  const missingReg = [];
  if (isRegPlaceholder(config.doctor?.regCouncil)) missingReg.push('doctor.regCouncil');
  if (isRegPlaceholder(config.doctor?.regNo)) missingReg.push('doctor.regNo');
  if (missingReg.length) {
    console.error(
      `[build:client] FAILED — doctor registration details must be real values (not placeholders): ${missingReg.join(', ')}.`
    );
    process.exit(1);
  }
}

// B4: Consistent location string everywhere
const fullLocation = [config.AREA, config.DISTRICT, `${config.STATE} ${config.POSTAL_CODE}`]
  .filter(Boolean)
  .join(', ');
const mapQuery = encodeURIComponent(fullLocation);
const mapEmbedUrl = `https://maps.google.com/maps?q=${mapQuery}&t=&z=13&ie=UTF8&iwloc=&output=embed`;
const hasGeo =
  config.location?.geo?.lat != null &&
  config.location?.geo?.lng != null &&
  Number.isFinite(Number(config.location.geo.lat)) &&
  Number.isFinite(Number(config.location.geo.lng));
const directionsUrl = hasGeo
  ? `https://www.google.com/maps/dir/?api=1&destination=${config.location.geo.lat},${config.location.geo.lng}`
  : `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;

// B5: Prefix WhatsApp prefilled text with "(Demo site) " in DEMO_MODE
const waPrefix = config.DEMO_MODE ? '(Demo site) ' : '';
const buildWaHref = (msg) => {
  const num = encodeURIComponent(config.WHATSAPP_NUMBER);
  const text = encodeURIComponent(waPrefix + (msg || config.contact.whatsappGreeting));
  return `https://wa.me/${num}?text=${text}`;
};

const telHref = `tel:${config.PHONE_E164}`;
const waIsPlaceholder = isPlaceholder(config.WHATSAPP_NUMBER);
const phoneIsPlaceholder = isPlaceholder(config.PHONE_E164);
const emailIsPlaceholder = isPlaceholder(config.DEMO_EMAIL);
const agencyEmailIsPlaceholder = isPlaceholder(config.agency?.email);

const splitEmail = (email) => {
  if (!email || !email.includes('@')) return { user: '', domain: '', display: email || '' };
  const [user, domain] = email.split('@');
  return { user, domain, display: `${user} [at] ${domain.replace(/\./g, ' [dot] ')}` };
};

// Load i18n dictionary and interpolate config tokens
const i18nRaw = JSON.parse(fs.readFileSync(path.join(SRC, 'i18n.json'), 'utf8'));
const interpolateI18n = (str) =>
  String(str)
    .replaceAll('{BRAND_NAME}', config.brand.name)
    .replaceAll('{BRAND_SHORT}', config.brand.shortName)
    .replaceAll('{TAGLINE}', config.brand.tagline)
    .replaceAll('{FULL_LOCATION}', fullLocation)
    .replaceAll('{STREET}', config.location.street)
    .replaceAll('{LANDMARK}', config.location.landmark || '')
    .replaceAll('{DOCTOR_NAME}', config.doctor.name)
    .replaceAll('{DOCTOR_CREDENTIALS}', config.doctor.credentials)
    .replaceAll('{DOCTOR_REG_COUNCIL}', config.doctor.regCouncil || '')
    .replaceAll('{DOCTOR_REG_NO}', config.doctor.regNo || '')
    .replaceAll('{DOCTOR_SPEC}', config.doctor.specialisation)
    .replaceAll('{DOCTOR_LANG}', config.doctor.languages)
    .replaceAll('{DOCTOR_NOTE}', config.doctor.sampleNote || '');

const i18n = {};
for (const [lang, entries] of Object.entries(i18nRaw)) {
  i18n[lang] = {};
  for (const [k, v] of Object.entries(entries)) {
    i18n[lang][k] = interpolateI18n(v);
  }
}

// B3: Robots meta & JSON-LD (demo = noindex, no JSON-LD, no sitemap; live = indexable + JSON-LD + sitemap)
const robotsMetaHtml = config.DEMO_MODE
  ? '<meta name="robots" content="noindex,nofollow">'
  : '<meta name="robots" content="index,follow">';

let jsonLdHtml = '';
if (!config.DEMO_MODE) {
  const localBusinessSchema = {
    '@context': 'https://schema.org',
    '@type': ['Dentist', 'LocalBusiness'],
    name: config.brand.name,
    description: config.brand.tagline,
    url: `${config.SITE_URL}/`,
    image: `${config.SITE_URL}/assets/images/og-cover.jpg`,
    telephone: config.PHONE_E164,
    email: config.DEMO_EMAIL,
    address: {
      '@type': 'PostalAddress',
      streetAddress: config.location.street,
      addressLocality: config.CITY,
      addressRegion: config.STATE,
      postalCode: config.POSTAL_CODE,
      addressCountry: config.location.country,
    },
    hasMap: directionsUrl,
    openingHoursSpecification: config.hours.schemaOpeningHours,
  };
  if (hasGeo) {
    localBusinessSchema.geo = {
      '@type': 'GeoCoordinates',
      latitude: Number(config.location.geo.lat),
      longitude: Number(config.location.geo.lng),
    };
  }
  const sameAs = [
    config.socials?.googleBusinessProfile,
    config.socials?.instagram,
    config.socials?.facebook,
  ].filter((u) => u && !isPlaceholder(u));
  if (sameAs.length) localBusinessSchema.sameAs = sameAs;

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [1, 2, 3, 4, 5, 6].map((n) => ({
      '@type': 'Question',
      name: i18n['en-IN'][`faq${n}Q`],
      acceptedAnswer: { '@type': 'Answer', text: i18n['en-IN'][`faq${n}A`] },
    })),
  };

  jsonLdHtml = `<script type="application/ld+json">${JSON.stringify(localBusinessSchema)}</script>\n  <script type="application/ld+json">${JSON.stringify(faqSchema)}</script>`;
}

// B1: Clean client-facing demo ribbon (zero developer words!)
const demoBannerHtml = config.SHOW_DEMO_RIBBON
  ? `<div class="demo-ribbon" role="note">
    <div class="container demo-ribbon__inner">
      <span data-i18n-html="demoRibbon">${i18n['en-IN'].demoRibbon}</span>
    </div>
  </div>`
  : '';

// Client-photo slots (neutral graphic when no real client photo is supplied)
const hasPhotoAsset = (slot) => {
  if (!slot?.usePhoto || !slot?.photoBase) return false;
  return (
    fs.existsSync(path.join(ROOT, `${slot.photoBase}-720.webp`)) ||
    fs.existsSync(path.join(ROOT, `${slot.photoBase}-160.webp`))
  );
};

const heroSlot = config.media?.hero || {};
const clinicSlot = config.media?.clinic || {};
const doctorSlot = config.media?.doctor || {};

const heroUsePhoto = hasPhotoAsset(heroSlot);
const clinicUsePhoto = hasPhotoAsset(clinicSlot);
const doctorUsePhoto = hasPhotoAsset(doctorSlot);

const heroPreloadHtml = heroUsePhoto
  ? `<link rel="preload" as="image" type="image/avif" imagesrcset="${heroSlot.photoBase}-480.avif 480w, ${heroSlot.photoBase}-720.avif 720w, ${heroSlot.photoBase}-960.avif 960w" imagesizes="(max-width: 767px) 92vw, 44vw" fetchpriority="high">`
  : '';

const heroMediaHtml = heroUsePhoto
  ? `<picture>
              <source type="image/avif" srcset="${heroSlot.photoBase}-480.avif 480w, ${heroSlot.photoBase}-720.avif 720w, ${heroSlot.photoBase}-960.avif 960w" sizes="(max-width: 767px) 92vw, 44vw">
              <source type="image/webp" srcset="${heroSlot.photoBase}-480.webp 480w, ${heroSlot.photoBase}-720.webp 720w, ${heroSlot.photoBase}-960.webp 960w" sizes="(max-width: 767px) 92vw, 44vw">
              <img src="${heroSlot.photoBase}-720.webp" alt="${escapeHtml(heroSlot.alt || config.brand.name)}" width="960" height="720" fetchpriority="high" decoding="async">
            </picture>`
  : `<div class="photo-slot photo-slot--hero" role="img" aria-label="${escapeHtml(i18n['en-IN'].heroSlotTitle)}">
              <svg class="photo-slot__icon" aria-hidden="true"><use href="#icon-image"/></svg>
              <span class="photo-slot__title" data-i18n="heroSlotTitle">${escapeHtml(i18n['en-IN'].heroSlotTitle)}</span>
              <span class="photo-slot__sub" data-i18n="heroSlotSub">${escapeHtml(i18n['en-IN'].heroSlotSub)}</span>
            </div>`;

const clinicPictureHtml = clinicUsePhoto
  ? `<picture>
              <source type="image/avif" srcset="${clinicSlot.photoBase}-480.avif 480w, ${clinicSlot.photoBase}-720.avif 720w, ${clinicSlot.photoBase}-960.avif 960w" sizes="(max-width: 767px) 92vw, 46vw">
              <source type="image/webp" srcset="${clinicSlot.photoBase}-480.webp 480w, ${clinicSlot.photoBase}-720.webp 720w, ${clinicSlot.photoBase}-960.webp 960w" sizes="(max-width: 767px) 92vw, 46vw">
              <img src="${clinicSlot.photoBase}-720.webp" alt="${escapeHtml(clinicSlot.alt || config.brand.name)}" width="960" height="720" loading="lazy" decoding="async">
            </picture>`
  : `<div class="photo-slot photo-slot--clinic" role="img" aria-label="${escapeHtml(i18n['en-IN'].clinicSlotTitle)}">
              <svg class="photo-slot__icon" aria-hidden="true"><use href="#icon-image"/></svg>
              <span class="photo-slot__title" data-i18n="clinicSlotTitle">${escapeHtml(i18n['en-IN'].clinicSlotTitle)}</span>
              <span class="photo-slot__sub" data-i18n="clinicSlotSub">${escapeHtml(i18n['en-IN'].clinicSlotSub)}</span>
            </div>`;

const doctorPictureHtml = doctorUsePhoto
  ? `<picture>
                <source type="image/avif" srcset="${doctorSlot.photoBase}-160.avif 160w, ${doctorSlot.photoBase}-320.avif 320w" sizes="68px">
                <source type="image/webp" srcset="${doctorSlot.photoBase}-160.webp 160w, ${doctorSlot.photoBase}-320.webp 320w" sizes="68px">
                <img src="${doctorSlot.photoBase}-160.webp" alt="${escapeHtml(doctorSlot.alt || config.doctor.name)}" width="160" height="160" loading="lazy" decoding="async">
              </picture>`
  : `<div class="photo-slot photo-slot--doctor" role="img" aria-label="${escapeHtml(i18n['en-IN'].doctorSlotAria)}">
                <svg class="photo-slot__icon" aria-hidden="true"><use href="#icon-user"/></svg>
              </div>`;

// B4: Hide landmark row when empty
const landmarkHtml =
  config.location.landmark && config.location.landmark.trim()
    ? `<br><span data-i18n="locLandmark">${escapeHtml(config.location.landmark)}</span>`
    : '';

// Doctor sample note hidden when empty (live client)
const doctorNoteHtml =
  config.doctor.sampleNote && config.doctor.sampleNote.trim()
    ? `<p class="doctor-strip__note" data-i18n="docNote">${escapeHtml(config.doctor.sampleNote)}</p>`
    : '';

// Stats (strictly factual clinic details)
const statsHtml = config.stats
  .map(
    (s, idx) => `<div class="stat-item">
            <strong class="stat-item__value" data-i18n="statVal${idx + 1}">${escapeHtml(s.value)}</strong>
            <span class="stat-item__label" data-i18n="statLbl${idx + 1}">${escapeHtml(s.label)}</span>
          </div>`
  )
  .join('\n          ');

const gbpLinkHtml =
  config.socials?.googleBusinessProfile && !isPlaceholder(config.socials.googleBusinessProfile)
    ? `<a class="btn btn--outline btn--sm" href="${escapeHtml(config.socials.googleBusinessProfile)}" target="_blank" rel="noopener noreferrer">View Clinic on Google</a>`
    : '';

const socialLinksHtml = (() => {
  const items = [];
  if (config.socials?.instagram && !isPlaceholder(config.socials.instagram)) {
    items.push(
      `<a class="social-link" href="${escapeHtml(config.socials.instagram)}" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg></a>`
    );
  }
  if (config.socials?.facebook && !isPlaceholder(config.socials.facebook)) {
    items.push(
      `<a class="social-link" href="${escapeHtml(config.socials.facebook)}" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg></a>`
    );
  }
  items.push(
    `<a class="social-link" href="${escapeHtml(buildWaHref())}" data-contact-kind="whatsapp" data-track-loc="footer_social" data-wa-base="${escapeHtml(config.contact.whatsappGreeting)}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><svg aria-hidden="true"><use href="#icon-whatsapp"/></svg></a>`
  );
  return items.join('\n            ');
})();

const emailParts = splitEmail(config.DEMO_EMAIL);
const emailAnchorHtml = emailIsPlaceholder
  ? `<span class="demo-placeholder-text">${escapeHtml(config.DEMO_EMAIL)}</span>`
  : `<a href="#contact" data-obf-user="${escapeHtml(emailParts.user)}" data-obf-domain="${escapeHtml(emailParts.domain)}">${escapeHtml(emailParts.display)}</a>`;

const agencyParts = splitEmail(config.agency?.email || config.DEMO_EMAIL);
const agencyContactHtml = agencyEmailIsPlaceholder
  ? `<span class="demo-placeholder-text">${escapeHtml(config.agency?.email || config.DEMO_EMAIL)}</span>`
  : `<a href="#contact" data-obf-user="${escapeHtml(agencyParts.user)}" data-obf-domain="${escapeHtml(agencyParts.domain)}">${escapeHtml(agencyParts.display)}</a>`;

const footerCreditHtml = config.DEMO_MODE
  ? `<p><span data-i18n="creditLabel">${escapeHtml(i18n['en-IN'].creditLabel)}</span> ${escapeHtml(config.agency.name)}, ${agencyContactHtml}</p>`
  : `<p>Website managed by ${escapeHtml(config.agency.name)}</p>`;

const hoursRowsHtml = config.hours.rows
  .map(
    (r, idx) => `<tr>
                  <th scope="row" data-i18n="hoursDay${idx + 1}">${escapeHtml(r.days)}</th>
                  <td data-i18n="hoursTime${idx + 1}">${escapeHtml(r.time)}</td>
                </tr>`
  )
  .join('\n                ');

const footerHoursHtml = config.hours.rows
  .map(
    (r, idx) =>
      `<p class="footer-hours"><span data-i18n="hoursDay${idx + 1}">${escapeHtml(r.days)}</span><br><span data-i18n="hoursTime${idx + 1}">${escapeHtml(r.time)}</span></p>`
  )
  .join('\n          ');

const timeSlotChipsHtml = (config.timeSlots || [])
  .map(
    (slot) => `<label class="chip-option">
                    <input type="radio" name="preferred-time" value="${escapeHtml(slot.value)}" data-slot-id="${escapeHtml(slot.id)}">
                    <span data-i18n="slot_${escapeHtml(slot.id)}">${escapeHtml(slot.en)}</span>
                  </label>`
  )
  .join('\n                  ');

// D5: Build exact enabled processors list for privacy.html
const privacyProcessors = [
  '<li><strong>Website hosting and form storage:</strong> Netlify (handles site delivery and callback form submissions).</li>',
];
if (config.leadDelivery?.googleSheet) {
  privacyProcessors.push(
    '<li><strong>Enquiry log sheet:</strong> Google Sheets via Google Apps Script (stores enquiries for clinic follow-up).</li>'
  );
}
if (config.leadDelivery?.telegram) {
  privacyProcessors.push(
    '<li><strong>Instant owner notification:</strong> Telegram Bot API (notifies the clinic desk of new enquiries).</li>'
  );
}
if (config.leadDelivery?.whatsappCloud) {
  privacyProcessors.push(
    '<li><strong>WhatsApp owner alert:</strong> Meta WhatsApp Cloud API (notifies the clinic owner of new enquiries).</li>'
  );
}
if (config.tracking?.provider && config.tracking.provider !== 'none' && config.tracking.host) {
  privacyProcessors.push(
    `<li><strong>Aggregate analytics (cookieless):</strong> ${escapeHtml(config.tracking.provider)} (${escapeHtml(config.tracking.host)}). Respects browser Do Not Track.</li>`
  );
} else {
  privacyProcessors.push('<li><strong>Analytics:</strong> None enabled on this site.</li>');
}
privacyProcessors.push(
  '<li><strong>Maps:</strong> Google Maps loads only if you click “Load Interactive Map”. Once loaded, Google’s own privacy terms apply.</li>'
);

// Clean & rebuild dist/
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'css'), { recursive: true });
fs.mkdirSync(path.join(DIST, 'js'), { recursive: true });
const copyRecursive = (src, dst) => {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
};
// Copy assets/ excluding source/ masters
for (const entry of fs.readdirSync(path.join(ROOT, 'assets'), { withFileTypes: true })) {
  if (entry.name === 'source') continue;
  copyRecursive(path.join(ROOT, 'assets', entry.name), path.join(DIST, 'assets', entry.name));
}

// E3: Minify CSS & JS with esbuild and emit content-hashed filenames
const hashOf = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);

const cssResult = await esbuild.build({
  entryPoints: [path.join(ROOT, 'css', 'style.css')],
  minify: true,
  bundle: false,
  write: false,
  loader: { '.css': 'css' },
});
const cssBytes = cssResult.outputFiles[0].contents;
const cssFile = `style.${hashOf(cssBytes)}.css`;
fs.writeFileSync(path.join(DIST, 'css', cssFile), cssBytes);

const runtimeConfig = {
  demoMode: config.DEMO_MODE,
  showDemoRibbon: config.SHOW_DEMO_RIBBON,
  brandName: config.brand.name,
  brandShort: config.brand.shortName,
  fullLocation,
  waIsPlaceholder,
  phoneIsPlaceholder,
  emailIsPlaceholder,
  whatsappNumber: config.WHATSAPP_NUMBER,
  whatsappGreeting: config.contact.whatsappGreeting,
  whatsappGreetingHi: config.contact.whatsappGreetingHi || config.contact.whatsappGreeting,
  phoneDisplay: config.contact.phoneDisplay,
  emailDisplay: config.DEMO_EMAIL,
  mapEmbedUrl,
  directionsUrl,
  hours: {
    timezone: config.hours.timezone || 'Asia/Kolkata',
    schedule: config.hours.schedule || {},
  },
  timeSlots: config.timeSlots || [],
  form: {
    provider: config.form.provider,
    action: config.form.action,
    name: config.form.name,
    policyVersion: config.form.policyVersion,
  },
  tracking: config.tracking || { provider: 'none', host: '', siteId: '' },
};

const configRaw = `window.__SITE_CONFIG__=${JSON.stringify(runtimeConfig)};window.__I18N__=${JSON.stringify(i18n)};`;
const configFile = `config.${hashOf(Buffer.from(configRaw, 'utf8'))}.js`;
fs.writeFileSync(path.join(DIST, 'js', configFile), configRaw, 'utf8');

const trackingResult = await esbuild.build({
  entryPoints: [path.join(ROOT, 'js', 'tracking.js')],
  minify: true,
  bundle: false,
  write: false,
});
const trackingBytes = trackingResult.outputFiles[0].contents;
const trackingFile = `tracking.${hashOf(trackingBytes)}.js`;
fs.writeFileSync(path.join(DIST, 'js', trackingFile), trackingBytes);

const mainResult = await esbuild.build({
  entryPoints: [path.join(ROOT, 'js', 'main.js')],
  minify: true,
  bundle: false,
  write: false,
});
const mainBytes = mainResult.outputFiles[0].contents;
const mainFile = `main.${hashOf(mainBytes)}.js`;
fs.writeFileSync(path.join(DIST, 'js', mainFile), mainBytes);

// Replacements dictionary
const replacements = {
  SITE_URL: config.SITE_URL,
  ROBOTS_META: robotsMetaHtml,
  HERO_PRELOAD_HTML: heroPreloadHtml,
  CSS_FILE: `css/${cssFile}`,
  CONFIG_JS_FILE: `js/${configFile}`,
  TRACKING_JS_FILE: `js/${trackingFile}`,
  MAIN_JS_FILE: `js/${mainFile}`,
  BRAND_NAME: escapeHtml(config.brand.name),
  BRAND_SHORT: escapeHtml(config.brand.shortName),
  BRAND_TAGLINE: escapeHtml(config.brand.tagline),
  THEME_COLOR: escapeHtml(config.brand.themeColor),
  FULL_LOCATION: escapeHtml(fullLocation),
  STREET: escapeHtml(config.location.street),
  LANDMARK_HTML: landmarkHtml,
  PHONE_DISPLAY: escapeHtml(config.contact.phoneDisplay),
  TEL_HREF: escapeHtml(telHref),
  WA_DEFAULT_BASE: escapeHtml(config.contact.whatsappGreeting),
  WA_DEFAULT_HREF: escapeHtml(buildWaHref()),
  WA_CHECKUP_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about General Check-up and Cleaning')),
  WA_WHITENING_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about Teeth Whitening')),
  WA_BRACES_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about Braces and Aligners')),
  WA_RCT_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about Root Canal Treatment')),
  WA_IMPLANTS_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about Dental Implants')),
  WA_KIDS_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about Kids Dentistry')),
  EMAIL_DISPLAY_HTML: emailAnchorHtml,
  FOOTER_CREDIT_HTML: footerCreditHtml,
  HOURS_TOPBAR: escapeHtml(config.hours.topBar),
  HOURS_CARD_TITLE: escapeHtml(config.hours.cardTitle),
  HOURS_CARD_SUBTITLE: escapeHtml(config.hours.cardSubtitle),
  HOURS_ROWS_HTML: hoursRowsHtml,
  FOOTER_HOURS_HTML: footerHoursHtml,
  TIME_SLOT_CHIPS_HTML: timeSlotChipsHtml,
  HERO_MEDIA_HTML: heroMediaHtml,
  CLINIC_PICTURE_HTML: clinicPictureHtml,
  DOCTOR_PICTURE_HTML: doctorPictureHtml,
  DOCTOR_NAME: escapeHtml(config.doctor.name),
  DOCTOR_CREDENTIALS: escapeHtml(config.doctor.credentials),
  DOCTOR_REG_COUNCIL: escapeHtml(config.doctor.regCouncil || ''),
  DOCTOR_REG_NO: escapeHtml(config.doctor.regNo || ''),
  DOCTOR_SPECIALISATION: escapeHtml(config.doctor.specialisation),
  DOCTOR_LANGUAGES: escapeHtml(config.doctor.languages),
  DOCTOR_NOTE_HTML: doctorNoteHtml,
  FORM_NAME: escapeHtml(config.form.name),
  FORM_ACTION: escapeHtml(config.form.action),
  FORM_CALLBACK_NOTE: escapeHtml(config.form.callbackNote),
  POLICY_VERSION: escapeHtml(config.form.policyVersion),
  MAP_EMBED_URL: escapeHtml(mapEmbedUrl),
  DIRECTIONS_URL: escapeHtml(directionsUrl),
  GBP_LINK_HTML: gbpLinkHtml,
  SOCIAL_LINKS_HTML: socialLinksHtml,
  DEMO_BANNER_HTML: demoBannerHtml,
  STATS_HTML: statsHtml,
  JSON_LD_HTML: jsonLdHtml,
  PRIVACY_PROCESSORS_HTML: privacyProcessors.join('\n          '),
  RETENTION_MONTHS: String(config.privacy?.retentionMonths ?? 12),
  BUILD_DATE: new Date().toISOString().slice(0, 10),
  CURRENT_YEAR: String(new Date().getFullYear()),
  PRIVACY_NOTICE_LINE: config.DEMO_MODE
    ? '<p class="demo-note">Sample clinic privacy notice. Confirm final legal wording with a qualified advisor before launch.</p>'
    : '',
};

const renderTemplate = (tpl) =>
  tpl.replace(/\{\{([A-Z0-9_]+)\}\}/g, (match, key) => {
    if (!(key in replacements)) throw new Error(`Unknown template token: {{${key}}}`);
    return replacements[key];
  });

for (const page of ['index.html', 'privacy.html', '404.html']) {
  const srcFile = path.join(SRC, page);
  if (fs.existsSync(srcFile)) {
    fs.writeFileSync(path.join(DIST, page), renderTemplate(fs.readFileSync(srcFile, 'utf8')), 'utf8');
  }
}

// F1: Fail build if any data-i18n* key in dist/index.html is missing from en-IN or hi-IN
const builtIndex = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const usedKeys = new Set();
for (const m of builtIndex.matchAll(/data-i18n(?:-(?:html|placeholder))?="([^"]+)"/g)) {
  usedKeys.add(m[1]);
}
const missingKeys = [];
for (const key of usedKeys) {
  if (!(key in i18n['en-IN'])) missingKeys.push(`en-IN:${key}`);
  if (!(key in i18n['hi-IN'])) missingKeys.push(`hi-IN:${key}`);
}
if (missingKeys.length) {
  console.error(`[build] FAILED: Missing i18n key(s): ${missingKeys.join(', ')}`);
  process.exit(1);
}

// B3: robots.txt & sitemap.xml
if (config.DEMO_MODE) {
  fs.writeFileSync(path.join(DIST, 'robots.txt'), 'User-agent: *\nDisallow: /\n', 'utf8');
} else {
  fs.writeFileSync(
    path.join(DIST, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${config.SITE_URL}/sitemap.xml\n`,
    'utf8'
  );
  fs.writeFileSync(
    path.join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${config.SITE_URL}/</loc>
    <lastmod>${replacements.BUILD_DATE}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${config.SITE_URL}/privacy.html</loc>
    <lastmod>${replacements.BUILD_DATE}</lastmod>
    <changefreq>yearly</changefreq>
    <priority>0.3</priority>
  </url>
</urlset>
`,
    'utf8'
  );
}

// site.webmanifest
fs.writeFileSync(
  path.join(DIST, 'site.webmanifest'),
  JSON.stringify(
    {
      name: config.brand.name,
      short_name: config.brand.shortName,
      start_url: '/',
      display: 'standalone',
      background_color: '#FAF7F2',
      theme_color: config.brand.themeColor,
      icons: [
        { src: 'assets/icons/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        { src: 'assets/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
      ],
    },
    null,
    2
  ) + '\n',
  'utf8'
);

// D3 + E2 + E3 + B3: Generate _headers dynamically from config (supports umami, plausible, cloudflare)
const isCloudflare = config.tracking?.provider === 'cloudflare';
const analyticsScriptOrigin = isCloudflare
  ? 'https://static.cloudflareinsights.com'
  : config.tracking?.provider && config.tracking.provider !== 'none' && config.tracking.host
    ? (() => {
        try {
          return new URL(config.tracking.host).origin;
        } catch {
          return '';
        }
      })()
    : '';
const analyticsConnectOrigin = isCloudflare ? 'https://cloudflareinsights.com' : analyticsScriptOrigin;

const scriptSrc = ["'self'", analyticsScriptOrigin].filter(Boolean).join(' ');
const connectSrc = ["'self'", analyticsConnectOrigin].filter(Boolean).join(' ');
const csp = [
  "default-src 'self'",
  `script-src ${scriptSrc}`,
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data: https://maps.gstatic.com https://maps.googleapis.com",
  'frame-src https://maps.google.com https://www.google.com',
  `connect-src ${connectSrc}`,
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

const xRobotsLine = config.DEMO_MODE ? '\n  X-Robots-Tag: noindex, nofollow' : '';

const headersContent = `/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Content-Security-Policy: ${csp}${xRobotsLine}
  Cache-Control: public, max-age=0, must-revalidate

/css/*
  Cache-Control: public, max-age=31536000, immutable

/js/*
  Cache-Control: public, max-age=31536000, immutable

/assets/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/assets/images/*
  Cache-Control: public, max-age=604800, must-revalidate

/assets/icons/*
  Cache-Control: public, max-age=604800, must-revalidate
`;

fs.writeFileSync(path.join(DIST, '_headers'), headersContent, 'utf8');
if (fs.existsSync(path.join(ROOT, '_redirects'))) {
  fs.copyFileSync(path.join(ROOT, '_redirects'), path.join(DIST, '_redirects'));
}

// A4: Client-mode hard failure on ANY leftover placeholder, .example, or YOUR NUMBER
if (mode === 'client') {
  const leaks = [];
  for (const page of ['index.html', 'privacy.html', '404.html', 'robots.txt', 'sitemap.xml']) {
    const p = path.join(DIST, page);
    if (!fs.existsSync(p)) continue;
    const text = fs.readFileSync(p, 'utf8');
    const bracketHits = text.match(/\[[A-Z][A-Z0-9\s/_-]{1,}\]/g);
    if (bracketHits) leaks.push(`${page}: bracket placeholder(s) ${[...new Set(bracketHits)].join(', ')}`);
    if (/\.example\b/i.test(text)) leaks.push(`${page}: contains ".example"`);
    if (/YOUR NUMBER/i.test(text)) leaks.push(`${page}: contains "YOUR NUMBER"`);
  }
  if (leaks.length) {
    console.error(`[build:client] FAILED — placeholder values remain in dist:\n  - ${leaks.join('\n  - ')}`);
    process.exit(1);
  }
}

// Run compliance checker automatically on every legacy dental build (demo & client)
{
  const { loadComplianceTerms, scanFilesForCompliance, scanImagesPolicy } = await import('./check-compliance.mjs');
  const terms = loadComplianceTerms(path.join(ROOT, 'config', 'compliance-terms.json'));
  const { findings } = scanFilesForCompliance(
    ['dist/index.html', 'dist/privacy.html'],
    terms,
    { baseDir: ROOT, regulator: 'DENTAL_COUNCIL', mode }
  );
  const imgFile = path.join(ROOT, 'config', 'images.json');
  if (fs.existsSync(imgFile)) {
    findings.push(...scanImagesPolicy(fs.readFileSync(imgFile, 'utf8'), terms, { file: 'config/images.json', mode }));
  }
  const compErrors = findings.filter((f) => f.severity === 'error');
  if (compErrors.length) {
    console.error(`[build:${mode}] COMPLIANCE FAILED (${compErrors.length} error(s)):`);
    for (const f of compErrors) {
      console.error(`  - ${f.file}:${f.line} ${f.ruleId} "${f.match}" — ${f.status}`);
    }
    process.exit(1);
  }
}

console.log(
  `[build:${mode}] OK — dist/ built (legacy dental template, DEMO_MODE=${config.DEMO_MODE}, css=${cssFile}, main=${mainFile}, i18nKeys=${usedKeys.size}, compliance=0 errors)`
);
