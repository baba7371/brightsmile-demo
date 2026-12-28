#!/usr/bin/env node
/**
 * Compliance Engine v2.1
 * Reads config/compliance-terms.json and config/images.json.
 * Features: allowlist masking, field-scoped superlative skip (address/directions),
 * exact configured council + registration number verification (no SAMPLE- in client mode),
 * years-of-experience verification gate, EN + HI + Hinglish transliterations,
 * forbidden features, image source policy, and 120-day freshness gate.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const DEFAULT_TERMS_PATH = path.join(ROOT, 'config', 'compliance-terms.json');
const DEFAULT_IMAGES_PATH = path.join(ROOT, 'config', 'images.json');
const DEFAULT_DOCTOR_FILES = [
  'dist/index.html',
  'dist/privacy.html',
  'dist/clinic-card.html',
  'presets/general_physician.json',
  'presets/paediatrics.json',
  'presets/gynaecology_obstetrics.json',
  'presets/dermatology.json',
  'presets/dental.json',
  'presets/ent.json',
  'presets/eye.json',
  'presets/orthopaedics_physio.json',
  'presets/homeopathy_ayush.json',
];

export function loadComplianceTerms(termsPath = DEFAULT_TERMS_PATH) {
  const raw = fs.readFileSync(termsPath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

export function loadImagePolicy(imagesPath = DEFAULT_IMAGES_PATH) {
  const raw = fs.readFileSync(imagesPath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Replaces HTML elements bearing a given boolean or value attribute with
 * spaces/newlines (preserving line numbers).
 */
function stripHtmlAttrBlocks(html, attrPattern) {
  const VOID_TAGS = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
  ]);
  const openRe = new RegExp(`<([a-z][a-z0-9]*)\\b[^>]*\\b${attrPattern}[^>]*>`, 'gi');
  let out = html;
  let match;
  let safety = 0;

  while ((match = openRe.exec(out)) !== null && safety < 150) {
    safety += 1;
    const tag = match[1].toLowerCase();
    const startIdx = match.index;
    const afterOpen = startIdx + match[0].length;
    if (VOID_TAGS.has(tag) || match[0].endsWith('/>')) {
      const mask = out.slice(startIdx, afterOpen).replace(/[^\n]/g, ' ');
      out = out.slice(0, startIdx) + mask + out.slice(afterOpen);
      openRe.lastIndex = afterOpen;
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
    openRe.lastIndex = endIdx;
  }

  return out;
}

export function stripIgnoredHtmlBlocks(html) {
  return stripHtmlAttrBlocks(html, 'data-compliance-ignore(?:\\s*=\\s*(?:"[^"]*"|\'[^\']*\'|[^\\s>]+))?');
}

export function maskAllowlist(text, allowlist = []) {
  let out = text;
  for (const phrase of allowlist) {
    if (!phrase || !String(phrase).trim()) continue;
    const re = new RegExp(escapeRegex(phrase.trim()), 'giu');
    out = out.replace(re, (m) => m.replace(/[^\n]/g, ' '));
  }
  return out;
}

