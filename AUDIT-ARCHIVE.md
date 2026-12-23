# Technical, UX, SEO, Security & Conversion Audit

**Date:** 2026-12-22 *(Updated: 2026-12-23 — full history, both templates, and screenshots)*
**Workspace Audited:** `d:\cliclin-demo`
**Live Dental Demo:** `https://bsdc-dental-demo.netlify.app/` *(Netlify project: `bsdc-dental-demo`; GitHub: `origin/main` at `8f98e66`)*
**Templates Included:**
1. **BrightSmile Dental Care (`dental`)** — Complete, audited, redesigned, Dental Council compliance patched, live deployed.
2. **Arogya Clinic (`doctor`)** — Complete NMC-compliant second template with 4 specialty presets, A5 printable QR card, CSV onboarding converter, and compliance engine.
3. **Pinnacle Academy** (coaching institute) — **NOT FOUND in workspace.** Zero findings are fabricated for Pinnacle Academy.

**Important Measurement Limitations (do not guess):**
- `evaluate_script` is blocked by browser permission policy, so exact `scrollWidth`, `naturalWidth`, and live Core Web Vitals (`LCP`, `CLS`, `INP`, `TBT`) in milliseconds could not be extracted via JS/throttled trace. File sizes, gzip transfer weights, and CSS contrast ratios are exact calculations.
- In Section L, official URLs for Indian dental clinics and coaching institutes were retrieved via search, **but live page-speed/UX audits of those 10+ external sites were not run.** No competitor speed metrics are invented.
- Legal/regulatory notes (DPDP Act 2023, NDC/DCI Ethics, CCPA 2024) are **not legal advice** — verify with a qualified lawyer or respective regulatory body before launching client sites.

---

## Executive Severity Summary (BrightSmile Dental Care)

| Severity | Count | Key Blockers |
|---|---|---|
| **P0 (Critical)** | 5 | Broken `wa.me` placeholders (×13), arbitrary `tel:[REDACTED_PHONE]` (×6), `immutable` 1-year cache on unhashed assets, missing DPDP privacy policy/consent, unreviewed NDC/DCI testimonial risk for live dentists |
| **P1 (High)** | 13 | `320px` horizontal overflow & clipped WhatsApp FAB, `360×640` hero photo below fold, mobile menu focus-trap escape, `aria-prohibited-attr` Lighthouse failure (×3), weak form validation (`0000000000`, 500-char name, no Sunday guard, no double-submit flag, Netlify-only `fetch('/')`), inline `onload=` breaking CSP, missing `CSP`/`HSTS`/`frame-ancestors`, 6 measured contrast failures, missing "Get Directions" CTA, NAP/geo mismatch, zero centralized config |
| **P2 (Medium)** | 13 | Landscape `640×360` header+bar crowding, `1536px` `<select>` truncation, `320px` map iframe sizing, tap targets `< 44px`, unminified CSS/JS, Google Fonts latency + IP leak, eager Google Maps third-party load on scroll, missing `srcset`/AVIF, missing `FAQPage` schema, missing `404.html`/`_redirects`/`manifest`/`apple-touch-icon`, CSS compatibility gaps (`dvh`, `backdrop-filter`, `grid-template-rows`), zero analytics/UTM/webhook pipeline |
| **P3 (Low)** | 6 | Unused `#icon-map-pin` symbol, unused `counter-reset: step`, inline `style=` (×2), static/future `sitemap.xml` date & `.example` OG URL, no `.gitignore`/Git/linters, no `hreflang`/regional language option |

---

## A. Functionality

| ID | Sev | Location | Issue | Business Impact | Exact Fix |
|---|---|---|---|---|---|
| **A-01** | **P0** | `index.html` (13 links, e.g. lines 181, 240, 297, 315, 333, 351, 369, 387, 770, 916, 971, 1012, 1026) | Every WhatsApp button points to `https://wa.me/[KEEP%20THIS%20DEMO%20ONLY]?text=...`. | If a prospect taps ANY WhatsApp CTA during a live pitch, WhatsApp opens an invalid-number error screen. Instant loss of credibility. | For demo pitches, either wire to a real demo WhatsApp Business number with an explicit `"Demo — do not send patient info"` greeting, OR intercept demo links with a modal explaining it connects to the clinic's WhatsApp on launch. For live clients, use `https://wa.me/91XXXXXXXXXX?text=...` (digits only, country code included). |
| **A-02** | **P0** | `index.html` (6 links: lines 173, 244, 753, 912, 996, 1022) & JSON-LD line 55 | `tel:[REDACTED_PHONE]` is a real-looking 10-digit Indian mobile pattern while display text says `+91 98XXX XXXXX`. | Tapping Call Now on a phone dials a stranger or dead line; in real deployments, missing a single occurrence breaks call tracking. | On demo sites, show a non-dialling notice modal or remove active `tel:` dial until a real client number is configured. On live sites, drive all `tel:` links from a single config value in E.164 format (`+91XXXXXXXXXX`). |
| **A-03** | **P1** | `js/main.js:68-120`, `index.html:196-225` | **Mobile menu lacks a focus trap.** Pressing `Tab` a 9th time from `Book Appointment` escapes behind the open menu onto `Book on WhatsApp` inside `<main>`. | Fails keyboard accessibility and confuses screen-reader / switch-control users on mobile & zoomed desktop. | While menu is open: (1) trap `Tab`/`Shift+Tab` between `nav-toggle` and the last link inside `#site-nav`; (2) toggle `inert` on `<main>` and `<footer>` (with `aria-hidden="true"` fallback for older browsers). |
| **A-04** | **P1** | `js/main.js:343-348`, `index.html:810-819` | Phone regex accepts invalid dummy numbers like `0000000000` (verified in live browser test). Also accepts `1111111111` or `1234567890` and international junk with letters. | Clinic staff waste time calling fake/mistyped numbers; raises junk lead rate. | Reject repeated digits (`/^(\d)\1+$/`) and validate Indian mobile numbers cleanly (`^(?:\+91|91|0)?[6-9]\d{9}$` after stripping spaces/hyphens), with a fallback note if international patients need to call. |
| **A-05** | **P1** | `index.html:790, 797, 811, 861` | Zero `maxlength` attributes on `name`, `phone`, `message`, or `bot-field`. Confirmed live: typing **500 characters** into `Full Name` was accepted and submitted. | Bots and accidental pastes can flood Netlify Forms / Sheets / WhatsApp alerts with megabyte payloads, breaking formatting or hitting webhook size limits. | Add `maxlength="80"` on `name`, `maxlength="16"` on `phone`, `maxlength="600"` on `message`, `maxlength="100"` on `bot-field`, plus server/webhook truncation before sending alerts. |
| **A-06** | **P1** | `js/main.js:350-355`, `index.html:824-832` | `preferred-date` allows Sundays (`2026-12-27` accepted with no notice, though hours state `Sunday: By appointment`) and has no `max` date cap (users can request year `2099`). | Patients book closed slots expecting walk-in confirmation; creates friction and back-and-forth calls. | Add `max` (+90 days from today) in JS; if `new Date(value + 'T00:00:00').getDay() === 0`, show an inline helper note (`"Sunday visits are by prior confirmation only."`) rather than a dead block. |
| **A-07** | **P1** | `js/main.js:405-445` | **Double-submit race via keyboard Enter & missing email field note:** Setting `submitBtn.disabled = true` stops mouse double-clicks, but pressing `Enter` in a text input while a `fetch` is in flight can still fire `submit` in some browsers. Also, there is no Email field (intentional low-friction choice — good, just verify client does not need email auto-reply). | Duplicate form submissions trigger duplicate WhatsApp/email owner alerts and clutter Google Sheets. | Add an `let isSubmitting = false;` guard at the top of the `submit` handler; reset it inside `.finally()`. |
| **A-08** | **P1** | `js/main.js:420-440` | Form `fetch('/', ...)` only works on **Netlify Forms**. On Vercel, Cloudflare Pages, or local Python server it returns HTTP `501`/`405` and displays `"If you are viewing this demo locally without Netlify..."` to real visitors if a network error ever happens in production. | Deploying to Vercel/Cloudflare Pages silently breaks lead capture — the #1 revenue feature of the site. | Abstract form submission endpoint into config (`FORM_ENDPOINT`). Never show developer/demo text (`"without Netlify"`) to live visitors; show a clean WhatsApp/Call fallback link instead. Check `form.querySelector('[name="bot-field"]').value` client-side too (silent fake success for obvious bots, in addition to Netlify's server-side honeypot). |
| **A-09** | **P2** | `index.html:959-969` | Social media icons (Instagram, Facebook) link to `#contact` instead of real profiles or `aria-disabled` placeholders. | Confuses users clicking social icons who expect to see clinic photos/Reels. | Hide unused social icons on live sites until URLs exist, or keep them clearly marked as placeholders in demo mode. |
| **A-10** | **P2** | `js/main.js:181-208` | Scroll-reveal uses `opacity: 0` on initial paint until IntersectionObserver fires. Jumping straight to an anchor or capturing a full-page screenshot shows blank sections mid-page. | On slow mid-range Android devices or rapid flick-scrolling, users briefly see white gaps where content should be. | Reduce initial offset (`translateY(10px)`), raise observer margin (`rootMargin: '0px 0px 120px 0px'`), and consider removing `.reveal` from above-the-fold and high-intent sections (`#services`, `#contact`, `#location`). |
| **A-11** | **P2** | `index.html:1009-1030` | **Redundant WhatsApp floating action button on mobile.** At `360px`–`414px`, users see the hero `Book on WhatsApp` CTA, the sticky bottom bar `WhatsApp` button, AND the circular floating WhatsApp button simultaneously (3 WhatsApp CTAs + 2 Call CTAs in one screen). | Clutters small mobile screens and covers the bottom-right corner of the hero photo, step cards, and stats disclaimer while scrolling. | **Hide `.fab-whatsapp` below `768px`** (since `.mobile-bar` already provides persistent one-tap Call + WhatsApp) and keep `.fab-whatsapp` only on tablet/desktop (`>= 768px`). |
| **A-12** | **P2** | `index.html:860-868` | Form success/error banner (`#form-status`) renders below the submit button. On short mobile screens, the virtual keyboard or scrolled position can hide it. | Users think the submit button did nothing and tap repeatedly or leave. | After showing `#form-status`, call `statusEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' })` and move focus (`tabindex="-1"`, `statusEl.focus()`) so both visual and screen-reader users get immediate confirmation. |

---

## B. Responsive & Cross-Browser

**Viewport Matrix (verified in live Chromium emulation):**

| Viewport | Status | Verified Findings |
|---|---|---|
| **320×568** | **FAIL** | **Horizontal overflow across entire page** — blank vertical strip down right edge beyond `<header>`, sections, stats strip, and `<footer>`. Floating WhatsApp button is clipped off the right edge. Map iframe fails to fill its pale-blue container (empty space right/bottom). Trust chips pushed below fold. |
| **360×640** | **FAIL** | Hero photo is **0px visible above the fold**. Second row of trust chips (`Digital X-ray`, `Family-friendly`) is partially occluded behind `.mobile-bar`. Eyebrow wraps awkwardly (`[CITY /` / `AREA]`). Floating WhatsApp button peeks beneath the open mobile menu drawer. |
| **390×844** | **PASS (minor)** | No overflow. Eyebrow fits on 1 line; trust chips wrap `2+1`; hero photo visible above bottom bar, but floating WhatsApp button overlaps bottom-right corner of hero photo. |
| **414×896** | **PASS (minor)** | No overflow. Same minor FAB overlap on hero photo corner. |
| **768×1024** | **PASS (minor)** | No overflow; footer cleanly `2×2`; hours `10:00 AM – 8:00 PM` on 1 line. Reviews wraps 3 cards to `2+1`. |
| **1024×768** | **PASS** | No overflow; single-line header nav; balanced grids. |
| **1280×800** | **PASS** | No overflow; footer bottom text clears floating WhatsApp button cleanly; form input heights aligned. |
| **1536×864** | **PASS (minor)** | No overflow. In `#contact`, selected `<select>` option `General Check-up and Cleaning` truncates visually (`General Check-up and Cleani`) next to the chevron. |
| **640×360 (landscape)** | **FAIL (tight)** | Sticky header (`72px`) + sticky bottom bar (`68px`) consume **~39–40%** of the `360px` viewport height. Hero CTAs, trust chips, and photo are all below the fold. Mobile nav drawer scrolls cleanly via keyboard Tab. |

