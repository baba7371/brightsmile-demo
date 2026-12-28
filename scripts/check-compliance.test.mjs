import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  extractSearchableText,
  loadComplianceTerms,
  scanImagesPolicy,
  scanTextForCompliance,
  validateDoctorRequiredConfig,
} from './check-compliance.mjs';
import { resolvePresetContent } from './build-doctor.mjs';
import { parseCsv, rowToDoctorConfig } from './onboarding-to-config.mjs';

const TERMS_PATH = path.resolve(process.cwd(), 'config', 'compliance-terms.json');
const CHECKER_PATH = path.resolve(process.cwd(), 'scripts', 'check-compliance.mjs');

describe('Compliance config v2.2 (DENTAL_COUNCIL default)', () => {
  it('sets version 2.2.0, default regulator DENTAL_COUNCIL, allowlist, and image policy', () => {
    const terms = loadComplianceTerms(TERMS_PATH);
    assert.equal(terms.version, '2.2.0');
    assert.equal(terms.regulator, 'DENTAL_COUNCIL');
    assert.ok(terms.regulators.DENTAL_COUNCIL);
    assert.ok(terms.allowlist.includes('top floor'));
    assert.ok(terms.allowlist.includes('review your'));
    assert.ok(terms.allowlist.includes('follow-up review'));
    assert.ok(terms.allowlist.includes('no cure is promised'));
    assert.ok(terms.allowlist.includes('latest X-rays'));
    assert.deepEqual(terms.allowedImageSources, ['client_photo', 'own_illustration', 'none']);
    assert.deepEqual(terms.bannedImageSources, ['ai', 'stock']);
  });
});

describe('Allowlist & field-scoped superlative skip', () => {
  const terms = loadComplianceTerms(TERMS_PATH);

  it('ALLOWS exact allowlist phrases and plain factual wording', () => {
    const allowed = [
      'Clinic is located on the top floor.',
      'Bring medicines for a medication review.',
      'Dry skin leading to irritation should be checked.',
      'Services offered at this clinic.',
      'Free parking is available for two-wheelers.',
      'Ground-floor step-free access with ramp.',
      'This site uses cookie-free analytics.',
      'Please review your appointment time before travelling.',
      'Come back for a follow-up review after 7 days.',
      'Treatment options are discussed and no cure is promised.',
      'Bring your latest X-rays to the visit.',
    ];
    for (const text of allowed) {
      const hits = scanTextForCompliance(text, terms, { file: 'allowed.html' });
      assert.equal(hits.length, 0, `Expected ZERO hits for: "${text}", got ${JSON.stringify(hits)}`);
    }
  });

  it('scans alt and aria-label attributes for banned claims', () => {
    const imgHtml = '<img src="slot.svg" alt="Best dentist in Bettiah">';
    assert.ok(scanTextForCompliance(imgHtml, terms, { file: 'img.html' }).some((h) => h.ruleId === 'SUP-01'));
    const btnHtml = '<button aria-label="Free cleaning today">Book</button>';
    assert.ok(scanTextForCompliance(btnHtml, terms, { file: 'btn.html' }).some((h) => h.ruleId === 'PRO-01'));
  });

  it('skips SUP-01 superlative rule for address/directions fields', () => {
    const hits = scanTextForCompliance('Near Best Bakery, Top Market Road', terms, {
      file: 'addr.txt',
      fieldType: 'address',
    });
    assert.equal(hits.filter((h) => h.ruleId === 'SUP-01').length, 0);

    const html = '<div data-compliance-skip="directions"><p>Turn left at Best Bakery.</p></div>';
    assert.equal(scanTextForCompliance(html, terms, { file: 'dir.html' }).length, 0);
  });
});