export function extractSearchableText(content, filePath = '', options = {}) {
  const { stripAddressDirections = false } = options;
  const ext = path.extname(filePath).toLowerCase();
  if (ext !== '.html' && ext !== '.htm') {
    return content;
  }

  const preserveLines = (str) => str.replace(/[^\n]/g, ' ');
  let withoutIgnored = stripIgnoredHtmlBlocks(content);
  if (stripAddressDirections) {
    withoutIgnored = stripHtmlAttrBlocks(
      withoutIgnored,
      'data-compliance-skip\\s*=\\s*["\'](?:address|directions|superlative)["\']'
    );
  }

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

export const CLIENT_DEMO_LEAK_PATTERNS = [
  { id: 'REQ-DEMO-SAMPLE', pattern: /\(\s*sample\s*\)|\bsample\b|(?<![\p{L}\p{M}])नमूना(?![\p{L}\p{M}])/iu, description: 'Sample marker is not allowed in client mode.' },
  { id: 'REQ-DEMO-NAME', pattern: /\bbrightsmile\b|ब्राइटस्माइल|\barogya\s+clinic\b|आरोग्य\s+क्लिनिक|\bdr\.?\s+aarav\s+mehta\b|\bdr\.?\s+anand\s+verma\b|\bdr\.?\s+example\s+physician\b/iu, description: 'Demo clinic or doctor name is not allowed in client mode.' },
  { id: 'REQ-DEMO-URL', pattern: /bsdc-dental-demo\.netlify\.app|arogya-clinic-sample\.netlify\.app|superlative-blini-920811\.netlify\.app|example-doctor-clinic\.example/iu, description: 'Demo SITE_URL is not allowed in client mode.' },
  { id: 'REQ-DEMO-LANDMARK', pattern: /clock\s+tower\s+chowk|क्लॉक\s+टावर\s+चौक|near\s+placeholder\s+landmark/iu, description: 'Demo sample landmark is not allowed in client mode.' },
  { id: 'REQ-DEMO-PLACEHOLDER', pattern: /\[[A-Za-z][A-Za-z0-9\s/_-]{1,40}\]|\byour\s+(?:number|email|agency)\b|\bsample-/iu, description: 'Unreplaced placeholder token is not allowed in client mode.' },
];

function collectStringValues(obj, prefix = '', out = []) {
  if (typeof obj === 'string') {
    out.push({ path: prefix || 'root', value: obj });
  } else if (Array.isArray(obj)) {
    obj.forEach((item, idx) => collectStringValues(item, `${prefix}[${idx}]`, out));
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      collectStringValues(v, prefix ? `${prefix}.${k}` : k, out);
    }
  }
  return out;
}

export function scanClientDemoLeaks(text, options = {}) {
  const { file = '<text>', regulator = 'DENTAL_COUNCIL', status = 'verify with State Dental Council' } = options;
  const findings = [];
  const lines = String(text ?? '').split(/\r?\n/);
  for (const rule of CLIENT_DEMO_LEAK_PATTERNS) {
    lines.forEach((line, idx) => {
      const m = line.match(rule.pattern);
      if (!m) return;
      findings.push({
        file,
        line: idx + 1,
        ruleId: rule.id,
        category: 'client-demo-leak',
        severity: 'error',
        regulator,
        status,
        match: m[0],
        description: rule.description,
      });
    });
  }
  return findings;
}

export function validateDoctorRequiredConfig(config, configPath = 'client.json', options = {}) {
  const { allowStale = false, nowMs = Date.now() } = options;
  const findings = [];
  const isPlaceholder = (v) =>
    typeof v !== 'string' ||
    !v.trim() ||
    /\[[^\]]+\]/.test(v) ||
    /YOUR\s+/i.test(v) ||
    /SAMPLE-/i.test(v) ||
    /\b(?:DEMO|SAMPLE|PLACEHOLDER|TBD|TODO|EXAMPLE)\b/i.test(v) ||
    /(?<![\p{L}\p{M}])नमूना(?![\p{L}\p{M}])/u.test(v) ||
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

      // Years-of-experience rule: allowed ONLY when showYears === true AND approval.experienceVerifiedBy is set
      if (doc?.showYears && doc?.yearsInPractice != null) {
        if (isPlaceholder(config?.approval?.experienceVerifiedBy)) {
          findings.push({
            file: configPath,
            line: 1,
            ruleId: 'REQ-EXP-VERIFY',
            category: 'unverified-statistic',
            severity: 'error',
            regulator: config?.regulator || 'NMC_SMC',
            status: 'verify with a professional',
            match: `${prefix}.yearsInPractice`,
            description: 'showYears=true requires approval.experienceVerifiedBy (non-placeholder).',
          });
        }
      }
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

  // Freshness gate: fail if contentUpdatedOn missing/invalid/older than 120 days (unless --allow-stale)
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
  if (approval.contentApproved !== true) {
    findings.push({
      file: configPath,
      line: 1,
      ruleId: 'REQ-DENTIST-APPROVAL',
      category: 'required-element',
      severity: 'error',
      regulator: config?.regulator || 'DENTAL_COUNCIL',
      status: 'verify with State Dental Council',
      match: 'approval.contentApproved',
      description: 'A dentist must confirm and set approval.contentApproved=true before building in client mode.',
    });
  }
  requireField(config?.agency?.name, 'agency.name');
  requireField(config?.SITE_URL, 'SITE_URL');

  // Deep scan EVERY string value in client config for sample/demo/placeholder leaks
  const regStatus = config?.regulator === 'NMC_SMC' ? 'verify with State Medical Council' : 'verify with State Dental Council';
  for (const { path: fieldPath, value } of collectStringValues(config)) {
    const leaks = scanClientDemoLeaks(value, {
      file: configPath,
      regulator: config?.regulator || 'DENTAL_COUNCIL',
      status: regStatus,
    });
    for (const leak of leaks) {
      findings.push({
        ...leak,
        match: `${fieldPath}="${leak.match}"`,
      });
    }
    if ((/SITE_URL|email|grievanceContact/i.test(fieldPath)) && /\.example\b/i.test(value)) {
      findings.push({
        file: configPath,
        line: 1,
        ruleId: 'REQ-DEMO-URL',
        category: 'client-demo-leak',
        severity: 'error',
        regulator: config?.regulator || 'DENTAL_COUNCIL',
        status: regStatus,
        match: `${fieldPath}="${value}"`,
        description: '.example domain is not allowed in client mode.',
      });
    }
  }

  return findings;
}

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

