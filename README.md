# BrightSmile Dental Care — Demo Website

A production-ready, single-page responsive website template for a fictional dental clinic (**BrightSmile Dental Care**), built as a **sample demo** to pitch real local clinics.

- **Stack:** Plain HTML5, CSS3 (CSS variables, Flexbox, Grid), and vanilla JavaScript. Zero frameworks, zero build step.
- **Hosting:** Ready to deploy as-is on **Netlify** (with Netlify Forms enabled), Vercel, or Cloudflare Pages.
- **Demo credit:** Sample demo website by Abhishek Kumar, `abhishekktiwari003@gmail.com`

---

## Project Structure

```text
cliclin-demo/
├── index.html                  # Complete single-page markup, inline SVG icons & JSON-LD
├── css/
│   └── style.css               # Mobile-first styles, CSS variables & responsive breakpoints
├── js/
│   └── main.js                 # Editable stats, mobile menu, scroll reveal, FAQ & form AJAX
├── assets/
│   ├── icons/
│   │   └── favicon.svg         # Tooth SVG favicon
│   └── images/
│       ├── hero-dental.webp    # Hero treatment room photo (960×720, ~43 KB)
│       ├── clinic-interior.webp# Reception lounge photo (960×720, ~44 KB)
│       ├── doctor-avatar.webp  # Illustrated avatar for Dr. Aarav Mehta (320×320, ~8 KB)
│       └── og-cover.jpg        # Social sharing preview image (1200×630)
├── robots.txt                  # Search engine crawler instructions
├── sitemap.xml                 # Single-page XML sitemap
├── netlify.toml                # Publish settings & security/cache headers
└── README.md                   # This guide
```

> **Note on demo images:** The clinic room images and illustrated doctor avatar in `assets/images/` are original generated demo visuals (no identifiable real people, no watermarks, no external copyright risk). Replace them with real clinic photography or properly licensed images when launching for a live client.

---

## How to Run Locally

No build tools or package installs are required. Run any lightweight static server from this folder:

**Option 1 — Python (recommended):**
```bash
python -m http.server 8000
```
Open `http://localhost:8000` in your browser.

**Option 2 — Node.js (`npx`):**
```bash
npx serve .
```

**Option 3 — VS Code Live Server:**
Right-click `index.html` → **Open with Live Server**.

> **Important:** The appointment form uses **Netlify Forms**. Locally, submitting the form will validate inputs and then show a friendly fallback message because no Netlify backend is running locally. Once deployed on Netlify, submissions work without a page reload.

---

## How to Edit Business Details

| Detail | File | Exact Location |
|---|---|---|
| **Clinic name, tagline, meta tags, canonical URL** | `index.html` | `<head>` (`<title>`, `<meta name="description">`, Open Graph, Twitter tags) |
| **Structured data (JSON-LD)** | `index.html` | `<script type="application/ld+json">` inside `<head>` |
| **Phone number (`tel:` links & display text)** | `index.html` | Search for `+919800000000` and `+91 98XXX XXXXX` |
| **WhatsApp booking links** | `index.html` | Search for `KEEP%20THIS%20DEMO%20ONLY` (all WhatsApp buttons & service links) |
| **Email address** | `index.html` | Search for `hello@brightsmile.example` |
| **City, area, street address & landmark** | `index.html` | Search for `[CITY / AREA]`, `[STATE]`, `Shop 12, Sample Medical Plaza` |
| **Doctor name, qualifications & story** | `index.html` | Section `#about` (`.doctor-card` and `.about-content`) |
| **Services (6 cards + dropdown options)** | `index.html` | Section `#services` and `<select id="service">` in `#contact` |
| **Stats strip numbers** | `js/main.js` & `index.html` | `CLINIC_STATS` array at top of `js/main.js` (and matching fallback HTML inside `#stats-list` in `index.html`) |
| **Reviews (sample testimonials)** | `index.html` | Section `#reviews` (replace quotes, initials, and remove the demo label) |
| **FAQ questions & answers** | `index.html` | Section `#faq` (6 `.faq-item` blocks) |
| **Google Maps embed** | `index.html` | Section `#location` → `<iframe>` `src` attribute |
| **Social links** | `index.html` | Footer `.social-links` |
| **Brand colours & typography** | `css/style.css` | `:root` CSS variables at the top of `css/style.css` |
| **Images & favicon** | `assets/images/`, `assets/icons/` | Replace files keeping the same filenames and aspect ratios (4:3 photos, 1:1 avatar) |
| **Domain for SEO** | `robots.txt`, `sitemap.xml`, `index.html` | Replace `https://brightsmile-demo.example/` |