describe('Every v2.1 rule coverage', () => {
  const terms = loadComplianceTerms(TERMS_PATH);

  it('SUP-01: catches English, Hindi, and Hindi transliteration superlatives', () => {
    for (const s of ['Best clinic', 'Top doctor', 'Number one', 'World-class', 'Latest tech', 'सबसे अच्छा', 'सबसे बेहतर', 'सर्वश्रेष्ठ', 'नंबर 1', 'नंबर वन', 'बेस्ट', 'टॉप', 'लेटेस्ट', 'एडवांस्ड']) {
      assert.ok(scanTextForCompliance(s, terms).some((h) => h.ruleId === 'SUP-01'), `Expected SUP-01 for: ${s}`);
    }
  });

  it('GUA-01: catches guarantees, cures, शर्तिया इलाज, जड़ से खत्म', () => {
    for (const s of ['100% guaranteed', 'Miracle cure', 'Permanent cure', 'Success rate', 'गारंटी', 'गारंटीड', 'पक्का इलाज', 'शर्तिया इलाज', 'जड़ से खत्म', 'चमत्कार']) {
      assert.ok(scanTextForCompliance(s, terms).some((h) => h.ruleId === 'GUA-01'), `Expected GUA-01 for: ${s}`);
    }
  });

  it('PAIN-01: catches painless claims including pain-less and पेनलेस', () => {
    for (const s of ['Painless visit', 'Pain-less', 'Pain-free', 'Zero pain', 'दर्द रहित', 'बिना दर्द', 'पेनलेस']) {
      assert.ok(scanTextForCompliance(s, terms).some((h) => h.ruleId === 'PAIN-01'), `Expected PAIN-01 for: ${s}`);
    }
  });

  it('PRICE-01: catches price comparisons including सबसे सस्ता', () => {
    for (const s of ['Cheapest clinic', 'Lowest fees in town', 'Most affordable', 'सबसे सस्ता', 'सबसे कम फीस']) {
      assert.ok(scanTextForCompliance(s, terms).some((h) => h.ruleId === 'PRICE-01'), `Expected PRICE-01 for: ${s}`);
    }
  });

  it('PRAISE-01: catches self-praise including expert/trusted dentist, renowned, famous, प्रसिद्ध', () => {
    for (const s of ['Renowned surgeon', 'Famous doctor', 'Eminent physician', 'Expert dentist', 'Trusted dentist', 'प्रसिद्ध', 'मशहूर']) {
      assert.ok(scanTextForCompliance(s, terms).some((h) => h.ruleId === 'PRAISE-01'), `Expected PRAISE-01 for: ${s}`);
    }
  });

  it('STAT-01: catches patient counts and unverified years of experience/expertise; allows years when verified', () => {
    for (const s of ['Happy patients', '500 patients treated', '10+ years of experience', 'Years of expertise', 'खुश मरीज़']) {
      assert.ok(scanTextForCompliance(s, terms).some((h) => h.ruleId === 'STAT-01'), `Expected STAT-01 for: ${s}`);
    }
    const verified = scanTextForCompliance('10 years of experience', terms, { experienceVerified: true });
    assert.equal(verified.filter((h) => h.ruleId === 'STAT-01').length, 0);
  });

  it('REV-01: catches testimonials, reviews, ratings, before and after', () => {
    for (const s of ['Patient testimonials', 'Verified reviews', 'Top ratings', 'Before and after', 'नमूना प्रतिक्रियाएँ', 'पहले और बाद']) {
      assert.ok(scanTextForCompliance(s, terms).some((h) => h.ruleId === 'REV-01'), `Expected REV-01 for: ${s}`);
    }
  });

  it('PRO-01: catches discounts, special/limited offer, free check up/cleaning, फ्री, डिस्काउंट, मुफ्त चेकअप', () => {
    for (const s of ['Special offer', 'Limited offer', '20% off', 'Discount', 'Free consultation', 'Free check up', 'Free cleaning', 'Free checkup', 'Free treatment', 'छूट', 'डिस्काउंट', 'फ्री जाँच', 'मुफ्त चेकअप', 'मुफ्त इलाज', 'स्पेशल ऑफर']) {
      assert.ok(scanTextForCompliance(s, terms).some((h) => h.ruleId === 'PRO-01'), `Expected PRO-01 for: ${s}`);
    }
  });
});

