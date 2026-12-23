#!/usr/bin/env node
/**
 * Compliance Engine (A1–A7)
 * Reads config/compliance-terms.json and config/images.json.
 * Checks English & Hindi banned terms, forbidden features, image source policy,
 * and required elements/registration markers.
 *
 * Usage:
 *   node scripts/check-compliance.mjs
 *   node scripts/check-compliance.mjs --mode=client --template=doctor --config=clients/my.json
 *   node scripts/check-compliance.mjs --files=path1,path2 --images=config/images.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const DEFAULT_TERMS_PATH = path.join(ROOT, 'config', 'compliance-terms.json');
const DEFAULT_IMAGES_PATH = path.join(ROOT, 'config', 'images.json');
const DEFAULT_DENTAL_FILES = [
  'dist/index.html',
  'dist/privacy.html',
  'src/i18n.json',
  'site.config.json',
];
const DEFAULT_DOCTOR_FILES = [
  'dist/index.html',
  'dist/privacy.html',
  'dist/clinic-card.html',
  'presets/general_physician.json',
  'presets/paediatrics.json',
  'presets/gynaecology_obstetrics.json',
  'presets/dermatology.json',
];

export function loadComplianceTerms(termsPath = DEFAULT_TERMS_PATH) {
  const raw = fs.readFileSync(termsPath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

export function loadImagePolicy(imagesPath = DEFAULT_IMAGES_PATH) {
  const raw = fs.readFileSync(imagesPath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

/**
 * Replaces the contents of HTML elements bearing data-compliance-ignore
 * with spaces/newlines (preserving line numbers for accurate reporting).
 */
export function stripIgnoredHtmlBlocks(html) {
  const VOID_TAGS = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
  ]);
  const openIgnoreRe = /<([a-z][a-z0-9]*)\b[^>]*\bdata-compliance-ignore(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?[^>]*>/gi;
  let out = html;
  let match;
  let safety = 0;

  while ((match = openIgnoreRe.exec(out)) !== null && safety < 100) {
    safety += 1;
    const tag = match[1].toLowerCase();
    const startIdx = match.index;
    const afterOpen = startIdx + match[0].length;
    if (VOID_TAGS.has(tag) || match[0].endsWith('/>')) {
      const mask = out.slice(startIdx, afterOpen).replace(/[^\n]/g, ' ');
      out = out.slice(0, startIdx) + mask + out.slice(afterOpen);
      openIgnoreRe.lastIndex = afterOpen;
      continue;
    }
    const tagRe = new RegExp(`<(\\/)?${tag}\\b[^>]*>`, 'gi');
    tagRe.lastIndex = afterOpen;
    let depth = 1;
    let endIdx = out.length;
    let tm;
    while ((tm = tagRe.exec(out)) !== null) {
      if (tm[1]) depth -= 1;
      else if (!tm[0].endsWith('/>')) depth += 1;
      if (depth === 0) {
        endIdx = tm.index + tm[0].length;
        break;
      }
    }
    const mask = out.slice(startIdx, endIdx).replace(/[^\n]/g, ' ');
    out = out.slice(0, startIdx) + mask + out.slice(endIdx);
    openIgnoreRe.lastIndex = endIdx;
  }

  return out;
}

/**
 * Extracts searchable visible text + meta description/title values from HTML,
 * removing comments, non-JSON-LD scripts, styles, and data-compliance-ignore blocks,
 * while preserving line numbers.
 */
