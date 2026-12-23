#!/usr/bin/env node
/**
 * Responsive image optimizer using sharp (E1).
 * Reads assets/source/* and generates 480 / 720 / 960 WebP + AVIF variants
 * plus og-cover.jpg (1200x630) into assets/images/.
 */

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'assets', 'source');
const OUT_DIR = path.join(ROOT, 'assets', 'images');

fs.mkdirSync(OUT_DIR, { recursive: true });

const WIDTHS = [480, 720, 960];

const jobs = [
  { file: 'hero-dental.jpg', base: 'hero-dental', widths: WIDTHS, aspect: [4, 3] },
  { file: 'clinic-interior.jpg', base: 'clinic-interior', widths: WIDTHS, aspect: [4, 3] },
  { file: 'doctor-avatar.jpg', base: 'doctor-avatar', widths: [160, 320], aspect: [1, 1] },
];

for (const job of jobs) {
  const input = path.join(SRC_DIR, job.file);
  if (!fs.existsSync(input)) {
    console.warn(`[optimize-images] Skipping missing source: ${job.file}`);
    continue;
  }
  for (const w of job.widths) {
    const h = Math.round((w * job.aspect[1]) / job.aspect[0]);
    const webpOut = path.join(OUT_DIR, `${job.base}-${w}.webp`);
    const avifOut = path.join(OUT_DIR, `${job.base}-${w}.avif`);

    await sharp(input)
      .resize(w, h, { fit: 'cover', position: 'center' })
      .webp({ quality: 78, effort: 5 })
      .toFile(webpOut);

    await sharp(input)
      .resize(w, h, { fit: 'cover', position: 'center' })
      .avif({ quality: 52, effort: 4 })
      .toFile(avifOut);

    const ws = (fs.statSync(webpOut).size / 1024).toFixed(1);
    const as = (fs.statSync(avifOut).size / 1024).toFixed(1);
    console.log(`  ${job.base}-${w}: webp=${ws} KB, avif=${as} KB`);
  }
}

// og-cover.jpg (1200x630) — uses real client hero photo when supplied, otherwise renders a neutral graphic card
const heroSrc = path.join(SRC_DIR, 'hero-dental.jpg');
const ogOut = path.join(OUT_DIR, 'og-cover.jpg');
if (fs.existsSync(heroSrc)) {
  await sharp(heroSrc)
    .resize(1200, 630, { fit: 'cover', position: 'center' })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(ogOut);
  console.log(`  og-cover.jpg: ${(fs.statSync(ogOut).size / 1024).toFixed(1)} KB (from client photo)`);
} else {
  const cfgPath = path.join(ROOT, 'site.config.json');
  const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, 'utf8')) : {};
  const title = String(cfg.brand?.name || 'Dental Care Clinic').replace(/[<>&"]/g, '');
  const sub = String(cfg.brand?.tagline || 'Family dental care').replace(/[<>&"]/g, '');
  const bg = String(cfg.brand?.themeColor || '#14453D');
  const svgCard = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="${bg}"/>
    <rect x="64" y="64" width="1072" height="502" rx="28" fill="none" stroke="#FAF7F2" stroke-opacity="0.2" stroke-width="2"/>
    <rect x="112" y="182" width="88" height="88" rx="22" fill="#FAF7F2"/>
    <path d="M144 202c-8 0-14 6.7-14 15.4 0 7.4 3.2 13.2 5.3 19.3 1.8 5.6 2.9 14 7 14 3.6 0 4.5-7 6.4-12.7 1.4-3.8 3.6-6.2 7.1-6.2s5.7 2.4 7.1 6.2c2 5.7 2.8 12.7 6.4 12.7 4.1 0 5.2-8.4 7-14 2.1-6.1 5.3-11.9 5.3-19.3 0-8.7-6-15.4-14-15.4-4.5 0-7.8 2.1-11.8 4.2-4-2.1-7.4-4.2-11.8-4.2Z" fill="${bg}"/>
    <circle cx="176" cy="204" r="6" fill="#B6422A"/>
    <text x="112" y="346" fill="#FAF7F2" font-family="Georgia, serif" font-size="60" font-weight="600">${title}</text>
    <text x="112" y="406" fill="#EDE7DC" font-family="Arial, sans-serif" font-size="28">${sub}</text>
  </svg>`;
  await sharp(Buffer.from(svgCard))
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(ogOut);
  console.log(`  og-cover.jpg: ${(fs.statSync(ogOut).size / 1024).toFixed(1)} KB (neutral brand card)`);
}

console.log('[optimize-images] Done.');