| ID | Sev | Location | Issue | Business Impact | Exact Fix |
|---|---|---|---|---|---|
| **B-01** | **P1** | `css/style.css:67-76`, `css/style.css:1319-1350`, `css/style.css:1419-1425`, `css/style.css:1563` | **`320px` horizontal overflow** caused by wide non-wrapping elements (`.btn { white-space: nowrap; }`, `.hours-table td { white-space: nowrap; }`, `.location-card` / grid children missing `min-width: 0`) combined with `overflow-x: hidden` only on `body` (not `html`). | On budget Android phones (`320px`–`340px` or zoomed viewports), the site looks broken/shifted right and the WhatsApp button gets clipped off-screen. | Add `overflow-x: clip;` on `html, body` (never breaks `position: sticky`), add `min-width: 0;` to `.grid > *` cards (`.location-card`, `.form-card`, `.contact-info`, `.map-wrap`), allow `.btn` text wrapping below `360px` (`white-space: normal;`), and allow `.hours-table td { white-space: normal; }` below `360px`. Add `width: 100%; height: 100%;` explicitly on `.map-wrap iframe` (`css/style.css:1443`). |
| **B-02** | **P1** | `css/style.css:536-640`, `index.html:230-275` | At `360×640` (common mid-range Android viewport after Chrome address bar), the hero image is **completely below the fold** and trust chips collide with `.mobile-bar`. | Visitors see text + buttons with zero visual proof of a clean clinic; bounce rate rises on cold WhatsApp/Google ads traffic. | Tighten mobile hero vertical padding (`padding-block: 1.5rem 2rem;`), reduce `h1` clamp min to `1.85rem`, keep hero CTAs side-by-side in a 2-column compact row at `>= 360px`, shorten eyebrow text, and place a compact `16:9` hero image preview above or right below CTAs on mobile so photo + H1 + CTAs fit inside `640px`. |
| **B-03** | **P2** | `css/style.css:1591-1616`, `css/style.css:382-391` | **Landscape phones (`640×360`):** Fixed header + bottom bar consume ~40% of screen height. | Barely ~215px remains to read content or fill the form. | Add `@media (max-height: 480px) and (orientation: landscape) { .site-header { position: static; } .mobile-bar { display: none; } .fab-whatsapp { bottom: 1rem; } }` and tighten `--header-height` on short viewports. |
| **B-04** | **P2** | `css/style.css:1280-1285`, `index.html:841-854` | `<select id="service">` option `General Check-up and Cleaning` truncates at desktop `1536px` because `.form-grid--2` splits the column too narrowly with horizontal padding + native chevron. | Looks sloppy on large laptops used by clinic owners during pitches. | Shorten option text to `Check-up & Cleaning` (keep full text in value or label) OR stack `Preferred Date` and `Service` wider (`grid-template-columns: 0.8fr 1.2fr;` or single-column field inside `.form-card`). |
| **B-05** | **P2** | `css/style.css:325, 349, 1518-1519` | **Tap targets under `44×44px`:** `.btn--sm` (`min-height: 40px`) and footer `.social-link` (`40×40px`). Text links in top bar / footer / service cards lack padded `44px` hit height. | Mis-taps on Android thumbs; violates Apple HIG (`44pt`) and weakens WCAG 2.2 SC 2.5.8 comfort. | Increase `.btn--sm` to `min-height: 44px;`, `.social-link` to `44×44px`, and give `.service-card__link` `min-height: 44px;` and `.footer-links a` `padding-block: 0.35rem;`. |
| **B-06** | **P2** | `css/style.css:63, 96, 387-388, 491, 638, 1153-1158` | **Cross-browser / older Android CSS gaps:** `dvh` (`css/style.css:491`) has no `100vh` fallback (breaks in Chrome `<108`, Safari `<15.4`, older Samsung Internet); `backdrop-filter` (`lines 387, 1605`) causes scroll jank/repaint cost on low-end Snapdragon/MediaTek Android GPUs; `grid-template-rows: 0fr` animation fails silently in Safari `<16`/older Samsung Internet; `input[type="date"]` displays empty blank box on iOS Safari without visual cue; `200%` browser zoom not programmatically re-verified (should be checked on real Safari/Samsung Internet). | Broken drawer height or choppy scroll on 3–4 year old Indian Android phones. | Add `max-height: calc(100vh - var(--header-height));` immediately before `100dvh`; drop `backdrop-filter` in favor of crisp solid `rgba(255,255,255,0.98)` (zero GPU blur cost); add a `"Date (DD-MM-YYYY)"` hint for iOS Safari `<input type="date">`; manually test **200% zoom** in Chrome/Firefox/Safari before launch. |

---

## C. Performance (Target: Lighthouse Mobile 90+)

### Measured Local File Weights (exact)

| File | Raw | Gzip Transfer | Notes |
|---|---|---|---|
| `index.html` | `51,708 B` (`50.5 KB`) | `11,102 B` (`10.8 KB`) | Contains ~10 KB inline SVG sprite + duplicated markup |
| `css/style.css` | `35,679 B` (`34.8 KB`) | `6,332 B` (`6.2 KB`) | Unminified |
| `js/main.js` | `15,286 B` (`14.9 KB`) | `4,030 B` (`3.9 KB`) | Unminified |
| `assets/icons/favicon.svg` | `547 B` | `328 B` | Crisp |
| `assets/images/hero-dental.webp` | `43,950 B` (`42.9 KB`) | N/A (already compressed) | `960×720` — preloaded |
| `assets/images/clinic-interior.webp` | `44,626 B` (`43.6 KB`) | N/A | `960×720` — lazy |
| `assets/images/doctor-avatar.webp` | `8,028 B` (`7.8 KB`) | N/A | `320×320` — lazy |
| **Total local runtime (no fonts/Maps)** | **`195.1 KB`** | **`115.6 KB`** | **Excellent base weight** |
| *External Google Fonts (2 families × 6 weights)* | *Unmeasured (est. ~60–120 KB woff2 + 2 CSS)* | — | 2 external origins + TLS handshake |
| *External Google Maps `<iframe>`* | *Unmeasured (est. ~500 KB–1.2 MB JS/tiles)* | — | Triggers network requests when scrolled near bottom |

*Note: Exact simulated slow-4G `LCP`, `CLS`, `INP`, and `TBT` timings were NOT measurable because `evaluate_script` and throttled WebPageTest/trace tools were unavailable. Run Lighthouse Mobile (slow 4G, 4× CPU slowdown) on the live Netlify URL after fixes to record exact numbers.*

| ID | Sev | Location | Issue | Business Impact | Exact Fix |
|---|---|---|---|---|---|
| **C-01** | **P0** | `netlify.toml:12-15` | `Cache-Control: public, max-age=31536000, immutable` on `/assets/*` with **unhashed filenames** (`hero-dental.webp`, `doctor-avatar.webp`). | When you swap a client's logo or photo using the same filename, returning visitors see the old clinic photo for up to **1 year**. | Change `/assets/*` to `public, max-age=604800, must-revalidate` (or use versioned filenames like `hero-dental.v2.webp` / `?v=2` before enabling `immutable`). |
| **C-02** | **P2** | `index.html:289-297`, `index.html:415-423`, `index.html:427-434` | Images lack `srcset` / `sizes` and AVIF `<picture>` fallbacks. A `360px` phone downloads `960×720` (`43 KB`) when `480px`–`640px` suffices. | Wastes 4G data and slows mobile LCP on throttled networks. | Generate `480w`, `720w`, `960w` WebP (+ optional AVIF) variants; use `<img srcset="...480.webp 480w, ...960.webp 960w" sizes="(max-width: 767px) 100vw, 48vw">`. |
| **C-03** | **P2** | `index.html:35-41` | Google Fonts loads **2 families × 6 weights** (`Inter` 400/500/600 + `Poppins` 500/600/700) from external origins (`fonts.googleapis.com` + `fonts.gstatic.com`). | Adds DNS + TLS + CSS waterfall on Indian 4G, causes font-swap layout shift if metrics mismatch, and sends visitor IPs to Google (privacy). | Trim to **4 weights max** (`Poppins` 600, 700 + `Inter` 400, 600) and **self-host Latin-subset `.woff2`** files under `/assets/fonts/` with `font-display: swap` + `preload` for the hero heading font (`Poppins 700`). |
| **C-04** | **P2** | `index.html:925-934` | Google Maps `<iframe>` downloads heavy JS, styles, tiles, and cookies as soon as the user scrolls near `#location` — even if they never touch the map. | Major byte spike and main-thread hit on mid-range Android phones. | Replace with a **click-to-load static map facade**: show a lightweight WebP map preview + `"Load interactive map"` + `"Get Directions"` buttons; inject the `<iframe>` only on user click. |
| **C-05** | **P2** | `css/style.css`, `js/main.js` | Unminified CSS (`34.8 KB` raw) and JS (`14.9 KB` raw). Unused `#icon-map-pin` SVG symbol (`index.html:143`) and dead `counter-reset: step;` (`css/style.css:942`). | Minor parse/transfer overhead; signals lack of production polish to technical reviewers. | Ship optional `.min.css`/`.min.js` build script (e.g. `esbuild` / `lightningcss` run locally before deploy while keeping repo zero-build!) and delete unused `#icon-map-pin` and `counter-reset: step`. |
| **C-06** | **P2** | `css/style.css:387-388, 1605-1606` | `backdrop-filter: blur(12px)` on sticky header and `blur(10px)` on sticky mobile bar. | Forces compositing blur recalculations on every scroll frame on low-end Android phones (hurts INP / scroll smoothness). | Remove `backdrop-filter` and use solid `rgba(255,255,255,0.98)` with subtle `border-bottom`. |

### Recommended `_headers` Config (Netlify / Cloudflare Pages)

Save as `/_headers` (or mirror in `netlify.toml` — do not duplicate conflicting rules in both):

```text
/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://maps.gstatic.com https://maps.googleapis.com; frame-src https://maps.google.com https://www.google.com; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
  Cache-Control: public, max-age=0, must-revalidate

/assets/images/*
  Cache-Control: public, max-age=604800, must-revalidate

/assets/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/css/*
  Cache-Control: public, max-age=604800, must-revalidate

/js/*
  Cache-Control: public, max-age=604800, must-revalidate
```

*(Once Google Fonts are self-hosted and Google Maps uses a click-to-load facade, tighten `style-src` and `font-src` to `'self'` only. If you add a webhook/analytics endpoint, add it explicitly to `connect-src`.)*

---

## D. SEO (Local SEO Focus)

