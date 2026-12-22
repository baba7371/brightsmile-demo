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

// og-cover.jpg (1200x630)
const heroSrc = path.join(SRC_DIR, 'hero-dental.jpg');
if (fs.existsSync(heroSrc)) {
  const ogOut = path.join(OUT_DIR, 'og-cover.jpg');
  await sharp(heroSrc)
    .resize(1200, 630, { fit: 'cover', position: 'center' })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(ogOut);
  console.log(`  og-cover.jpg: ${(fs.statSync(ogOut).size / 1024).toFixed(1)} KB`);
}

console.log('[optimize-images] Done.');
