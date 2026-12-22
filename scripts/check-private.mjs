#!/usr/bin/env node
/**
 * Scans tracked and staged git files for accidental PII or secrets (A5).
 * Exits non-zero if any match is found.
 *
 * Usage:
 *   node scripts/check-private.mjs
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

const TEXT_EXTS = new Set([
  '.html',
  '.htm',
  '.css',
  '.js',
  '.mjs',
  '.cjs',
  '.json',
  '.md',
  '.txt',
  '.xml',
  '.svg',
  '.toml',
  '.gs',
  '.yml',
  '.yaml',
  '.editorconfig',
  '.webmanifest',
]);

const ALLOW_FILE_SUFFIXES = ['_headers', '_redirects', '.gitignore', '.nvmrc', '.prettierrc', '.htmlhintrc', '.stylelintrc.json', 'pre-commit'];

const SKIP_FILES = new Set(['package-lock.json', 'scripts/check-private.mjs']);

const ALLOWED_EMAIL_DOMAINS = /(?:example|example\.com|example\.org|example\.in|example\.net)$/i;

const PATTERNS = [
  {
    name: 'Indian mobile number',
    regex: /(?<!\d)(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
    ignore: (match) => {
      const digits = match.replace(/\D/g, '');
      // Allow obviously synthetic zeros like 0000000000
      return /^0+$/.test(digits) || digits === '910000000000';
    },
  },
  {
    name: 'Email address (non-example)',
    regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    ignore: (match) => {
      const domain = match.split('@')[1] || '';
      // Allow font/code tokens or explicit .example domains
      return ALLOWED_EMAIL_DOMAINS.test(domain) || domain.includes('example');
    },
  },
  {
    name: 'Telegram bot token',
    regex: /\b\d{8,11}:[A-Za-z0-9_-]{30,}\b/g,
  },
  {
    name: 'Google Apps Script URL',
    regex: /https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+/g,
  },
  {
    name: 'Webhook URL (Slack/Discord/Make/Zapier/n8n)',
    regex: /https:\/\/(?:hooks\.slack\.com|discord(?:app)?\.com\/api\/webhooks|hook\.[a-z0-9.-]+\.make\.com|hooks\.zapier\.com)\/[^\s"'<>]+/g,
  },
  {
    name: 'Bearer token / Meta token',
    regex: /\b(?:Bearer\s+[A-Za-z0-9._-]{24,}|EAAG[A-Za-z0-9]{20,})\b/g,
  },
];

function getFilesToScan() {
  const out = execSync('git ls-files --cached --others --exclude-standard', {
    encoding: 'utf8',
    cwd: ROOT,
  });
  return [...new Set(out.split(/\r?\n/).filter(Boolean))];
}

function isTextFile(relPath) {
  const base = path.basename(relPath);
  if (SKIP_FILES.has(relPath.replace(/\\/g, '/'))) return false;
  if (ALLOW_FILE_SUFFIXES.includes(base)) return true;
  return TEXT_EXTS.has(path.extname(relPath).toLowerCase());
}

const files = getFilesToScan().filter(isTextFile);
const findings = [];

for (const rel of files) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) continue;
  const content = fs.readFileSync(abs, 'utf8');
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    for (const rule of PATTERNS) {
      const matches = line.match(rule.regex);
      if (!matches) continue;
      for (const m of matches) {
        if (rule.ignore && rule.ignore(m)) continue;
        findings.push({
          file: rel.replace(/\\/g, '/'),
          line: idx + 1,
          rule: rule.name,
          sample: m.slice(0, 6) + '***',
        });
      }
    }
  });
}

if (findings.length > 0) {
  console.error(`\n[check-private] FAILED — found ${findings.length} potential secret/PII match(es):`);
  for (const f of findings) {
    console.error(`  - ${f.file}:${f.line} [${f.rule}] (${f.sample})`);
  }
  process.exit(1);
}

console.log(`[check-private] OK — scanned ${files.length} file(s), 0 findings.`);