| ID | Sev | Location | Issue | Business Impact | Exact Fix |
|---|---|---|---|---|---|
| **D-01** | **P1** | `index.html:47-84`, `index.html:900-933` | **NAP & Geo inconsistency:** JSON-LD specifies `"addressLocality": "[CITY / AREA]"`, `"postalCode": "000000"`, while `geo` points to real **New Delhi coordinates** (`28.6139, 77.2090`) and the map embeds **Connaught Place, New Delhi**. | Mixed location signals hurt Google Local Pack rankings and confuse real visitors. | Make Name, Address, Phone, Hours, Geo, and Map query pull from ONE client config and match Google Business Profile character-for-character. |
| **D-02** | **P1** | `index.html:47-84` | Missing `areaServed`, `priceRange` (optional), `hasMap`, `openingHoursSpecification` for Sunday (omitted), and **Google Business Profile** link in `sameAs`. Also `url`/`image` point to unreachable `https://brightsmile-demo.example/`. | Reduces eligibility for rich local results and weakens local entity trust. | Populate `url`, `image`, `hasMap` (GBP share link), `areaServed` (city + 3–5 nearby localities), and `sameAs` (GBP + verified socials) when onboarding a real client. |
| **D-03** | **P2** | `index.html:645-734` | **No `FAQPage` JSON-LD schema** even though the page has 6 well-structured Q&As. | Misses structured entity understanding for voice/AI search and FAQ snippets (note: Google restricts FAQ rich results visually for most small commercial sites, yet `FAQPage` still helps semantic/GEO clarity). | Add a valid `FAQPage` block in JSON-LD mirroring the exact 6 visible questions and answers. *(Do **NOT** add fake `AggregateRating` or `Review` schema — violates Google spam policy and dental ethics.)* |
| **D-04** | **P2** | `index.html` (entire site) | **Single-page local SEO ceiling:** No dedicated service/locality pages, zero locality keywords (e.g., `"dentist in Indiranagar"`, `"root canal in Kothrud"`), and no `"Get Directions"` link to Google Business Profile. | Hard to outrank clinics with dedicated pages for implants, braces, root canal, and kids dentistry. | Keep landing page lean for ad traffic/pitches; offer an **SEO Growth Add-on** with 1 page per core treatment (`/services/root-canal/`, `/services/dental-implants/`) plus a `/about/` and `/contact/` page. |
| **D-05** | **P2** | `index.html:1-30` | Missing `hreflang` (if adding Hindi/Marathi/Tamil/Kannada toggle later), missing `apple-touch-icon.png`, `favicon.ico`, and `site.webmanifest`. | Lower mobile home-screen polish and misses regional-language local queries. | Generate `apple-touch-icon.png` (`180×180`), `favicon.ico`, and `site.webmanifest`. Add `hreflang="en-IN"` (and `hi-IN` etc.) only once translated pages exist. |
| **D-06** | **P3** | `sitemap.xml:6`, `robots.txt:5`, `index.html:11, 17-27` | Placeholder domain `https://brightsmile-demo.example/` breaks WhatsApp/Facebook OG image preview cards when sharing the demo link! | When you message a prospect your demo URL on WhatsApp, no preview image appears. | Update canonical, OG tags, `robots.txt`, and `sitemap.xml` to the real deployed Netlify URL (`https://<demo-slug>.netlify.app/`). |

### Reusable Local SEO Keyword & Content Plan Template (per client)

| Page / Section | Primary Keyword | Secondary Keywords | Search Intent | Title Pattern (< 60 chars) | CTA |
|---|---|---|---|---|---|
| Home (`/`) | `dentist in {AREA}, {CITY}` | `dental clinic near me`, `family dentist {AREA}` | Local navigational/booking | `{Clinic} \| Dentist in {AREA}, {CITY}` | Book on WhatsApp / Call |
| `/services/teeth-cleaning/` | `teeth cleaning in {AREA}` | `scaling and polishing {CITY}`, `dental checkup {AREA}` | Commercial | `Teeth Cleaning in {AREA} \| {Clinic}` | Book check-up |
| `/services/root-canal/` | `root canal treatment in {AREA}` | `RCT dentist {CITY}`, `tooth pain clinic {AREA}` | Urgent commercial | `Root Canal Treatment in {AREA} \| {Clinic}` | Same-day enquiry |
| `/services/braces-aligners/` | `braces and aligners in {AREA}` | `orthodontist {CITY}`, `clear aligners {AREA}` | Consideration | `Braces & Aligners in {AREA} \| {Clinic}` | Book consultation |
| `/services/dental-implants/` | `dental implants in {AREA}` | `missing tooth replacement {CITY}` | High-value consideration | `Dental Implants in {AREA} \| {Clinic}` | Ask on WhatsApp |
| `/services/kids-dentistry/` | `kids dentist in {AREA}` | `pediatric dentist {CITY}`, `child tooth clinic` | Local family | `Kids Dentistry in {AREA} \| {Clinic}` | Book kids visit |
| *Coaching `[Pinnacle Academy]`* | `{exam} coaching in {AREA}, {CITY}` | `JEE NEET foundation {AREA}`, `best`→avoid! use `top-rated` only if verified | Local commercial | `{Institute} \| {Exam} Coaching in {AREA}` | Book demo class |

---

## E. Accessibility (WCAG 2.2 AA)

**Lighthouse Mobile Accessibility Score Observed:** `97 / 100` (missed 100 due to `aria-prohibited-attr` below). Manual contrast & keyboard checks uncovered **additional real failures** Lighthouse did not flag:

