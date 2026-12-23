#!/usr/bin/env node
/**
 * Converts a filled clinic onboarding CSV (one row per clinic) into clients/<slug>.json.
 * Fails with a clear error message listing any missing required field.
 *
 * Usage:
 *   node scripts/onboarding-to-config.mjs --csv=path/to/clinics.csv
 *   node scripts/onboarding-to-config.mjs --csv=clinics.csv --slug=my-clinic --out-dir=clients
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Minimal RFC-4180 CSV parser (handles quoted fields, commas, escaped quotes, CRLF/LF, BOM).
 */
export function parseCsv(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map((vals) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    return obj;
  });
}

const toBool = (v) => /^(true|yes|1|y)$/i.test(String(v || '').trim());
const splitList = (v) =>
  String(v || '')
    .split(/[;|]/)
    .map((s) => s.trim())
    .filter(Boolean);

const DAY_MAP = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

function parseSchedule(raw) {
  // Format: "Monday|Main Clinic|09:30|13:30|Morning OPD; Tuesday|Main Clinic|10:00|14:00|OPD"
  return splitList(raw).map((entry) => {
    const parts = entry.split(':=').length > 1 ? entry.split(':=') : entry.split('~');
    const cols = parts.length >= 4 ? parts : entry.split('/');
    const weekday = (cols[0] || '').trim();
    const venue = (cols[1] || 'Main Clinic').trim();
    const start = (cols[2] || '10:00').trim();
    const end = (cols[3] || '14:00').trim();
    const notes = (cols[4] || '').trim();
    return {
      weekday,
      weekdayIdx: DAY_MAP[weekday.toLowerCase()] ?? 1,
      venue,
      start,
      end,
      notes,
    };
  });
}

function parseAcceptedSchemes(raw) {
  // Format: "Ayushman Bharat|Dr. Name|2026-12-20; Star Health|Reception|2026-12-20"
  return splitList(raw)
    .map((entry) => {
      const [name, confirmedBy, confirmedOn, note] = entry.split('~').map((s) => (s || '').trim());
      if (!name || !confirmedBy || !confirmedOn) return null;
      return { name, confirmedBy, confirmedOn, note: note || '' };
    })
    .filter(Boolean);
}

function parseFasting(raw) {
  // Format: "FBS~8-10 hours fast; Lipid~10-12 hours fast"
  return splitList(raw)
    .map((entry) => {
      const [test, instructions] = entry.split('~').map((s) => (s || '').trim());
      if (!test || !instructions) return null;
      return { test, instructions };
    })
    .filter(Boolean);
}

const REQUIRED_COLUMNS = [
  'slug',
  'clinic_name',
  'address',
  'pin',
  'reception_phone',
  'doctor_name',
  'qualifications',
  'registration_council',
  'registration_number',
  'consultation_fee',
  'follow_up_fee',
  'fees_last_updated',
  'content_updated_on',
  'emergency_hours',
  'emergency_available_services',
  'emergency_nearest_hospital',
  'grievance_contact',
  'approved_by',
  'approved_on',
  'approval_version',
];

