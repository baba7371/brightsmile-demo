#!/usr/bin/env node
/**
 * Runs Lighthouse CLI 3 times (mobile, slow 4G, 4x CPU) against LH_URL or a local server on dist/.
 * Prints median Performance, Accessibility, Best Practices, SEO, LCP, CLS, TBT, and total transfer.
 * Saves reports to gitignored lighthouse-reports/.
 */

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'lighthouse-reports');
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      let filePath = path.join(DIST, reqPath === '/' ? 'index.html' : reqPath);
      if (!filePath.startsWith(DIST) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST, '404.html');
        res.statusCode = 404;
      }
      res.setHeader('Content-Type', MIME[path.extname(filePath)] || 'application/octet-stream');
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}/` });
    });
  });
}

const median = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

let serverObj = null;
const targetUrl = process.env.LH_URL || ((serverObj = await startStaticServer()), serverObj.url);

try {
  const runs = [];
  for (let i = 1; i <= 3; i += 1) {
    const outPath = path.join(OUT, `run-${i}.json`);
    console.log(`[lighthouse] Run ${i}/3 against ${targetUrl} ...`);
    const bin = path.join(ROOT, 'node_modules', 'lighthouse', 'cli', 'index.js');
    await execFileAsync(
      process.execPath,
      [
        bin,
        targetUrl,
        '--form-factor=mobile',
        '--throttling-method=simulate',
        '--output=json',
        `--output-path=${outPath}`,
        '--quiet',
        '--max-wait-for-load=15000',
        '--chrome-flags=--headless=new --disable-gpu --no-sandbox',
      ],
      { timeout: 60000 }
    );
    const report = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    runs.push({
      performance: Math.round((report.categories.performance.score || 0) * 100),
      accessibility: Math.round((report.categories.accessibility.score || 0) * 100),
      bestPractices: Math.round((report.categories['best-practices'].score || 0) * 100),
      seo: Math.round((report.categories.seo.score || 0) * 100),
      lcpMs: Math.round(report.audits['largest-contentful-paint'].numericValue || 0),
      cls: Number((report.audits['cumulative-layout-shift'].numericValue || 0).toFixed(4)),
      tbtMs: Math.round(report.audits['total-blocking-time'].numericValue || 0),
      bytes: Math.round(report.audits['total-byte-weight'].numericValue || 0),
    });
  }

  console.log('\n=== LIGHTHOUSE 3-RUN RESULTS ===');
  console.log(JSON.stringify(runs, null, 2));
  console.log('\n=== MEDIAN ===');
  console.log(
    JSON.stringify(
      {
        performance: median(runs.map((r) => r.performance)),
        accessibility: median(runs.map((r) => r.accessibility)),
        bestPractices: median(runs.map((r) => r.bestPractices)),
        seo: median(runs.map((r) => r.seo)),
        lcpMs: median(runs.map((r) => r.lcpMs)),
        cls: median(runs.map((r) => r.cls)),
        tbtMs: median(runs.map((r) => r.tbtMs)),
        totalTransferKB: Number((median(runs.map((r) => r.bytes)) / 1024).toFixed(1)),
      },
      null,
      2
    )
  );
} finally {
  if (serverObj) serverObj.server.close();
}