describe('Registration, image, feature & config gates', () => {
  const terms = loadComplianceTerms(TERMS_PATH);

  it('checks exact configured council & reg number and blocks SAMPLE- in client mode', () => {
    const html = '<html><body><p>Some Clinic</p></body></html>';
    const hits = scanTextForCompliance(html, terms, {
      file: 'dist/index.html',
      checkRequiredHtml: true,
      mode: 'client',
      expectedDoctors: [{ registrationCouncil: 'Bihar State Dental Council', registrationNumber: 'SAMPLE-000000' }],
    });
    assert.ok(hits.some((h) => h.ruleId === 'REQ-REG-COUNCIL'));
    assert.ok(hits.some((h) => h.ruleId === 'REQ-REG-NO'));

    const samplePresent = '<html><body><p>Bihar State Dental Council — SAMPLE-000000</p></body></html>';
    const sampleHits = scanTextForCompliance(samplePresent, terms, {
      file: 'dist/index.html',
      checkRequiredHtml: true,
      mode: 'client',
      expectedDoctors: [{ registrationCouncil: 'Bihar State Dental Council', registrationNumber: 'SAMPLE-000000' }],
    });
    assert.ok(sampleHits.some((h) => h.ruleId === 'REQ-REG-NO' && /SAMPLE-/.test(h.description)));
  });

  it('fails on AI/stock images and testimonial/aggregateRating/Review blocks', () => {
    const badImages = JSON.stringify({ images: [{ id: 'a', source: 'ai' }, { id: 'b', source: 'stock' }] }, null, 2);
    assert.equal(scanImagesPolicy(badImages, terms, { mode: 'client' }).length, 2);

    const badHtml = '<div class="testimonial-card">hi</div>\n<script type="application/ld+json">{"@type":"Review","aggregateRating":{}}</script>';
    const hits = scanTextForCompliance(badHtml, terms, { file: 'bad.html' });
    assert.ok(hits.some((h) => h.ruleId === 'FEAT-TESTIMONIAL-BLOCK'));
    assert.ok(hits.some((h) => h.ruleId === 'FEAT-AGG-RATING'));
    assert.ok(hits.some((h) => h.ruleId === 'FEAT-REVIEW-SCHEMA'));
  });

  it('respects data-compliance-ignore only for marked blocks', () => {
    const html = '<div data-compliance-ignore><p>Sample review note.</p></div>\n<p>Best clinic.</p>';
    assert.ok(!extractSearchableText(html, 'demo.html').includes('Sample review'));
    const hits = scanTextForCompliance(html, terms, { file: 'demo.html' });
    assert.equal(hits.length, 1);
    assert.equal(hits[0].line, 2);
  });

  it('rejects sample, (sample), नमूना, demo names, demo SITE_URL, [..] agency, sample fees & landmarks even when phone and regNo are filled', () => {
    const baseClient = {
      regulator: 'DENTAL_COUNCIL',
      SITE_URL: 'https://city-dental-bettiah.in',
      contentUpdatedOn: '2026-12-28',
      feesLastUpdated: '2026-12-28',
      feeList: [{ service: 'Consultation', fee: '₹300' }, { service: 'Follow-up', fee: '₹150' }],
      doctors: [{ name: 'Dr. Kavita Singh', qualifications: ['BDS'], registrationCouncil: 'Bihar State Dental Council', registrationNumber: 'BRDC-45210', showYears: false }],
      clinic: { name: 'City Dental Clinic', address: 'Station Road, Bettiah', landmark: 'Opposite SBI Main Branch', phone: '+91' + '0'.repeat(10) },
      privacy: { grievanceContact: 'desk' + '@' + 'city-dental.in' },
      emergency: { nearestHospital: 'GMCH Bettiah', hours: 'Clinic hours only', availableServices: 'Urgent toothache checks' },
      approval: { approvedBy: 'Dr. Kavita Singh', approvedOn: '2026-12-28', version: 'v1', contentApproved: true },
      agency: { name: 'Bettiah Web Services' },
    };
    assert.equal(validateDoctorRequiredConfig(baseClient, 'clients/real.json', { nowMs: Date.parse('2026-12-28T00:00:00Z') }).length, 0);

    const noApproval = validateDoctorRequiredConfig(
      { ...baseClient, approval: { ...baseClient.approval, contentApproved: false } },
      'clients/no-approval.json',
      { nowMs: Date.parse('2026-12-28T00:00:00Z') }
    );
    assert.ok(noApproval.some((e) => e.ruleId === 'REQ-DENTIST-APPROVAL'));

    const cases = [
      { ...baseClient, feeList: [{ service: 'Consultation', fee: '₹300 (sample)' }, { service: 'Follow-up', fee: '₹150' }] },
      { ...baseClient, clinic: { ...baseClient.clinic, nameHi: 'सिटी डेंटल (नमूना)' } },
      { ...baseClient, clinic: { ...baseClient.clinic, name: 'BrightSmile Dental Care' } },
      { ...baseClient, doctors: [{ ...baseClient.doctors[0], name: 'Dr. Aarav Mehta' }] },
      { ...baseClient, SITE_URL: 'https://bsdc-dental-demo.netlify.app' },
      { ...baseClient, agency: { name: '[AGENCY NAME]' } },
      { ...baseClient, clinic: { ...baseClient.clinic, landmark: 'Near Clock Tower Chowk' } },
    ];
    for (const c of cases) {
      const errs = validateDoctorRequiredConfig(c, 'clients/bad.json', { nowMs: Date.parse('2026-12-28T00:00:00Z') });
      assert.ok(errs.some((e) => e.category === 'client-demo-leak' || e.ruleId === 'REQ-CONFIG'), `Expected client gate failure for ${JSON.stringify(c)}`);
    }

    const htmlLeak = scanTextForCompliance('<p>Visit our sample dental page (नमूना)</p>', terms, {
      file: 'dist/index.html',
      mode: 'client',
    });
    assert.ok(htmlLeak.some((h) => h.ruleId === 'REQ-DEMO-SAMPLE'));
  });

  it('enforces approval.experienceVerifiedBy when showYears=true and checks freshness', () => {
    const cfg = {
      regulator: 'NMC_SMC',
      contentUpdatedOn: '2026-01-01',
      feesLastUpdated: '2026-12-24',
      feeList: [{ service: 'Consultation', fee: '₹300' }, { service: 'Follow-up', fee: '₹150' }],
      doctors: [{ name: 'Dr. A', qualifications: ['MBBS'], registrationCouncil: 'Bihar Council of Medical Registration', registrationNumber: 'BR-11111', yearsInPractice: 12, showYears: true }],
      clinic: { address: 'Main Road', phone: '+91' + '0'.repeat(10) },
      privacy: { grievanceContact: 'privacy@clinic.example' },
      emergency: { nearestHospital: 'GMCH', hours: 'OPD only', availableServices: 'OPD' },
      approval: { approvedBy: 'Dr. A', approvedOn: '2026-12-24', version: 'v1' },
    };
    const hits = validateDoctorRequiredConfig(cfg, 'clients/test.json', { nowMs: Date.parse('2026-12-24T00:00:00Z') });
    assert.ok(hits.some((h) => h.ruleId === 'REQ-EXP-VERIFY'));
    assert.ok(hits.some((h) => h.ruleId === 'REQ-STALE-CONTENT'));
  });

  it('includes fillings, extraction, dentures, emergency-toothache in dental preset and supports client overrides', () => {
    const dental = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'presets/dental.json'), 'utf8'));
    const ids = dental.services.map((s) => s.id);
    for (const req of ['fillings', 'extraction', 'dentures', 'emergency-toothache']) {
      assert.ok(ids.includes(req), `Missing ${req} in presets/dental.json`);
    }
    const resolved = resolvePresetContent(
      {
        selectedServices: ['fillings', 'dentures'],
        visitTypes: [{ id: 'custom', en: 'Denture fit', hi: 'डेंचर फिटिंग' }],
        whatToBring: [{ en: 'Old denture', hi: 'पुराना डेंचर' }],
        faqs: [{ q: { en: 'Q1?', hi: 'प्र1?' }, a: { en: 'A1.', hi: 'उ1.' } }],
      },
      dental
    );
    assert.deepEqual(resolved.servicesList.map((s) => s.id), ['fillings', 'dentures']);
    assert.equal(resolved.visitTypes.length, 1);
    assert.equal(resolved.whatToBring.length, 1);
    assert.equal(resolved.faqs.length, 1);
  });

  it('scans the dental preset cleanly with zero errors', () => {
    const rel = 'presets/dental.json';
    const txt = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    const hits = scanTextForCompliance(txt, terms, { file: rel, regulator: 'DENTAL_COUNCIL' });
    assert.equal(hits.length, 0, `Unexpected hit in ${rel}: ${JSON.stringify(hits)}`);
  });
});

