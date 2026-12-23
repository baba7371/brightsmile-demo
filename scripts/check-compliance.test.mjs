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
import { parseCsv, rowToDoctorConfig } from './onboarding-to-config.mjs';

const TERMS_PATH = path.resolve(process.cwd(), 'config', 'compliance-terms.json');
const CHECKER_PATH = path.resolve(process.cwd(), 'scripts', 'check-compliance.mjs');

describe('Compliance config (NMC / Dental / AYUSH)', () => {
  it('defines regulators with verify markers and allowed/banned image sources', () => {
    const terms = loadComplianceTerms(TERMS_PATH);
    assert.ok(terms.regulators.NMC_SMC);
    assert.ok(terms.regulators.DENTAL_COUNCIL);
    assert.ok(terms.regulators.AYUSH);
    assert.equal(terms.regulators.DENTAL_COUNCIL.verifyNote, 'verify with State Dental Council');
    assert.deepEqual(terms.allowedImageSources, ['client_photo', 'own_illustration', 'none']);
    assert.deepEqual(terms.bannedImageSources, ['ai', 'stock']);
  });
});

describe('Phrase matching for "offer" and "free"', () => {
  const terms = loadComplianceTerms(TERMS_PATH);

  it('ALLOWS plain factual wording: "services offered", "free parking", "step-free access"', () => {
    const allowed = [
      'Services offered at this outpatient clinic.',
      'Free parking is available for two-wheelers.',
      'Ground-floor step-free access with ramp.',
      'This site uses cookie-free analytics.',
    ];
    for (const text of allowed) {
      const hits = scanTextForCompliance(text, terms, { file: 'allowed.html' });
      assert.equal(hits.length, 0, `Expected ZERO hits for plain wording: "${text}", got ${JSON.stringify(hits)}`);
    }
  });

  it('BLOCKS inducement phrases: "special offer", "limited offer", "discount", "20% off", "free consultation", "free checkup", "free treatment"', () => {
    const blocked = [
      'Special offer this week',
      'Limited offer for new patients',
      'Get a 20% off coupon',
      'Discount available on checkups',
      'Free consultation on Sunday',
      'Free checkup camp',
      'Free treatment guaranteed',
    ];
    for (const text of blocked) {
      const hits = scanTextForCompliance(text, terms, { file: 'blocked.html' });
      assert.ok(hits.some((h) => h.ruleId === 'PRO-01'), `Expected PRO-01 hit for: "${text}"`);
    }
  });
});