---

## How to Deploy on Netlify

1. Push this folder to a Git repository (GitHub, GitLab, or Bitbucket), **or** drag and drop the entire project folder onto **Netlify Drop** (`https://app.netlify.com/drop`).
2. If connecting via Git:
   - **Build command:** *(leave empty)*
   - **Publish directory:** `.` (also pre-configured in `netlify.toml`)
3. After deployment, Netlify automatically detects the `<form name="appointment" data-netlify="true">` form in `index.html`.
4. To receive email alerts for new bookings:
   - Go to **Site configuration → Forms → Form notifications** in your Netlify dashboard.
   - Add an **Email notification** pointing to the clinic's inbox.
5. Verify once by submitting a test appointment on the live URL and checking **Forms → appointment** in Netlify.

*Note for Vercel / Cloudflare Pages:* The static site deploys identically with no build command and output directory `.`. If you host outside Netlify, swap the form submission handler in `js/main.js` for your preferred form backend (e.g., Formspree, Web3Forms, or a serverless function).

---

## Checklist: Placeholders to Replace for a Real Client

- [ ] **Clinic Name & Tagline:** Replace `BrightSmile Dental Care` and tagline if needed.
- [ ] **Domain URL:** Replace `https://brightsmile-demo.example/` in `index.html` (canonical, OG tags, JSON-LD), `robots.txt`, and `sitemap.xml`.
- [ ] **City / Area / Address:** Replace `[CITY / AREA]`, `[STATE]`, `000000`, `Shop 12, Sample Medical Plaza, Main Road`, and `Near Placeholder Landmark`.
- [ ] **Phone Number:** Replace `+919800000000` (`tel:` hrefs and JSON-LD) and `+91 98XXX XXXXX` (visible text).
- [ ] **WhatsApp Number:** Replace `[KEEP%20THIS%20DEMO%20ONLY]` (or `[KEEP THIS DEMO ONLY]`) with the clinic's real country code + number (digits only, e.g., `919876543210`).
- [ ] **Email Address:** Replace `hello@brightsmile.example` in `index.html` (JSON-LD, contact card, footer).
- [ ] **Doctor Profile:** Replace `Dr. Aarav Mehta`, `BDS, MDS`, the sample bio, and `assets/images/doctor-avatar.webp` with the real dentist's details and photo/avatar.
- [ ] **Clinic Photos:** Replace `hero-dental.webp`, `clinic-interior.webp`, and `og-cover.jpg` with real photos of the clinic (optional).
- [ ] **Google Maps Embed & Geo Coordinates:** Update the `<iframe>` embed URL in `#location` and the `latitude` / `longitude` values in JSON-LD.
- [ ] **Opening Hours:** Update the top bar, hero floating card, `#location` hours table, footer, and JSON-LD `openingHoursSpecification` if different.
- [ ] **Stats Strip:** Update `CLINIC_STATS` in `js/main.js` (and fallback in `#stats-list`) and remove `.stats-note`.
- [ ] **Reviews:** Replace the 3 sample testimonials with verified patient reviews and remove the `Sample reviews for demo purposes` label.
- [ ] **Social Media Links:** Replace `#contact` placeholders on the Instagram and Facebook icons in the footer and `sameAs` in JSON-LD.
- [ ] **Demo Labels & Notes:** Remove the form demo note and footer demo credit once handed over (or update as agreed with the client).