export function extractSearchableText(content, filePath = '') {
  const ext = path.extname(filePath).toLowerCase();
  if (ext !== '.html' && ext !== '.htm') {
    return content;
  }

  const preserveLines = (str) => str.replace(/[^\n]/g, ' ');
  const withoutIgnored = stripIgnoredHtmlBlocks(content);

  const metaMatches = [];
  for (const m of withoutIgnored.matchAll(
    /<meta\b[^>]*\b(?:name|property)=["'](?:description|og:title|og:description|twitter:title|twitter:description)["'][^>]*\bcontent=["']([^"']*)["'][^>]*>/gi
  )) {
    metaMatches.push(m[1]);
  }
  for (const m of withoutIgnored.matchAll(
    /<meta\b[^>]*\bcontent=["']([^"']*)["'][^>]*\b(?:name|property)=["'](?:description|og:title|og:description|twitter:title|twitter:description)["'][^>]*>/gi
  )) {
    metaMatches.push(m[1]);
  }

  const stripped = withoutIgnored
    .replace(/<!--[\s\S]*?-->/g, preserveLines)
    .replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/gi, preserveLines)
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, preserveLines)
    .replace(/<[^>]+>/g, preserveLines);

  if (metaMatches.length) {
    return `${stripped}\n${metaMatches.join(' ')}`;
  }
  return stripped;
}

/**
 * Checks if a JSON text blob or object has valid approval metadata (A3).
 */
export function validateDoctorRequiredConfig(config, configPath = 'client.json', options = {}) {
  const { allowStale = false, nowMs = Date.now() } = options;
  const findings = [];
  const isPlaceholder = (v) =>
    typeof v !== 'string' ||
    !v.trim() ||
    /\[[^\]]+\]/.test(v) ||
    /YOUR\s+/i.test(v) ||
    /SAMPLE-\d+/i.test(v) ||
    /\b(?:DEMO|PLACEHOLDER|TBD|TODO|EXAMPLE)\b/i.test(v) ||
    /X{3,}/i.test(v) ||
    /^(?:[A-Z]{2,5}-)?0+$/i.test(v);

  const requireField = (val, fieldName) => {
    if (isPlaceholder(val)) {
      findings.push({
        file: configPath,
        line: 1,
        ruleId: 'REQ-CONFIG',
        category: 'required-element',
        severity: 'error',
        regulator: config?.regulator || 'NMC_SMC',
        status: 'verify with a professional',
        match: fieldName,
        description: `Missing or placeholder required field: ${fieldName}`,
      });
    }
  };

  const doctors = Array.isArray(config?.doctors) && config.doctors.length ? config.doctors : config?.doctor ? [config.doctor] : [];
  if (!doctors.length) {
    requireField('', 'doctors[0].name');
  } else {
    doctors.forEach((doc, idx) => {
      const prefix = doctors.length > 1 ? `doctors[${idx}]` : 'doctor';
      requireField(doc?.name, `${prefix}.name`);
      const quals = Array.isArray(doc?.qualifications) ? doc.qualifications.join(', ') : doc?.qualifications || doc?.credentials;
      requireField(quals, `${prefix}.qualifications`);
      requireField(doc?.registrationCouncil || doc?.regCouncil, `${prefix}.registrationCouncil`);
      requireField(doc?.registrationNumber || doc?.regNo, `${prefix}.registrationNumber`);
    });
  }
  requireField(config?.clinic?.address || config?.location?.street, 'clinic.address');
  requireField(config?.clinic?.phone || config?.PHONE_E164, 'clinic.phone');
  requireField(config?.privacy?.grievanceContact || config?.contact?.grievanceEmail || config?.DEMO_EMAIL, 'privacy.grievanceContact');
  requireField(config?.emergency?.nearestHospital, 'emergency.nearestHospital');
  requireField(config?.emergency?.hours, 'emergency.hours');
  requireField(config?.emergency?.availableServices, 'emergency.availableServices');
  requireField(config?.feesLastUpdated, 'feesLastUpdated');

  // Fee list must include Consultation and Follow-up rows
  const feeList = Array.isArray(config?.feeList) ? config.feeList : [];
  const hasConsult = feeList.some((r) => /consult/i.test(String(r?.service || '')) && !isPlaceholder(String(r?.fee || '')));
  const hasFollow = feeList.some((r) => /follow[\s-]?up/i.test(String(r?.service || '')) && !isPlaceholder(String(r?.fee || '')));
  if (!hasConsult) requireField('', 'feeList[Consultation]');
  if (!hasFollow) requireField('', 'feeList[Follow-up]');

  // Content freshness gate: fail if contentUpdatedOn missing/invalid/older than 120 days (unless --allow-stale)
  const updatedRaw = String(config?.contentUpdatedOn || '').trim();
  const updatedMs = /^\d{4}-\d{2}-\d{2}$/.test(updatedRaw) ? Date.parse(`${updatedRaw}T00:00:00Z`) : NaN;
  if (!Number.isFinite(updatedMs)) {
    requireField('', 'contentUpdatedOn (YYYY-MM-DD)');
  } else if (!allowStale) {
    const ageDays = Math.floor((nowMs - updatedMs) / (1000 * 60 * 60 * 24));
    if (ageDays > 120) {
      findings.push({
        file: configPath,
        line: 1,
        ruleId: 'REQ-STALE-CONTENT',
        category: 'freshness',
        severity: 'error',
        regulator: config?.regulator || 'NMC_SMC',
        status: 'verify with a professional',
        match: `contentUpdatedOn=${updatedRaw} (${ageDays} days old)`,
        description: `contentUpdatedOn is older than 120 days (${ageDays} days). Re-confirm clinic details or pass --allow-stale.`,
      });
    }
  }

  const approval = config?.approval || {};
  requireField(approval.approvedBy, 'approval.approvedBy');
  requireField(approval.approvedOn, 'approval.approvedOn');
  requireField(approval.version, 'approval.version');

  return findings;
}