export function rowToDoctorConfig(row) {
  const missing = REQUIRED_COLUMNS.filter((col) => !String(row[col] || '').trim());
  if (missing.length) {
    throw new Error(
      `Row "${row.slug || row.clinic_name || '(unnamed)'}" is missing required field(s): ${missing.join(', ')}`
    );
  }

  const slug = String(row.slug)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const feeList = [
    {
      service: 'Consultation',
      fee: row.consultation_fee,
      note: row.consultation_fee_note || '',
    },
    {
      service: 'Follow-up',
      fee: row.follow_up_fee,
      note: row.follow_up_fee_note || '',
    },
  ];
  for (const extra of splitList(row.extra_fees)) {
    const [service, fee, note] = extra.split('~').map((s) => (s || '').trim());
    if (service && fee) feeList.push({ service, fee, note: note || '' });
  }

  const fac = (flagKey, noteKey) => ({
    available: toBool(row[flagKey]),
    note: String(row[noteKey] || '').trim(),
  });

  return {
    slug,
    config: {
      template: 'doctor',
      establishmentType: row.establishment_type || 'clinic',
      regulator: row.regulator || 'NMC_SMC',
      specialtyPreset: row.specialty_preset || 'general_physician',
      DEMO_MODE: false,
      SHOW_DEMO_RIBBON: false,
      SHOW_DOCTOR_PHOTO: false,
      SITE_URL: row.site_url || '',
      contentUpdatedOn: row.content_updated_on,
      AREA: row.area || row.city || '',
      DISTRICT: row.district || '',
      CITY: row.city || '',
      STATE: row.state || 'Bihar',
      POSTAL_CODE: row.pin,
      doctors: [
        {
          name: row.doctor_name,
          qualifications: splitList(row.qualifications),
          speciality: row.speciality || 'General Physician',
          registrationCouncil: row.registration_council,
          registrationNumber: row.registration_number,
          languages: splitList(row.languages || 'English; Hindi'),
          yearsInPractice: null,
          showYears: false,
        },
      ],
      clinic: {
        name: row.clinic_name,
        nameHi: row.clinic_name_hi || row.clinic_name,
        address: row.address,
        addressHi: row.address_hi || row.address,
        landmark: row.landmark || '',
        landmarkHi: row.landmark_hi || row.landmark || '',
        directionsEn: row.directions_en || '',
        directionsHi: row.directions_hi || row.directions_en || '',
        pin: row.pin,
        country: 'IN',
        phone: row.reception_phone,
        phoneDisplay: row.reception_phone,
        whatsapp: row.whatsapp_phone || row.reception_phone,
        email: row.grievance_contact,
        contacts: {
          reception: { label: 'Reception', number: row.reception_phone },
          whatsapp: { label: 'WhatsApp', number: row.whatsapp_phone || '' },
          emergency: { label: 'Emergency', number: row.emergency_phone || '' },
          ambulance: { label: 'Ambulance', number: row.ambulance_number || '' },
        },
        ambulance: {
          available: toBool(row.ambulance_available),
          number: row.ambulance_number || '',
          provider: row.ambulance_provider || '',
          note: row.ambulance_note || '',
        },
        geo: { lat: null, lng: null },
        parking: row.facility_parking_note || '',
        accessibility: row.facility_ground_floor_note || row.facility_wheelchair_note || '',
      },
      facilities: {
        lab: fac('facility_lab', 'facility_lab_note'),
        xray: fac('facility_xray', 'facility_xray_note'),
        usg: fac('facility_usg', 'facility_usg_note'),
        pharmacy: fac('facility_pharmacy', 'facility_pharmacy_note'),
        beds: fac('facility_beds', 'facility_beds_note'),
        icu: fac('facility_icu', 'facility_icu_note'),
        ambulance: fac('ambulance_available', 'ambulance_note'),
        parking: fac('facility_parking', 'facility_parking_note'),
        wheelchairAccess: fac('facility_wheelchair', 'facility_wheelchair_note'),
        groundFloorAccess: fac('facility_ground_floor', 'facility_ground_floor_note'),
        femaleDoctorAvailable: fac('facility_female_doctor', 'facility_female_doctor_note'),
      },
      schedule: parseSchedule(row.schedule),
      closedDays: splitList(row.closed_days || 'Sunday'),
      holidays: splitList(row.holidays),
      timeZone: 'Asia/Kolkata',
      feesLastUpdated: row.fees_last_updated,
      feeList,
      fees: {
        consultation: row.consultation_fee,
        followUp: row.follow_up_fee,
        payments: splitList(row.payment_modes || 'Cash; UPI'),
        cancellation: row.cancellation_note || 'Call reception ahead to reschedule.',
      },
      acceptedSchemes: parseAcceptedSchemes(row.accepted_schemes),
      beforeYouCome: {
        fastingInstructions: parseFasting(row.fasting_instructions),
        firstVisitNote: row.first_visit_note || '',
        followUpNote: row.follow_up_note || '',
      },
      registerUrl: row.register_url || 'https://www.nmc.org.in/information-desk/indian-medical-register/',
      emergency: {
        isEmergencyService: toBool(row.emergency_service_available),
        hours: row.emergency_hours,
        availableServices: row.emergency_available_services,
        nearestHospital: row.emergency_nearest_hospital,
        ambulanceNote: row.ambulance_note || 'Call 112 for emergency assistance.',
      },
      privacy: {
        retentionMonths: Number(row.retention_months || 12),
        grievanceContact: row.grievance_contact,
        policyVersion: row.policy_version || '2026-12-v1',
      },
      tracking: { provider: 'none', host: '', siteId: '' },
      leadDelivery: { googleSheet: true, telegram: true, whatsappCloud: false },
      approval: {
        approvedBy: row.approved_by,
        approvedOn: row.approved_on,
        version: row.approval_version,
      },
      agency: {
        name: row.agency_name || 'Your Agency',
        email: row.agency_email || row.grievance_contact,
      },
    },
  };
}

function main() {
  const args = process.argv.slice(2);
  const getArg = (p) => {
    const hit = args.find((a) => a.startsWith(`${p}=`));
    return hit ? hit.slice(p.length + 1) : '';
  };

  const csvPath = getArg('--csv');
  const onlySlug = getArg('--slug');
  const outDir = path.resolve(getArg('--out-dir') || path.join(process.cwd(), 'clients'));

  if (!csvPath || !fs.existsSync(csvPath)) {
    console.error('Usage: node scripts/onboarding-to-config.mjs --csv=<path.csv> [--slug=<slug>] [--out-dir=clients]');
    process.exit(1);
  }

  const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
  if (!rows.length) {
    console.error('[onboarding-to-config] ERROR: CSV has no data rows.');
    process.exit(1);
  }

  const selected = onlySlug ? rows.filter((r) => String(r.slug || '').trim() === onlySlug) : rows;
  if (!selected.length) {
    console.error(`[onboarding-to-config] ERROR: No row found for slug="${onlySlug}".`);
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });
  for (const row of selected) {
    const { slug, config } = rowToDoctorConfig(row);
    const outPath = path.join(outDir, `${slug}.json`);
    fs.writeFileSync(outPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
    console.log(`[onboarding-to-config] Wrote ${outPath}`);
  }
}

const isDirectRun =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  main();
}
