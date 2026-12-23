#!/usr/bin/env node
/**
 * Dental Council compliance checker.
 * Reads config/compliance-terms.json (regulator: "DENTAL_COUNCIL") and scans
 * built HTML, i18n copy, and site config for restricted claims plus required
 * doctor registration council/number markers.
 *
 * Every finding is tagged "verify with State Dental Council".
 *
 * Usage:
 *   node scripts/check-compliance.mjs
 *   node scripts/check-compliance.mjs --strict
 *   node scripts/check-compliance.mjs --files=path1,path2
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const DEFAULT_TERMS_PATH = path.join(ROOT, 'config', 'compliance-terms.json');
const DEFAULT_FILES = [
  'dist/index.html',
  'dist/privacy.html',
  'src/i18n.json',
  'site.config.json',
];

export function loadComplianceTerms(termsPath = DEFAULT_TERMS_PATH) {
  const raw = fs.readFileSync(termsPath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

/**
 * Extracts searchable visible text + meta/title/alt values from HTML,
 * removing comments, <script>, <style>, and tag attribute names/markup noise.
 */
export function extractSearchableText(content, filePath = '') {
  const ext = path.extname(filePath).toLowerCase();
  if (ext !== '.html' && ext !== '.htm') {
    return content;
  }

  const metaMatches = [];
  for (const m of content.matchAll(
    /<meta\b[^>]*\b(?:name|property)=["'](?:description|og:title|og:description|twitter:title|twitter:description)["'][^>]*\bcontent=["']([^"']*)["'][^>]*>/gi
  )) {
    metaMatches.push(m[1]);
  }
  for (const m of content.matchAll(
    /<meta\b[^>]*\bcontent=["']([^"']*)["'][^>]*\b(?:name|property)=["'](?:description|og:title|og:description|twitter:title|twitter:description)["'][^>]*>/gi
  )) {
    metaMatches.push(m[1]);
  }

  const stripped = content
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, '\n');

  return metaMatches.length ? `${metaMatches.join('\n')}\n${stripped}` : stripped;
}

/**
 * Scans a single text string for compliance findings.
 */
export function scanTextForCompliance(text, terms, options = {}) {
  const { file = '<text>', checkRequiredHtml = false } = options;
  const searchable = extractSearchableText(text, file);
  const lines = searchable.split(/\r?\n/);
  const findings = [];

  for (const rule of terms.rules || []) {
    for (const pat of rule.patterns || []) {
      const regex = new RegExp(pat, 'giu');
      lines.forEach((line, idx) => {
        const matches = line.match(regex);
        if (!matches) return;
        for (const match of matches) {
          findings.push({
            file,
            line: idx + 1,
            ruleId: rule.id,
            category: rule.category,
            severity: rule.severity || 'warn',
            regulator: rule.regulator || terms.regulator || 'DENTAL_COUNCIL',
            status: rule.status || terms.defaultStatus || 'verify with State Dental Council',
            match,
            description: rule.description,
          });
        }
      });
    }
  }

  if (checkRequiredHtml) {
    for (const req of terms.requiredHtmlChecks || []) {
      const regex = new RegExp(req.pattern, req.flags || 'i');
      if (!regex.test(searchable)) {
        findings.push({
          file,
          line: 1,
          ruleId: req.id,
          category: req.category,
          severity: req.severity || 'error',
          regulator: req.regulator || terms.regulator || 'DENTAL_COUNCIL',
          status: req.status || terms.defaultStatus || 'verify with State Dental Council',
          match: '<missing>',
          description: req.description,
        });
      }
    }
  }

  return findings;
}

/**
 * Scans a list of file paths relative to baseDir (defaults to cwd).
 */
export function scanFilesForCompliance(files, terms, options = {}) {
  const { baseDir = ROOT } = options;
  const findings = [];
  const scanned = [];

  for (const rel of files) {
    const abs = path.isAbsolute(rel) ? rel : path.join(baseDir, rel);
    if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) continue;
    const normalized = rel.replace(/\\/g, '/');
    const content = fs.readFileSync(abs, 'utf8');
    const isMainHtml = path.basename(normalized).toLowerCase() === 'index.html';
    scanned.push(normalized);
    findings.push(
      ...scanTextForCompliance(content, terms, {
        file: normalized,
        checkRequiredHtml: isMainHtml,
      })
    );
  }

  return { scanned, findings };
}

function main() {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const filesArg = args.find((a) => a.startsWith('--files='));
  const termsArg = args.find((a) => a.startsWith('--terms='));

  const termsPath = termsArg ? path.resolve(termsArg.slice('--terms='.length)) : DEFAULT_TERMS_PATH;
  const terms = loadComplianceTerms(termsPath);
  const files = filesArg
    ? filesArg
        .slice('--files='.length)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : DEFAULT_FILES;

  const { scanned, findings } = scanFilesForCompliance(files, terms);
  const errors = findings.filter((f) => f.severity === 'error');
  const warnings = findings.filter((f) => f.severity !== 'error');

  console.log(
    `[check-compliance] Regulator: ${terms.regulator} | Status: ${terms.defaultStatus} | Scanned ${scanned.length} file(s)`
  );

  for (const f of findings) {
    const tag = f.severity.toUpperCase();
    console.log(
      `  [${tag}] ${f.file}:${f.line} ${f.ruleId} (${f.category}) "${f.match}" — ${f.status}`
    );
  }

  if (errors.length > 0 || (strict && warnings.length > 0)) {
    console.error(
      `[check-compliance] FAILED — ${errors.length} error(s), ${warnings.length} warning(s).`
    );
    process.exit(1);
  }

  console.log(
    `[check-compliance] OK — ${errors.length} error(s), ${warnings.length} warning(s).`
  );
}

const isDirectRun =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  main();
}