/**
 * Checks config/images.json against A4 policy (no "ai" or "stock" in client mode).
 */
export function scanImagesPolicy(imagesJsonText, terms, options = {}) {
  const { file = 'config/images.json', mode = 'demo' } = options;
  const findings = [];
  let data;
  try {
    data = JSON.parse(imagesJsonText.replace(/^\uFEFF/, ''));
  } catch {
    findings.push({
      file,
      line: 1,
      ruleId: 'IMG-JSON',
      category: 'image-policy',
      severity: 'error',
      regulator: terms?.regulator || 'NMC_SMC',
      status: 'verify with a professional',
      match: 'invalid JSON',
      description: 'Could not parse images.json',
    });
    return findings;
  }

  const allowed = new Set(terms?.allowedImageSources || ['client_photo', 'own_illustration', 'none']);
  const banned = new Set(terms?.bannedImageSources || ['ai', 'stock']);
  const lines = imagesJsonText.split(/\r?\n/);

  for (const img of data.images || []) {
    const src = String(img.source || '').trim().toLowerCase();
    const idLine = lines.findIndex((l) => img.id && l.includes(`"${img.id}"`));
    const lineNum = idLine >= 0 ? idLine + 1 : 1;

    if (banned.has(src) || !allowed.has(src)) {
      findings.push({
        file,
        line: lineNum,
        ruleId: banned.has(src) ? 'IMG-BANNED' : 'IMG-INVALID',
        category: 'image-policy',
        severity: mode === 'client' || banned.has(src) ? 'error' : 'warn',
        regulator: terms?.regulator || 'NMC_SMC',
        status: 'verify with a professional',
        match: `${img.id || '(unnamed)'} source="${src}"`,
        description: `Image source "${src}" is not permitted. Use client_photo, own_illustration, or none.`,
      });
    }
  }

  return findings;
}

/**
 * Scans a single file's text for banned EN/HI terms, forbidden HTML/schema features,
 * and required HTML markers.
 */
export function scanTextForCompliance(text, terms, options = {}) {
  const { file = '<text>', checkRequiredHtml = false, regulator = terms?.regulator || 'NMC_SMC' } = options;
  const regInfo = terms?.regulators?.[regulator] || {};
  const statusNote = regInfo.verifyNote || terms?.defaultStatus || 'verify with a professional';

  const ext = path.extname(file).toLowerCase();
  const isHtml = ext === '.html' || ext === '.htm';
  const rawWithoutIgnored = isHtml ? stripIgnoredHtmlBlocks(text) : text;
  const presetCleaned =
    ext === '.json' && /presets[/\\]/i.test(file)
      ? rawWithoutIgnored.replace(/"status"\s*:\s*"draft: doctor must review(?: before publishing)?"/gi, (m) => ' '.repeat(m.length))
      : rawWithoutIgnored;
  const searchable = extractSearchableText(text, file);
  const effectiveSearchable = isHtml ? searchable : presetCleaned;
  const lines = effectiveSearchable.split(/\r?\n/);
  const rawLines = rawWithoutIgnored.split(/\r?\n/);
  const findings = [];

  // 1. Banned keyword rules (English + Hindi)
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
            severity: rule.severity || 'error',
            regulator,
            status: statusNote,
            match,
            description: rule.description,
          });
        }
      });
    }
  }

  // 2. Forbidden features (A5 — checked on raw HTML excluding data-compliance-ignore)
  if (isHtml) {
    for (const feat of terms.forbiddenFeatures || []) {
      const regex = new RegExp(feat.pattern, feat.flags || 'i');
      rawLines.forEach((line, idx) => {
        const m = line.match(regex);
        if (!m) return;
        findings.push({
          file,
          line: idx + 1,
          ruleId: feat.id,
          category: feat.category,
          severity: feat.severity || 'error',
          regulator,
          status: statusNote,
          match: m[0],
          description: feat.description,
        });
      });
    }
  }

  // 3. Required structural checks on main index HTML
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
          regulator,
          status: statusNote,
          match: '<missing>',
          description: req.description,
        });
      }
    }
  }

  return findings;
}