| ID | Sev | Location | Issue | Standard Violated | Exact Fix |
|---|---|---|---|---|---|
| **E-01** | **P1** | `index.html:565, 583, 601` | `<div class="review-card__stars" aria-label="5 out of 5 stars">` — **Flagged by Lighthouse `aria-prohibited-attr` (3 nodes) & `agent-accessibility-tree`.** `aria-label` is prohibited on a generic `<div>` with no ARIA role. | WCAG 4.1.2 (Name, Role, Value) | Add `role="img"` to `.review-card__stars` (or render visually hidden `<span class="sr-only">5 out of 5 stars</span>` and remove `aria-label`). |
| **E-02** | **P1** | `css/style.css:142-146` | Global `:focus-visible { outline: 3px solid var(--color-teal); }` fails contrast on dark/green/teal surfaces: **`1.09:1`** on WhatsApp green (`#147A43`), **`1.54:1`** on teal-dark (`#095D65`), **`2.81:1`** on dark footer (`#12303A`). *(Note: browser screenshots showed a crisp white inner offset on coral/green buttons, yet the outer `#0E7C86` ring itself drops below `3:1` against dark backgrounds.)* | WCAG 2.2 SC 2.4.7 / 1.4.11 (`≥ 3:1` UI focus contrast) | Use a **dual-color focus ring** or context overrides: `outline: 3px solid #FFFFFF; box-shadow: 0 0 0 6px #12303A;` on colored/dark backgrounds (`#0E7C86`, `#095D65`, `#147A43`, `.site-footer`, `.top-bar`), and `#12303A` on white/mint. |
| **E-03** | **P1** | `css/style.css:1280` | Form input border `#D5E6E8` on `#FFFFFF` = **`1.29:1` contrast**. | WCAG 1.4.11 (Non-text Contrast `≥ 3:1` for input boundaries) | Darken `--color-border` for interactive controls (`input`, `select`, `textarea`) to **`#6D8B92`** (`3.75:1` on `#FFFFFF`, `3.39:1` on `#E8F6F6`), while keeping soft `#D5E6E8` strictly for decorative card dividers. |
| **E-04** | **P1** | `css/style.css:1002-1010` | Stats strip gradient left edge (`#0E7C86`): `.stat-item__label` (`#E3F5F6` = **`4.39:1`**) and `.stats-note` (`#D4F0F2` = **`4.13:1`**) both fall below `4.5:1`. | WCAG 1.4.3 (Contrast Minimum) | Use pure **`#FFFFFF`** (`4.95:1` on `#0E7C86`, `7.59:1` on `#095D65`) for both `.stat-item__label` and `.stats-note`, or darken gradient start from `#0E7C86` to `#095D65`. |
| **E-05** | **P1** | `css/style.css:122-125` | `a:hover` switches link text from `#095D65` to `#0E7C86`. On soft mint `#E8F6F6`, `#0E7C86` = **`4.46:1`** (fails `4.5:1`!). | WCAG 1.4.3 | Change `a:hover` on light/mint backgrounds to `#074B52` (`9.6:1` on white, `8.7:1` on mint) with underline. |
| **E-06** | **P1** | `css/style.css:1029` | Review stars `#E08E0B` on `#FFFFFF` = **`2.61:1`**. | WCAG 1.4.11 (`≥ 3:1` for meaningful graphics) | Darken star fill to **`#B86F00`** (`3.97:1` on `#FFFFFF`). |
| **E-07** | **P1** | `js/main.js:68-120` | Mobile menu has **no focus trap** (Tab escapes to `<main>` on press #9). | WCAG 2.1.2 / 2.4.3 | Implement focus trap + `inert` on background content while `#site-nav.is-open` (see **A-03**). |
| **E-08** | **P2** | `index.html:797, 811, 824, 839` | HTML `required` causes screen readers to announce empty `Preferred Date` and `Service` as `invalid="true"` **before the user touches the form** (confirmed in a11y tree). | Poor UX / premature error state | Replace native `required` with `aria-required="true"` (since `<form novalidate>` already uses custom JS validation) and toggle `aria-invalid="true"` only after blur/submit — or add a tiny note explaining required fields if no-JS fallback is required. |
| **E-09** | **P2** | `index.html:646-733` | Accordion panels use `aria-hidden="true"` + CSS `grid-template-rows: 0fr`, which keeps inner focusable elements hidden only if none exist (currently text-only — safe today, fragile if a link is added later). | WCAG 2.4.3 (if links added later) | Use `hidden` or `inert` attribute alongside/instead of `aria-hidden="true"`, toggled smoothly in JS. |
| **E-10** | **P2** | `index.html:38-41, 1020` | `<nav class="mobile-bar">` duplicates landmark role without matching desktop nav context (labelled `"Quick contact actions"` — acceptable, though `aria-label` is concise). Verify skip link jumps to `#main-content` cleanly across Safari. | Minor landmark hygiene | Keep distinct `aria-label` (already good); add `tabindex="-1"` on `<main id="main-content">` so Safari/iOS VoiceOver moves focus reliably when clicking the skip link. |

---

## F. Security & Privacy

| ID | Sev | Location | Issue | Business Impact | Exact Fix |
|---|---|---|---|---|---|
| **F-01** | **P0** | Entire site | **Zero Privacy Policy page & zero DPDP Act 2023 consent notice/checkbox.** Form collects Name, Phone, Preferred Date, Service, and free-text Message (which patients routinely fill with symptoms/health data!). | India's **DPDP Act 2023** applies to small businesses acting as Data Fiduciaries (no blanket MSME exemption). Non-compliance risks statutory complaints and erodes trust with health-conscious patients. | Create `/privacy.html` (linked in footer + right above form submit) and add an **unchecked affirmative consent checkbox** + plain-language notice: what data is collected, exact purpose, retention period, third-party processors (Netlify, Google Maps, Sheets/WhatsApp alert), how to withdraw consent / request deletion, grievance contact email, and right to complain to the Data Protection Board of India (DPBI). *Verify text with a legal professional — not legal advice.* |
| **F-02** | **P1** | `index.html:38` | Inline event handler `onload="this.onload=null;this.rel='stylesheet'"` blocks strict CSP (`script-src 'self'` without `'unsafe-inline'`). | Forces weaker CSP headers, increasing XSS blast radius. | Self-host fonts in `/css/style.css` (preferred) OR switch to a standard `<link rel="stylesheet">` without inline `onload=`. |
| **F-03** | **P1** | `netlify.toml:4-10` | Missing **`Content-Security-Policy`**, **`Strict-Transport-Security` (HSTS)**, and uses deprecated/weak `X-Frame-Options: SAMEORIGIN` instead of `DENY` + `frame-ancestors 'none'`. | Leaves site open to clickjacking, protocol downgrade, and rogue script injection if compromised. | Replace with the full `_headers` policy documented in **Section C**. |
| **F-04** | **P1** | `index.html:35-40`, `index.html:925-934` | Third-party Google Fonts & Google Maps embed transmit visitor IP addresses, User-Agent, and cookies to Google servers **before consent**. | Privacy exposure under DPDP/global best practices and adds external supply-chain risk. | Self-host fonts locally (zero Google font calls!) and convert Google Maps `<iframe>` to a click-to-load facade (zero third-party requests until the visitor clicks `"Load interactive map"`). |
| **F-05** | **P2** | `index.html:785-875` | Only a basic CSS honeypot (`netlify-honeypot="bot-field"`) protects against spam; no rate limiting, no server-side validation, no input length cap (`maxlength`), and no CAPTCHA/Turnstile fallback. | Automated bots can flood a real clinic owner's WhatsApp/email alert pipeline and burn Netlify's free form quota (100 submissions/month!). | Add `maxlength` on all inputs (**A-05**), add minimum submit-time check (reject submits `< 2s` after page load), and enable Cloudflare Turnstile or Netlify reCAPTCHA on live client sites if spam appears. Note: health-related free-text warning (`"Please do not enter sensitive medical details"`) is already good — keep it bold! |
| **F-06** | **P2** | Repo-wide | Checked for secrets/API keys: **0 secrets found** (`target="_blank"` also passed: 0 unsafe links missing `noopener noreferrer`). However, no `.gitignore` exists, increasing risk of accidentally committing `.env` or webhook secrets once the lead pipeline is added. | Accidental commit of n8n/Make webhook URL or WhatsApp API token exposes client leads. | Add `.gitignore` (`.env`, `.env.*`, `node_modules/`, `dist/`, `*.log`, `.DS_Store`) immediately. Never put webhook secrets in frontend JS — proxy through a Netlify/Cloudflare Function. |
| **F-07** | **P3** | `index.html:1002` | `[REDACTED_EMAIL]` appears in plaintext `mailto:`. | Scraped easily by spam bots. | Minor for a demo pitch; optionally obfuscate or link to a contact page on high-traffic deploys. |

**DPDP Act 2023 Checklist for Every Real Client Launch *(verify with a legal professional; not legal advice)*:**
- [ ] Standalone `/privacy.html` linked from footer and adjacent to every form.
- [ ] Unchecked affirmative consent checkbox (`"I consent to {Clinic} contacting me by phone/WhatsApp regarding this enquiry."`) — no pre-ticked boxes.
- [ ] Separate checkbox if the business ever sends promotional/festival WhatsApp broadcasts.
- [ ] Itemised data list, specific purpose, retention limit (e.g., 12 months for unbooked enquiries), and list of third parties (Netlify, Google Sheets, WhatsApp/Meta, email provider).
- [ ] Named Grievance / Privacy Contact email and instructions to withdraw consent or request erasure.
- [ ] Mention of right to complain to the **Data Protection Board of India (DPBI)**.
- [ ] English + regional language notice option if serving primarily non-English speakers.
- [ ] No sensitive medical history fields in basic enquiry forms (keep free-text optional with clear warning).

---

## G. Conversion & UX (Highest Business Impact)

### 5-Second Test (Simulated Mid-Range Android `360×640`)
- **What does it do?** ✅ **PASS** — `BrightSmile Dental Care` + `Healthy Smiles Start Here`.
- **Where is it?** ❌ **FAIL** — Says literal `[CITY / AREA]` placeholder (kills realism during live pitches).
- **How to contact?** ✅ **PASS** — `Book on WhatsApp`, `Call Now`, sticky `Call` & `WhatsApp`.
- **Visual trust / clinic feel?** ❌ **FAIL** — Hero photo is **0px visible above the fold** at `360×640`.
- **Overall 5-second score:** **6 / 10** (strong copy & clear CTAs, crippled by placeholder text, missing hero photo above fold on `360×640`, and duplicate WhatsApp CTAs).

| ID | Sev | Location | Issue | Business Impact | Exact Fix |
|---|---|---|---|---|---|
| **G-01** | **P1** | `index.html:230-297` | **Hero visual & locality missing above fold on `360×640`.** `[CITY / AREA]` looks unfinished during sales demos. | Prospects instantly think `"template"` instead of `"custom built for my clinic"`. | Pre-customize a **real Indian city/neighborhood** per pitch (e.g., `"Indiranagar, Bengaluru"` with `"Sample demo"` badge in footer), compact mobile hero so the clinic photo peeks cleanly above `640px`, and tighten hero eyebrow to 1 line. |
| **G-02** | **P1** | `index.html:890-934` | **No "Get Directions" one-tap button** anywhere in `#location` or the hero. | Patients ready to visit search Google Maps anyway — adding 1-tap Directions captures high-intent walk-ins. | Add a third button `"Get Directions"` linking to `https://www.google.com/maps/dir/?api=1&destination=...` (exact GBP link on live sites). |
| **G-03** | **P1** | `index.html:785-875` | **Form friction & missing response-time expectation:** Asking for `Preferred Date` (clunky native picker on Android/iOS) + mandatory `Service` dropdown + `Message` adds 5 fields when most Indian clinic leads want a quick callback. No reply-time expectation (`"We reply within 15–30 mins during clinic hours"`). | Higher form drop-off on mobile; users prefer tapping WhatsApp with zero tracking unless callback looks effortless. | Reduce required fields to **Name + Phone + optional Service/Time chip** (`Morning / Afternoon / Evening`); make `Preferred Date` optional! Add micro-copy: `"Average callback: 15–30 mins during clinic hours (Mon–Sat)."` |
| **G-04** | **P1** | `index.html:425-445` | **Doctor card misses real trust anchors:** No placeholder for **State Dental Council registration number**, specialization (e.g., Endodontist / Prosthodontist), or languages spoken (`English, Hindi, ...`). | In India, patients explicitly check doctor credentials, registration, and spoken languages before booking. | Add factual credential lines: `Reg. No: [STATE]-XXXXX`, `Specialization: ...`, `Languages: English, Hindi`. |
| **G-05** | **P2** | `index.html:300-400` | **No fee transparency cue** (the #1 Indian dental patient objection: `"How much will a consultation cost?"`). | Visitors bounce to Practo/Google Reviews or cheaper clinics out of fear of surprise charges. | Without publishing fixed prices, add 1 line under Services: `"Consultation & treatment estimates are shared upfront before any procedure begins. UPI, cards & cash accepted."` |
| **G-06** | **P2** | Whole page | **CTA overload & hierarchy:** On `360px` screens, 3 WhatsApp CTAs + 2 Call CTAs appear simultaneously. Coral (`Book on WhatsApp` hero) vs Green (`WhatsApp` sticky bar & contact card) splits visual identity. | Visual noise dilutes primary action clarity. | Standardize: **Coral** = primary booking CTA (`Book Appointment` / `Book on WhatsApp` hero), **Green** = WhatsApp quick-chat only, **Teal/Outline** = secondary (`Call Now` / `Directions`). Hide `.fab-whatsapp` on mobile `< 768px`. |
| **G-07** | **P2** | `index.html:545-618` | **No verifiable social proof link** (Google Reviews button). | Once patient testimonials are removed/toned down for dental ethics compliance (**H-01**), visitors still want proof. | Add a factual link: `"View our clinic on Google Maps"` pointing to the client's Google Business Profile (never fabricate ratings). |
| **G-08** | **P2** | `index.html:240-260` | **Zero emergency/walk-in clarity in Hero.** Many dental searches are urgent toothache queries. | Urgent callers won't scroll to FAQ #3 to discover same-day slots. | Add a subtle line beneath trust chips: `"Urgent toothache? Call for same-day slot availability."` |

### Scroll-Depth CTA Audit & Conversion Recommendations
1. **Top (`0%`, Hero):** Primary CTA `Book on WhatsApp` + secondary `Call Now` + subtle same-day urgency note + clinic photo visible above fold.
2. **Services (`25%`):** Keep `"Ask on WhatsApp"` per card **AND** pre-fill the selected service inside the `#contact` form when clicking a secondary `"Request slot"` link.
3. **About & Why Us (`45%`):** Add a single compact mid-page CTA strip (`"First visit? Ask a quick question on WhatsApp"` + `"Call Clinic"`) — currently there is a long scroll gap between Services (`#services`) and Contact (`#contact`) with zero action buttons!
4. **FAQ (`70%`):** Add 1 line beneath accordion: `"Still have a question? Chat with our front desk on WhatsApp."`
5. **Contact & Location (`85%`):** Streamlined 2–3 required-field callback form + `Get Directions` + `Call` + `WhatsApp` + `UPI / Cards / Insurance receipts` badge.

---

## H. Content, Copy & Indian Regulatory Compliance

| ID | Sev | Location | Issue | Business Impact | Exact Fix |
|---|---|---|---|---|---|
| **H-01** | **P0** | `index.html:550-618` | **Dental regulatory risk (testimonials on dentist website):** Under the **Revised Dentists (Code of Ethics) Regulations, 2014** and advisories from the **Ethics and Dental Registration Board (EDRB) / National Dental Commission (NDC)**, publishing patient testimonials, endorsement reviews, and before-and-after promotional photos on a dentist's own website is flagged as restricted/unethical publicity. | Risk of show-cause notice or disciplinary action from the State Dental Council for a live Indian dentist client. *(Acceptable ONLY as clearly labelled fictional demo content — do NOT ship real patient testimonials directly on live dentist websites without written State Dental Council / legal clearance.)* | In live dental deployments, replace `#reviews` with **factual clinic information** (facilities, hygiene protocol, sterilisation workflow, patient education tips) and a plain factual link to the clinic's **Google Business Profile**. Keep demo review cards **only** for pitch demos with an unmistakable disclaimer banner, or remove them from the dentist starter kit. |
| **H-02** | **P2** | `index.html:746` | Copy says `"Prefer an instant reply?"` | Creates an unrealistic SLA expectation; if a front desk replies in 40 minutes, trust drops immediately. | Change to `"Prefer a quick reply during clinic hours?"` |
| **H-03** | **P2** | `index.html:233, 520, 560, 895` | **Visible demo/placeholder wording** (`[CITY / AREA]`, `"Sample figures shown for demo purposes — easily editable in one place"`, `"Fictional sample profile"`). Note: Labelling fake data IS required ethically — **never pass fake data off as real.** The issue is mixing dev pitch copy (`"easily editable in one place"`) with patient-facing copy. | Slightly breaks immersion when pitching non-technical clinic owners. | Keep a clean, subtle **top demo ribbon** (`"DEMO PREVIEW — Sample clinic data & illustrated doctor avatar. Replaced with your clinic details at launch."`) and keep patient-facing copy 100% realistic. |
| **H-04** | **P2** | `index.html` (copy check) | Spelling/grammar audit: Indian/UK English is mostly consistent (`Sterilised`, `Check-up`, `Mon–Sat`, `e.g., Priya Sharma`). No banned dental superlatives (`"best"`, `"painless"`, `"guaranteed"`, `"cure"`, `"100%"`, `"#1"`) were found — **good.** Minor copy tightening: `index.html:284` (`"Thoughtfully planned"` / `"Calm, friendly"` repeats `"calm"` 7× and `"gentle"` 8× across the page). | Repetitive adjectives read slightly AI-generated. | Vary phrasing with concrete factual language (`"digital X-ray"`, `"autoclave sterilisation"`, `"30–45 minute visits"`, `"evening hours till 8 PM"`). |

### Mandatory Compliance Verification Before Launching Live Client Sites *(not legal advice)*
- **Dentists / Doctors (BrightSmile starter):**
  - Verify against **NDC / EDRB / Revised Dentists (Code of Ethics) Regulations, 2014** & State Dental Council rules.
  - Display real **qualifications & State Dental Council registration number**.
  - **No** `"best"`, `"painless"`, `"100% safe"`, `"guaranteed"`, `"cure"`, or comparative claims.
  - **No** before-and-after promotional photos, live procedure Reels, or patient testimonials/reviews on the clinic website itself.
  - **No** unverified statistics (`"5,000+ happy patients"` must be backed by records or removed).
- **Coaching Institutes (`[Pinnacle Academy — template checklist]`):**
  - Verify against **CCPA "Guidelines for Prevention of Misleading Advertisement in Coaching Sector, 2024"** (applies to coaching centres with >50 students).
  - **No** `"100% selection"`, guaranteed ranks, or fabricated success rates.
  - Clearly disclose **course name, duration, and paid vs. free** status for any genuine rank-holder featured (never hide whether a student only bought a short test series).
  - Obtain **written consent** from every featured student/parent before publishing names/photos.
  - Include transparent **fee/refund policy** link before collecting admissions enquiries.
  - Label any demo toppers, marks, or results unambiguously as **fictional sample data**.

---

## I. Code Quality & Maintainability

| ID | Sev | Location | Issue | Business Impact | Exact Fix |
|---|---|---|---|---|---|
| **I-01** | **P1** | `index.html` (hardcoded across entire file) | **Zero centralized config.** Business values are duplicated **60+ times** inside `index.html`: `BrightSmile` (`17`), `wa.me/` (`13`), `[CITY / AREA]` (`8`), `Mon–Sat` (`8`), `tel:` (`6`), display phone (`5`), email (`5`), `Dr. Mehta` (`5`). | Re-skinning for a new client by find-and-replace is slow and error-prone — one missed `wa.me` or `tel:` link sends leads to the wrong business! | Centralize into a single **`site.config.json`** (see refactor design below). |
| **I-02** | **P3** | `index.html:143`, `css/style.css:942` | Dead code: unused `<symbol id="icon-map-pin">` and unused `counter-reset: step;`. | Minor clutter. | Delete both (or actually use `#icon-map-pin` inside `#location` address card!). |
| **I-03** | **P3** | `index.html:860, 991` | Two inline `style="..."` attributes (`Message (optional)` span and Sunday hours `<p>`). | Breaks strict `style-src 'self'` CSP if tightened later; inconsistent styling conventions. | Move into `.label-optional` and `.footer-hours + .footer-hours` in `css/style.css`. |
| **I-04** | **P3** | `css/style.css` (1,827 lines / 34.8 KB), `index.html` (1,035 lines / 50.5 KB) | Very clean BEM-style naming, good comments, consistent CSS variables — **but** CSS formatting adds ~300 lines of blank/verbose selectors and no linter/formatter enforces consistency. | Harder to catch typos/ARIA errors automatically across multiple client clones. | Add dev-only `package.json` with Prettier, ESLint, Stylelint, and HTMLHint (site itself remains zero-build static files!). |
| **I-05** | **P3** | Repo root | No `.git` repo initialized, no `.gitignore`, and `README.md` doesn't mention `AUDIT.md` or the unhashed `immutable` cache caveat. | No rollback/version history when customizing sites for multiple clients. | Run `git init`, add `.gitignore`, tag the clean base template (`v1.0-template`), and clone per client branch/repo. |

### Proposed 3-Hour Client Re-Skinning Architecture (`site.config.json`)

**Option A — Zero-build runtime config (keeps zero build step!):**
Keep semantic fallback HTML for SEO/no-JS, and put every client value in `config/site.config.json` hydrated by `js/config-bind.js` using `data-bind="clinic.phone"` / `data-href="whatsapp"` — **Warning:** Googlebot renders JS, but social scrapers (WhatsApp/Facebook OG tags) and JSON-LD validators prefer **static HTML**.

**Option B — Recommended: Tiny static template generator (optional 1-command build, still ships plain HTML/CSS/JS!):**
Use **Eleventy (`11ty`)** or a **40-line zero-dependency Node script (`scripts/build-client.mjs`)** reading `clients/brightsmile.json` and compiling `index.html`, `privacy.html`, `404.html`, `robots.txt`, `sitemap.xml`, and `site.webmanifest` into `/dist` (deployed straight to Netlify/Vercel/Cloudflare Pages with zero runtime JS overhead and 100% static OG tags + JSON-LD!).

```json
{
  "brand": {
    "name": "BrightSmile Dental Care",
    "shortName": "BrightSmile",
    "tagline": "Gentle, modern dental care for the whole family",
    "themeColor": "#0E7C86",
    "accentColor": "#FF6B5B",
    "domain": "https://brightsmile-demo.example"
  },
  "contact": {
    "phoneDisplay": "+91 98XXX XXXXX",
    "phoneE164": "[REDACTED_PHONE]",
    "whatsappNumber": "[REDACTED_PHONE]",
    "whatsappDefaultMsg": "Hi, I want to book a dental appointment",
    "email": "hello@brightsmile.example",
    "grievanceEmail": "privacy@brightsmile.example"
  },
  "location": {
    "street": "Shop 12, Sample Medical Plaza, Main Road",
    "area": "Indiranagar",
    "city": "Bengaluru",
    "state": "Karnataka",
    "postalCode": "560038",
    "country": "IN",
    "geo": { "lat": 12.9716, "lng": 77.5946 },
    "gbpUrl": "https://maps.google.com/?cid=REPLACE_WITH_CID",
    "directionsUrl": "https://www.google.com/maps/dir/?api=1&destination=12.9716,77.5946"
  },
  "hours": {
    "summary": "Mon–Sat: 10:00 AM – 8:00 PM | Sun: By appointment",
    "rows": [
      { "days": "Monday – Saturday", "time": "10:00 AM – 8:00 PM" },
      { "days": "Sunday", "time": "By appointment" }
    ]
  },
  "form": {
    "provider": "netlify",
    "name": "appointment",
    "webhookEndpoint": "/.netlify/functions/lead-forward"
  },
  "analytics": {
    "provider": "plausible",
    "domain": "brightsmile-demo.example"
  }
}
```

### Suggested Dev-Only Linting / Formatting Config
- **HTMLHint (`.htmlhintrc`):** `title-require`, `alt-require`, `attr-lowercase`, `id-unique`, `spec-char-escape`, `img-src-data-none`.
- **Stylelint (`stylelint-config-standard`):** enforce no unused properties, hex case, color contrast plugin optional.
- **ESLint (`eslint:recommended`, `env: { browser: true, es2022: true }`):** catches accidental globals and unused vars.
- **Prettier:** single quotes, 2-space indent, consistent LF line endings (`.editorconfig`).

---

## J. Deployment & Operations

| ID | Sev | Location | Issue | Business Impact | Exact Fix |
|---|---|---|---|---|---|
| **J-01** | **P2** | Repo root | Missing **`404.html`**, **`_redirects`** (www→apex canonical redirect, trailing slash, `/privacy` clean URL), **`site.webmanifest`**, **`apple-touch-icon.png`**, and **`favicon.ico`**. | Broken mistyped URLs show Netlify's generic 404 with zero Call/WhatsApp buttons (lost leads); duplicate `www` + non-`www` URLs dilute SEO. | Add branded `404.html` (with Home + Call + WhatsApp buttons), `_redirects`, `site.webmanifest`, `apple-touch-icon.png` (`180×180`), and `favicon.ico`. |
| **J-02** | **P2** | `netlify.toml` | No `[[redirects]]` rules; cache bug (**C-01**); missing CSP/HSTS (**F-03**). | Incomplete production config. | Move headers to `_headers` (works identically on Netlify & Cloudflare Pages) and keep `netlify.toml` minimal (`publish = "."`, optional `functions = "netlify/functions"`). |
| **J-03** | **P2** | `README.md` | Lacks **custom domain DNS steps**, **rollback procedure**, and **backup policy** (Git + monthly CSV export of Netlify Forms submissions!). | Risk of lost leads if owner accidentally deletes forms or needs quick rollback after a bad edit. | Add exact DNS steps (A/CNAME for Netlify/Cloudflare), Netlify Deploy rollback instructions, and monthly form-submission CSV export reminder. |

### Client Go-Live Checklist
- [ ] Replace all demo placeholders (Name, Area, Address, Phone, WhatsApp, Email, Doctor Reg. No., Hours, GBP URL, Map pin, OG URL, `robots.txt`, `sitemap.xml`).
- [ ] Confirm **compliance clearance**: Dental Council / State Council check (or CCPA 2024 check for coaching), DPDP `/privacy.html`, unchecked consent checkbox.
- [ ] Generate `480w`/`720w`/`960w` WebP images + `og-cover.jpg` (`1200×630`) + `apple-touch-icon.png` + `favicon.ico`.
- [ ] Run automated audit (0 errors), Lighthouse Mobile (target P90+/A95+/BP95+/SEO95+), and real-device check on an Android phone over 4G.
- [ ] Connect custom domain (Apex + `www` redirect + HTTPS SSL verified).
- [ ] Test WhatsApp links (Android + iOS), `tel:` links, `Get Directions`, mobile menu Escape/Tab trap, FAQ accordion, and form submit.
- [ ] Enable **Netlify Form email notifications** + webhook lead alert + test end-to-end delivery.
- [ ] Verify OG preview on **WhatsApp** (paste live URL in chat and confirm thumbnail + title appear).
- [ ] Submit `sitemap.xml` to **Google Search Console**, link website inside **Google Business Profile**, and tag the release in Git (`v1.0-live`).
- [ ] Export/test rollback in Netlify Deploys and document owner access credentials securely (not in repo).

---

## K. Analytics & Lead Tracking

**Current state:** **Zero tracking exists** — no page views, no Call click events, no WhatsApp click events, no form-start/submit events, no UTM capture, and no webhook alert pipeline. Without tracking, you **cannot prove ROI** to a local business owner to justify your retainer!

### 1. Privacy-Friendly Event Tracking Plan (Zero Cookies, DPDP-Friendly)
Use **Plausible Analytics** / **Cloudflare Web Analytics** / **Umami** (no cookie banner required for cookieless aggregate metrics; document in `/privacy.html`). Track these events via a lightweight `js/tracking.js` wrapper:

| Event Name | Trigger | Properties |
|---|---|---|
| `pageview` | Page load | `path`, `utm_source`, `utm_medium`, `utm_campaign` |
| `click_call` | Any `a[href^="tel:"]` click | `location` (`topbar` / `hero` / `location` / `footer` / `mobile_bar`) |
| `click_whatsapp` | Any `a[href*="wa.me/"]` click | `location`, `service` (if from card) |
| `click_directions` | Directions button click | `location` |
| `form_start` | First focus inside `#appointment-form` (once/session) | `form_name` |
| `form_submit` | Successful form POST | `form_name`, `service`, `utm_source` |
| `faq_open` | FAQ button toggled to `aria-expanded="true"` | `question_id` |

### 2. UTM Capture on Form Submissions
On page load, parse `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, and `document.referrer` into `sessionStorage` and populate hidden `<input type="hidden">` fields inside `#appointment-form` so every lead tells the owner whether it came from **Google Business Profile, Instagram Reel, Google Ads, or direct WhatsApp**.

### 3. Lead Pipeline Architecture (No Secrets in Frontend Repo)

```text
Visitor submits form
  → Netlify Forms (built-in backup + spam filter)
  → Netlify Function / Cloudflare Worker (`POST /api/lead` — reads `WEBHOOK_URL` from env var!)
  → n8n / Make Webhook
      ├─► 1. Append row to Owner's Google Sheet (CRM log with timestamp + UTM)
      ├─► 2. Instant alert to Owner (WhatsApp Cloud API / Telegram Bot / Email)
      └─► 3. Auto-acknowledgement to Lead (optional email/WhatsApp template ONLY with consent)
```

**Canonical Webhook Payload Schema (`application/json`):**
```json
{
  "lead_id": "bs-20261222-8f3a",
  "submitted_at": "2026-12-22T10:15:30+05:30",
  "site_id": "brightsmile-demo",
  "form_name": "appointment",
  "lead": {
    "name": "Priya Sharma",
    "phone": "+[REDACTED_PHONE]",
    "preferred_date": "2026-12-24",
    "service": "General Check-up and Cleaning",
    "message": "Prefer evening slot after 6 PM"
  },
  "attribution": {
    "utm_source": "google_business_profile",
    "utm_medium": "organic",
    "utm_campaign": "",
    "landing_url": "https://example.com/",
    "referrer": "https://www.google.com/"
  },
  "consent": {
    "contact_consent": true,
    "policy_version": "2026-12-v1"
  }
}
```

**Serverless Stub (`netlify/functions/lead-forward.mjs` — recommended for Phase 2):**
- Triggered automatically by Netlify's `submission-created` event (keeps secrets out of the browser and avoids CORS).
- Reads `process.env.LEAD_WEBHOOK_URL` and `process.env.WEBHOOK_SECRET` (sent as `X-Webhook-Signature` HMAC header).
- Truncates strings server-side, logs non-PII status only, returns `200`.

### 4. One-Page Monthly Owner Report Template

```markdown
# Monthly Website & Enquiries Report — {Business Name} ({Month Year})

| Metric | This Month | Last Month | Change |
|---|---:|---:|---:|
| Total Website Visits | {___} | {___} | {±__}% |
| Mobile Share (%) | {__}% | {__}% | — |
| **Call Button Taps** | {___} | {___} | {±__}% |
| **WhatsApp Button Taps** | {___} | {___} | {±__}% |
| **Form Enquiries Submitted** | {___} | {___} | {±__}% |
| **Directions Taps** | {___} | {___} | {±__}% |
| **Total High-Intent Actions** | {___} | {___} | {±__}% |

**Top Enquiry Sources:** 1. Google Business Profile ({__}%) · 2. Instagram ({__}%) · 3. Direct / WhatsApp ({__}%)
**Most Requested Services:** 1. {Service A} ({__}) · 2. {Service B} ({__})
**Top Pages Viewed:** 1. `/` ({___}) · 2. `/services/...` ({___})
**Notes & Next Month Action:** {1 short insight, e.g., "60% of enquiries tapped WhatsApp after 6 PM — add evening quick-reply message."}
```

---

## L. Competitive Positioning

**Honesty & Methodology Disclosure:**
Via web search, real official Indian sites were identified for reference:
- **Dental clinics (5):** `dentalclinicdelhi.com` (Smile Delhi), `dental-clinic-delhi.com` (Dr. Garg's Multispeciality), `greenparkdental.com` (Green Park Dental), `chiseldental.co.in` (Chisel Dental Bengaluru), `sabkadentist.com` (Sabka Dentist). *(Additional found: `manyadental.in`, `amayadental.in`, `creativedentalclinic.in`, `nandadentalcare.com`.)*
- **Coaching institutes (4 major hubs found):** `allen.ac.in` (ALLEN), `aakash.ac.in` (Aakash), `fiitjee.com` (FIITJEE), `pw.live` (Physics Wallah).
- **Wix/template benchmark:** Not opened/tested live in this audit.

**Because live Lighthouse traces and page inspections of those external URLs were NOT run, NO competitor speed numbers, Core Web Vitals, or feature counts are claimed or invented.** The comparison below contrasts our audited BrightSmile codebase strictly against **typical structural traits** of low-cost WordPress/Elementor/Wix local sites — verify specific prospect sites live before citing comparisons in sales calls.

### BrightSmile Dental Care vs. Typical ₹2k Template / Wix Site

| Dimension | BrightSmile (Current Audited Code) | Typical Risk / Trade-off to Verify Live vs Prospect |
|---|---|---|
| **Load speed** | `115.6 KB` local runtime transfer, zero frameworks/jQuery/page-builders, WebP images | Typical Wix/Elementor sites ship heavy JS bundles — run a live PageSpeed comparison on the prospect's exact URL to prove the gap! |
| **Mobile usability** | Clean `390px`/`414px`/`768px`/`1024px`/`1280px` grids, **but currently FAILS `320px` overflow & `360×640` hero photo visibility** | Fix **B-01** & **B-02** first so you never lose a mobile demo! |
| **CTA clarity** | Clear WhatsApp + Call CTAs, **but currently broken `wa.me` placeholder & redundant mobile FAB** | Needs live demo routing + single unified hierarchy |
| **Trust signals** | Clean modern aesthetics, illustrated avatar, hygiene/sterilisation focus — **lacks real Reg. No., GBP link, Directions button** | Add real doctor/clinic facts on live sites |
| **Local SEO** | Valid base metadata, `Dentist` JSON-LD, semantic headings — **but single-page only, no `FAQPage`, NAP placeholder mismatch** | Multi-page competitors beat a 1-page site on service-specific keywords |
| **Lead capture** | Netlify Form + WhatsApp links — **but zero analytics, zero UTM, zero automated Sheet/alert pipeline yet** | Building **Section K** turns this into your biggest sales weapon |

### 5 Things BrightSmile Does Better (Verified from Code)
1. **Tiny payload (`115.6 KB` local gzip transfer)** with zero bloated frameworks, slider plugins, or popup scripts.
2. **Pre-built WCAG-conscious architecture** (`Poppins`/`Inter`, semantic landmarks, skip link, keyboard-accessible FAQ accordion, `prefers-reduced-motion`).
3. **Inline SVG icons & clean compressed WebP assets** (zero external Font Awesome / CDN icon breakage).
4. **Full ownership & zero vendor lock-in** — plain HTML/CSS/JS deployable on Netlify, Vercel, or Cloudflare Pages with free SSL and zero monthly Wix/Elementor fees.
5. **Intentional WhatsApp-first booking flow** on every service card with pre-filled service-specific messages.

### 5 Things BrightSmile Currently Does Worse (Honest)
1. **No working live lead-tracking or automated owner alerts** (no analytics, no UTMs, no n8n/Sheet/WhatsApp alert pipeline yet).
2. **Single-page SEO limit** — loses to competitors with dedicated pages for implants, root canal, braces, whitening, and kids dentistry.
3. **Placeholder links & `320px` overflow** — tapping WhatsApp during a pitch fails, and `320px` phones show a right-edge gutter.
4. **Missing DPDP Act privacy policy, consent checkbox, and dental-ethics review** — unsafe to hand directly to an Indian dentist as-is.
5. **No one-tap `"Get Directions"` button, doctor Reg. No., or consultation fee expectation cue** — key local trust/conversion elements are missing.

### Top 5 Features to Make Prospects Say *"This Is Clearly Better"* (Ranked by Impact ÷ Effort)

| Rank | Feature | Effort | Business Impact | Why It Sells |
|---|---|---|---|---|
| **1** | **Tracked WhatsApp + Form Lead Pipeline** (UTM → Sheet → instant owner alert + monthly 1-page PDF/report) | Low–Med (3–4 hrs once, reusable) | **Very High** | Moves you from "selling a website" to "selling trackable enquiries" — impossible for a ₹2k Fiverr site to match. |
| **2** | **Click-to-load Map + `"Get Directions"` + Pre-filled Service WhatsApp Booking** (sync service card → form dropdown + morning/evening chips) | Low (1–2 hrs) | **High** | Noticeably faster and smoother than standard clinic sites on Android 4G. |
| **3** | **English / Hindi (or Regional Language) One-Tap Toggle** | Low–Med (2–3 hrs) | **High (Tier 2/3 India)** | Instant trust multiplier with parents and senior patients who prefer Hindi/regional labels alongside English. |
| **4** | **Centralized `site.config.json` + 1-Command Client Builder** (re-skin entire site + OG + JSON-LD + sitemap + `privacy.html` in < 2 hrs) | Med (4 hrs once) | **High (Your margin!)** | Lets you pitch **customized mockups using the prospect's real clinic name & locality** before they even say yes! |
| **5** | **Optional Multi-Page Service/Course SEO Pack** (dedicated page per treatment / exam course with clean FAQ schema) | Med (4–6 hrs/client) | **High (Long-term retainer)** | Beats 1-page brochure sites on `"root canal in {area}"` / `"NEET coaching in {area}"` Google searches. |

---

## Phase 2 Remediation Status (Before / After)

**Build Architecture:** Migrated to centralized `site.config.json` + zero-dependency Node builder (`scripts/build.mjs`) outputting static files to `/dist`.
- Config placeholders wired from ONE file: `WHATSAPP_NUMBER=[YOUR NUMBER]`, `PHONE_E164=[YOUR NUMBER]`, `DEMO_EMAIL=[PROFESSIONAL EMAIL]`, `AREA=[AREA]`, `CITY=[CITY]`, `DEMO_MODE=true` (omits `#reviews` and `.demo-ribbon` completely when built with `DEMO_MODE=false`).
- Zero `[CITY / AREA]`, zero Connaught Place map embed, zero fake New Delhi coordinates (`geo` omitted in JSON-LD until numeric `lat`/`lng` are set).

| ID | Tier | Before | After | Commit |
|---|---|---|---|---|
| **A-01** | Tier 1 | 13 hardcoded `wa.me/[KEEP%20THIS%20DEMO%20ONLY]` links opened error screen | All built from `site.config.json` `WHATSAPP_NUMBER`; placeholder links open accessible `<dialog id="demo-dialog">` | `12fa282`, `b4c5463` |
| **A-02** | Tier 1 | 6 hardcoded `tel:[REDACTED_PHONE]` links dialled fake number | All built from `site.config.json` `PHONE_E164`; placeholder links intercepted by `<dialog id="demo-dialog">` | `12fa282`, `b4c5463` |
| **G-01** | Tier 1 | Literal `[CITY / AREA]` placeholder, no demo ribbon, hero photo hidden on `360×640` | Unified `[AREA], [CITY]` from config, top `.demo-ribbon` (gated by `DEMO_MODE`), hero photo peeks above fold on `360×640` | `1e09048`, `b4c5463` |
| **B-01** | Tier 1 | Horizontal overflow & clipped WhatsApp FAB at `320×568` | **FIXED & VERIFIED:** `overflow-x: clip`, `min-width: 0` on grid children, flexible wrap below `360px` — zero overflow at `320×568` | `1e09048` |
| **B-02** | Tier 1 | Hero photo `0px` visible above fold at `360×640`; trust chips occluded | **FIXED & VERIFIED:** Compact hero + `16:10` image + side-by-side CTAs — top of hero photo and all 3 trust chips clear of bottom bar | `1e09048` |
| **A-11 / G-06** | Tier 1 | Redundant floating WhatsApp FAB stacked over mobile sticky bar; mixed CTA colors | **FIXED & VERIFIED:** `.fab-whatsapp` hidden below `768px`; Coral = primary booking, Green = WhatsApp, Teal/Outline = Call/Directions | `1e09048`, `b4c5463` |
| **C-01** | Tier 1 | `immutable` 1-year cache on unhashed `/assets/*` | **FIXED:** `_headers` sets `public, max-age=604800, must-revalidate` for unhashed images/icons/css/js | `4c0a650` |
| **D-01** | Tier 1 | NAP mismatch (`[CITY / AREA]` text vs New Delhi `geo`/map) | **FIXED:** `AREA`/`CITY` drive title, meta, visible copy, JSON-LD `address`, map query, and directions; `geo` omitted until real coords entered | `12fa282`, `b4c5463` |
| **D-06** | Tier 1 | Hardcoded `.example` domain across HTML/`robots.txt`/`sitemap.xml` | **FIXED (configurable):** Single `SITE_URL` config + env override (`SITE_URL=https://... node scripts/build.mjs`) regenerates canonical, OG, JSON-LD, `robots.txt`, `sitemap.xml` | `12fa282`, `b4c5463` |
| **F-07** | Tier 1 | Plaintext `mailto:[REDACTED_EMAIL]` exposed in static HTML | **FIXED:** Zero plaintext `mailto:` in `dist/index.html`; uses `DEMO_EMAIL` from config and JS `data-obf-user`/`data-obf-domain` hydration for real emails | `12fa282`, `b4c5463` |
| **F-01** | Tier 2 | No privacy policy or DPDP consent checkbox | **FIXED & VERIFIED:** Added `dist/privacy.html` (DPDP template notice, HTTP `200`) + required unchecked consent checkbox linked to `privacy.html` | `b4c5463` |
| **H-01** | Tier 2 | Patient testimonials live by default (NDC/DCI risk) | **FIXED & VERIFIED:** Replaced with factual **Our Hygiene and Care Standards** (`#standards`); sample `#reviews` gated behind `DEMO_MODE=true` (confirmed omitted when `DEMO_MODE=false`) | `b4c5463` |
| **G-02** | Tier 2 | No `"Get Directions"` CTA | **FIXED:** Added `"Get Directions"` button in `#location` and `"Open in Maps"` in map facade | `b4c5463` |
| **G-03** | Tier 2 | 4 required fields incl. clunky date picker; no reply-time note | **FIXED & VERIFIED:** Only Name + Phone (+ consent) required; Morning/Afternoon/Evening radio chips, optional Date/Service/Message, callback note | `1e09048`, `b4c5463` |
| **G-04** | Tier 2 | Doctor card lacked Reg. No., specialisation, languages | **FIXED:** Added `Reg. No.`, `Focus`, and `Languages` lines driven from `site.config.json` | `b4c5463` |
| **C-04** | Tier 2 | Eager Google Maps `<iframe>` downloaded on scroll | **FIXED & VERIFIED:** Click-to-load static facade; **0 Google Maps requests** until `"Load Interactive Map"` clicked | `b4c5463` |
| **E-01** | Tier 2 | Lighthouse `aria-prohibited-attr` on `.review-card__stars` (×3) | **FIXED & VERIFIED:** Added `role="img"` — Lighthouse `aria-prohibited-attr` **GONE** | `12fa282` |
| **E-02** | Tier 2 | Low-contrast teal focus ring on dark/green/teal surfaces | **FIXED:** Context-aware white outline + dark halo on colored/dark surfaces | `1e09048` |
| **E-03** | Tier 2 | Input border `#D5E6E8` (`1.29:1`) failed WCAG 1.4.11 | **FIXED:** Darkened interactive borders to `#6D8B92` (`3.75:1` on white) | `1e09048` |
| **E-04** | Tier 2 | Stats labels/note below `4.5:1` on `#0E7C86` | **FIXED:** Pure `#FFFFFF` text on `#095D65`–`#074B52` gradient (`≥ 7.59:1`) | `1e09048` |
| **E-05** | Tier 2 | `a:hover` `#0E7C86` on mint (`4.46:1`) | **FIXED:** `#074B52` (`≥ 8.7:1`) with underline | `1e09048` |
| **E-06** | Tier 2 | Stars `#E08E0B` on white (`2.61:1`) | **FIXED:** `#B86F00` (`3.97:1`) | `1e09048` |
| **A-03 / E-07** | Tier 2 | Mobile menu Tab escaped behind open drawer | **FIXED & VERIFIED:** Focus trap wraps `Book Appointment` → `Close navigation menu`; `<main>` & `<footer>` marked `inert` + `aria-hidden` | `b4c5463` |
| **A-04** | Tier 2 | Phone accepted `0000000000` | **FIXED & VERIFIED:** Rejects repeated digits + enforces Indian mobile pattern (`0000000000` blocked inline) | `b4c5463` |
| **A-05** | Tier 2 | No `maxlength` on inputs (500-char name accepted) | **FIXED & VERIFIED:** `maxlength` added (`name=80`, `phone=16`, `message=600`, `bot-field=100`); keyboard input capped at 80 | `b4c5463` |
| **A-06** | Tier 2 | No max date cap or Sunday notice | **FIXED & VERIFIED:** `+90d` `max` + inline Sunday confirmation hint (`2026-12-27` tested) | `b4c5463` |
| **A-07** | Tier 2 | No `isSubmitting` guard against Enter double-submit | **FIXED:** `isSubmitting` boolean lock around `fetch` | `b4c5463` |
| **A-08** | Tier 2 | Hardcoded Netlify `fetch('/')` + developer error message | **FIXED:** Config-driven `form.action`, client honeypot short-circuit, clean non-dev fallback, scroll+focus `#form-status` | `b4c5463` |
| **I-01** | Tier 2 | Business details hardcoded 60+ times in HTML | **FIXED:** Single `site.config.json` + zero-dependency `scripts/build.mjs` → `/dist` | `12fa282`, `e28fee3` |
| **Bonus (F-02, F-03, B-03..B-06, D-03, I-02, I-03, J-01)** | Extra | Inline `onload=`, missing CSP/HSTS, landscape crowding, `<select>` truncation, `40px` tap targets, `dvh` fallback, `backdrop-filter`, missing `FAQPage`/`404.html`/`manifest`/`apple-touch-icon`, unused `#icon-map-pin`/`counter-reset`, 2 inline `style=` | **ALL FIXED:** Strict CSP `_headers`, `_redirects`, `FAQPage` JSON-LD, `404.html`, `site.webmanifest`, `apple-touch-icon.png`, `100vh` fallback, `44px` tap targets, zero inline JS/styles | `12fa282`, `4c0a650`, `1e09048`, `b4c5463` |
| **Re-test catch** | Fix | Footer `.demo-placeholder-text` inherited `#45606A` on `#12303A` (`2.07:1`) | **FIXED:** Added `.site-footer .demo-placeholder-text { color: #d4e8ec; }` (`10.8:1`) and rebuilt `dist/` | final commit |

### Items Still Open / Not Verified in This Environment
1. **Pinnacle Academy (coaching institute)** — not present in workspace; not audited or changed.
2. **Real device / cross-browser checks** — tested only in headless Chromium emulation; **physical Safari (iOS), Firefox, Samsung Internet, low-end Android 4G, and 200% browser zoom** were not tested.
3. **Exact Core Web Vitals (`LCP`, `CLS`, `INP`, `TBT`) & `scrollWidth` in px** — `evaluate_script` is denied by browser policy; run PageSpeed Insights / Lighthouse CLI on the live Netlify URL once deployed.
4. **Live Netlify Forms submission & CSP header enforcement** — cannot be verified on Python `http.server` (no POST handler, no `_headers` processing); verify after deploying to Netlify.
5. **Remaining Tier 3 / Future Enhancements (not in Tier 1/2 scope):** `srcset`/AVIF responsive images (`C-02`), self-hosted `.woff2` fonts (`C-03`), analytics/UTM/webhook lead pipeline (`K`), Hindi/regional language toggle, and ESLint/Prettier/Stylelint dev setup (`I-04`).
6. **Legal review:** DPDP `/privacy.html` wording, NDC/DCI compliance for real dentists, and real client stats/credentials require owner/legal confirmation before live launch.

---

## Complete Project Evolution & Current State (2026-12-22 → 2026-12-23)

This section documents **everything built from the initial baseline through commit `8f98e66`**, including both templates, shared infrastructure, measured performance, compliance checks, and full UI screenshots of every page.

### 1. Commit Timeline

| Commit | Summary |
|---|---|
| `dd89ab7` | Initial baseline: BrightSmile Dental Care single-page site + original `AUDIT.md` |
| `12fa282` | Centralized `site.config.json` + zero-dependency Node builder (`I-01`) |
| `4c0a650` | Added CSP/HSTS `_headers`, `_redirects`, and fixed unhashed cache (`C-01`, `F-03`) |
| `1e09048` | Fixed `320px` overflow, `360px` hero, AA contrast, focus rings, `44px` tap targets (`B-01`..`B-06`, `E-02`..`E-06`) |
| `b4c5463` | Tier 2: DPDP `privacy.html`, `404.html`, Hygiene & Care Standards, map facade, focus trap, form hardening |
| `e28fee3` | Consolidated canonical static build output to `dist/` and dropped duplicate root files |
| `b8da53e` | Raised footer placeholder email contrast to `10.8:1` |
| `e4700bd` | Editorial redesign (Warm Linen + Pine + Terracotta) + 7 signature upgrades + `DESIGN-REVIEW.md` |
| `f221a42` | Completed full Hindi translation and live Netlify `SITE_URL` |
| `18de699` | Split config (`site.config.json` / `site.config.local.json`), `.gitignore`, `check-private.mjs`, pre-commit hook, ESLint/Stylelint/HTMLHint/Prettier |
| `ff31d5f` | Self-hosted Latin + Devanagari `.woff2` fonts + `sharp` AVIF/WebP image pipeline |
| `d136f92` | `esbuild` minified content-hashed output, dynamic CSP, 202-key Hindi i18n, cookie-free `tracking.js` |
| `c606d45` | Netlify `submission-created.mjs` lead function, `docs/google-apps-script.gs`, operational docs, `FINAL-AUDIT.md` |
| `eec7816` | Netlify environment-variable overrides (`PHONE_E164`, `WHATSAPP_NUMBER`, `DEMO_EMAIL`, etc.) keeping PII out of Git |
| `77a7f7e` | Auto-dismissing green form success banner (10s fade, hover/focus pause, manual `×` close button) |
| `3b1bdbc` | Updated `SITE_URL` to `https://bsdc-dental-demo.netlify.app` |
| `7e85e52` | Dental Council compliance patch: removed AI images (19 files), removed `"5,000+ happy patients"` & `"Sample Patient Notes"`, added neutral client-photo slots, doctor council+reg gate, `check-compliance.mjs` |
| `8f98e66` | Added **`doctor` template** (`Arogya Clinic (sample)`), 4 EN/HI specialty presets, phrase-only compliance matching (`offer`/`free`), 120-day freshness gate, A5 QR clinic card, CSV onboarding converter, docs, `FINAL-AUDIT-DOCTOR.md` |

---

### 2. Template 1 — BrightSmile Dental Care (`template: "dental"`)

- **Live Demo URL:** `https://bsdc-dental-demo.netlify.app/` *(Netlify project: `bsdc-dental-demo`; auto-deploys from `main` using `site.config.json`)*
- **Design:** Warm Linen (`#FAF7F2`) + Botanical Pine (`#14453D`) + Terracotta (`#B6422A`), `Fraunces` headings + `Plus Jakarta Sans` body + `Noto Sans Devanagari`.
- **Pages built into `dist/`:** `index.html`, `privacy.html`, `404.html`, `robots.txt`, `site.webmanifest`, `_headers`, `_redirects`, hashed `css/style.<hash>.css`, `js/config.<hash>.js`, `js/tracking.<hash>.js`, `js/main.<hash>.js`.
- **Key Features & Compliance Fixes:**
  - Single unified brand name (`BrightSmile Dental Care`), Bettiah, West Champaran, Bihar `845438`.
  - Clean client-facing demo ribbon (zero developer words).
  - Live `Open now / Closes at 8 PM` status badge (`Asia/Kolkata`).
  - 3-question non-diagnostic treatment enquiry helper generating pre-filled WhatsApp text.
  - Time-slot chips (`Morning` / `Afternoon` / `Evening`) synced to form & WhatsApp.
  - Full **English / Hindi** toggle (`193` keys in `docs/hindi-review.md`, `try/catch localStorage`, defaults to `hi` if `navigator.language` starts with `"hi"`).
  - **Factual stats strip only:** `6` (`services listed`), `Mon–Sat` (`10 AM – 8 PM`), `Sun` (`by appointment`). Removed `"5,000+ happy patients"` and `"10+ years experience"`.
  - **`"Sample Patient Notes"` section completely deleted**, including in `DEMO_MODE`.
  - **Zero AI/stock images:** all 19 AI-generated files removed; neutral `.photo-slot--hero`, `.photo-slot--clinic`, `.photo-slot--doctor` containers shown until real client photos are supplied. `assets/images/og-cover.jpg` (`27.5 KB`) is a neutral graphic card.
  - **Doctor registration council & number** rendered on doctor card + footer, with build-time `FAIL` in client mode if missing or placeholder.
  - **Netlify Form (`appointment`):** `Request Callback`, client validation, honeypot, `<2s` load timestamp guard, double-submit lock, auto-dismissing success banner (10s fade + hover/focus pause + `×` close) with `"Also message us on WhatsApp"` follow-up.
  - **Click-to-load Google Maps facade** (`0` map requests until clicked).
- **Measured Lighthouse Mobile Median (local uncompressed `dist/`, pre-compliance patch baseline):**
  - Performance **`95`** (`95`, `98`, `95`) | Accessibility **`100`** | Best Practices **`100`** | SEO **`69`** *(expected demo `noindex`)* | LCP **`2,334 ms`** | CLS **`0.0008`** | TBT **`160 ms`** | Transfer **`240.8 KB`**. *(Note: not re-run after neutral photo-slot patch.)*
- **Live Console Finding (2026-12-23):**
  - `contentScript.js:1` TypeError originates from a local Chrome extension (zero occurrences in repo).
  - Two `about:srcdoc` CSP errors originate from **Netlify's auto-injected free-tier badge/HUD script** (`/.netlify/scripts/hud?variant=public`). Strict CSP (`script-src 'self'; style-src 'self'`) was intentionally preserved. Clean zero-error consoles require Cloudflare Pages, Vercel, or a paid Netlify plan.

---

### 3. Template 2 — Arogya Clinic (`template: "doctor"`)

- **Build Command:** `npm run build:doctor:demo` (uses `site.doctor.config.json`) or `npm run build:client -- <slug>` (uses `clients/<slug>.json` with `"template": "doctor"`).
- **Regulatory Reference:** NMC *"Guidelines on Ethical Advertising and Public Communication"* (6 Oct 2026) — automated checks are **not legal advice**. Supports `NMC_SMC`, `DENTAL_COUNCIL`, and `AYUSH` (each marked *"verify with a professional"*).
- **Design (distinct from dental):** Warm off-white (`#FAF6F0`), deep indigo (`#1B2440`), muted amber (`#965910`), self-hosted `Noto Serif` + `Noto Serif Devanagari` headings and `Plus Jakarta Sans` + `Noto Sans Devanagari` body, editorial information-first layout (no marketing hero).
- **Pages built into `dist/`:** `index.html`, `clinic-card.html` (A5 printable w/ build-time inline SVG QR code via `qrcode`), `privacy.html`, `404.html`, `robots.txt`, `site.webmanifest`, `_headers` (+ `sitemap.xml` in live mode).
- **All Sections Included:**
  1. Compact header: Clinic name, `HI / EN` toggle, `A+` text-size toggle, Call, WhatsApp.
  2. First screen: Clinic name, live IST status badge, Call (reception), WhatsApp (prefilled `"I would like to ask about an appointment. Name: ___"`), Directions, WhatsApp appointment-only policy notice, printable card link, address + landmark.
  3. Doctor & credentials (text-only; `SHOW_DOCTOR_PHOTO=false`): name, qualifications, speciality, council, registration number, `"Verify on the official register"` link, languages.
  4. Today panel & weekly OPD timings (multi-venue, closed days, holidays, separate emergency hours).
  5. Services offered (factual 1-line descriptions from specialty preset).
  6. Facilities (icon-free checklist — `lab`, `xray`, `usg`, `pharmacy`, `beds`, `icu`, `ambulance`, `parking`, `wheelchairAccess`, `groundFloorAccess`, `femaleDoctorAvailable`; **never renders `false` or unset items**).
  7. Fee list table (`Consultation` & `Follow-up` required in client mode, `Last updated: <feesLastUpdated>`, *"Fees may change; please confirm at reception."*, payment modes, confirmed-only `acceptedSchemes[]` requiring `confirmedBy` & `confirmedOn`).
  8. Appointment request form (200-char limit, no-symptoms warning, honeypot, consent, WhatsApp fallback).
  9. Before you come (documents checklist, fasting instructions per test, first visit vs follow-up notes, Print + Share buttons).
  10. Find us (EN + HI directions, parking/accessibility, separate reception/WhatsApp/emergency/ambulance contacts, click-to-load map, `.vcf` vCard download, Web Share API with WhatsApp fallback).
  11. General health information FAQs (all ending with *"Please consult a doctor for advice about your condition."* / Hindi equivalent).
  12. Emergency box (`112`, nearest hospital, emergency hours, available services, ambulance own/provider line).
  13. Footer (informational disclaimer, doctor & registration repeated, `Last updated: <contentUpdatedOn>`, privacy & card links).
- **4 Specialty Presets (`/presets/*.json`, EN + HI):** `general_physician`, `paediatrics`, `gynaecology_obstetrics`, `dermatology` (all marked `"draft: doctor must review before publishing"`, dermatology avoids cosmetic outcome promotion).
- **Measured Lighthouse Mobile Median (local uncompressed `dist/`, 2026-12-23):**
  - Performance **`98`** (`99`, `98`, `98`) | Accessibility **`100`** | Best Practices **`100`** | SEO **`66`** *(only failing audit: `is-crawlable(0)`, intentional demo `noindex`)* | LCP **`1,657 ms`** | CLS **`0.0032`** | TBT **`113 ms`** | Total Transfer **`247.0 KB`** *(EN initial load without Devanagari: **`142.6 KB`**)*.

---

### 4. Shared Engine, Tooling & Docs Inventory

- **Config & Security:** `site.config.json` (dental demo), `site.doctor.config.json` (doctor demo), `clients/example.json`, `clients/doctor-example.json`, gitignored `site.config.local.json` & `clients/*.json`, `.githooks/pre-commit`, `scripts/check-private.mjs` (`0` findings across `60` files).
- **Compliance & Onboarding:** `config/compliance-terms.json` (v2.0.0, phrase-only matching for `"offer"`/`"free"`, Unicode Hindi word boundaries), `config/images.json`, `scripts/check-compliance.mjs` (runs automatically after doctor builds; 120-day `contentUpdatedOn` freshness gate), `scripts/check-compliance.test.mjs` (`11/11` tests passing), `scripts/onboarding-to-config.mjs` (RFC-4180 CSV → `clients/<slug>.json`).
- **Lead Delivery & Analytics:** `netlify/functions/submission-created.mjs` (`lead_id`, `Promise.allSettled` across Sheet/Telegram/WA Cloud OFF/agency alert, honeypot + `<2s` rejection, `visit_type` support, strips free-text `message` from logs), `docs/google-apps-script.gs`, `js/tracking.js` (cookie-free, DNT-respecting, default `"none"`).
- **Documentation Suite:** `README.md`, `AUDIT.md` (this file), `FINAL-AUDIT.md` (dental final pass + patch), `FINAL-AUDIT-DOCTOR.md` (doctor final audit + update pass), `DESIGN-REVIEW.md`, `docs/COMPLIANCE.md`, `docs/CLIENT-APPROVAL.md`, `docs/SERVICE-NOTES.md`, `docs/ONBOARDING-FORM.md`, `docs/OPERATIONS.md`, `docs/CLIENT-HANDOVER.md`, `docs/DATA-HANDLING.md`, `docs/monthly-report-template.md`, `docs/test-checklist.md`, `docs/hindi-review.md`.

---

### 5. Minor Known Observations & Remaining Manual Steps

1. **Minor Hindi i18n catch (Doctor template, P3):** In `screenshots/current/doctor-index-mobile-aplus-390.png`, the inline landmark string (`Near Clock Tower Chowk (sample landmark)`) remains in English when toggled to Hindi because `clinic.landmarkHi` is not yet bound to a `data-i18n` span in `src/doctor/index.html`.
2. **Older Git History (A6):** Earlier commits `dd89ab7`, `e28fee3`, and `b8da53e` contain an old personal email string. History was intentionally NOT rewritten; `git filter-repo` instructions are documented in `FINAL-AUDIT.md`.
3. **Manual Go-Live Tasks:** Real-device testing (Android Chrome, Samsung Internet, iPhone Safari, 200% zoom, landscape), Netlify env vars + Google Apps Script + Telegram bot setup + one live end-to-end test lead, doctor sign-off (`docs/CLIENT-APPROVAL.md`), lawyer review of `docs/SERVICE-NOTES.md` & DPDP notice, and Hindi copy review (`docs/hindi-review.md`).
4. **Gitignore note for screenshots:** `screenshots/` is excluded in `.gitignore` so large PNGs do not bloat Git history. These images render locally in VS Code / Markdown preview; commit them only if you explicitly want screenshots stored in GitHub.

---

### 6. UI Screenshots — Every Page (Captured 2026-12-23)

#### Dental Template (`BrightSmile Dental Care`)

**Main Page — Desktop (`1440px`, English, Neutral Photo Slots, Factual Stats, No Sample Reviews)**
![Dental Index Desktop 1440px EN](screenshots/current/dental-index-desktop-1440.png)

**Main Page — Desktop (`1440px`, Hindi Toggled)**
![Dental Index Desktop 1440px HI](screenshots/current/dental-index-desktop-hi-1440.png)

**Main Page — Mobile (`390px`, Full Page)**
![Dental Index Mobile 390px](screenshots/current/dental-index-mobile-390.png)

**Privacy Policy (`privacy.html`, `1440px`)**
![Dental Privacy Policy](screenshots/current/dental-privacy-1440.png)

**404 Page (`404.html`, `1440px`)**
![Dental 404 Page](screenshots/current/dental-404-1440.png)

---

#### Doctor Template (`Arogya Clinic (sample)`)

**Main Page — Desktop (`1440px`, English — All 12+ Sections incl. Fees, Facilities, Before You Come, Emergency)**
![Doctor Index Desktop 1440px EN](screenshots/current/doctor-index-desktop-1440.png)

**Main Page — Desktop (`1440px`, Hindi Toggled)**
![Doctor Index Desktop 1440px HI](screenshots/current/doctor-index-desktop-hi-1440.png)

**Main Page — Mobile (`390px`, Full Page)**
![Doctor Index Mobile 390px](screenshots/current/doctor-index-mobile-390.png)

**Main Page — Mobile (`390px`, Hindi + `A+` Large Text Enabled)**
![Doctor Index Mobile 390px A+ Hindi](screenshots/current/doctor-index-mobile-aplus-390.png)

**Printable A5 Clinic Card (`clinic-card.html` with Build-Time Inline SVG QR Code)**
![Doctor A5 Printable Clinic Card](screenshots/current/doctor-clinic-card-1440.png)

**Privacy Policy (`privacy.html`, `1440px`)**
![Doctor Privacy Policy](screenshots/current/doctor-privacy-1440.png)

**404 Page (`404.html`, `1440px`)**
![Doctor 404 Page](screenshots/current/doctor-404-1440.png)

---

#### Historical Redesign Comparison (Dental Template — Earlier Baseline vs Editorial Redesign)

| Before (`1440px`) | After (`1440px`) |
|---|---|
| ![Before 1440px](screenshots/before/before-1440.png) | ![After 1440px](screenshots/after/after-1440.png) |

| Before (`390px`) | After (`390px`) |
|---|---|
| ![Before 390px](screenshots/before/before-390.png) | ![After 390px](screenshots/after/after-390.png) |
