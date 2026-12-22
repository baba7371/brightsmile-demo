/**
 * BrightSmile Dental Care — Main JavaScript
 * Features:
 *  - Live Open/Closed status badge (computed in clinic timezone)
 *  - 3-question "Find your treatment" helper (non-diagnostic)
 *  - Synced time-slot chips -> form + WhatsApp pre-filled messages
 *  - One-tap EN | हिंदी toggle (updates lang attr, no layout shift)
 *  - Accessible mobile menu focus trap + inert, FAQ, click-to-load map
 *  - Demo link modal interceptor, obfuscated emails, hardened form submit
 */

(function () {
  'use strict';

  const CONFIG = window.__SITE_CONFIG__ || {
    demoMode: true,
    brandName: 'BrightSmile Dental Care',
    waIsPlaceholder: true,
    phoneIsPlaceholder: true,
    whatsappNumber: '[YOUR NUMBER]',
    whatsappGreeting: 'Hi, I want to book a dental appointment',
    mapEmbedUrl: '',
    hours: { timezone: 'Asia/Kolkata', schedule: {} },
    timeSlots: [],
    form: { provider: 'netlify', action: '/', name: 'appointment' },
  };

  document.documentElement.classList.add('js-enabled');

  let currentLang = 'en-IN';
  let selectedSlotValue = '';

  /* ------------------------------------------------------------------------
     I18N Dictionary (Key UI Labels — EN / हिंदी)
     ------------------------------------------------------------------------ */
  const I18N = {
    'en-IN': {
      navHome: 'Home',
      navServices: 'Services',
      navHelper: 'Guide',
      navAbout: 'About',
      navFaq: 'FAQ',
      navContact: 'Contact',
      navBook: 'Book Visit',
      heroTitle: 'Healthy smiles, <em>cared for gently.</em>',
      heroSubtitle:
        'Calm, modern dentistry for every generation—explained clearly before any treatment begins. Request a slot in under a minute.',
      heroCtaWa: 'Book on WhatsApp',
      heroCtaCall: 'Call Now',
      callShort: 'Call',
      trust1: 'Sterilised tools',
      trust2: 'Digital X-ray',
      trust3: 'Family-friendly',
      servicesKicker: 'Treatments',
      servicesHeading: 'Complete dental care, thoughtfully paced.',
      servicesLead:
        'Clear, unhurried care for children, adults, and seniors—with consultation estimates shared upfront.',
      servicesNote:
        'Consultation fees and written estimates are shared upfront before any procedure begins. UPI, cards, bank transfer & cash accepted.',
      svc1Title: 'General Check-up and Cleaning',
      svc1Desc: 'Routine oral exams and scaling to help keep teeth and gums clean and healthy.',
      svc2Title: 'Teeth Whitening',
      svc2Desc: 'In-clinic brightening options designed to refresh your natural tooth shade.',
      svc3Title: 'Braces and Aligners',
      svc3Desc: 'Modern orthodontic options for teens and adults to guide teeth into alignment.',
      svc4Title: 'Root Canal Treatment',
      svc4Desc: 'Care focused on addressing tooth discomfort and preserving your natural tooth.',
      svc5Title: 'Dental Implants',
      svc5Desc: 'Planned replacement options for missing teeth and everyday chewing comfort.',
      svc6Title: 'Kids Dentistry',
      svc6Desc: 'Unhurried visits that help children build confident daily brushing habits.',
      askWa: 'Ask on WhatsApp',
      reqSlot: 'Request slot',
      helperKicker: 'Quick Enquiry Helper',
      helperHeading: 'Find your treatment in 3 taps.',
      helperLead:
        'Not sure which consultation to ask for? Answer three short questions to generate a ready-to-send WhatsApp message—no medical diagnosis, just faster scheduling.',
      helperDisclaimer:
        'This helper only organizes your enquiry message. It does not diagnose conditions or offer medical advice.',
      aboutKicker: 'Our Studio',
      aboutHeading: 'Clear, unhurried dental care built around your family.',
      standardsKicker: 'Clinical Housekeeping',
      standardsHeading: 'Our hygiene and care standards',
      reviewsKicker: 'Demo preview only',
      reviewsHeading: 'Sample Patient Notes',
      reviewsLead:
        'Illustrative layout preview only. On live Indian dentist sites, publishing testimonials may be restricted under NDC/DCI rules — link to Google Business Profile instead.',
      faqKicker: 'Questions',
      faqHeading: 'Before your first visit',
      contactKicker: 'Request a Callback',
      contactHeading: 'Book your preferred slot.',
      contactLead:
        'Leave your name and phone number—our team confirms availability during clinic hours.',
      labelPhone: 'Phone',
      labelEmail: 'Email',
      labelHours: 'Clinic Hours',
      msgWa: 'Message on WhatsApp',
      formName: 'Full Name',
      formPhone: 'Phone Number',
      formTime: 'Preferred Time',
      formDate: 'Preferred Date',
      formService: 'Service',
      formMessage: 'Message',
      formSubmit: 'Request Callback',
      slot_morning: 'Morning',
      slot_afternoon: 'Afternoon',
      slot_evening: 'Evening',
      locKicker: 'Visit Us',
      locHeading: 'Find ' + CONFIG.brandName,
      getDirections: 'Get Directions',
      loadMap: 'Load Interactive Map',
      openMaps: 'Open in Maps',
      statsNote: 'Illustrative sample figures for demo preview only.',
    },
    'hi-IN': {
      navHome: 'होम',
      navServices: 'सेवाएँ',
      navHelper: 'गाइड',
      navAbout: 'परिचय',
      navFaq: 'सवाल',
      navContact: 'संपर्क',
      navBook: 'बुक करें',
      heroTitle: 'स्वस्थ मुस्कान, <em>सौम्य देखभाल।</em>',
      heroSubtitle:
        'हर उम्र के लिए शांत, आधुनिक दंत चिकित्सा—इलाज से पहले हर विकल्प स्पष्ट रूप से समझाया जाता है।',
      heroCtaWa: 'व्हाट्सएप बुक',
      heroCtaCall: 'कॉल करें',
      callShort: 'कॉल',
      trust1: 'संक्रमण-मुक्त उपकरण',
      trust2: 'डिजिटल एक्स-रे',
      trust3: 'परिवार अनुकूल',
      servicesKicker: 'सेवाएँ',
      servicesHeading: 'संपूर्ण दंत देखभाल, आरामदायक अनुभव।',
      servicesLead: 'बच्चों, वयस्कों और बुज़ुर्गों के लिए स्पष्ट और भरोसेमंद परामर्श।',
      servicesNote:
        'किसी भी प्रक्रिया से पहले परामर्श शुल्क और अनुमान स्पष्ट बताए जाते हैं। UPI, कार्ड व नकद स्वीकार्य।',
      svc1Title: 'जाँच एवं सफाई',
      svc1Desc: 'दाँतों और मसूड़ों को स्वस्थ रखने के लिए नियमित जाँच व स्केलिंग।',
      svc2Title: 'दाँत सफ़ेद करना',
      svc2Desc: 'प्राकृतिक मुस्कान की चमक लौटाने हेतु क्लिनिक-आधारित देखभाल।',
      svc3Title: 'ब्रेसेस एवं अलाइनर्स',
      svc3Desc: 'किशोरों और वयस्कों के लिए दाँतों को सीध में लाने के विकल्प।',
      svc4Title: 'रूट कैनाल उपचार',
      svc4Desc: 'दाँत की तकलीफ कम करने और प्राकृतिक दाँत को बचाने पर केंद्रित।',
      svc5Title: 'डेंटल इम्प्लांट्स',
      svc5Desc: 'छूटे हुए दाँतों के लिए सुनियोजित प्रतिस्थापन विकल्प।',
      svc6Title: 'बच्चों की दंत देखभाल',
      svc6Desc: 'बच्चों में आत्मविश्वास से ब्रश करने की आदत के लिए सहज मुलाकात।',
      askWa: 'व्हाट्सएप पर पूछें',
      reqSlot: 'स्लॉट चुनें',
      helperKicker: 'त्वरित सहायता',
      helperHeading: '3 टैप में परामर्श चुनें।',
      helperLead:
        'समझ नहीं आ रहा कौन-सा परामर्श लें? 3 छोटे सवालों के जवाब दें और तैयार व्हाट्सएप संदेश भेजें—यह निदान नहीं करता।',
      helperDisclaimer:
        'यह गाइड केवल आपके संदेश को तैयार करता है। यह चिकित्सकीय सलाह या निदान नहीं है।',
      aboutKicker: 'हमारा क्लिनिक',
      aboutHeading: 'आपके परिवार के लिए शांत, स्पष्ट दंत देखभाल।',
      standardsKicker: 'स्वच्छता मानक',
      standardsHeading: 'हमारे स्वच्छता एवं देखभाल मानक',
      reviewsKicker: 'केवल डेमो पूर्वावलोकन',
      reviewsHeading: 'नमूना प्रतिक्रियाएँ (डेमो)',
      reviewsLead:
        'यह केवल लेआउट डेमो है। वास्तविक डेंटिस्ट वेबसाइट पर NDC/DCI नियमों के अनुसार Google प्रोफ़ाइल लिंक का उपयोग करें।',
      faqKicker: 'सामान्य प्रश्न',
      faqHeading: 'पहली मुलाकात से पहले',
      contactKicker: 'कॉल-बैक अनुरोध',
      contactHeading: 'अपना पसंदीदा समय चुनें।',
      contactLead: 'अपना नाम और फ़ोन नंबर छोड़ें—क्लिनिक समय में हमारी टीम संपर्क करेगी।',
      labelPhone: 'फ़ोन',
      labelEmail: 'ईमेल',
      labelHours: 'समय',
      msgWa: 'व्हाट्सएप पर संदेश भेजें',
      formName: 'पूरा नाम',
      formPhone: 'मोबाइल नंबर',
      formTime: 'पसंदीदा समय',
      formDate: 'पसंदीदा तारीख',
      formService: 'सेवा',
      formMessage: 'संदेश',
      formSubmit: 'कॉल-बैक अनुरोध भेजें',
      slot_morning: 'सुबह',
      slot_afternoon: 'दोपहर',
      slot_evening: 'शाम',
      locKicker: 'पता',
      locHeading: CONFIG.brandName + ' तक पहुँचें',
      getDirections: 'दिशा-निर्देश',
      loadMap: 'मानचित्र लोड करें',
      openMaps: 'Maps में खोलें',
      statsNote: 'डेमो पूर्वावलोकन हेतु केवल नमूना आँकड़े।',
    },
  };

  /* ------------------------------------------------------------------------
     1. Live Open/Closed Status Badge (timezone-aware)
     ------------------------------------------------------------------------ */
  function formatTime12h(hhmm) {
    const parts = String(hhmm).split(':');
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1] || '0', 10);
    const period = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return m === 0 ? h12 + ' ' + period : h12 + ':' + String(m).padStart(2, '0') + ' ' + period;
  }

  function updateLiveStatus() {
    const pills = document.querySelectorAll('[data-live-status]');
    if (!pills.length) return;

    const tz = (CONFIG.hours && CONFIG.hours.timezone) || 'Asia/Kolkata';
    const schedule = (CONFIG.hours && CONFIG.hours.schedule) || {};

    let weekdayIdx = 1;
    let minutesNow = 720;
    try {
      const now = new Date();
      const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      const parts = fmt.formatToParts(now);
      const wkMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const wk = (parts.find(function (p) { return p.type === 'weekday'; }) || {}).value;
      const hr = parseInt((parts.find(function (p) { return p.type === 'hour'; }) || {}).value, 10) % 24;
      const mn = parseInt((parts.find(function (p) { return p.type === 'minute'; }) || {}).value, 10);
      weekdayIdx = wkMap[wk] !== undefined ? wkMap[wk] : now.getDay();
      minutesNow = hr * 60 + mn;
    } catch (_) {
      const d = new Date();
      weekdayIdx = d.getDay();
      minutesNow = d.getHours() * 60 + d.getMinutes();
    }

    const toMins = function (str) {
      const sp = str.split(':');
      return parseInt(sp[0], 10) * 60 + parseInt(sp[1] || '0', 10);
    };

    const todaySlot = schedule[String(weekdayIdx)];
    let isOpen = false;
    let textEn = 'By appointment';
    let textHi = 'अपॉइंटमेंट पर';

    if (todaySlot && todaySlot.open && todaySlot.close) {
      const openM = toMins(todaySlot.open);
      const closeM = toMins(todaySlot.close);
      if (minutesNow >= openM && minutesNow < closeM) {
        isOpen = true;
        textEn = 'Open now · Closes ' + formatTime12h(todaySlot.close);
        textHi = 'अभी खुला · ' + formatTime12h(todaySlot.close) + ' तक';
      } else if (minutesNow < openM) {
        textEn = 'Closed · Opens today ' + formatTime12h(todaySlot.open);
        textHi = 'बंद · आज ' + formatTime12h(todaySlot.open) + ' को खुलेगा';
      }
    }

    if (!isOpen && textEn === 'By appointment') {
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      for (let i = 1; i <= 7; i += 1) {
        const nextIdx = (weekdayIdx + i) % 7;
        const nextSlot = schedule[String(nextIdx)];
        if (nextSlot && nextSlot.open) {
          const dayLabel = i === 1 ? 'tomorrow' : dayNames[nextIdx];
          textEn = 'Closed · Opens ' + dayLabel + ' ' + formatTime12h(nextSlot.open);
          textHi = 'बंद · ' + dayNames[nextIdx] + ' ' + formatTime12h(nextSlot.open) + ' को खुलेगा';
          break;
        }
      }
    }

    pills.forEach(function (pill) {
      pill.classList.toggle('is-open', isOpen);
      pill.classList.toggle('is-closed', !isOpen);
      const span = pill.querySelector('[data-live-status-text]');
      if (span) span.textContent = currentLang === 'hi-IN' ? textHi : textEn;
    });
  }

  /* ------------------------------------------------------------------------
     2. Synced Time-Slot Chips -> Form + WhatsApp Pre-filled Links
     ------------------------------------------------------------------------ */
  function buildWaUrl(baseMsg, extra) {
    const num = encodeURIComponent(CONFIG.whatsappNumber || '[YOUR NUMBER]');
    const parts = [baseMsg || CONFIG.whatsappGreeting];
    if (extra) parts.push(extra);
    if (selectedSlotValue) parts.push('Preferred slot: ' + selectedSlotValue + '.');
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(parts.join(' '));
  }

  function refreshWhatsAppLinks() {
    document.querySelectorAll('a[data-wa-base]').forEach(function (a) {
      const base = a.getAttribute('data-wa-base');
      a.setAttribute('href', buildWaUrl(base));
    });
    const note = document.getElementById('slot-wa-note');
    if (note) {
      if (selectedSlotValue) {
        note.hidden = false;
        note.textContent =
          currentLang === 'hi-IN'
            ? 'व्हाट्सएप संदेश में शामिल: ' + selectedSlotValue
            : 'Pre-filled into your WhatsApp links: ' + selectedSlotValue;
      } else {
        note.hidden = true;
      }
    }
  }

  function initTimeSlotSync() {
    document.querySelectorAll('input[name="preferred-time"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        selectedSlotValue = radio.checked ? radio.value : '';
        refreshWhatsAppLinks();
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. "Find Your Treatment" 3-Question Helper (Non-Diagnostic)
     ------------------------------------------------------------------------ */
  function initTreatmentHelper() {
    const stage = document.getElementById('helper-stage');
    const stepLabel = document.getElementById('helper-step-label');
    const slotBadge = document.getElementById('helper-slot-badge');
    if (!stage || !stepLabel) return;

    const answers = { reason: null, who: null, when: null };
    let step = 0;

    const steps = [
      {
        key: 'reason',
        qEn: 'What brings you in?',
        qHi: 'आप किस कारण से दिखाना चाहते हैं?',
        options: [
          { id: 'checkup', en: 'Routine check-up / cleaning', hi: 'नियमित जाँच / सफाई', service: 'General Check-up and Cleaning' },
          { id: 'discomfort', en: 'Tooth sensitivity / discomfort', hi: 'दाँत में संवेदनशीलता / तकलीफ', service: 'Root Canal Treatment' },
          { id: 'align', en: 'Spacing, braces or whitening', hi: 'दाँतों की सीध या सफ़ेदी', service: 'Braces and Aligners' },
          { id: 'missing', en: 'Missing tooth options', hi: 'छूटे हुए दाँत के विकल्प', service: 'Dental Implants' },
          { id: 'child', en: 'Child’s check-up', hi: 'बच्चे की दंत जाँच', service: 'Kids Dentistry' },
          { id: 'unsure', en: 'General consultation / not sure', hi: 'सामान्य परामर्श', service: 'General Consultation / Other' },
        ],
      },
      {
        key: 'who',
        qEn: 'Who is this visit for?',
        qHi: 'यह मुलाकात किसके लिए है?',
        options: [
          { id: 'self', en: 'Myself', hi: 'मेरे लिए' },
          { id: 'child', en: 'A child', hi: 'बच्चे के लिए' },
          { id: 'senior', en: 'A senior family member', hi: 'बुज़ुर्ग सदस्य के लिए' },
          { id: 'family', en: 'Multiple family members', hi: 'परिवार के कई सदस्य' },
        ],
      },
      {
        key: 'when',
        qEn: 'Which time works best?',
        qHi: 'कौन-सा समय सुविधाजनक रहेगा?',
        options: [
          { id: 'morning', en: 'Morning (10 AM – 1 PM)', hi: 'सुबह (10–1)', slotValue: 'Morning (10 AM - 1 PM)' },
          { id: 'afternoon', en: 'Afternoon (1 PM – 5 PM)', hi: 'दोपहर (1–5)', slotValue: 'Afternoon (1 PM - 5 PM)' },
          { id: 'evening', en: 'Evening (5 PM – 8 PM)', hi: 'शाम (5–8)', slotValue: 'Evening (5 PM - 8 PM)' },
          { id: 'any', en: 'Any available slot', hi: 'कोई भी उपलब्ध समय', slotValue: '' },
        ],
      },
    ];

    const render = function () {
      const hi = currentLang === 'hi-IN';
      stage.textContent = '';

      if (slotBadge) {
        slotBadge.textContent = selectedSlotValue
          ? (hi ? 'स्लॉट चुना गया' : 'Slot synced')
          : (hi ? 'गैर-निदानात्मक' : 'Non-diagnostic');
      }

      if (step < steps.length) {
        const s = steps[step];
        stepLabel.textContent = hi
          ? 'चरण ' + (step + 1) + ' / 3'
          : 'Step ' + (step + 1) + ' of 3';

        const q = document.createElement('p');
        q.className = 'helper-step__q';
        q.textContent = hi ? s.qHi : s.qEn;
        stage.appendChild(q);

        const list = document.createElement('div');
        list.className = 'helper-options';

        s.options.forEach(function (opt) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'helper-opt';

          const label = document.createElement('span');
          label.textContent = hi ? opt.hi : opt.en;
          btn.appendChild(label);

          const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          arrow.setAttribute('viewBox', '0 0 24 24');
          arrow.setAttribute('fill', 'none');
          arrow.setAttribute('stroke', 'currentColor');
          arrow.setAttribute('stroke-width', '2');
          arrow.setAttribute('aria-hidden', 'true');
          const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          p.setAttribute('d', 'M5 12h14M13 6l6 6-6 6');
          arrow.appendChild(p);
          btn.appendChild(arrow);

          btn.addEventListener('click', function () {
            answers[s.key] = opt;
            if (opt.slotValue !== undefined) {
              selectedSlotValue = opt.slotValue;
              document.querySelectorAll('input[name="preferred-time"]').forEach(function (r) {
                r.checked = Boolean(opt.slotValue) && r.value === opt.slotValue;
              });
              refreshWhatsAppLinks();
            }
            step += 1;
            render();
          });
          list.appendChild(btn);
        });

        stage.appendChild(list);

        if (step > 0) {
          const backBtn = document.createElement('button');
          backBtn.type = 'button';
          backBtn.className = 'helper-reset';
          backBtn.textContent = hi ? 'पिछला सवाल' : 'Back';
          backBtn.addEventListener('click', function () {
            step -= 1;
            render();
          });
          stage.appendChild(backBtn);
        }
        return;
      }

      // Result View — strictly enquiry formatting, NO diagnosis
      stepLabel.textContent = hi ? 'आपका संदेश तैयार है' : 'Ready to send';
      const suggestedService =
        answers.who && answers.who.id === 'child'
          ? 'Kids Dentistry'
          : (answers.reason && answers.reason.service) || 'General Consultation / Other';
      const reasonLabel = (answers.reason && (hi ? answers.reason.hi : answers.reason.en)) || '';
      const whoLabel = (answers.who && (hi ? answers.who.hi : answers.who.en)) || '';
      const whenLabel = (answers.when && (hi ? answers.when.hi : answers.when.en)) || '';

      const tag = document.createElement('span');
      tag.className = 'helper-result__tag';
      tag.textContent = hi ? 'सुझाया गया परामर्श' : 'Suggested consultation to request';

      const title = document.createElement('h3');
      title.className = 'helper-result__title';
      title.textContent = suggestedService;

      const summary = document.createElement('p');
      summary.className = 'helper-result__summary';
      summary.textContent =
        reasonLabel + ' · ' + whoLabel + ' · ' + whenLabel;

      const msgText =
        'Hi, I would like to ask about ' +
        suggestedService +
        ' (' +
        ((answers.who && answers.who.en) || 'consultation') +
        ').';

      const actions = document.createElement('div');
      actions.className = 'helper-result__actions';

      const waBtn = document.createElement('a');
      waBtn.className = 'btn btn--whatsapp';
      waBtn.href = buildWaUrl(msgText);
      waBtn.target = '_blank';
      waBtn.rel = 'noopener noreferrer';
      waBtn.setAttribute('data-contact-kind', 'whatsapp');
      waBtn.setAttribute('data-wa-base', msgText);
      waBtn.textContent = hi ? 'व्हाट्सएप पर भेजें' : 'Send on WhatsApp';

      const formBtn = document.createElement('a');
      formBtn.className = 'btn btn--outline';
      formBtn.href = '#contact';
      formBtn.textContent = hi ? 'फ़ॉर्म भरें' : 'Pre-fill callback form';
      formBtn.addEventListener('click', function () {
        const svc = document.getElementById('service');
        const msg = document.getElementById('message');
        if (svc) svc.value = suggestedService;
        if (msg && !msg.value.trim()) {
          msg.value = 'Enquiry for: ' + suggestedService + ' (' + ((answers.who && answers.who.en) || '') + ')';
        }
        const nameInput = document.getElementById('name');
        if (nameInput) window.setTimeout(function () { nameInput.focus({ preventScroll: true }); }, 400);
      });

      actions.appendChild(waBtn);
      actions.appendChild(formBtn);

      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'helper-reset';
      reset.textContent = hi ? 'फिर से शुरू करें' : 'Start over';
      reset.addEventListener('click', function () {
        step = 0;
        render();
      });

      stage.appendChild(tag);
      stage.appendChild(title);
      stage.appendChild(summary);
      stage.appendChild(actions);
      stage.appendChild(reset);
    };

    window.__rerenderHelper__ = render;
    render();
  }

  /* ------------------------------------------------------------------------
     4. One-Tap EN | हिंदी Language Toggle (no layout shift)
     ------------------------------------------------------------------------ */
  function applyLanguage(lang) {
    currentLang = lang === 'hi-IN' ? 'hi-IN' : 'en-IN';
    document.documentElement.setAttribute('lang', currentLang);
    const dict = I18N[currentLang];

    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lang-btn') === currentLang));
    });

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const key = el.getAttribute('data-i18n');
      if (dict && dict[key]) el.textContent = dict[key];
    });

    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      const key = el.getAttribute('data-i18n-html');
      if (dict && dict[key]) el.innerHTML = dict[key];
    });

    updateLiveStatus();
    refreshWhatsAppLinks();
    if (typeof window.__rerenderHelper__ === 'function') window.__rerenderHelper__();
  }

  function initLangToggle() {
    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyLanguage(btn.getAttribute('data-lang-btn'));
      });
    });
  }

  /* ------------------------------------------------------------------------
     5. Accessible Demo Notice Dialog (placeholder WA / Call links)
     ------------------------------------------------------------------------ */
  function initDemoLinkInterceptor() {
    const dialog = document.getElementById('demo-dialog');
    const titleEl = document.getElementById('demo-dialog-title');
    const bodyEl = document.getElementById('demo-dialog-body');
    const closeBtn = document.getElementById('demo-dialog-close');
    const formLink = document.getElementById('demo-dialog-form-link');
    let lastTrigger = null;
    if (!dialog) return;

    const closeDialog = function () {
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      else dialog.removeAttribute('open');
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    };

    if (closeBtn) closeBtn.addEventListener('click', closeDialog);
    if (formLink) {
      formLink.addEventListener('click', function () {
        if (typeof dialog.close === 'function' && dialog.open) dialog.close();
        else dialog.removeAttribute('open');
      });
    }
    dialog.addEventListener('cancel', function () {
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    });

    document.addEventListener('click', function (event) {
      const link = event.target.closest('a[data-contact-kind]');
      if (!link) return;
      const kind = link.getAttribute('data-contact-kind');
      const isWaBlocked = kind === 'whatsapp' && CONFIG.waIsPlaceholder;
      const isPhoneBlocked = kind === 'phone' && CONFIG.phoneIsPlaceholder;
      if (!isWaBlocked && !isPhoneBlocked) return;

      event.preventDefault();
      lastTrigger = link;
      if (titleEl) {
        titleEl.textContent = kind === 'whatsapp' ? 'Demo WhatsApp Button' : 'Demo Call Button';
      }
      if (bodyEl) {
        const slotNote = selectedSlotValue ? ' (Pre-filled slot: ' + selectedSlotValue + '.)' : '';
        bodyEl.textContent =
          kind === 'whatsapp'
            ? 'This sample demo uses a placeholder WhatsApp number ([YOUR NUMBER]). On a live clinic website, this opens WhatsApp with your pre-filled message' + slotNote
            : 'This sample demo uses a placeholder phone number ([YOUR NUMBER]). On a live clinic website, this dials the clinic directly.';
      }
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    });
  }

  /* ------------------------------------------------------------------------
     6. Obfuscated Email Hydration
     ------------------------------------------------------------------------ */
  function initObfuscatedEmails() {
    document.querySelectorAll('a[data-obf-user][data-obf-domain]').forEach(function (a) {
      const user = a.getAttribute('data-obf-user');
      const domain = a.getAttribute('data-obf-domain');
      if (!user || !domain) return;
      const addr = user + '@' + domain;
      a.setAttribute('href', 'mailto:' + addr);
      a.textContent = addr;
    });
  }

  /* ------------------------------------------------------------------------
     7. Sticky Header Shadow + Mobile Menu Focus Trap & inert
     ------------------------------------------------------------------------ */
  function initHeaderAndNav() {
    const header = document.getElementById('site-header');
    const toggle = document.getElementById('nav-toggle');
    const nav = document.getElementById('site-nav');
    const main = document.getElementById('main-content');
    const footer = document.querySelector('.site-footer');

    if (header) {
      const onScroll = function () {
        header.classList.toggle('is-scrolled', window.scrollY > 12);
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    if (!toggle || !nav) return;

    const getFocusable = function () {
      return [toggle].concat(Array.from(nav.querySelectorAll('a[href], button:not([disabled])')));
    };

    const setBackgroundInert = function (shouldInert) {
      [main, footer].forEach(function (el) {
        if (!el) return;
        if (shouldInert) {
          el.setAttribute('inert', '');
          el.setAttribute('aria-hidden', 'true');
        } else {
          el.removeAttribute('inert');
          el.removeAttribute('aria-hidden');
        }
      });
    };

    const setMenuOpen = function (isOpen, restoreFocus) {
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
      nav.classList.toggle('is-open', isOpen);
      setBackgroundInert(isOpen);
      if (!isOpen && restoreFocus) toggle.focus();
    };

    toggle.addEventListener('click', function () {
      setMenuOpen(toggle.getAttribute('aria-expanded') !== 'true', false);
    });

    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        if (window.innerWidth < 1024) setMenuOpen(false, false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (!nav.classList.contains('is-open')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false, true);
        return;
      }
      if (event.key === 'Tab') {
        const focusable = getFocusable();
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    document.addEventListener('click', function (event) {
      if (nav.classList.contains('is-open') && !nav.contains(event.target) && !toggle.contains(event.target)) {
        setMenuOpen(false, false);
      }
    });

    window.addEventListener(
      'resize',
      function () {
        if (window.innerWidth >= 1024 && nav.classList.contains('is-open')) setMenuOpen(false, false);
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------------
     8. Active Nav + Scroll Reveal (transform + opacity only)
     ------------------------------------------------------------------------ */
  function initActiveNav() {
    const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
    if (!navLinks.length || !('IntersectionObserver' in window)) return;
    const sectionMap = new Map();
    navLinks.forEach(function (link) {
      const s = document.getElementById(link.getAttribute('href').slice(1));
      if (s) sectionMap.set(s, link);
    });
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            navLinks.forEach(function (l) { l.classList.remove('is-active'); });
            const active = sectionMap.get(entry.target);
            if (active) active.classList.add('is-active');
          }
        });
      },
      { rootMargin: '-38% 0px -52% 0px', threshold: 0 }
    );
    sectionMap.forEach(function (_, section) { observer.observe(section); });
  }

  function initScrollReveal() {
    const elements = document.querySelectorAll('.reveal');
    if (!elements.length) return;
    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) {
      elements.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    const revealAbove = function () {
      const viewBottom = window.innerHeight + 120;
      elements.forEach(function (el) {
        if (!el.classList.contains('is-visible') && el.getBoundingClientRect().top < viewBottom) {
          el.classList.add('is-visible');
        }
      });
    };
    const observer = new IntersectionObserver(
      function (entries, obs) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px 100px 0px', threshold: 0.04 }
    );
    elements.forEach(function (el) { observer.observe(el); });
    revealAbove();
    window.addEventListener('hashchange', function () { window.setTimeout(revealAbove, 120); });
    window.addEventListener('scroll', revealAbove, { passive: true });
  }

  /* ------------------------------------------------------------------------
     9. Service Preselect, FAQ Accordion & Click-to-Load Map Facade
     ------------------------------------------------------------------------ */
  function initServicePreselect() {
    const serviceSelect = document.getElementById('service');
    const nameInput = document.getElementById('name');
    if (!serviceSelect) return;
    document.querySelectorAll('a[data-select-service]').forEach(function (link) {
      link.addEventListener('click', function () {
        const value = link.getAttribute('data-select-service');
        if (value) serviceSelect.value = value;
        if (nameInput) window.setTimeout(function () { nameInput.focus({ preventScroll: true }); }, 400);
      });
    });
  }

  function initAccordion() {
    const triggers = Array.from(document.querySelectorAll('.faq-trigger'));
    if (!triggers.length) return;
    triggers.forEach(function (trigger, index) {
      trigger.addEventListener('click', function () {
        const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
        const panel = document.getElementById(trigger.getAttribute('aria-controls'));
        triggers.forEach(function (other) {
          if (other !== trigger) {
            other.setAttribute('aria-expanded', 'false');
            const otherPanel = document.getElementById(other.getAttribute('aria-controls'));
            if (otherPanel) {
              otherPanel.setAttribute('aria-hidden', 'true');
              otherPanel.hidden = true;
            }
          }
        });
        trigger.setAttribute('aria-expanded', String(!isExpanded));
        if (panel) {
          panel.hidden = isExpanded;
          panel.setAttribute('aria-hidden', String(isExpanded));
        }
      });
      trigger.addEventListener('keydown', function (event) {
        let next = null;
        if (event.key === 'ArrowDown') next = (index + 1) % triggers.length;
        else if (event.key === 'ArrowUp') next = (index - 1 + triggers.length) % triggers.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = triggers.length - 1;
        if (next !== null) {
          event.preventDefault();
          triggers[next].focus();
        }
      });
    });
  }

  function initMapFacade() {
    const container = document.getElementById('map-container');
    const loadBtn = document.getElementById('load-map-btn');
    if (!container || !loadBtn) return;
    loadBtn.addEventListener('click', function () {
      const src = container.getAttribute('data-map-src') || CONFIG.mapEmbedUrl;
      const title = container.getAttribute('data-map-title') || 'Clinic location map';
      if (!src) return;
      const iframe = document.createElement('iframe');
      iframe.src = src;
      iframe.title = title;
      iframe.width = '600';
      iframe.height = '400';
      iframe.loading = 'eager';
      iframe.referrerPolicy = 'no-referrer-when-downgrade';
      iframe.allowFullscreen = true;
      container.textContent = '';
      container.appendChild(iframe);
    });
  }

  /* ------------------------------------------------------------------------
     10. Hardened Form Validation & Submit
     ------------------------------------------------------------------------ */
  function initContactForm() {
    const form = document.getElementById('appointment-form');
    if (!form) return;
    const statusEl = document.getElementById('form-status');
    const submitBtn = document.getElementById('form-submit');
    const dateInput = document.getElementById('preferred-date');
    const dateHint = document.getElementById('preferred-date-hint');
    let isSubmitting = false;

    const fmtIso = function (d) {
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    };

    if (dateInput) {
      const today = new Date();
      const maxD = new Date(today.getTime());
      maxD.setDate(maxD.getDate() + 90);
      dateInput.min = fmtIso(today);
      dateInput.max = fmtIso(maxD);
      dateInput.addEventListener('change', function () {
        if (!dateHint) return;
        if (!dateInput.value) { dateHint.textContent = ''; return; }
        const picked = new Date(dateInput.value + 'T00:00:00');
        dateHint.textContent = picked.getDay() === 0
          ? 'Sunday visits are by prior appointment — we will confirm availability.'
          : '';
      });
    }

    const validators = {
      name: function (v) {
        const t = v.trim();
        if (!t) return 'Please enter your full name.';
        if (t.length < 2) return 'Please enter at least 2 characters.';
        if (t.length > 80) return 'Name must be 80 characters or fewer.';
        return '';
      },
      phone: function (v) {
        const cleaned = v.trim().replace(/[\s()-]/g, '');
        if (!cleaned) return 'Please enter your phone or WhatsApp number.';
        const digits = cleaned.replace(/\D/g, '');
        if (/^(\d)\1+$/.test(digits)) return 'Please enter a valid mobile number (not repeated digits).';
        if (!/^(?:\+91|91|0)?[6-9]\d{9}$/.test(cleaned)) return 'Please enter a valid 10-digit Indian mobile number.';
        return '';
      },
      'preferred-date': function (v) {
        if (!v) return '';
        if (dateInput && dateInput.min && v < dateInput.min) return 'Please choose today or a future date.';
        if (dateInput && dateInput.max && v > dateInput.max) return 'Please choose a date within the next 90 days.';
        return '';
      },
      consent: function () {
        const box = document.getElementById('consent');
        return box && box.checked ? '' : 'Please tick the box to consent to us contacting you about this enquiry.';
      },
    };

    const setErr = function (id, msg) {
      const inp = document.getElementById(id);
      const err = document.getElementById(id + '-error');
      if (!inp || !err) return;
      if (msg) { inp.setAttribute('aria-invalid', 'true'); err.textContent = msg; }
      else { inp.removeAttribute('aria-invalid'); err.textContent = ''; }
    };

    const showStatus = function (type, heading, message) {
      if (!statusEl) return;
      statusEl.hidden = false;
      statusEl.className = 'form-status form-status--' + type;
      statusEl.textContent = '';
      const s = document.createElement('strong');
      s.textContent = heading;
      const b = document.createElement('span');
      b.textContent = message;
      statusEl.appendChild(s);
      statusEl.appendChild(b);
      statusEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      statusEl.focus({ preventScroll: true });
    };

    Object.keys(validators).forEach(function (id) {
      const inp = document.getElementById(id);
      if (!inp) return;
      inp.addEventListener(inp.type === 'checkbox' ? 'change' : 'blur', function () {
        setErr(id, validators[id](inp.value));
      });
      if (inp.type !== 'checkbox') {
        inp.addEventListener('input', function () {
          if (inp.getAttribute('aria-invalid') === 'true') setErr(id, validators[id](inp.value));
        });
      }
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (isSubmitting) return;
      const hp = form.querySelector('[name="bot-field"]');
      if (hp && hp.value.trim() !== '') {
        form.reset();
        showStatus('success', 'Thank you! Request received.', 'We have noted your enquiry.');
        return;
      }
      if (statusEl) statusEl.hidden = true;
      let firstInvalid = null;
      let valid = true;
      Object.keys(validators).forEach(function (id) {
        const inp = document.getElementById(id);
        if (!inp) return;
        const msg = validators[id](inp.value);
        setErr(id, msg);
        if (msg) { valid = false; if (!firstInvalid) firstInvalid = inp; }
      });
      if (!valid) {
        if (firstInvalid) firstInvalid.focus();
        showStatus('error', 'Please check the highlighted fields', 'Please review the errors above and try again.');
        return;
      }
      isSubmitting = true;
      const orig = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending request…'; }
      const actionUrl = (CONFIG.form && CONFIG.form.action) || form.getAttribute('action') || '/';
      fetch(actionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
      })
        .then(function (r) {
          if (!r.ok) throw new Error('Submission failed');
          form.reset();
          selectedSlotValue = '';
          refreshWhatsAppLinks();
          if (dateHint) dateHint.textContent = '';
          Object.keys(validators).forEach(function (id) { setErr(id, ''); });
          showStatus('success', 'Thank you! Request received.', 'Our clinic team will contact you during clinic hours to confirm availability.');
        })
        .catch(function () {
          showStatus('error', 'Could not send online right now', 'Please try again shortly or reach the clinic directly using Call or WhatsApp above.');
        })
        .finally(function () {
          isSubmitting = false;
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = orig; }
        });
    });
  }

  function setCurrentYear() {
    const el = document.getElementById('current-year');
    if (el) el.textContent = String(new Date().getFullYear());
  }

  updateLiveStatus();
  window.setInterval(updateLiveStatus, 60000);
  initTimeSlotSync();
  initTreatmentHelper();
  initLangToggle();
  initDemoLinkInterceptor();
  initObfuscatedEmails();
  initHeaderAndNav();
  initActiveNav();
  initScrollReveal();
  initServicePreselect();
  initAccordion();
  initMapFacade();
  initContactForm();
  setCurrentYear();
})();