/**
 * Scans a list of files relative to baseDir.
 */
export function scanFilesForCompliance(files, terms, options = {}) {
  const { baseDir = ROOT, regulator = terms?.regulator || 'NMC_SMC', mode = 'demo' } = options;
  const findings = [];
  const scanned = [];

  for (const rel of files) {
    const abs = path.isAbsolute(rel) ? rel : path.join(baseDir, rel);
    if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) continue;
    const normalized = rel.replace(/\\/g, '/');
    const content = fs.readFileSync(abs, 'utf8');
    const isMainHtml = path.basename(normalized).toLowerCase() === 'index.html';
    scanned.push(normalized);

    if (path.basename(normalized).toLowerCase() === 'images.json') {
      findings.push(...scanImagesPolicy(content, terms, { file: normalized, mode }));
    } else {
      findings.push(
        ...scanTextForCompliance(content, terms, {
          file: normalized,
          checkRequiredHtml: isMainHtml,
          regulator,
        })
      );
    }
  }

  return { scanned, findings };
}

function main() {
  const args = process.argv.slice(2);
  const getArg = (prefix) => {
    const hit = args.find((a) => a.startsWith(`${prefix}=`));
    return hit ? hit.slice(prefix.length + 1) : '';
  };

  const strict = args.includes('--strict');
  const mode = getArg('--mode') || 'demo';
  const template = getArg('--template') || 'dental';
  const termsPath = getArg('--terms') ? path.resolve(getArg('--terms')) : DEFAULT_TERMS_PATH;
  const imagesPath = getArg('--images') ? path.resolve(getArg('--images')) : DEFAULT_IMAGES_PATH;
  const configPath = getArg('--config') ? path.resolve(getArg('--config')) : '';

  const terms = loadComplianceTerms(termsPath);
  const defaultRegulator = template === 'doctor' ? 'NMC_SMC' : 'DENTAL_COUNCIL';
  let regulator = getArg('--regulator') || defaultRegulator;

  const files = getArg('--files')
    ? getArg('--files')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : template === 'doctor'
      ? DEFAULT_DOCTOR_FILES
      : DEFAULT_DENTAL_FILES;

  let configObj = null;
  if (configPath && fs.existsSync(configPath)) {
    configObj = JSON.parse(fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, ''));
    if (configObj.regulator) regulator = configObj.regulator;
  }

  const { scanned, findings } = scanFilesForCompliance(files, terms, { regulator, mode });

  if (fs.existsSync(imagesPath)) {
    const imgText = fs.readFileSync(imagesPath, 'utf8');
    findings.push(...scanImagesPolicy(imgText, terms, { file: path.relative(ROOT, imagesPath).replace(/\\/g, '/') || 'config/images.json', mode }));
    scanned.push(path.relative(ROOT, imagesPath).replace(/\\/g, '/') || 'config/images.json');
  }

  if (mode === 'client' && template === 'doctor' && configObj) {
    findings.push(
      ...validateDoctorRequiredConfig(configObj, path.relative(ROOT, configPath).replace(/\\/g, '/'))
    );
  }

  const errors = findings.filter((f) => f.severity === 'error');
  const warnings = findings.filter((f) => f.severity !== 'error');
  const regNote = terms?.regulators?.[regulator]?.verifyNote || terms.defaultStatus;

  console.log(
    `[check-compliance] Regulator: ${regulator} | Mode: ${mode} | Status: ${regNote} | Scanned ${scanned.length} file(s)`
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
