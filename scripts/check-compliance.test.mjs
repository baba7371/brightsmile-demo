import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  extractSearchableText,
  loadComplianceTerms,
  scanTextForCompliance,
} from './check-compliance.mjs';

const TERMS_PATH = path.resolve(process.cwd(), 'config', 'compliance-terms.json');
const CHECKER_PATH = path.resolve(process.cwd(), 'scripts', 'check-compliance.mjs');

describe('Dental Council compliance config', () => {
  it('sets regulator to DENTAL_COUNCIL and marks every rule verify with State Dental Council', () => {
    const terms = loadComplianceTerms(TERMS_PATH);
    assert.equal(terms.regulator, 'DENTAL_COUNCIL');
    assert.equal(terms.defaultStatus, 'verify with State Dental Council');
    assert.ok(Array.isArray(terms.rules) && terms.rules.length >= 6);
    for (const rule of terms.rules) {
      assert.equal(rule.regulator, 'DENTAL_COUNCIL');
      assert.equal(rule.status, 'verify with State Dental Council');
    }
    for (const req of terms.requiredHtmlChecks) {
      assert.equal(req.regulator, 'DENTAL_COUNCIL');
      assert.equal(req.status, 'verify with State Dental Council');
    }
  });
});

describe('scanTextForCompliance', () => {
  const terms = loadComplianceTerms(TERMS_PATH);

  it('flags prohibited English claims', () => {
    const samples = [
      ['Best dentist in Bettiah', 'DC-SUP-01', 'error'],
      ['100% guaranteed cure for tooth decay', 'DC-GUA-01', 'error'],
      ['Painless root canal treatment', 'DC-PAIN-01', 'error'],
      ['5,000+ happy patients served', 'DC-STAT-01', 'error'],
      ['10+ years experience in dentistry', 'DC-STAT-01', 'error'],
      ['Sample Patient Notes section', 'DC-REV-01', 'error'],
      ['Before and after photos of whitening', 'DC-COS-01', 'error'],
      ['Free consultation this week', 'DC-PRO-01', 'warn'],
      ['Award-winning dental clinic', 'DC-AWD-01', 'warn'],
    ];

    for (const [text, expectedRule, expectedSeverity] of samples) {
      const hits = scanTextForCompliance(text, terms, { file: 'sample.txt' });
      const match = hits.find((h) => h.ruleId === expectedRule);
      assert.ok(match, `Expected ${expectedRule} to match: "${text}"`);
      assert.equal(match.severity, expectedSeverity);
      assert.equal(match.regulator, 'DENTAL_COUNCIL');
      assert.equal(match.status, 'verify with State Dental Council');
    }
  });

  it('flags prohibited Hindi claims', () => {
    const samples = [
      ['सर्वश्रेष्ठ दंत क्लिनिक', 'DC-SUP-01'],
      ['पक्का इलाज और गारंटी', 'DC-GUA-01'],
      ['दर्द रहित उपचार', 'DC-PAIN-01'],
      ['5,000+ खुश मरीज़', 'DC-STAT-01'],
      ['नमूना प्रतिक्रियाएँ', 'DC-REV-01'],
      ['मुफ़्त जाँच उपलब्ध', 'DC-PRO-01'],
    ];

    for (const [text, expectedRule] of samples) {
      const hits = scanTextForCompliance(text, terms, { file: 'sample.txt' });
      assert.ok(
        hits.some((h) => h.ruleId === expectedRule),
        `Expected ${expectedRule} to match Hindi text: "${text}"`
      );
    }
  });

  it('passes clean factual clinic copy with zero findings', () => {
    const clean =
      'BrightSmile Dental Care offers general check-ups, scaling, and braces consultations. Open Mon–Sat, 10 AM – 8 PM. Dr. Example — Bihar State Dental Council — Reg. No: BR-12345.';
    const hits = scanTextForCompliance(clean, terms, {
      file: 'clean.html',
      checkRequiredHtml: true,
    });
    assert.equal(hits.length, 0);
  });

  it('extracts meta description content while stripping script noise', () => {
    const html = `
      <html>
        <head>
          <meta name="description" content="Best dentist with painless implants">
          <script>const note = "guaranteed";</script>
        </head>
        <body><p>Routine oral check-ups.</p></body>
      </html>
    `;
    const extracted = extractSearchableText(html, 'page.html');
    assert.ok(extracted.includes('Best dentist'));
    assert.ok(!extracted.includes('guaranteed'));
    const hits = scanTextForCompliance(html, terms, { file: 'page.html' });
    assert.ok(hits.some((h) => h.ruleId === 'DC-SUP-01'));
    assert.ok(hits.some((h) => h.ruleId === 'DC-PAIN-01'));
    assert.ok(!hits.some((h) => h.ruleId === 'DC-GUA-01'));
  });

  it('enforces required doctor registration council and number on index HTML', () => {
    const missingReg = '<html><body><h1>Clinic</h1><p>Open Mon-Sat.</p></body></html>';
    const hits = scanTextForCompliance(missingReg, terms, {
      file: 'dist/index.html',
      checkRequiredHtml: true,
    });
    assert.ok(hits.some((h) => h.ruleId === 'DC-REQ-REG-NO'));
    assert.ok(hits.some((h) => h.ruleId === 'DC-REQ-REG-COUNCIL'));
  });
});

describe('check-compliance CLI', () => {
  it('exits 0 for compliant HTML and non-zero for violating HTML', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-compliance-'));
    try {
      const okFile = path.join(tmpDir, 'index.html');
      const badFile = path.join(tmpDir, 'bad.html');
      fs.writeFileSync(
        okFile,
        '<!DOCTYPE html><html><body><p>Mon–Sat 10 AM – 8 PM. Bihar State Dental Council — Reg. No: BR-12345.</p></body></html>'
      );
      fs.writeFileSync(
        badFile,
        '<!DOCTYPE html><html><body><p>5,000+ happy patients and painless root canals.</p></body></html>'
      );

      execFileSync(process.execPath, [CHECKER_PATH, `--files=${okFile}`], {
        stdio: 'pipe',
      });

      assert.throws(() => {
        execFileSync(process.execPath, [CHECKER_PATH, `--files=${badFile}`], {
          stdio: 'pipe',
        });
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