export function scanTextForCompliance(text, terms, options = {}) {
  const {
    file = '<text>',
    checkRequiredHtml = false,
    regulator = terms?.regulator || 'NMC_SMC',
    fieldType = '',
    mode = 'demo',
    expectedDoctors = null,
    experienceVerified = false,
  } = options;
  const regInfo = terms?.regulators?.[regulator] || {};
  const statusNote = regInfo.verifyNote || terms?.defaultStatus || 'verify with a professional';

  const ext = path.extname(file).toLowerCase();
  const isHtml = ext === '.html' || ext === '.htm';
  const rawWithoutIgnored = isHtml ? stripIgnoredHtmlBlocks(text) : text;
  const presetCleaned =
    ext === '.json' && /presets[/\\]/i.test(file)
      ? rawWithoutIgnored.replace(/"status"\s*:\s*"draft: (?:doctor|dentist) must review(?: before publishing)?"/gi, (m) => ' '.repeat(m.length))
      : rawWithoutIgnored;

  const searchableRaw = extractSearchableText(text, file);
  const searchableNoAddr = extractSearchableText(text, file, { stripAddressDirections: true });
  const baseText = maskAllowlist(isHtml ? searchableRaw : presetCleaned, terms.allowlist || []);
  const noAddrText = maskAllowlist(isHtml ? searchableNoAddr : presetCleaned, terms.allowlist || []);
  const lines = baseText.split(/\r?\n/);
  const noAddrLines = noAddrText.split(/\r?\n/);
  const rawLines = rawWithoutIgnored.split(/\r?\n/);
  const findings = [];

  for (const rule of terms.rules || []) {
    const skipForField =
      fieldType && Array.isArray(rule.skipInFields) && rule.skipInFields.includes(fieldType);
    if (skipForField) continue;
    const targetLines = Array.isArray(rule.skipInFields) && rule.skipInFields.length && isHtml ? noAddrLines : lines;

    for (const pat of rule.patterns || []) {
      const regex = new RegExp(pat, 'giu');
      targetLines.forEach((line, idx) => {
        const matches = line.match(regex);
        if (!matches) return;
        for (const match of matches) {
          // Allow "years of experience" only when explicitly verified via approval.experienceVerifiedBy
          if (experienceVerified && rule.id === 'STAT-01' && /years?\s+(?:of\s+)?experience/i.test(match)) {
            continue;
          }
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

  if (mode === 'client') {
    findings.push(
      ...scanClientDemoLeaks(isHtml ? searchableRaw : text, {
        file,
        regulator,
        status: statusNote,
      })
    );
  }

  if (checkRequiredHtml) {
    if (Array.isArray(expectedDoctors) && expectedDoctors.length) {
      for (const doc of expectedDoctors) {
        const council = String(doc.registrationCouncil || doc.regCouncil || '').trim();
        const regNo = String(doc.registrationNumber || doc.regNo || '').trim();
        if (!council || !searchableRaw.includes(council)) {
          findings.push({
            file,
            line: 1,
            ruleId: 'REQ-REG-COUNCIL',
            category: 'registration',
            severity: 'error',
            regulator,
            status: statusNote,
            match: council || '<missing council>',
            description: `Configured doctor.registrationCouncil "${council}" must appear on the page.`,
          });
        }
        if (!regNo || !searchableRaw.includes(regNo) || (mode === 'client' && /^SAMPLE-/i.test(regNo))) {
          findings.push({
            file,
            line: 1,
            ruleId: 'REQ-REG-NO',
            category: 'registration',
            severity: 'error',
            regulator,
            status: statusNote,
            match: regNo || '<missing regNo>',
            description:
              mode === 'client' && /^SAMPLE-/i.test(regNo)
                ? 'SAMPLE- registration placeholder is not allowed in client mode.'
                : `Configured doctor.registrationNumber "${regNo}" must appear on the page.`,
          });
        }
      }
    } else {
      for (const req of terms.requiredHtmlChecks || []) {
        const regex = new RegExp(req.pattern, req.flags || 'i');
        if (!regex.test(searchableRaw)) {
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
  }

  return findings;
}

export function scanFilesForCompliance(files, terms, options = {}) {
  const {
    baseDir = ROOT,
    regulator = terms?.regulator || 'NMC_SMC',
    mode = 'demo',
    expectedDoctors = null,
    experienceVerified = false,
  } = options;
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
          mode,
          expectedDoctors: isMainHtml ? expectedDoctors : null,
          experienceVerified,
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
  const termsPath = getArg('--terms') ? path.resolve(getArg('--terms')) : DEFAULT_TERMS_PATH;
  const imagesPath = getArg('--images') ? path.resolve(getArg('--images')) : DEFAULT_IMAGES_PATH;
  const configPath = getArg('--config') ? path.resolve(getArg('--config')) : '';

  const terms = loadComplianceTerms(termsPath);
  let regulator = getArg('--regulator') || 'NMC_SMC';
  let expectedDoctors = null;
  let experienceVerified = false;

  const files = getArg('--files')
    ? getArg('--files')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : DEFAULT_DOCTOR_FILES;

  let configObj = null;
  if (configPath && fs.existsSync(configPath)) {
    configObj = JSON.parse(fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, ''));
    if (configObj.regulator) regulator = configObj.regulator;
    if (Array.isArray(configObj.doctors) && configObj.doctors.length) expectedDoctors = configObj.doctors;
    if (configObj.approval?.experienceVerifiedBy && !/\[|SAMPLE-|TBD/i.test(configObj.approval.experienceVerifiedBy)) {
      experienceVerified = true;
    }
  }

  const { scanned, findings } = scanFilesForCompliance(files, terms, {
    regulator,
    mode,
    expectedDoctors,
    experienceVerified,
  });

  if (fs.existsSync(imagesPath)) {
    const imgText = fs.readFileSync(imagesPath, 'utf8');
    findings.push(...scanImagesPolicy(imgText, terms, { file: path.relative(ROOT, imagesPath).replace(/\\/g, '/') || 'config/images.json', mode }));
    scanned.push(path.relative(ROOT, imagesPath).replace(/\\/g, '/') || 'config/images.json');
  }

  if (mode === 'client' && configObj) {
    findings.push(
      ...validateDoctorRequiredConfig(configObj, path.relative(ROOT, configPath).replace(/\\/g, '/'))
    );
  }

  const errors = findings.filter((f) => f.severity === 'error');
  const warnings = findings.filter((f) => f.severity !== 'error');
  const regNote = terms?.regulators?.[regulator]?.verifyNote || terms.defaultStatus;

  console.log(
    `[check-compliance] v${terms.version} Regulator: ${regulator} | Mode: ${mode} | Status: ${regNote} | Scanned ${scanned.length} file(s)`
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
