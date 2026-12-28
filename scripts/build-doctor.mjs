/**
 * Unified Builder for template: "doctor" (clinics, dentists, specialists, nursing homes).
 * Supports theme: "editorial" | "dental_pine", multiple doctors, nursing_home mode,
 * grouped schedule (1 row/day), quick facts, sticky jump chips, full Hindi parity check,
 * card QR host check, exact enabled privacy processors, address deduplication,
 * and compliance v2.1 check.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';
import QRCode from 'qrcode';
import {
  loadComplianceTerms,
  scanFilesForCompliance,
  scanImagesPolicy,
  validateDoctorRequiredConfig,
} from './check-compliance.mjs';

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const isPlaceholder = (val) =>
  typeof val !== 'string' ||
  !val.trim() ||
  /\[[^\]]+\]/.test(val) ||
  /YOUR\s+/i.test(val) ||
  /SAMPLE-/i.test(val) ||
  /\.example\b/i.test(val);

const hashOf = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);

function format12h(hhmm) {
  const [hStr, mStr] = String(hhmm).split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr || '0', 10);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return m === 0 ? `${h12} ${period}` : `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function dedupeAddress(...parts) {
  const seen = new Set();
  const out = [];
  for (const part of parts) {
    if (!part) continue;
    for (const seg of String(part).split(',')) {
      const clean = seg.trim();
      if (!clean) continue;
      const key = clean.toLowerCase().replace(/\s+/g, ' ');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
  }
  return out.join(', ');
}

const WEEKDAY_HI = {
  Sunday: 'रविवार',
  Monday: 'सोमवार',
  Tuesday: 'मंगलवार',
  Wednesday: 'बुधवार',
  Thursday: 'गुरुवार',
  Friday: 'शुक्रवार',
  Saturday: 'शनिवार',
};

const FACILITY_LABELS = {
  lab: { en: 'Pathology Lab', hi: 'पैथोलॉजी लैब' },
  xray: { en: 'X-ray', hi: 'एक्स-रे' },
  usg: { en: 'Ultrasound (USG)', hi: 'अल्ट्रासाउंड (USG)' },
  pharmacy: { en: 'Pharmacy', hi: 'दवा की दुकान' },
  beds: { en: 'Inpatient Beds', hi: 'भर्ती बेड' },
  icu: { en: 'ICU', hi: 'आईसीयू (ICU)' },
  ambulance: { en: 'Ambulance', hi: 'एम्बुलेंस' },
  parking: { en: 'Parking', hi: 'पार्किंग' },
  wheelchairAccess: { en: 'Wheelchair Access', hi: 'व्हीलचेयर सुविधा' },
  groundFloorAccess: { en: 'Ground-Floor Access', hi: 'भूतल प्रवेश सुविधा' },
  femaleDoctorAvailable: { en: 'Female Doctor Available', hi: 'महिला चिकित्सक उपलब्ध' },
};

export function resolvePresetContent(config, preset) {
  let servicesList;
  if (Array.isArray(config.services) && config.services.length) {
    servicesList = config.services.map((s, idx) => ({
      id: s.id || `svc-${idx + 1}`,
      en: { title: s.en?.title || s.name || s.title || '', desc: s.en?.desc || s.description || s.desc || '' },
      hi: {
        title: s.hi?.title || s.nameHi || s.titleHi || s.name || s.title || '',
        desc: s.hi?.desc || s.descriptionHi || s.descHi || s.description || s.desc || '',
      },
    }));
  } else if (Array.isArray(config.selectedServices) && config.selectedServices.length) {
    const allowed = new Set(config.selectedServices.map((s) => String(s).trim().toLowerCase()));
    servicesList = (preset.services || []).filter((s) => allowed.has(String(s.id || '').toLowerCase()));
    if (!servicesList.length) servicesList = preset.services || [];
  } else {
    servicesList = preset.services || [];
  }

  const visitTypes =
    Array.isArray(config.visitTypes) && config.visitTypes.length
      ? config.visitTypes
      : preset.visitTypes || [];
  const whatToBring =
    Array.isArray(config.whatToBring) && config.whatToBring.length
      ? config.whatToBring
      : preset.whatToBring || [];
  const faqs =
    Array.isArray(config.faqs) && config.faqs.length
      ? config.faqs
      : preset.faqs || [];

  return { servicesList, visitTypes, whatToBring, faqs };
}

export async function buildDoctorSite({ ROOT, DIST, config, mode, allowDemoPlaceholders, allowStale = false }) {
  const SRC_DR = path.join(ROOT, 'src', 'doctor');
  const doctor = (config.doctors && config.doctors[0]) || {};
  const clinic = config.clinic || {};
  const presetId = config.specialtyPreset || 'general_physician';
  const presetPath = path.join(ROOT, 'presets', `${presetId}.json`);

  if (!fs.existsSync(presetPath)) {
    console.error(`[build:doctor] ERROR: specialty preset not found: ${presetPath}`);
    process.exit(1);
  }
  const preset = JSON.parse(fs.readFileSync(presetPath, 'utf8').replace(/^\uFEFF/, ''));
  const regulator =
    config.regulator ||
    preset.regulator ||
    (presetId === 'dental' ? 'DENTAL_COUNCIL' : presetId === 'homeopathy_ayush' ? 'AYUSH' : 'NMC_SMC');
  const theme = config.theme === 'dental_pine' ? 'dental_pine' : 'editorial';
  const themeColor = theme === 'dental_pine' ? '#14453D' : '#1B2440';
  const allDoctors = Array.isArray(config.doctors) && config.doctors.length ? config.doctors : [doctor];
  const experienceVerified = Boolean(
    config.approval?.experienceVerifiedBy && !isPlaceholder(config.approval.experienceVerifiedBy)
  );

  // Required-elements & 120-day freshness gate (client mode)
  if (mode === 'client') {
    const reqFindings = validateDoctorRequiredConfig(config, 'client-config.json', { allowStale });
    if (reqFindings.length) {
      console.error('[build:doctor:client] FAILED — missing, placeholder, or stale required fields:');
      for (const f of reqFindings) {
        console.error(`  - ${f.ruleId}: ${f.match} (${f.description})`);
      }
      process.exit(1);
    }
  } else if (!allowDemoPlaceholders) {
    const missingCritical = [];
    if (isPlaceholder(clinic.phone)) missingCritical.push('clinic.phone');
    if (isPlaceholder(clinic.whatsapp)) missingCritical.push('clinic.whatsapp');
    if (isPlaceholder(config.privacy?.grievanceContact || clinic.email)) {
      missingCritical.push('privacy.grievanceContact');
    }
    if (missingCritical.length) {
      console.error(
        `[build:doctor:demo] FAILED: critical contact values are still placeholders: ${missingCritical.join(', ')}.`
      );
      process.exit(1);
    }
  }

  const demoMode = Boolean(config.DEMO_MODE);
  const showRibbon = Boolean(config.SHOW_DEMO_RIBBON);
  const showDoctorPhoto = Boolean(config.SHOW_DOCTOR_PHOTO);
  const siteUrl = String(config.SITE_URL || '').replace(/\/+$/, '');

  // Item 1: Verify SITE_URL is valid and QR/card URL host matches SITE_URL strictly
  let siteUrlObj;
  try {
    siteUrlObj = new URL(siteUrl);
  } catch {
    console.error(`[build:doctor:${mode}] FAILED — invalid SITE_URL: "${siteUrl}"`);
    process.exit(1);
  }
  const cardUrl = `${siteUrl}/`;
  const cardUrlObj = new URL(cardUrl);
  if (cardUrlObj.host !== siteUrlObj.host) {
    console.error(
      `[build:doctor:${mode}] FAILED — clinic-card URL host (${cardUrlObj.host}) differs from SITE_URL host (${siteUrlObj.host}).`
    );
    process.exit(1);
  }

  // Item 7: Deduplicated full address (no repeated city/district/state/pin)
  const fullLocation = dedupeAddress(clinic.address, clinic.pin);
  const fullLocationHi = dedupeAddress(clinic.addressHi || clinic.address, clinic.pin);
  const mapLocation = dedupeAddress(clinic.address, config.CITY, config.STATE, clinic.pin);

  const receptionPhone = clinic.contacts?.reception?.number || clinic.phone || '';
  const receptionDisplay = clinic.phoneDisplay || receptionPhone;
  const waNumber = clinic.contacts?.whatsapp?.number || clinic.whatsapp || '';
  const phoneIsPlaceholder = isPlaceholder(receptionPhone);
  const waIsPlaceholder = isPlaceholder(waNumber);
  const waDigits = String(waNumber).replace(/\D/g, '');
  const grievanceEmail = config.privacy?.grievanceContact || clinic.email || '[PROFESSIONAL EMAIL]';
  const emailIsPlaceholder = isPlaceholder(grievanceEmail);
  const contentUpdatedOn = config.contentUpdatedOn || new Date().toISOString().slice(0, 10);
  const feesLastUpdated = config.feesLastUpdated || contentUpdatedOn;

  const telHref = phoneIsPlaceholder ? '#request-appointment' : `tel:${receptionPhone}`;
  const waPrefix = demoMode ? '(Demo site) ' : '';
  const waDefaultMsg = 'I would like to ask about an appointment. Name: ___';
  const waDefaultMsgHi = 'मैं अपॉइंटमेंट के बारे में पूछना चाहता/चाहती हूँ। नाम: ___';
  const waHref = waIsPlaceholder
    ? '#request-appointment'
    : `https://wa.me/${encodeURIComponent(waDigits)}?text=${encodeURIComponent(waPrefix + waDefaultMsg)}`;

  const mapQuery = encodeURIComponent(mapLocation);
  const mapEmbedUrl = `https://maps.google.com/maps?q=${mapQuery}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
  const hasGeo =
    clinic.geo?.lat != null &&
    clinic.geo?.lng != null &&
    Number.isFinite(Number(clinic.geo.lat)) &&
    Number.isFinite(Number(clinic.geo.lng));
  const directionsUrl = hasGeo
    ? `https://www.google.com/maps/dir/?api=1&destination=${clinic.geo.lat},${clinic.geo.lng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;

  // Custom services selection/override + overrides for FAQs, visit types, and bring-list
  const { servicesList, visitTypes: visitTypesList, whatToBring: whatToBringList, faqs: faqsList } =
    resolvePresetContent(config, preset);

  // Bilingual dictionary (Item 2: full Hindi coverage incl. weekdays, venue, notes, time slots, directions, ambulance, landmark)
  const firstFee =
    (Array.isArray(config.feeList) && config.feeList[0]?.fee) || config.fees?.consultation || '';
  const firstFeeHi =
    (Array.isArray(config.feeList) && (config.feeList[0]?.feeHi || config.feeList[0]?.fee)) ||
    config.fees?.consultationHi ||
    firstFee;

  const en = {
    skipLink: 'Skip to main content',
    demoRibbonShort: 'Demo preview: sample details only.',
    estLabel: config.establishmentType === 'nursing_home' ? 'Nursing Home' : 'Outpatient Clinic',
    clinicName: clinic.name,
    clinicIntro: `${doctor.speciality || ''} · ${fullLocation}`,
    waPrimary: 'Book on WhatsApp',
    callClinic: 'Call (Reception)',
    callShort: 'Call',
    waShort: 'WhatsApp',
    clinicCardLink: 'Printable Clinic Card',
    addressLabel: 'Address:',
    clinicAddress: fullLocation,
    landmarkText: clinic.landmark || '',
    qfHoursLabel: "Today's Hours",
    qfFeeLabel: 'Consultation Fee',
    qfFeeValue: firstFee,
    qfEmergLabel: 'Emergency',
    qfEmergValue: config.emergency?.isEmergencyService ? config.emergency?.hours || 'Available' : 'OPD hours only · Call 112',
    qfPhoneLabel: 'Reception',
    jumpTimings: 'Timings',
    jumpFees: 'Fees',
    jumpFacilities: 'Facilities',
    jumpEmergency: 'Emergency',
    jumpContact: 'Contact',
    credsKicker: 'Doctor & Credentials',
    specLabel: 'Speciality',
    councilLabel: 'Registration Council',
    regNoLabel: 'Registration Number',
    langLabel: 'Languages Spoken',
    verifyRegister: 'Verify on the official register',
    nhKicker: 'Nursing Home Details',
    nhHeading: 'Inpatient & visiting specialists',
    visitingHeading: 'Visiting Doctors Directory',
    colDocName: 'Doctor',
    colDocSpec: 'Speciality',
    colDocReg: 'Council & Reg. No.',
    colDocVisit: 'Visiting Hours',
    timingsKicker: 'OPD Schedule',
    timingsHeading: "Today's status & weekly timings",
    timingsSub: 'Timings are in Indian Standard Time (Asia/Kolkata). Emergency hours are listed separately below.',
    colDay: 'Day',
    colTime: 'Hours',
    colVenue: 'Venue',
    colNotes: 'Notes',
    closedDaysLabel: 'Closed days:',
    closedDaysText: (config.closedDays || []).join(', ') || 'None listed',
    holidaysLabel: 'Holidays:',
    holidaysText: (config.holidays || []).join(', '),
    emergTimingsLabel: 'Emergency hours:',
    emergTimingsText: config.emergency?.hours || '',
    servicesKicker: 'Clinical Scope',
    servicesHeading: 'Services offered',
    servicesSub: 'Factual overview of outpatient consultations available at this clinic.',
    facilitiesKicker: 'Clinic Details',
    facilitiesHeading: 'Facilities available',
    facilitiesSub: 'Only confirmed, currently available facilities are listed below.',
    feesKicker: 'Transparency',
    feesHeading: 'Fees & payment modes',
    colFeeService: 'Service',
    colFeeAmount: 'Fee',
    colFeeNote: 'Note',
    feesDisclaimer: 'Fees may change; please confirm at reception.',
    lastUpdatedLabel: 'Last updated:',
    feePayLabel: 'Payment Modes:',
    feePay: (config.fees?.payments || []).join(', '),
    schemesHeading: 'Accepted schemes & insurance',
    cancelLabel: 'Rescheduling / Cancellation:',
    feeCancel: config.fees?.cancellation || '',
    waPolicyNotice: 'WhatsApp is only for appointment and general information. No diagnosis or medicine advice. In an emergency, call.',
    formKicker: 'Scheduling',
    formHeading: 'Request an appointment',
    formSub: 'Submit your name, phone number, and preferred sitting. Please do not enter symptoms or private medical records online.',
    formName: 'Full Name',
    formPhone: 'Mobile Number',
    formVisitType: 'Visit Type',
    formDate: 'Preferred Date (optional)',
    formSlot: 'Preferred Time Slot',
    formMessage: 'Short scheduling note (optional — do not write symptoms)',
    phMessage: 'Timing note only. Do not share symptoms or diagnoses.',
    noSymptomsNote: 'Do not write symptoms, medicines, or reports here.',
    consentText: 'I agree that the clinic may use my name and phone number solely to coordinate this appointment request.',
    privacyLink: 'Privacy Policy',
    formSubmit: 'Send Appointment Request',
    formSending: 'Sending…',
    plannerKicker: 'Preparation',
    plannerHeading: 'Before you come',
    plannerSub: 'Documents to bring, test fasting notes, and first-visit vs follow-up guidance.',
    bringHeading: 'Documents to bring',
    fastingHeading: 'Fasting instructions per test',
    firstVisitHeading: 'First visit',
    followUpHeading: 'Follow-up visit',
    firstVisitNote: config.beforeYouCome?.firstVisitNote || '',
    followUpNote: config.beforeYouCome?.followUpNote || '',
    printBtn: 'Print Checklist',
    shareBtn: 'Share Checklist',
    findKicker: 'Location',
    findHeading: 'Find us',
    directionsLabel: 'Directions:',
    directionsText: clinic.directionsEn || '',
    parkingLabel: 'Parking:',
    parkingText: clinic.parking || '',
    accessLabel: 'Accessibility:',
    accessText: clinic.accessibility || '',
    getDirections: 'Get Directions',
    addContacts: 'Add to contacts (.vcf)',
    shareClinic: 'Share clinic details',
    mapPrivacy: 'To save mobile data and protect privacy, Google Maps loads only when you tap the button below.',
    loadMap: 'Load Map',
    faqKicker: 'Patient Information',
    faqHeading: 'General health information FAQs',
    faqSub: 'General educational notes only — not a substitute for an in-person consultation.',
    emergencyHeading: 'Emergency Notice',
    emergencyPrimary: 'In an emergency call 112 or go to the nearest hospital:',
    nearestHospital: config.emergency?.nearestHospital || '',
    emergHoursLabel: 'Emergency hours:',
    emergAvailLabel: 'Available here:',
    emergAvailText: config.emergency?.availableServices || '',
    ambulanceNote: config.emergency?.ambulanceNote || 'Call 112 for ambulance assistance.',
    ambulanceHeading: 'Ambulance',
    footerDisclaimer: 'Informational notice: This website provides general clinic information (timings, address, credentials, fees, and educational notes). It is not intended for diagnosis, emergency care, or personal medical advice.',
    regShort: 'Reg. No:',
    dialogWaTitle: 'Demo WhatsApp Button',
    dialogWaBody: 'This sample site is not connected to a live clinic number yet.',
    dialogPhoneTitle: 'Demo Call Button',
    dialogPhoneBody: 'This sample site is not connected to a live clinic number yet.',
    dialogFormBtn: 'Go to Request Form',
    dialogClose: 'Close',
    errName: 'Please enter your full name.',
    errPhone: 'Please enter a valid 10-digit Indian mobile number.',
    errConsent: 'Please tick the consent box to proceed.',
    formErrHeading: 'Please check the highlighted fields',
    formErrBody: 'Correct the fields above and try again.',
    formOkHeading: 'Appointment request received',
    formOkBody: 'The clinic desk will contact you during OPD hours to confirm timing.',
    formOkWaBtn: 'Also message on WhatsApp',
    formFailHeading: 'Could not submit online',
    formFailBody: 'Please try again shortly or call the clinic directly.',
  };

  const hi = {
    skipLink: 'मुख्य सामग्री पर जाएँ',
    demoRibbonShort: 'डेमो पूर्वावलोकन: नमूना विवरण।',
    estLabel: config.establishmentType === 'nursing_home' ? 'नर्सिंग होम' : 'बाह्य रोगी क्लिनिक (OPD)',
    clinicName: clinic.nameHi || clinic.name,
    clinicIntro: `${doctor.specialityHi || doctor.speciality || ''} · ${fullLocationHi}`,
    waPrimary: 'व्हाट्सएप पर बुक करें',
    callClinic: 'कॉल करें (रिसेप्शन)',
    callShort: 'कॉल',
    waShort: 'व्हाट्सएप',
    clinicCardLink: 'प्रिंट करने योग्य क्लिनिक कार्ड',
    addressLabel: 'पता:',
    clinicAddress: fullLocationHi,
    landmarkText: clinic.landmarkHi || clinic.landmark || '',
    qfHoursLabel: 'आज का समय',
    qfFeeLabel: 'परामर्श शुल्क',
    qfFeeValue: firstFeeHi,
    qfEmergLabel: 'आपातकालीन',
    qfEmergValue: config.emergency?.isEmergencyService ? config.emergency?.hoursHi || config.emergency?.hours || 'उपलब्ध' : 'केवल ओपीडी समय · कॉल 112',
    qfPhoneLabel: 'रिसेप्शन',
    jumpTimings: 'समय',
    jumpFees: 'शुल्क',
    jumpFacilities: 'सुविधाएँ',
    jumpEmergency: 'आपातकालीन',
    jumpContact: 'संपर्क',
    credsKicker: 'डॉक्टर एवं पंजीकरण विवरण',
    specLabel: 'विशेषज्ञता',
    councilLabel: 'पंजीकरण परिषद',
    regNoLabel: 'पंजीकरण संख्या',
    langLabel: 'भाषाएँ',
    verifyRegister: 'आधिकारिक रजिस्टर पर सत्यापित करें',
    nhKicker: 'नर्सिंग होम विवरण',
    nhHeading: 'भर्ती सुविधा एवं विज़िटिंग चिकित्सक',
    visitingHeading: 'विज़िटिंग चिकित्सक सूची',
    colDocName: 'चिकित्सक',
    colDocSpec: 'विशेषज्ञता',
    colDocReg: 'परिषद एवं पंजीकरण सं.',
    colDocVisit: 'बैठने का समय',
    timingsKicker: 'ओपीडी समय-सारणी',
    timingsHeading: 'आज की स्थिति और साप्ताहिक समय',
    timingsSub: 'समय भारतीय मानक समय (Asia/Kolkata) में है। आपातकालीन समय नीचे अलग लिखा है।',
    colDay: 'दिन',
    colTime: 'समय',
    colVenue: 'स्थान',
    colNotes: 'विवरण',
    closedDaysLabel: 'बंद दिन:',
    closedDaysText: (config.closedDaysHi || config.closedDays || []).join(', ') || 'सूचीबद्ध नहीं',
    holidaysLabel: 'अवकाश:',
    holidaysText: (config.holidaysHi || config.holidays || []).join(', '),
    emergTimingsLabel: 'आपातकालीन समय:',
    emergTimingsText: config.emergency?.hoursHi || config.emergency?.hours || '',
    servicesKicker: 'परामर्श क्षेत्र',
    servicesHeading: 'उपलब्ध सेवाएँ',
    servicesSub: 'क्लिनिक में उपलब्ध बाह्य रोगी परामर्श की तथ्यात्मक जानकारी।',
    facilitiesKicker: 'क्लिनिक विवरण',
    facilitiesHeading: 'उपलब्ध सुविधाएँ',
    facilitiesSub: 'केवल वर्तमान में पुष्टि की गई सुविधाएँ ही दिखाई गई हैं।',
    feesKicker: 'पारदर्शिता',
    feesHeading: 'परामर्श शुल्क एवं भुगतान माध्यम',
    colFeeService: 'सेवा',
    colFeeAmount: 'शुल्क',
    colFeeNote: 'टिप्पणी',
    feesDisclaimer: 'शुल्क बदल सकता है; कृपया रिसेप्शन पर पुष्टि कर लें।',
    lastUpdatedLabel: 'अंतिम अद्यतन:',
    feePayLabel: 'भुगतान माध्यम:',
    feePay: (config.fees?.paymentsHi || config.fees?.payments || []).join(', '),
    schemesHeading: 'स्वीकृत योजनाएँ एवं बीमा',
    cancelLabel: 'समय बदलना / रद्द करना:',
    feeCancel: config.fees?.cancellationHi || config.fees?.cancellation || '',
    waPolicyNotice: 'व्हाट्सएप केवल अपॉइंटमेंट और सामान्य जानकारी के लिए है। निदान या दवा सलाह नहीं। आपात स्थिति में कॉल करें।',
    formKicker: 'समय अनुरोध',
    formHeading: 'अपॉइंटमेंट का अनुरोध करें',
    formSub: 'अपना नाम, मोबाइल नंबर और पसंदीदा समय दें। कृपया ऑनलाइन लक्षण या स्वास्थ्य रिपोर्ट न लिखें।',
    formName: 'पूरा नाम',
    formPhone: 'मोबाइल नंबर',
    formVisitType: 'परामर्श प्रकार',
    formDate: 'पसंदीदा तारीख़ (वैकल्पिक)',
    formSlot: 'पसंदीदा समय',
    formMessage: 'संक्षिप्त समय नोट (वैकल्पिक — लक्षण न लिखें)',
    phMessage: 'केवल समय से जुड़ी बात लिखें। लक्षण या रिपोर्ट न लिखें।',
    noSymptomsNote: 'यहाँ लक्षण, दवाइयाँ या रिपोर्ट न लिखें।',
    consentText: 'मैं सहमत हूँ कि क्लिनिक मेरा नाम और मोबाइल नंबर केवल इस अपॉइंटमेंट अनुरोध के लिए उपयोग करे।',
    privacyLink: 'गोपनीयता नीति',
    formSubmit: 'अपॉइंटमेंट अनुरोध भेजें',
    formSending: 'भेजा जा रहा है…',
    plannerKicker: 'तैयारी',
    plannerHeading: 'आने से पहले',
    plannerSub: 'साथ लाने योग्य दस्तावेज़, जाँच से पहले उपवास के नियम और पहली व फॉलो-अप विज़िट की जानकारी।',
    bringHeading: 'साथ लाने योग्य दस्तावेज़',
    fastingHeading: 'जाँच के अनुसार खाली पेट रहने के निर्देश',
    firstVisitHeading: 'पहली विज़िट',
    followUpHeading: 'फॉलो-अप विज़िट',
    firstVisitNote: config.beforeYouCome?.firstVisitNoteHi || config.beforeYouCome?.firstVisitNote || '',
    followUpNote: config.beforeYouCome?.followUpNoteHi || config.beforeYouCome?.followUpNote || '',
    printBtn: 'सूची प्रिंट करें',
    shareBtn: 'सूची साझा करें',
    findKicker: 'स्थान',
    findHeading: 'क्लिनिक तक पहुँचें',
    directionsLabel: 'दिशा-निर्देश:',
    directionsText: clinic.directionsHi || clinic.directionsEn || '',
    parkingLabel: 'पार्किंग:',
    parkingText: clinic.parkingHi || clinic.parking || '',
    accessLabel: 'पहुँच सुविधा:',
    accessText: clinic.accessibilityHi || clinic.accessibility || '',
    getDirections: 'दिशा-निर्देश खोलें',
    addContacts: 'संपर्क में जोड़ें (.vcf)',
    shareClinic: 'क्लिनिक विवरण साझा करें',
    mapPrivacy: 'डेटा बचाने और गोपनीयता के लिए Google Maps केवल बटन दबाने पर लोड होता है।',
    loadMap: 'मानचित्र लोड करें',
    faqKicker: 'सामान्य जानकारी',
    faqHeading: 'सामान्य स्वास्थ्य प्रश्नोत्तर',
    faqSub: 'केवल सामान्य शैक्षिक जानकारी — प्रत्यक्ष परामर्श का विकल्प नहीं।',
    emergencyHeading: 'आपातकालीन सूचना',
    emergencyPrimary: 'आपात स्थिति में 112 पर कॉल करें या नज़दीकी अस्पताल जाएँ:',
    nearestHospital: config.emergency?.nearestHospitalHi || config.emergency?.nearestHospital || '',
    emergHoursLabel: 'आपातकालीन समय:',
    emergAvailLabel: 'यहाँ उपलब्ध:',
    emergAvailText: config.emergency?.availableServicesHi || config.emergency?.availableServices || '',
    ambulanceNote: config.emergency?.ambulanceNoteHi || config.emergency?.ambulanceNote || 'एम्बुलेंस के लिए 112 पर कॉल करें।',
    ambulanceHeading: 'एम्बुलेंस',
    footerDisclaimer: 'सूचनात्मक अस्वीकरण: यह वेबसाइट केवल सामान्य क्लिनिक जानकारी (समय, पता, पंजीकरण विवरण, शुल्क एवं शैक्षिक नोट्स) प्रदान करती है। यह निदान, आपातकालीन देखभाल या व्यक्तिगत चिकित्सीय सलाह के लिए नहीं है।',
    regShort: 'पंजीकरण सं.:',
    dialogWaTitle: 'डेमो व्हाट्सएप बटन',
    dialogWaBody: 'यह नमूना वेबसाइट अभी किसी वास्तविक क्लिनिक नंबर से जुड़ी नहीं है।',
    dialogPhoneTitle: 'डेमो कॉल बटन',
    dialogPhoneBody: 'यह नमूना वेबसाइट अभी किसी वास्तविक क्लिनिक नंबर से जुड़ी नहीं है।',
    dialogFormBtn: 'अनुरोध फ़ॉर्म पर जाएँ',
    dialogClose: 'बंद करें',
    errName: 'कृपया अपना पूरा नाम लिखें।',
    errPhone: 'कृपया 10 अंकों का सही भारतीय मोबाइल नंबर लिखें।',
    errConsent: 'कृपया सहमति वाला बॉक्स चुनें।',
    formErrHeading: 'कृपया चिह्नित फ़ील्ड जाँचें',
    formErrBody: 'ऊपर दिए संदेश देखकर फिर प्रयास करें।',
    formOkHeading: 'अपॉइंटमेंट अनुरोध मिल गया',
    formOkBody: 'क्लिनिक डेस्क ओपीडी समय में आपसे संपर्क करेगा।',
    formOkWaBtn: 'व्हाट्सएप पर भी संदेश भेजें',
    formFailHeading: 'अभी ऑनलाइन भेजा नहीं जा सका',
    formFailBody: 'कृपया थोड़ी देर बाद प्रयास करें या सीधे कॉल करें।',
  };

  servicesList.forEach((svc, i) => {
    en[`svc${i + 1}Title`] = svc.en.title;
    en[`svc${i + 1}Desc`] = svc.en.desc;
    hi[`svc${i + 1}Title`] = svc.hi.title;
    hi[`svc${i + 1}Desc`] = svc.hi.desc;
  });
  visitTypesList.forEach((vt, i) => {
    en[`vt${i + 1}`] = vt.en;
    hi[`vt${i + 1}`] = vt.hi;
  });
  whatToBringList.forEach((item, i) => {
    en[`bring${i + 1}`] = item.en;
    hi[`bring${i + 1}`] = item.hi;
  });
  faqsList.forEach((f, i) => {
    en[`faq${i + 1}Q`] = f.q.en;
    en[`faq${i + 1}A`] = f.a.en;
    hi[`faq${i + 1}Q`] = f.q.hi;
    hi[`faq${i + 1}A`] = f.a.hi;
  });

  // Item 5: Single-line dismissible demo ribbon
  const demoRibbonHtml = showRibbon
    ? `<div class="demo-ribbon" id="demo-ribbon" role="note" data-compliance-ignore>
    <div class="container demo-ribbon__inner">
      <span class="demo-ribbon__text" data-i18n="demoRibbonShort">${escapeHtml(en.demoRibbonShort)}</span>
      <button class="demo-ribbon__close" id="demo-ribbon-close" type="button" aria-label="Dismiss demo notice">×</button>
    </div>
  </div>`
    : '';

  const landmarkInlineHtml =
    clinic.landmark && clinic.landmark.trim()
      ? ` · <span data-i18n="landmarkText" data-compliance-skip="address">${escapeHtml(clinic.landmark)}</span>`
      : '';

  // Item 5: Neutral illustrated geometric motif (zero "photo slot" text in demo mode)
  const demoMotifHtml =
    demoMode && !showDoctorPhoto
      ? `<div class="demo-motif" aria-hidden="true">
          <svg viewBox="0 0 240 120" role="presentation">
            <rect width="240" height="120" rx="10" fill="currentColor" opacity="0.06"/>
            <circle cx="52" cy="60" r="28" fill="currentColor" opacity="0.1"/>
            <path d="M46 48h12v24H46zM40 54h24v12H40z" fill="currentColor" opacity="0.45"/>
            <rect x="96" y="42" width="104" height="8" rx="4" fill="currentColor" opacity="0.22"/>
            <rect x="96" y="58" width="76" height="8" rx="4" fill="currentColor" opacity="0.14"/>
            <rect x="96" y="74" width="52" height="8" rx="4" fill="currentColor" opacity="0.1"/>
          </svg>
        </div>`
      : '';

  const registerLinkHtml = config.registerUrl
    ? `<a class="verify-link" href="${escapeHtml(config.registerUrl)}" target="_blank" rel="noopener noreferrer" data-i18n="verifyRegister">Verify on the official register</a>`
    : '';

  // Multiple doctors
  const doctorsCardsHtml = allDoctors
    .map((d, idx) => {
      const dQuals = Array.isArray(d.qualifications) ? d.qualifications.join(', ') : String(d.qualifications || '');
      const dSpec = d.speciality || '';
      const dSpecHi = d.specialityHi || dSpec;
      const dLangs = (d.languages || []).join(', ');
      const dYears =
        d.showYears && d.yearsInPractice && experienceVerified
          ? `<li><strong>In Practice</strong><span>${escapeHtml(String(d.yearsInPractice))} years</span></li>`
          : '';
      const dNote = d.scheduleNote ? `<li><strong>OPD Note</strong><span>${escapeHtml(d.scheduleNote)}</span></li>` : '';
      en[`docSpec_${idx}`] = dSpec;
      hi[`docSpec_${idx}`] = dSpecHi;
      return `<aside class="panel panel--accent" aria-labelledby="doctor-card-heading-${idx}">
          ${idx === 0 ? demoMotifHtml : `<div class="doctor-creds__motif" aria-hidden="true"><svg width="24" height="24"><use href="#icon-id"/></svg></div>`}
          <p class="kicker" data-i18n="credsKicker">Doctor &amp; Credentials</p>
          <h2 class="doctor-creds__name" id="doctor-card-heading-${idx}">${escapeHtml(d.name || '')}</h2>
          <p class="doctor-creds__qual">${escapeHtml(dQuals)}</p>
          <ul class="kv-list">
            <li><strong data-i18n="specLabel">Speciality</strong><span data-i18n="docSpec_${idx}">${escapeHtml(dSpec)}</span></li>
            <li><strong data-i18n="councilLabel">Registration Council</strong><span>${escapeHtml(d.registrationCouncil || '')}</span></li>
            <li><strong data-i18n="regNoLabel">Registration Number</strong><span>${escapeHtml(d.registrationNumber || '')}</span></li>
            <li><strong data-i18n="langLabel">Languages Spoken</strong><span>${escapeHtml(dLangs)}</span></li>
            ${dYears}${dNote}
          </ul>
          ${idx === 0 ? registerLinkHtml : ''}
        </aside>`;
    })
    .join('\n          ');

  // Nursing home details
  const visitingDocs = Array.isArray(config.visitingDoctors) ? config.visitingDoctors : [];
  const nhBeds = config.facilities?.beds?.available ? config.facilities.beds.note || 'Available' : '';
  const nhIcu = config.facilities?.icu?.available ? config.facilities.icu.note || 'Available' : '';
  const nhAmb = clinic.ambulance?.available
    ? `${clinic.ambulance.number || 'Available'}${clinic.ambulance.note ? ` (${clinic.ambulance.note})` : ''}`
    : '';
  const isNursingHome = config.establishmentType === 'nursing_home' || visitingDocs.length > 0;
  const nursingHomeHtml = isNursingHome
    ? `<section class="section section--warm" id="nursing-home" aria-labelledby="nh-heading">
      <div class="container">
        <div class="section-header">
          <p class="kicker" data-i18n="nhKicker">Nursing Home Details</p>
          <h2 id="nh-heading" data-i18n="nhHeading">Inpatient &amp; visiting specialists</h2>
        </div>
        <div class="fees-grid">
          ${nhBeds ? `<div class="fee-box"><strong>Beds</strong><span>${escapeHtml(nhBeds)}</span></div>` : ''}
          ${nhIcu ? `<div class="fee-box"><strong>ICU</strong><span>${escapeHtml(nhIcu)}</span></div>` : ''}
          ${nhAmb ? `<div class="fee-box"><strong>Ambulance</strong><span>${escapeHtml(nhAmb)}</span></div>` : ''}
          ${config.emergency?.hours ? `<div class="fee-box"><strong data-i18n="emergHoursLabel">Emergency hours:</strong><span>${escapeHtml(config.emergency.hours)}</span></div>` : ''}
        </div>
        ${visitingDocs.length ? `<div class="visiting-table-wrap">
          <h3 data-i18n="visitingHeading">Visiting Doctors Directory</h3>
          <div class="table-scroll">
            <table class="schedule-table" aria-label="Visiting doctors directory">
              <thead>
                <tr>
                  <th scope="col" data-i18n="colDocName">Doctor</th>
                  <th scope="col" data-i18n="colDocSpec">Speciality</th>
                  <th scope="col" data-i18n="colDocReg">Council &amp; Reg. No.</th>
                  <th scope="col" data-i18n="colDocVisit">Visiting Hours</th>
                </tr>
              </thead>
              <tbody>
                ${visitingDocs.map((vd) => `<tr><td data-label="Doctor">${escapeHtml(vd.name || '')}${vd.qualifications ? `<br><small>${escapeHtml(Array.isArray(vd.qualifications) ? vd.qualifications.join(', ') : vd.qualifications)}</small>` : ''}</td><td data-label="Speciality">${escapeHtml(vd.speciality || '')}</td><td data-label="Reg.">${escapeHtml(vd.registrationCouncil || '')}<br>${escapeHtml(vd.registrationNumber || '')}</td><td data-label="Hours">${escapeHtml(vd.visitingHours || '')}</td></tr>`).join('\n                ')}
              </tbody>
            </table>
          </div>
        </div>` : ''}
      </div>
    </section>`
    : '';

  // Item 3: Group schedule ONE ROW PER DAY with multiple time ranges + full Hindi i18n keys
  const dayMap = new Map();
  for (const s of config.schedule || []) {
    const key = s.weekdayIdx;
    if (!dayMap.has(key)) {
      dayMap.set(key, { weekday: s.weekday, weekdayIdx: s.weekdayIdx, slots: [] });
    }
    dayMap.get(key).slots.push(s);
  }
  const groupedDays = [...dayMap.values()].sort((a, b) => a.weekdayIdx - b.weekdayIdx);

  const scheduleRowsHtml = groupedDays
    .map((day, dIdx) => {
      en[`day_${dIdx}`] = day.weekday;
      hi[`day_${dIdx}`] = WEEKDAY_HI[day.weekday] || day.weekday;

      const timesHtml = day.slots
        .map((s) => `<span class="time-pill">${escapeHtml(format12h(s.start))} – ${escapeHtml(format12h(s.end))}</span>`)
        .join(' ');

      const uniqueVenuesEn = [...new Set(day.slots.map((s) => s.venue).filter(Boolean))].join(', ');
      const uniqueVenuesHi = [...new Set(day.slots.map((s) => s.venueHi || s.venue).filter(Boolean))].join(', ');
      en[`venue_${dIdx}`] = uniqueVenuesEn;
      hi[`venue_${dIdx}`] = uniqueVenuesHi;

      const notesEn = [...new Set(day.slots.map((s) => s.notes).filter(Boolean))].join(' · ');
      const notesHi = [...new Set(day.slots.map((s) => s.notesHi || s.notes).filter(Boolean))].join(' · ');
      en[`sNote_${dIdx}`] = notesEn;
      hi[`sNote_${dIdx}`] = notesHi;

      return `<tr class="sched-row" data-sched-day="${escapeHtml(String(day.weekdayIdx))}">
                <td data-label="Day" data-i18n="day_${dIdx}">${escapeHtml(day.weekday)}</td>
                <td data-label="Hours"><div class="time-stack">${timesHtml}</div></td>
                <td data-label="Venue" data-i18n="venue_${dIdx}">${escapeHtml(uniqueVenuesEn)}</td>
                <td data-label="Notes" data-i18n="sNote_${dIdx}">${escapeHtml(notesEn)}</td>
              </tr>`;
    })
    .join('\n              ');

  const cardScheduleRowsHtml = groupedDays
    .map((day) => {
      const times = day.slots.map((s) => `${format12h(s.start)} – ${format12h(s.end)}`).join(', ');
      return `<tr><td><strong>${escapeHtml(day.weekday)}</strong></td><td>${escapeHtml(times)}</td></tr>`;
    })
    .join('\n        ');

  const holidaysHtml =
    Array.isArray(config.holidays) && config.holidays.length
      ? `<p class="closed-note"><strong data-i18n="holidaysLabel">Holidays:</strong> <span data-i18n="holidaysText">${escapeHtml(en.holidaysText)}</span></p>`
      : '';

  const emergTimingsHtml = config.emergency?.hours
    ? `<p class="closed-note"><strong data-i18n="emergTimingsLabel">Emergency hours:</strong> <span data-i18n="emergTimingsText">${escapeHtml(en.emergTimingsText)}</span></p>`
    : '';

  // Fee list table
  const feeList =
    Array.isArray(config.feeList) && config.feeList.length
      ? config.feeList
      : [
          { service: 'Consultation', serviceHi: 'परामर्श', fee: config.fees?.consultation || '', note: '' },
          { service: 'Follow-up', serviceHi: 'फॉलो-अप', fee: config.fees?.followUp || '', note: '' },
        ];
  const feeRowsHtml = feeList
    .map((r, i) => {
      en[`feeRow${i + 1}S`] = r.service;
      hi[`feeRow${i + 1}S`] = r.serviceHi || r.service;
      en[`feeRow${i + 1}F`] = r.fee;
      hi[`feeRow${i + 1}F`] = r.feeHi || r.fee;
      en[`feeRow${i + 1}N`] = r.note || '';
      hi[`feeRow${i + 1}N`] = r.noteHi || r.note || '';
      return `<tr>
                <td data-label="Service" data-i18n="feeRow${i + 1}S">${escapeHtml(r.service)}</td>
                <td data-label="Fee" data-i18n="feeRow${i + 1}F">${escapeHtml(r.fee)}</td>
                <td data-label="Note" data-i18n="feeRow${i + 1}N">${escapeHtml(r.note || '')}</td>
              </tr>`;
    })
    .join('\n              ');

  // Confirmed schemes only
  const confirmedSchemes = (config.acceptedSchemes || []).filter(
    (s) => s && s.name && s.confirmedBy && s.confirmedOn && !isPlaceholder(s.confirmedBy) && !isPlaceholder(s.confirmedOn)
  );
  const schemesHtml = confirmedSchemes.length
    ? `<div class="schemes-box">
          <h3 data-i18n="schemesHeading">Accepted schemes &amp; insurance</h3>
          <ul class="plain-list">
            ${confirmedSchemes.map((s) => `<li><strong>${escapeHtml(s.name)}</strong>${s.note ? ` — ${escapeHtml(s.note)}` : ''}</li>`).join('\n            ')}
          </ul>
        </div>`
    : '';

  // Facilities icon-free checklist (true items only)
  const facilitiesObj = config.facilities || {};
  const enabledFacilities = Object.keys(FACILITY_LABELS)
    .map((key) => {
      const entry = facilitiesObj[key];
      const available = typeof entry === 'boolean' ? entry : Boolean(entry && entry.available);
      if (!available) return null;
      const note = typeof entry === 'object' && entry ? entry.note || '' : '';
      const noteHi = typeof entry === 'object' && entry ? entry.noteHi || note : note;
      return { key, en: FACILITY_LABELS[key].en, hi: FACILITY_LABELS[key].hi, note, noteHi };
    })
    .filter(Boolean);

  const facilitiesJumpHtml = enabledFacilities.length
    ? `<a class="jump-chip" href="#facilities" data-i18n="jumpFacilities">Facilities</a>`
    : '';

  const facilitiesSectionHtml = enabledFacilities.length
    ? `<section class="section" id="facilities" aria-labelledby="facilities-heading">
      <div class="container">
        <div class="section-header">
          <p class="kicker" data-i18n="facilitiesKicker">Clinic Details</p>
          <h2 id="facilities-heading" data-i18n="facilitiesHeading">Facilities available</h2>
          <p data-i18n="facilitiesSub">Only confirmed, currently available facilities are listed below.</p>
        </div>
        <ul class="facilities-list">
          ${enabledFacilities
            .map((f, i) => {
              en[`fac${i + 1}`] = f.en;
              hi[`fac${i + 1}`] = f.hi;
              en[`facNote${i + 1}`] = f.note;
              hi[`facNote${i + 1}`] = f.noteHi;
              return `<li><strong data-i18n="fac${i + 1}">${escapeHtml(f.en)}</strong>${f.note ? ` <span data-i18n="facNote${i + 1}">${escapeHtml(f.note)}</span>` : ''}</li>`;
            })
            .join('\n          ')}
        </ul>
      </div>
    </section>`
    : '';

  // Item 2: Fully localized ambulance text
  const amb = clinic.ambulance || {};
  let ambulanceHtml = '';
  if (amb.available) {
    const ambNum = amb.number ? `<a href="tel:${escapeHtml(amb.number)}">${escapeHtml(amb.number)}</a>` : '';
    en.ambLineText = amb.note ? `— ${amb.note}` : '';
    hi.ambLineText = amb.noteHi || amb.note ? `— ${amb.noteHi || amb.note}` : '';
    ambulanceHtml = `<p class="ambulance-line"><strong data-i18n="ambulanceHeading">Ambulance</strong>: ${ambNum} <span data-i18n="ambLineText">${escapeHtml(en.ambLineText)}</span></p>`;
  } else if (amb.provider && String(amb.provider).trim()) {
    en.ambLineText = `Ambulance is arranged through ${amb.provider}.`;
    hi.ambLineText = `एम्बुलेंस की व्यवस्था ${amb.provider} के माध्यम से की जाती है।`;
    ambulanceHtml = `<p class="ambulance-line" data-i18n="ambLineText">${escapeHtml(en.ambLineText)}</p>`;
  }

  // Contacts directory
  const contactsObj = clinic.contacts || {
    reception: { label: 'Reception', number: clinic.phone || '' },
    whatsapp: { label: 'WhatsApp', number: clinic.whatsapp || '' },
  };
  const contactItems = [];
  const pushContact = (key, defaultLabel, defaultLabelHi, isWa = false) => {
    const c = contactsObj[key];
    if (!c || !c.number || !String(c.number).trim()) return;
    const label = c.label || defaultLabel;
    const ph = isPlaceholder(c.number);
    const digits = String(c.number).replace(/\D/g, '');
    const href = ph
      ? '#request-appointment'
      : isWa
        ? `https://wa.me/${encodeURIComponent(digits)}?text=${encodeURIComponent(waPrefix + waDefaultMsg)}`
        : `tel:${c.number}`;
    const idx = contactItems.length + 1;
    en[`ctLbl${idx}`] = label;
    hi[`ctLbl${idx}`] = c.labelHi || defaultLabelHi;
    contactItems.push(
      `<li><strong data-i18n="ctLbl${idx}">${escapeHtml(label)}</strong> <a href="${escapeHtml(href)}" ${isWa ? 'data-wa-link target="_blank" rel="noopener noreferrer" data-contact-kind="whatsapp"' : 'data-contact-kind="phone"'} data-track-loc="contacts_${key}">${escapeHtml(c.number)}</a></li>`
    );
  };
  pushContact('reception', 'Reception', 'रिसेप्शन', false);
  pushContact('whatsapp', 'WhatsApp', 'व्हाट्सएप', true);
  pushContact('emergency', 'Emergency', 'आपातकालीन', false);
  pushContact('ambulance', 'Ambulance', 'एम्बुलेंस', false);
  const contactsSectionHtml = contactItems.length
    ? `<ul class="contact-dir">${contactItems.join('\n          ')}</ul>`
    : '';

  // Fasting + visit notes
  const fastingList = config.beforeYouCome?.fastingInstructions || [];
  const fastingHtml = fastingList.length
    ? `<div class="planner-subblock">
          <h3 data-i18n="fastingHeading">Fasting instructions per test</h3>
          <ul class="plain-list">
            ${fastingList
              .map((fi, i) => {
                en[`fastT${i + 1}`] = fi.test;
                hi[`fastT${i + 1}`] = fi.testHi || fi.test;
                en[`fastI${i + 1}`] = fi.instructions;
                hi[`fastI${i + 1}`] = fi.instructionsHi || fi.instructions;
                return `<li><strong data-i18n="fastT${i + 1}">${escapeHtml(fi.test)}:</strong> <span data-i18n="fastI${i + 1}">${escapeHtml(fi.instructions)}</span></li>`;
              })
              .join('\n            ')}
          </ul>
        </div>`
    : '';

  const visitNotesHtml =
    en.firstVisitNote || en.followUpNote
      ? `<div class="visit-notes-grid">
          ${en.firstVisitNote ? `<div class="fee-box"><strong data-i18n="firstVisitHeading">First visit</strong><p data-i18n="firstVisitNote">${escapeHtml(en.firstVisitNote)}</p></div>` : ''}
          ${en.followUpNote ? `<div class="fee-box"><strong data-i18n="followUpHeading">Follow-up visit</strong><p data-i18n="followUpNote">${escapeHtml(en.followUpNote)}</p></div>` : ''}
        </div>`
      : '';

  const presetDraftNoteHtml = demoMode ? `<p class="preset-notice" data-compliance-ignore>${escapeHtml(preset.status)}</p>` : '';

  const servicesHtml = servicesList
    .map(
      (svc, i) => `<article class="service-item">
            <h3 data-i18n="svc${i + 1}Title">${escapeHtml(svc.en.title)}</h3>
            <p data-i18n="svc${i + 1}Desc">${escapeHtml(svc.en.desc)}</p>
          </article>`
    )
    .join('\n          ');

  const visitTypeOptionsHtml = visitTypesList
    .map((vt, i) => `<option value="${escapeHtml(vt.en)}" data-i18n="vt${i + 1}">${escapeHtml(vt.en)}</option>`)
    .join('\n                    ');

  // Item 2: Time-slot labels bound via data-i18n
  const slotList = config.timeSlots || [
    { id: 'morning', en: 'Morning', hi: 'सुबह', value: 'Morning' },
    { id: 'evening', en: 'Evening', hi: 'शाम', value: 'Evening' },
  ];
  const slotChipsHtml = slotList
    .map((s) => {
      const k = `slot_${s.id}`;
      en[k] = s.en;
      hi[k] = s.hi || s.en;
      return `<label class="slot-chip"><input type="radio" name="preferred-time" value="${escapeHtml(s.value)}"><span data-i18n="${k}">${escapeHtml(s.en)}</span></label>`;
    })
    .join('\n                  ');

  const checklistHtml = whatToBringList
    .map((item, i) => `<li><input type="checkbox" id="chk-${i + 1}"><label for="chk-${i + 1}"><span data-i18n="bring${i + 1}">${escapeHtml(item.en)}</span></label></li>`)
    .join('\n          ');

  const faqsHtml = faqsList
    .map(
      (f, i) => `<div class="faq-item">
            <h3>
              <button class="faq-btn" type="button" id="faq-btn-${i + 1}" aria-expanded="false" aria-controls="faq-panel-${i + 1}">
                <span data-i18n="faq${i + 1}Q">${escapeHtml(f.q.en)}</span>
                <svg aria-hidden="true"><use href="#icon-chevron-down"/></svg>
              </button>
            </h3>
            <div class="faq-panel" id="faq-panel-${i + 1}" role="region" aria-labelledby="faq-btn-${i + 1}" hidden>
              <p data-i18n="faq${i + 1}A">${escapeHtml(f.a.en)}</p>
            </div>
          </div>`
    )
    .join('\n          ');

  const footerCreditHtml = demoMode
    ? `<p data-compliance-ignore>Sample demo website · ${escapeHtml(config.agency?.name || 'Agency')}</p>`
    : `<p>Managed by ${escapeHtml(config.agency?.name || clinic.name)}</p>`;

  const grievanceContactHtml = emailIsPlaceholder
    ? escapeHtml(grievanceEmail)
    : `<a href="mailto:${escapeHtml(grievanceEmail)}">${escapeHtml(grievanceEmail)}</a>`;

  // Item 7: Exact enabled privacy processors list (Netlify + exact enabled alert channels!)
  const privacyProcessors = [
    '<li><strong>Website hosting and appointment request storage:</strong> Netlify (serves pages and stores submitted appointment requests).</li>',
  ];
  const emailActive =
    config.leadDelivery?.email !== false && Boolean(config.leadDelivery?.emailProvider || process.env.EMAIL_PROVIDER);
  if (emailActive) {
    const prov = String(process.env.EMAIL_PROVIDER || config.leadDelivery?.emailProvider || 'email').toUpperCase();
    privacyProcessors.push(
      `<li><strong>Email alert delivery:</strong> ${escapeHtml(prov)} (sends appointment request notifications, including the optional short scheduling note, to the clinic reception email).</li>`
    );
  }
  if (config.leadDelivery?.googleSheet) {
    privacyProcessors.push(
      '<li><strong>Appointment request log:</strong> Google Sheets via Google Apps Script (name, phone, visit type, slot, date, language, source — scheduling note not logged).</li>'
    );
  }
  if (config.leadDelivery?.telegram) {
    privacyProcessors.push(
      '<li><strong>Clinic desk alert:</strong> Telegram Bot API (notifies the clinic desk of new appointment requests).</li>'
    );
  }
  if (config.leadDelivery?.whatsappCloud) {
    privacyProcessors.push('<li><strong>WhatsApp alert:</strong> Meta WhatsApp Cloud API.</li>');
  }
  if (config.tracking?.provider && config.tracking.provider !== 'none') {
    privacyProcessors.push(
      `<li><strong>Aggregate analytics (no cookies):</strong> ${escapeHtml(config.tracking.provider)}.</li>`
    );
  } else {
    privacyProcessors.push('<li><strong>Analytics:</strong> None enabled on this site.</li>');
  }
  privacyProcessors.push('<li><strong>Maps:</strong> Google Maps loads only after you tap “Load Map”.</li>');

  const robotsMetaHtml = demoMode ? '<meta name="robots" content="noindex,nofollow">' : '<meta name="robots" content="index,follow">';

  let jsonLdHtml = '';
  if (!demoMode) {
    const schemaType =
      regulator === 'DENTAL_COUNCIL'
        ? 'Dentist'
        : config.establishmentType === 'nursing_home'
          ? 'MedicalClinic'
          : 'Physician';
    const openingHoursSpecification = (config.schedule || []).map((s) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: s.weekday,
      opens: s.start,
      closes: s.end,
    }));
    const entitySchema = {
      '@context': 'https://schema.org',
      '@type': schemaType,
      name: clinic.name,
      url: cardUrl,
      telephone: receptionPhone,
      address: {
        '@type': 'PostalAddress',
        streetAddress: clinic.address,
        addressLocality: config.CITY,
        addressRegion: config.STATE,
        postalCode: clinic.pin,
        addressCountry: clinic.country || 'IN',
      },
      openingHoursSpecification,
      employee: allDoctors.map((d) => ({
        '@type': 'Person',
        name: d.name,
        hasCredential: Array.isArray(d.qualifications) ? d.qualifications.join(', ') : d.qualifications,
      })),
    };
    const faqSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqsList.map((f) => ({
        '@type': 'Question',
        name: f.q.en,
        acceptedAnswer: { '@type': 'Answer', text: f.a.en },
      })),
    };
    jsonLdHtml = `<script type="application/ld+json">${JSON.stringify(entitySchema)}</script>\n  <script type="application/ld+json">${JSON.stringify(faqSchema)}</script>`;
  }

  const qrSvg = await QRCode.toString(cardUrl, {
    type: 'svg',
    margin: 1,
    width: 112,
    color: { dark: themeColor, light: '#FFFFFF' },
  });

  // Clean & rebuild dist/
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, 'css'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'js'), { recursive: true });

  const copyDir = (s, d) => {
    fs.mkdirSync(d, { recursive: true });
    for (const entry of fs.readdirSync(s, { withFileTypes: true })) {
      const sp = path.join(s, entry.name);
      const dp = path.join(d, entry.name);
      if (entry.isDirectory()) copyDir(sp, dp);
      else fs.copyFileSync(sp, dp);
    }
  };
  copyDir(path.join(ROOT, 'assets', 'fonts'), path.join(DIST, 'assets', 'fonts'));
  copyDir(path.join(ROOT, 'assets', 'icons'), path.join(DIST, 'assets', 'icons'));
  if (fs.existsSync(path.join(ROOT, 'assets', 'images', 'og-cover.jpg'))) {
    fs.mkdirSync(path.join(DIST, 'assets', 'images'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'assets', 'images', 'og-cover.jpg'),
      path.join(DIST, 'assets', 'images', 'og-cover.jpg')
    );
  }

  const cssBytes = (await esbuild.build({ entryPoints: [path.join(ROOT, 'css', 'doctor.css')], minify: true, write: false, loader: { '.css': 'css' } })).outputFiles[0].contents;
  const cssFile = `doctor.${hashOf(cssBytes)}.css`;
  fs.writeFileSync(path.join(DIST, 'css', cssFile), cssBytes);

  const runtimeCfg = {
    demoMode,
    clinicName: clinic.name,
    doctorName: doctor.name,
    address: fullLocation,
    pin: clinic.pin,
    phone: receptionPhone,
    whatsapp: waNumber,
    waDefaultMsg,
    waDefaultMsgHi,
    phoneIsPlaceholder,
    waIsPlaceholder,
    timeZone: config.timeZone || 'Asia/Kolkata',
    schedule: config.schedule || [],
    tracking: config.tracking || { provider: 'none', host: '', siteId: '' },
  };
  const configRaw = `window.__DOCTOR_CONFIG__=${JSON.stringify(runtimeCfg)};window.__SITE_CONFIG__=${JSON.stringify({ tracking: runtimeCfg.tracking })};window.__DOCTOR_I18N__=${JSON.stringify({ 'en-IN': en, 'hi-IN': hi })};`;
  const configFile = `config.${hashOf(Buffer.from(configRaw, 'utf8'))}.js`;
  fs.writeFileSync(path.join(DIST, 'js', configFile), configRaw, 'utf8');

  const trackingBytes = (await esbuild.build({ entryPoints: [path.join(ROOT, 'js', 'tracking.js')], minify: true, write: false })).outputFiles[0].contents;
  const trackingFile = `tracking.${hashOf(trackingBytes)}.js`;
  fs.writeFileSync(path.join(DIST, 'js', trackingFile), trackingBytes);

  const mainBytes = (await esbuild.build({ entryPoints: [path.join(ROOT, 'js', 'doctor.js')], minify: true, write: false })).outputFiles[0].contents;
  const mainFile = `doctor.${hashOf(mainBytes)}.js`;
  fs.writeFileSync(path.join(DIST, 'js', mainFile), mainBytes);

  const cardJsRaw = `document.getElementById('card-print-btn')?.addEventListener('click',function(){window.print();});`;
  const cardJsFile = `card.${hashOf(Buffer.from(cardJsRaw, 'utf8'))}.js`;
  fs.writeFileSync(path.join(DIST, 'js', cardJsFile), cardJsRaw, 'utf8');

  const errorCallHtml = phoneIsPlaceholder
    ? '<a class="btn btn--outline" href="index.html#request-appointment">Call Reception</a>'
    : `<a class="btn btn--outline" href="${escapeHtml(telHref)}">Call Reception</a>`;
  const errorWaHtml = waIsPlaceholder
    ? '<a class="btn btn--whatsapp" href="index.html#request-appointment">WhatsApp</a>'
    : `<a class="btn btn--whatsapp" href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`;

  const doctorQualsFirst = Array.isArray(doctor.qualifications) ? doctor.qualifications.join(', ') : String(doctor.qualifications || '');
  const replacements = {
    ERROR_CALL_HTML: errorCallHtml,
    ERROR_WA_HTML: errorWaHtml,
    THEME: theme,
    THEME_COLOR: themeColor,
    SITE_URL: siteUrl,
    ROBOTS_META: robotsMetaHtml,
    CSS_FILE: `css/${cssFile}`,
    CONFIG_JS_FILE: `js/${configFile}`,
    TRACKING_JS_FILE: `js/${trackingFile}`,
    MAIN_JS_FILE: `js/${mainFile}`,
    CARD_JS_FILE: `js/${cardJsFile}`,
    DEMO_RIBBON_HTML: demoRibbonHtml,
    ESTABLISHMENT_LABEL: escapeHtml(en.estLabel),
    CLINIC_NAME: escapeHtml(clinic.name),
    CLINIC_ADDRESS: escapeHtml(fullLocation),
    CITY: escapeHtml(config.CITY || ''),
    PIN: escapeHtml(clinic.pin || ''),
    FULL_LOCATION: escapeHtml(fullLocation),
    LANDMARK_INLINE_HTML: landmarkInlineHtml,
    DIRECTIONS_EN: escapeHtml(clinic.directionsEn || ''),
    DIRECTIONS_HI: escapeHtml(clinic.directionsHi || ''),
    PARKING: escapeHtml(clinic.parking || ''),
    ACCESSIBILITY: escapeHtml(clinic.accessibility || ''),
    TEL_HREF: escapeHtml(telHref),
    WA_HREF: escapeHtml(waHref),
    PHONE_DISPLAY: escapeHtml(receptionDisplay),
    MAP_EMBED_URL: escapeHtml(mapEmbedUrl),
    DIRECTIONS_URL: escapeHtml(directionsUrl),
    DOCTOR_NAME: escapeHtml(doctor.name || ''),
    DOCTOR_QUALS: escapeHtml(doctorQualsFirst),
    DOCTOR_SPEC: escapeHtml(doctor.speciality || ''),
    DOCTOR_COUNCIL: escapeHtml(doctor.registrationCouncil || ''),
    DOCTOR_REG_NO: escapeHtml(doctor.registrationNumber || ''),
    DOCTORS_CARDS_HTML: doctorsCardsHtml,
    NURSING_HOME_HTML: nursingHomeHtml,
    SCHEDULE_ROWS_HTML: scheduleRowsHtml,
    CARD_SCHEDULE_ROWS_HTML: cardScheduleRowsHtml,
    CLOSED_DAYS: escapeHtml(en.closedDaysText),
    HOLIDAYS_HTML: holidaysHtml,
    EMERG_TIMINGS_HTML: emergTimingsHtml,
    PRESET_DRAFT_NOTE_HTML: presetDraftNoteHtml,
    SERVICES_HTML: servicesHtml,
    FACILITIES_JUMP_HTML: facilitiesJumpHtml,
    FACILITIES_SECTION_HTML: facilitiesSectionHtml,
    FEE_ROWS_HTML: feeRowsHtml,
    QF_FEE_VALUE: escapeHtml(firstFee),
    QF_EMERG_VALUE: escapeHtml(en.qfEmergValue),
    FEES_LAST_UPDATED: escapeHtml(feesLastUpdated),
    CONTENT_UPDATED_ON: escapeHtml(contentUpdatedOn),
    FEE_PAY: escapeHtml(en.feePay),
    FEE_CANCEL: escapeHtml(en.feeCancel),
    SCHEMES_HTML: schemesHtml,
    CONTACTS_SECTION_HTML: contactsSectionHtml,
    FORM_NAME: escapeHtml(config.form?.name || 'doctor-appointment'),
    FORM_ACTION: escapeHtml(config.form?.action || '/'),
    POLICY_VERSION: escapeHtml(config.privacy?.policyVersion || '2026-12-v1'),
    VISIT_TYPE_OPTIONS_HTML: visitTypeOptionsHtml,
    SLOT_CHIPS_HTML: slotChipsHtml,
    CHECKLIST_HTML: checklistHtml,
    FASTING_HTML: fastingHtml,
    VISIT_NOTES_HTML: visitNotesHtml,
    FAQS_HTML: faqsHtml,
    NEAREST_HOSPITAL: escapeHtml(en.nearestHospital),
    EMERG_HOURS: escapeHtml(en.emergTimingsText),
    EMERG_AVAIL: escapeHtml(en.emergAvailText),
    AMBULANCE_NOTE: escapeHtml(en.ambulanceNote),
    AMBULANCE_HTML: ambulanceHtml,
    FOOTER_CREDIT_HTML: footerCreditHtml,
    GRIEVANCE_CONTACT_HTML: grievanceContactHtml,
    PRIVACY_PROCESSORS_HTML: privacyProcessors.join('\n          '),
    RETENTION_MONTHS: String(config.privacy?.retentionMonths ?? 12),
    BUILD_DATE: new Date().toISOString().slice(0, 10),
    CURRENT_YEAR: String(new Date().getFullYear()),
    JSON_LD_HTML: jsonLdHtml,
    QR_SVG: qrSvg,
  };

  const render = (tpl) =>
    tpl.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, k) => {
      if (!(k in replacements)) throw new Error(`[build:doctor] Unknown token {{${k}}}`);
      return replacements[k];
    });

  for (const page of ['index.html', 'clinic-card.html', 'privacy.html', '404.html']) {
    fs.writeFileSync(path.join(DIST, page), render(fs.readFileSync(path.join(SRC_DR, page), 'utf8')), 'utf8');
  }

  // Verify clinic-card.html Website URL host matches SITE_URL
  const builtCard = fs.readFileSync(path.join(DIST, 'clinic-card.html'), 'utf8');
  const cardWebMatch = builtCard.match(/<strong>Website:<\/strong>\s*([^\s<]+)/i);
  if (cardWebMatch) {
    try {
      const renderedHost = new URL(cardWebMatch[1]).host;
      if (renderedHost !== siteUrlObj.host) {
        console.error(
          `[build:doctor:${mode}] FAILED — rendered clinic-card.html host (${renderedHost}) != SITE_URL host (${siteUrlObj.host})`
        );
        process.exit(1);
      }
    } catch {
      console.error(`[build:doctor:${mode}] FAILED — invalid rendered clinic-card.html Website URL: ${cardWebMatch[1]}`);
      process.exit(1);
    }
  }

  if (demoMode) {
    fs.writeFileSync(path.join(DIST, 'robots.txt'), 'User-agent: *\nDisallow: /\n', 'utf8');
  } else {
    fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`, 'utf8');
    fs.writeFileSync(
      path.join(DIST, 'sitemap.xml'),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}/</loc><lastmod>${contentUpdatedOn}</lastmod></url>\n  <url><loc>${siteUrl}/clinic-card.html</loc><lastmod>${contentUpdatedOn}</lastmod></url>\n  <url><loc>${siteUrl}/privacy.html</loc><lastmod>${contentUpdatedOn}</lastmod></url>\n</urlset>\n`,
      'utf8'
    );
  }

  fs.writeFileSync(
    path.join(DIST, 'site.webmanifest'),
    JSON.stringify({
      name: clinic.name,
      short_name: clinic.name,
      start_url: '/',
      display: 'standalone',
      background_color: theme === 'dental_pine' ? '#FAF7F2' : '#FAF6F0',
      theme_color: themeColor,
      icons: [
        { src: 'assets/icons/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        { src: 'assets/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
      ],
    }, null, 2) + '\n',
    'utf8'
  );

  const isCloudflare = config.tracking?.provider === 'cloudflare';
  const analyticsScriptOrigin = isCloudflare
    ? 'https://static.cloudflareinsights.com'
    : config.tracking?.provider && config.tracking.provider !== 'none' && config.tracking.host
      ? (() => { try { return new URL(config.tracking.host).origin; } catch { return ''; } })()
      : '';
  const analyticsConnectOrigin = isCloudflare ? 'https://cloudflareinsights.com' : analyticsScriptOrigin;
  const csp = [
    "default-src 'self'",
    `script-src ${["'self'", analyticsScriptOrigin].filter(Boolean).join(' ')}`,
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data: https://maps.gstatic.com https://maps.googleapis.com",
    'frame-src https://maps.google.com https://www.google.com',
    `connect-src ${["'self'", analyticsConnectOrigin].filter(Boolean).join(' ')}`,
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
  const xRobots = demoMode ? '\n  X-Robots-Tag: noindex, nofollow' : '';
  fs.writeFileSync(
    path.join(DIST, '_headers'),
    `/*\n  Strict-Transport-Security: max-age=31536000; includeSubDomains\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()\n  Content-Security-Policy: ${csp}${xRobots}\n  Cache-Control: public, max-age=0, must-revalidate\n\n/css/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/js/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/assets/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/assets/images/*\n  Cache-Control: public, max-age=604800, must-revalidate\n`,
    'utf8'
  );

  // Item 2: Strict Hindi parity check (build FAILS if ANY data-i18n* key lacks a Hindi value!)
  const builtIndexHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  const missingI18n = [];
  for (const m of builtIndexHtml.matchAll(/data-i18n(?:-(?:html|placeholder))?="([^"]+)"/g)) {
    const key = m[1];
    if (!(key in en)) missingI18n.push(`en-IN:${key}`);
    if (!(key in hi)) missingI18n.push(`hi-IN:${key}`);
    if (String(en[key] ?? '').trim() && !String(hi[key] ?? '').trim()) {
      missingI18n.push(`hi-IN:${key}(empty)`);
    }
  }
  if (missingI18n.length) {
    console.error(`[build:doctor:${mode}] FAILED — missing/empty i18n key(s): ${[...new Set(missingI18n)].join(', ')}`);
    process.exit(1);
  }

  // Compliance v2.1 check + image policy
  const terms = loadComplianceTerms(path.join(ROOT, 'config', 'compliance-terms.json'));
  const { findings } = scanFilesForCompliance(
    ['dist/index.html', 'dist/clinic-card.html', 'dist/privacy.html', `presets/${presetId}.json`],
    terms,
    {
      baseDir: ROOT,
      regulator,
      mode,
      expectedDoctors: allDoctors,
      experienceVerified,
    }
  );
  const imgFile = path.join(ROOT, 'config', 'images.json');
  if (fs.existsSync(imgFile)) {
    findings.push(...scanImagesPolicy(fs.readFileSync(imgFile, 'utf8'), terms, { file: 'config/images.json', mode }));
  }
  const compErrors = findings.filter((f) => f.severity === 'error');
  if (compErrors.length) {
    console.error(`[build:doctor:${mode}] COMPLIANCE FAILED (${compErrors.length} error(s)):`);
    for (const f of compErrors) {
      console.error(`  - ${f.file}:${f.line} ${f.ruleId} "${f.match}" — ${f.status}`);
    }
    process.exit(1);
  }

  console.log(
    `[build:doctor:${mode}] OK — dist/ built (DEMO_MODE=${demoMode}, theme=${theme}, preset=${presetId}, updated=${contentUpdatedOn}, site=${siteUrlObj.host}, css=${cssFile}, main=${mainFile}, compliance=0 errors)`
  );
}
