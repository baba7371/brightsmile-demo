#!/usr/bin/env node
/**
 * Zero-dependency static site builder for BrightSmile Dental Care.
 * Reads site.config.json + src/* templates and outputs static files to /dist.
 *
 * Usage:
 *   node scripts/build.mjs
 *   SITE_URL=https://my-clinic.netlify.app node scripts/build.mjs
 *   DEMO_MODE=false node scripts/build.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

const rawConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));

// Allow env overrides for CI/Netlify preview builds without mutating config
const siteUrl = (process.env.SITE_URL || rawConfig.SITE_URL || '').replace(/\/+$/, '');
const demoMode =
  process.env.DEMO_MODE !== undefined
    ? process.env.DEMO_MODE === 'true'
    : Boolean(rawConfig.DEMO_MODE);

const config = {
  ...rawConfig,
  SITE_URL: siteUrl,
  DEMO_MODE: demoMode,
};

const isPlaceholder = (val) =>
  typeof val !== 'string' || !val.trim() || /\[[^\]]+\]/.test(val);

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const areaCity = `${config.AREA}, ${config.CITY}`;
const mapQuery = encodeURIComponent(`${config.AREA}, ${config.CITY}`);
const mapEmbedUrl = `https://maps.google.com/maps?q=${mapQuery}&t=&z=13&ie=UTF8&iwloc=&output=embed`;
const directionsUrl =
  config.location?.geo?.lat != null && config.location?.geo?.lng != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${config.location.geo.lat},${config.location.geo.lng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;

const buildWaHref = (msg) => {
  const num = encodeURIComponent(config.WHATSAPP_NUMBER);
  const text = encodeURIComponent(msg || config.contact.whatsappGreeting);
  return `https://wa.me/${num}?text=${text}`;
};

const telHref = `tel:${config.PHONE_E164}`;
const waIsPlaceholder = isPlaceholder(config.WHATSAPP_NUMBER);
const phoneIsPlaceholder = isPlaceholder(config.PHONE_E164);
const emailIsPlaceholder = isPlaceholder(config.DEMO_EMAIL);

// Split email into user/domain tokens so static HTML never exposes raw mailto: to scrapers (F-07)
const splitEmail = (email) => {
  if (!email || !email.includes('@')) return { user: '', domain: '', display: email || '' };
  const [user, domain] = email.split('@');
  return { user, domain, display: `${user} [at] ${domain.replace(/\./g, ' [dot] ')}` };
};
const demoEmailParts = splitEmail(config.DEMO_EMAIL);

// Build Schema.org JSON-LD (D-01, D-02, D-03) — omits geo unless real numeric coords are provided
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
    addressLocality: areaCity,
    addressRegion: config.STATE,
    postalCode: config.POSTAL_CODE,
    addressCountry: config.location.country,
  },
  hasMap: directionsUrl,
  openingHoursSpecification: config.hours.schemaOpeningHours,
};

if (
  config.location?.geo?.lat != null &&
  config.location?.geo?.lng != null &&
  Number.isFinite(Number(config.location.geo.lat)) &&
  Number.isFinite(Number(config.location.geo.lng))
) {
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
if (sameAs.length) {
  localBusinessSchema.sameAs = sameAs;
}

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      q: 'What happens during my first visit?',
      a: 'Your first visit includes a relaxed conversation about your goals, a thorough check-up of your teeth and gums, digital X-rays only if needed, and a clear walkthrough of any recommended next steps.',
    },
    {
      q: 'What should I bring to my appointment?',
      a: 'Please bring a list of any current medications, previous dental X-rays or reports if you have them, and your photo ID or insurance details if you plan to submit a claim.',
    },
    {
      q: 'Do you handle dental emergencies?',
      a: 'We try to accommodate urgent toothaches, swelling, or chipped teeth on the same day during clinic hours. Please call or message on WhatsApp so we can guide you quickly.',
    },
    {
      q: 'At what age should children visit the dentist?',
      a: 'We welcome kids from their very first tooth or around their first birthday. Early, friendly check-ups help children feel comfortable and let us share simple brushing tips with parents.',
    },
    {
      q: 'What payment and insurance options do you accept?',
      a: 'We accept UPI, debit/credit cards, bank transfers, and cash. If you have dental insurance, we provide detailed receipts and treatment notes to support reimbursement claims—check with your provider for coverage details.',
    },
    {
      q: 'How long does a routine cleaning take?',
      a: 'Most check-up and cleaning appointments take about 30 to 45 minutes, depending on how long it has been since your last visit and whether you have questions to discuss.',
    },
  ].map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
};

// Conditional HTML blocks
const demoBannerHtml = config.DEMO_MODE
  ? `<div class="demo-ribbon" role="note">
    <div class="container demo-ribbon__inner">
      <span><strong>Demo Preview:</strong> Sample clinic details &amp; illustrated doctor avatar — replaced with your clinic details at launch.</span>
    </div>
  </div>`
  : '';

const statsHtml = config.stats
  .map(
    (s) => `<div class="stat-item">
            <strong class="stat-item__value">${escapeHtml(s.value)}</strong>
            <span class="stat-item__label">${escapeHtml(s.label)}</span>
          </div>`
  )
  .join('\n          ');

const statsNoteHtml = config.DEMO_MODE
  ? '<p class="stats-note">Sample figures shown for demo purposes only.</p>'
  : '';

// Sample Reviews strictly gated behind DEMO_MODE (H-01: NDC/DCI Ethics compliance)
const demoReviewsSectionHtml = config.DEMO_MODE
  ? `
    <!-- Sample Reviews (strictly gated behind DEMO_MODE=true; omitted on live dentist build) -->
    <section class="section" id="reviews" aria-labelledby="reviews-heading">
      <div class="container">
        <div class="section-header reveal">
          <span class="eyebrow">Demo Only — Sample Feedback</span>
          <h2 id="reviews-heading">Sample Patient Notes (Demo Preview)</h2>
          <p class="section-lead">Illustrative layout preview only. On live Indian dentist websites, publishing patient testimonials may be restricted under NDC/DCI ethics rules — we link to Google Business Profile instead.</p>
          <p class="demo-note">Sample reviews for demo purposes only — hidden when DEMO_MODE is false</p>
        </div>

        <div class="reviews-grid">
          <article class="review-card reveal">
            <div class="review-card__stars" role="img" aria-label="5 out of 5 stars">
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
            </div>
            <p class="review-card__quote">“Sample review text: clear explanations before the check-up and a calm, spotless room made the visit easy to navigate.”</p>
            <div class="review-card__author">
              <span class="review-card__avatar" aria-hidden="true">PS</span>
              <div>
                <span class="review-card__name">Priya S. (sample)</span>
                <span class="review-card__meta">Routine Check-up</span>
              </div>
            </div>
          </article>

          <article class="review-card reveal">
            <div class="review-card__stars" role="img" aria-label="5 out of 5 stars">
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
            </div>
            <p class="review-card__quote">“Sample review text: our child’s first check-up felt friendly and unhurried, with practical brushing guidance for home.”</p>
            <div class="review-card__author">
              <span class="review-card__avatar" aria-hidden="true">RK</span>
              <div>
                <span class="review-card__name">Rohan K. (sample)</span>
                <span class="review-card__meta">Kids Dentistry</span>
              </div>
            </div>
          </article>

          <article class="review-card reveal">
            <div class="review-card__stars" role="img" aria-label="5 out of 5 stars">
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
              <svg aria-hidden="true"><use href="#icon-star"/></svg>
            </div>
            <p class="review-card__quote">“Sample review text: evening timings after work and quick WhatsApp booking saved a lot of phone back-and-forth.”</p>
            <div class="review-card__author">
              <span class="review-card__avatar" aria-hidden="true">AN</span>
              <div>
                <span class="review-card__name">Ananya N. (sample)</span>
                <span class="review-card__meta">Teeth Cleaning</span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>`
  : '';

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
    `<a class="social-link" href="${escapeHtml(buildWaHref())}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><svg aria-hidden="true"><use href="#icon-whatsapp"/></svg></a>`
  );
  return items.join('\n            ');
})();

const emailAnchorHtml = emailIsPlaceholder
  ? `<span class="demo-placeholder-text">${escapeHtml(config.DEMO_EMAIL)}</span>`
  : `<a href="#contact" data-obf-user="${escapeHtml(demoEmailParts.user)}" data-obf-domain="${escapeHtml(demoEmailParts.domain)}">${escapeHtml(demoEmailParts.display)}</a>`;

const creditEmailHtml = emailIsPlaceholder
  ? `<span>${escapeHtml(config.DEMO_EMAIL)}</span>`
  : `<a href="#contact" data-obf-user="${escapeHtml(demoEmailParts.user)}" data-obf-domain="${escapeHtml(demoEmailParts.domain)}">${escapeHtml(demoEmailParts.display)}</a>`;

const hoursRowsHtml = config.hours.rows
  .map(
    (r) => `<tr>
                  <th scope="row">${escapeHtml(r.days)}</th>
                  <td>${escapeHtml(r.time)}</td>
                </tr>`
  )
  .join('\n                ');

const footerHoursHtml = config.hours.rows
  .map((r) => `<p class="footer-hours">${escapeHtml(r.days)}<br>${escapeHtml(r.time)}</p>`)
  .join('\n          ');

const replacements = {
  DEMO_MODE: String(config.DEMO_MODE),
  SITE_URL: config.SITE_URL,
  BRAND_NAME: escapeHtml(config.brand.name),
  BRAND_SHORT: escapeHtml(config.brand.shortName),
  BRAND_SUB: escapeHtml(config.brand.subName),
  BRAND_TAGLINE: escapeHtml(config.brand.tagline),
  THEME_COLOR: escapeHtml(config.brand.themeColor),
  AREA: escapeHtml(config.AREA),
  CITY: escapeHtml(config.CITY),
  AREA_CITY: escapeHtml(areaCity),
  STATE: escapeHtml(config.STATE),
  POSTAL_CODE: escapeHtml(config.POSTAL_CODE),
  STREET: escapeHtml(config.location.street),
  LANDMARK: escapeHtml(config.location.landmark),
  PHONE_DISPLAY: escapeHtml(config.contact.phoneDisplay),
  TEL_HREF: escapeHtml(telHref),
  WA_DEFAULT_HREF: escapeHtml(buildWaHref()),
  WA_CHECKUP_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about General Check-up and Cleaning')),
  WA_WHITENING_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about Teeth Whitening')),
  WA_BRACES_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about Braces and Aligners')),
  WA_RCT_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about Root Canal Treatment')),
  WA_IMPLANTS_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about Dental Implants')),
  WA_KIDS_HREF: escapeHtml(buildWaHref('Hi, I would like to ask about Kids Dentistry')),
  EMAIL_DISPLAY_HTML: emailAnchorHtml,
  CREDIT_LABEL: escapeHtml(config.credit.label),
  CREDIT_NAME: escapeHtml(config.credit.name),
  CREDIT_EMAIL_HTML: creditEmailHtml,
  HOURS_TOPBAR: escapeHtml(config.hours.topBar),
  HOURS_CARD_TITLE: escapeHtml(config.hours.cardTitle),
  HOURS_CARD_SUBTITLE: escapeHtml(config.hours.cardSubtitle),
  HOURS_ROWS_HTML: hoursRowsHtml,
  FOOTER_HOURS_HTML: footerHoursHtml,
  DOCTOR_NAME: escapeHtml(config.doctor.name),
  DOCTOR_CREDENTIALS: escapeHtml(config.doctor.credentials),
  DOCTOR_REG_NO: escapeHtml(config.doctor.regNo),
  DOCTOR_SPECIALISATION: escapeHtml(config.doctor.specialisation),
  DOCTOR_LANGUAGES: escapeHtml(config.doctor.languages),
  DOCTOR_SAMPLE_NOTE: escapeHtml(config.doctor.sampleNote),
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
  STATS_NOTE_HTML: statsNoteHtml,
  DEMO_REVIEWS_SECTION_HTML: demoReviewsSectionHtml,
  JSON_LD_BUSINESS: JSON.stringify(localBusinessSchema, null, 2),
  JSON_LD_FAQ: JSON.stringify(faqSchema, null, 2),
  BUILD_DATE: new Date().toISOString().slice(0, 10),
  CURRENT_YEAR: String(new Date().getFullYear()),
  PRIVACY_POLICY_STATUS_BANNER: config.DEMO_MODE
    ? '<p class="demo-note">Template notice: verify final legal wording with a qualified Indian legal advisor before launching a live clinic website.</p>'
    : '',
};

const renderTemplate = (tpl) =>
  tpl.replace(/\{\{([A-Z0-9_]+)\}\}/g, (match, key) => {
    if (!(key in replacements)) {
      throw new Error(`Unknown template token: {{${key}}}`);
    }
    return replacements[key];
  });

const copyRecursive = (src, dst) => {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
};

// Clean & rebuild dist/
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

// Render HTML pages from src/
for (const page of ['index.html', 'privacy.html', '404.html']) {
  const srcFile = path.join(SRC, page);
  if (!fs.existsSync(srcFile)) continue;
  const rendered = renderTemplate(fs.readFileSync(srcFile, 'utf8'));
  fs.writeFileSync(path.join(DIST, page), rendered, 'utf8');
}

// Copy static directories
copyRecursive(path.join(ROOT, 'css'), path.join(DIST, 'css'));
copyRecursive(path.join(ROOT, 'js'), path.join(DIST, 'js'));
copyRecursive(path.join(ROOT, 'assets'), path.join(DIST, 'assets'));

// Emit runtime config JS (zero inline scripts → strict CSP safe!)
const runtimeConfig = {
  demoMode: config.DEMO_MODE,
  brandName: config.brand.name,
  waIsPlaceholder,
  phoneIsPlaceholder,
  emailIsPlaceholder,
  whatsappNumber: config.WHATSAPP_NUMBER,
  phoneDisplay: config.contact.phoneDisplay,
  emailDisplay: config.DEMO_EMAIL,
  mapEmbedUrl,
  directionsUrl,
  form: {
    provider: config.form.provider,
    action: config.form.action,
    name: config.form.name,
    policyVersion: config.form.policyVersion,
  },
  stats: config.stats,
};
fs.writeFileSync(
  path.join(DIST, 'js', 'config.js'),
  `window.__SITE_CONFIG__ = ${JSON.stringify(runtimeConfig, null, 2)};\n`,
  'utf8'
);

// Generate robots.txt, sitemap.xml, site.webmanifest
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

fs.writeFileSync(
  path.join(DIST, 'site.webmanifest'),
  JSON.stringify(
    {
      name: config.brand.name,
      short_name: config.brand.shortName,
      start_url: '/',
      display: 'standalone',
      background_color: '#FFFFFF',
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

// Copy _headers and _redirects if present
for (const file of ['_headers', '_redirects']) {
  const srcPath = path.join(ROOT, file);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, path.join(DIST, file));
  }
}

console.log(`Built dist/ (DEMO_MODE=${config.DEMO_MODE}, SITE_URL=${config.SITE_URL})`);
