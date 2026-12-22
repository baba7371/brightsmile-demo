# BrightSmile Dental Care — Configurable Static Website Template

A production-ready, single-page responsive website template for a dental clinic (**BrightSmile Dental Care**), built with plain HTML5, CSS3, and vanilla JavaScript plus a **zero-dependency Node build script** (`scripts/build.mjs`) that reads a single `site.config.json` and outputs static files to `/dist`.

- **Deployable as-is:** Netlify (Git build or drag-and-drop `/dist`), Vercel, or Cloudflare Pages.
- **Compliance-first dentist default:** Factual **Our Hygiene and Care Standards** section ships by default; sample `#reviews` and demo banner are strictly gated behind `DEMO_MODE: true`.

---

## Project Structure

```text
cliclin-demo/
├── site.config.json            # Single source of truth for ALL client details & flags
├── scripts/build.mjs           # Zero-dependency Node builder -> outputs /dist
├── src/
│   ├── index.html              # Landing page template ({{TOKEN}} placeholders)
│   ├── privacy.html            # DPDP Act 2023 draft Privacy Policy template
│   └── 404.html                # Branded 404 page with Home / Call / WhatsApp
├── css/style.css               # Mobile-first styles, CSS variables, WCAG 2.2 AA
├── js/main.js                  # Demo link modal, focus trap, map facade, form validation
├── assets/                     # WebP clinic visuals, illustrated avatar, SVG & PNG icons
├── _headers                    # Strict CSP, HSTS & safe cache headers (Netlify / Cloudflare)
├── _redirects                  # Clean /privacy route + www->apex redirect template
├── netlify.toml                # Runs `node scripts/build.mjs` and publishes `dist/`
├── package.json                # Convenience npm scripts (zero dependencies)
├── dist/                       # Built static output (ready to deploy or serve directly)
├── AUDIT.md                    # Full audit report + Tier 1/2 before/after status
└── README.md                   # This guide
```

---

## How to Run Locally

**1. Serve the built site (no Node needed):**
```bash
python -m http.server 8000 --directory dist
```
Open `http://localhost:8000`.

**2. Rebuild after editing `site.config.json` or `src/`:**
```bash
node scripts/build.mjs
```

**3. Preview the LIVE dentist build (`DEMO_MODE=false` omits sample `#reviews` & demo ribbon):**
```powershell
$env:DEMO_MODE="false"; node scripts/build.mjs
```
Or override `SITE_URL` for a deployed preview:
```powershell
$env:SITE_URL="https://your-demo.netlify.app"; node scripts/build.mjs
```

---

## Re-Skinning for a New Client (Single Config)

Edit **`site.config.json`** and run `node scripts/build.mjs`:

- `DEMO_MODE`: `true` for pitch demos (shows demo ribbon + clearly labelled sample reviews + placeholder modal); `false` for live dentist launches.
- `SITE_URL`: Live HTTPS URL (updates canonical, Open Graph, Twitter, JSON-LD, `robots.txt`, `sitemap.xml`).
- `WHATSAPP_NUMBER`, `PHONE_E164`, `DEMO_EMAIL`: Drives every WhatsApp link, `tel:` link, contact card, footer credit, and JSON-LD. *(Placeholder `[...]` values automatically trigger an accessible demo modal instead of broken links during pitches.)*
- `AREA`, `CITY`, `STATE`, `POSTAL_CODE`, `location.street`, `location.landmark`, `location.geo`: Keeps NAP, map query, directions link, and JSON-LD consistent. Leave `geo.lat`/`geo.lng` as `null` until real coordinates are entered.
- `doctor`: Name, credentials, State Dental Council `regNo`, `specialisation`, `languages`, and sample note.
- `hours`, `stats`, `form`, `socials`, `credit`: All updated in one place.

---

## Deploy on Netlify

**Option A — Git (recommended):**
1. Push this repo to GitHub/GitLab/Bitbucket.
2. Netlify reads `netlify.toml` automatically (`command = "node scripts/build.mjs"`, `publish = "dist"`).
3. Enable **Site configuration → Forms → Form notifications** to receive booking alerts by email.

**Option B — Drag & Drop:**
Drag and drop the **`dist/`** folder onto `https://app.netlify.com/drop`.

> **Important:** Verify `privacy.html` legal copy, NDC/DCI dental-ethics compliance, and DPDP consent wording with a qualified advisor before launching any live client website.