describe('Onboarding CSV converter (multi-doctor, services, photoConsent, per-day schedule)', () => {
  it('supports up to 3 doctors, services, per-day schedule, and requires photo_consent when photos are set', () => {
    const fakePhone = '+91' + '0'.repeat(10);
    const csv = [
      'slug,clinic_name,address,pin,reception_phone,doctor1_name,doctor1_qualifications,doctor1_council,doctor1_reg_number,doctor2_name,doctor2_qualifications,doctor2_council,doctor2_reg_number,doctor3_name,doctor3_qualifications,doctor3_council,doctor3_reg_number,services,hero_photo,photo_consent,sched_mon,sched_sun,consultation_fee,follow_up_fee,fees_last_updated,content_updated_on,emergency_hours,emergency_available_services,emergency_nearest_hospital,grievance_contact,approved_by,approved_on,approval_version',
      `multi-clinic,"Multi Clinic","Main Road",845438,${fakePhone},Dr. One,"MBBS",Bihar Council of Medical Registration,BR-10001,Dr. Two,"MD",Bihar Council of Medical Registration,BR-10002,Dr. Three,"BDS",Bihar State Dental Council,BR-10003,"Check-up~Routine exam; Follow-up~Medicine review",assets/hero.jpg,true,"09:30-13:30~Main~Morning; 17:00-20:00~Main~Evening",closed,₹300,₹150,2026-12-24,2026-12-24,OPD only,OPD,GMCH,privacy@clinic.example,Dr. One,2026-12-24,v1`,
    ].join('\n');
    const [row] = parseCsv(csv);
    const { slug, config } = rowToDoctorConfig(row);
    assert.equal(slug, 'multi-clinic');
    assert.equal(config.specialtyPreset, 'dental');
    assert.equal(config.regulator, 'DENTAL_COUNCIL');
    assert.equal(config.theme, 'dental_pine');
    assert.equal(config.doctors[0].speciality, 'Dentist');
    assert.equal(config.registerUrl, '');
    assert.equal(config.agency.name, '[AGENCY NAME]');
    assert.equal(config.doctors.length, 3);
    assert.equal(config.services.length, 2);
    assert.equal(config.schedule.length, 2);
    assert.equal(config.schedule[0].weekday, 'Monday');

    assert.throws(
      () => rowToDoctorConfig({ ...row, photo_consent: 'false' }),
      /photo_consent/i
    );
  });

  it('passes clean CLI run and fails violating HTML', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-comp-'));
    try {
      const okFile = path.join(tmpDir, 'index.html');
      const badFile = path.join(tmpDir, 'bad.html');
      const cleanImg = path.join(tmpDir, 'images.json');
      fs.writeFileSync(okFile, '<!DOCTYPE html><html><body><p>Top floor clinic. Free parking. Bihar Council of Medical Registration — Reg. No: BR-98765.</p></body></html>');
      fs.writeFileSync(badFile, '<!DOCTYPE html><html><body><p>Cheapest painless इलाज — शर्तिया इलाज!</p></body></html>');
      fs.writeFileSync(cleanImg, JSON.stringify({ images: [{ id: 'motif', source: 'own_illustration' }] }));
      execFileSync(process.execPath, [CHECKER_PATH, `--files=${okFile}`, `--images=${cleanImg}`], { stdio: 'pipe' });
      assert.throws(() => {
        execFileSync(process.execPath, [CHECKER_PATH, `--files=${badFile}`, `--images=${cleanImg}`], { stdio: 'pipe' });
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