describe('Fixture tests (A7)', () => {
  const terms = loadComplianceTerms(TERMS_PATH);

  it('fixture 1: fails on banned English and Hindi phrases with file and line', () => {
    const enSamples = [
      'Best clinic in town',
      '100% guaranteed cure',
      'Painless procedures',
      'Most trusted doctor',
      'World-class state-of-the-art latest care',
      'Award-winning clinic',
      'Happy patients treated here',
      'Success rate 99%',
      'Read our testimonials and reviews',
      'Before and after gallery',
      'Limited offer discount — hurry!',
      'Free consultation today',
      'Before it gets worse, act now',
    ];
    for (const s of enSamples) {
      const hits = scanTextForCompliance(`line 1\n${s}`, terms, { file: 'fixture-banned.html' });
      assert.ok(hits.length > 0, `Expected banned hit for: "${s}"`);
      assert.equal(hits[0].file, 'fixture-banned.html');
      assert.equal(hits[0].line, 2);
    }

    const hiSamples = [
      'सबसे अच्छा क्लिनिक',
      'सर्वश्रेष्ठ डॉक्टर',
      'नंबर 1 अस्पताल',
      'गारंटी और चमत्कार',
      'दर्द रहित और बिना दर्द',
      'पक्का इलाज',
      'विशेष छूट उपलब्ध',
      'स्पेशल ऑफर',
      'मुफ्त जाँच उपलब्ध',
    ];
    for (const s of hiSamples) {
      const hits = scanTextForCompliance(s, terms, { file: 'fixture-hi.html' });
      assert.ok(hits.length > 0, `Expected Hindi banned hit for: "${s}"`);
      assert.equal(hits[0].file, 'fixture-hi.html');
      assert.equal(hits[0].line, 1);
    }
  });

  it('fixture 2: fails on missing doctor registration number / council on index HTML', () => {
    const html = '<!DOCTYPE html><html><body><h1>Clinic</h1><p>Open Mon-Sat.</p></body></html>';
    const hits = scanTextForCompliance(html, terms, {
      file: 'dist/index.html',
      checkRequiredHtml: true,
    });
    assert.ok(hits.some((h) => h.ruleId === 'REQ-REG-NO'));
    assert.ok(hits.some((h) => h.ruleId === 'REQ-REG-COUNCIL'));
  });

  it('fixture 3: fails on AI-sourced or stock-sourced images in images.json', () => {
    const badImages = JSON.stringify(
      {
        images: [
          { id: 'hero-ai', path: 'assets/hero.jpg', source: 'ai' },
          { id: 'room-stock', path: 'assets/room.jpg', source: 'stock' },
        ],
      },
      null,
      2
    );
    const hits = scanImagesPolicy(badImages, terms, { file: 'fixture-images.json', mode: 'client' });
    assert.equal(hits.length, 2);
    assert.ok(hits[0].ruleId === 'IMG-BANNED' && hits[0].line > 1);
    assert.ok(hits[1].ruleId === 'IMG-BANNED' && hits[1].line > hits[0].line);
  });

  it('fixture 4: fails on testimonial block, aggregateRating, and Review schema', () => {
    const badHtml = [
      '<html><body>',
      '<div class="testimonial-card"><p>Great visit</p></div>',
      '<script type="application/ld+json">{"@type":"Review","aggregateRating":{"ratingValue":"5"}}</script>',
      '</body></html>',
    ].join('\n');
    const hits = scanTextForCompliance(badHtml, terms, { file: 'fixture-reviews.html' });
    assert.ok(hits.some((h) => h.ruleId === 'FEAT-TESTIMONIAL-BLOCK' && h.line === 2));
    assert.ok(hits.some((h) => h.ruleId === 'FEAT-AGG-RATING' && h.line === 3));
    assert.ok(hits.some((h) => h.ruleId === 'FEAT-REVIEW-SCHEMA' && h.line === 3));
  });

  it('respects data-compliance-ignore ONLY for marked blocks', () => {
    const html = [
      '<div data-compliance-ignore><p>Sample review note ignored here.</p></div>',
      '<p>Best clinic outside ignored block.</p>',
    ].join('\n');
    const stripped = extractSearchableText(html, 'demo.html');
    assert.ok(!stripped.includes('Sample review'));
    assert.ok(stripped.includes('Best clinic'));
    const hits = scanTextForCompliance(html, terms, { file: 'demo.html' });
    assert.equal(hits.length, 1);
    assert.equal(hits[0].line, 2);
  });

  it('validates doctor client config required fields, feeList, and 120-day freshness gate', () => {
    const stale = {
      regulator: 'NMC_SMC',
      contentUpdatedOn: '2026-01-01',
      feesLastUpdated: '',
      feeList: [{ service: 'Consultation', fee: '₹300' }],
      doctors: [{ name: 'Dr. Test', qualifications: ['MBBS'], registrationCouncil: 'Bihar Council of Medical Registration', registrationNumber: 'BR-12345' }],
      clinic: { address: 'Main Road', phone: '+91' + '0'.repeat(10) },
      privacy: { grievanceContact: 'privacy@clinic.example' },
      emergency: { nearestHospital: 'GMCH', hours: '', availableServices: '' },
      approval: { approvedBy: 'Dr. Test', approvedOn: '2026-01-01', version: 'v1' },
    };
    const nowMs = Date.parse('2026-12-23T00:00:00Z');
    const hits = validateDoctorRequiredConfig(stale, 'clients/stale.json', { nowMs });
    assert.ok(hits.some((h) => h.ruleId === 'REQ-STALE-CONTENT'));
    assert.ok(hits.some((h) => h.match === 'feeList[Follow-up]'));
    assert.ok(hits.some((h) => h.match === 'feesLastUpdated'));
    assert.ok(hits.some((h) => h.match === 'emergency.hours'));

    const overridden = validateDoctorRequiredConfig(stale, 'clients/stale.json', { nowMs, allowStale: true });
    assert.ok(!overridden.some((h) => h.ruleId === 'REQ-STALE-CONTENT'));
  });

  it('converts a valid onboarding CSV row and rejects rows missing required fields', () => {
    const fakePhone = '+91' + '0'.repeat(10);
    const csv = [
      'slug,clinic_name,address,pin,reception_phone,doctor_name,qualifications,registration_council,registration_number,consultation_fee,follow_up_fee,fees_last_updated,content_updated_on,emergency_hours,emergency_available_services,emergency_nearest_hospital,grievance_contact,approved_by,approved_on,approval_version,facility_parking,accepted_schemes',
      `sharma-clinic,"Sharma Clinic","Main Road, Bettiah",845438,${fakePhone},Dr. Sharma,"MBBS; MD",Bihar Council of Medical Registration,BR-55555,₹300,₹150,2026-12-20,2026-12-20,OPD hours only,Outpatient care only,GMCH Bettiah,privacy@sharma.example,Dr. Sharma,2026-12-20,v1,true,"PM-JAY~Dr. Sharma~2026-12-20~OPD"`,
    ].join('\n');
    const rows = parseCsv(csv);
    assert.equal(rows.length, 1);
    const { slug, config } = rowToDoctorConfig(rows[0]);
    assert.equal(slug, 'sharma-clinic');
    assert.equal(config.facilities.parking.available, true);
    assert.equal(config.acceptedSchemes.length, 1);
    assert.equal(config.feeList.length, 2);

    assert.throws(
      () => rowToDoctorConfig({ slug: 'bad-clinic', clinic_name: 'Incomplete' }),
      /missing required field/i
    );
  });

  it('passes clean factual copy and valid CLI exit codes', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-comp-'));
    try {
      const okFile = path.join(tmpDir, 'index.html');
      const badFile = path.join(tmpDir, 'bad.html');
      const cleanImg = path.join(tmpDir, 'images.json');
      fs.writeFileSync(
        okFile,
        '<!DOCTYPE html><html><body><p>Services offered with free parking. Bihar Council of Medical Registration — Reg. No: BR-98765.</p></body></html>'
      );
      fs.writeFileSync(
        badFile,
        '<!DOCTYPE html><html><body><p>Special offer: free consultation today.</p></body></html>'
      );
      fs.writeFileSync(
        cleanImg,
        JSON.stringify({ images: [{ id: 'motif', source: 'own_illustration' }] })
      );

      execFileSync(
        process.execPath,
        [CHECKER_PATH, `--files=${okFile}`, `--images=${cleanImg}`],
        { stdio: 'pipe' }
      );
      assert.throws(() => {
        execFileSync(
          process.execPath,
          [CHECKER_PATH, `--files=${badFile}`, `--images=${cleanImg}`],
          { stdio: 'pipe' }
        );
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('validates every doctor in multi-doctor configs', () => {
    const cfg = {
      regulator: 'NMC_SMC',
      contentUpdatedOn: '2026-12-23',
      feesLastUpdated: '2026-12-23',
      feeList: [
        { service: 'Consultation', fee: '₹300' },
        { service: 'Follow-up', fee: '₹150' },
      ],
      doctors: [
        { name: 'Dr. One', qualifications: ['MBBS'], registrationCouncil: 'Bihar Council of Medical Registration', registrationNumber: 'BR-11111' },
        { name: 'Dr. Two', qualifications: ['MS'], registrationCouncil: '', registrationNumber: 'SAMPLE-000000' },
      ],
      clinic: { address: 'Main Road', phone: '+91' + '0'.repeat(10) },
      privacy: { grievanceContact: 'privacy@clinic.example' },
      emergency: { nearestHospital: 'GMCH', hours: '24x7', availableServices: 'Emergency ward' },
      approval: { approvedBy: 'Dr. One', approvedOn: '2026-12-23', version: 'v1' },
    };
    const hits = validateDoctorRequiredConfig(cfg, 'clients/multi.json', { nowMs: Date.parse('2026-12-23T00:00:00Z') });
    assert.ok(hits.some((h) => h.match === 'doctors[1].registrationCouncil'));
    assert.ok(hits.some((h) => h.match === 'doctors[1].registrationNumber'));
  });

  it('scans all 9 specialty presets cleanly with zero errors', () => {
    const presetFiles = [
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
    for (const rel of presetFiles) {
      const txt = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      const hits = scanTextForCompliance(txt, terms, { file: rel });
      assert.equal(hits.length, 0, `Unexpected compliance hit in ${rel}: ${JSON.stringify(hits)}`);
    }
  });
});
