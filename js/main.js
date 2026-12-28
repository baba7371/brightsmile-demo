/**
 * BrightSmile Dental Care — Main JavaScript
 * Uses window.__SITE_CONFIG__ and window.__I18N__ (injected into hashed config.<hash>.js)
 * Features: live hours badge, 3-step helper, synced slot chips, EN/HI persistence,
 * demo interceptor modal, UTM/consent-time capture, tracking hooks, hardened form submit.
 */

(function () {
  'use strict';

  const CONFIG = window.__SITE_CONFIG__ || {
    demoMode: true,
    brandName: 'BrightSmile Dental Care',
    brandShort: 'BrightSmile',
    waIsPlaceholder: true,
    phoneIsPlaceholder: true,
    whatsappNumber: '[YOUR NUMBER]',
    whatsappGreeting: 'Hi, I want to book a dental appointment',
    whatsappGreetingHi: 'नमस्ते, मैं डेंटल अपॉइंटमेंट बुक करना चाहता/चाहती हूँ',
    mapEmbedUrl: '',
    hours: { timezone: 'Asia/Kolkata', schedule: {} },
    timeSlots: [],
    form: { provider: 'netlify', action: '/', name: 'appointment' },
  };

  const I18N = window.__I18N__ || { 'en-IN': {}, 'hi-IN': {} };
  const t = function (key, fallback) {
    const dict = I18N[currentLang] || I18N['en-IN'] || {};
    return dict[key] !== undefined ? dict[key] : fallback || '';
  };
  const track = function (name, props) {
    if (typeof window.__trackEvent__ === 'function') window.__trackEvent__(name, props);
  };

  document.documentElement.classList.add('js-enabled');

  let currentLang = 'en-IN';
  let selectedSlotValue = '';

  /* ------------------------------------------------------------------------
     Detect initial language (try/catch localStorage, default to Hindi if navigator.language starts with "hi")
     ------------------------------------------------------------------------ */
  function getInitialLang() {
    try {
      const saved = window.localStorage.getItem('bs_lang');
      if (saved === 'hi-IN' || saved === 'en-IN') return saved;
    } catch (_) {
      // Private browsing / blocked storage fallback
    }
    const navLang = (navigator.language || '').toLowerCase();
    return navLang.startsWith('hi') ? 'hi-IN' : 'en-IN';
  }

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

  function formatTimeHindi(hhmm) {
    const parts = String(hhmm).split(':');
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1] || '0', 10);
    const period = h < 12 ? 'सुबह' : h < 17 ? 'दोपहर' : h < 20 ? 'शाम' : 'रात';
    const h12 = h % 12 || 12;
    return period + ' ' + h12 + (m === 0 ? '' : ':' + String(m).padStart(2, '0')) + ' बजे';
  }

  function updateLiveStatus() {
    const pills = document.querySelectorAll('[data-live-status]');
    if (!pills.length) return;
    const tz = (CONFIG.hours && CONFIG.hours.timezone) || 'Asia/Kolkata';
    const schedule = (CONFIG.hours && CONFIG.hours.schedule) || {};
    const hi = currentLang === 'hi-IN';

    let weekdayIdx;
    let minutesNow;
    try {
      const now = new Date();
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(now);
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
    const fmt = function (hhmm) {
      return hi ? formatTimeHindi(hhmm) : formatTime12h(hhmm);
    };

    const todaySlot = schedule[String(weekdayIdx)];
    let isOpen = false;
    let label = t('statusByAppt', 'By appointment');

    if (todaySlot && todaySlot.open && todaySlot.close) {
      const openM = toMins(todaySlot.open);
      const closeM = toMins(todaySlot.close);
      if (minutesNow >= openM && minutesNow < closeM) {
        isOpen = true;
        label = t('statusOpen').replace('{T}', fmt(todaySlot.close));
      } else if (minutesNow < openM) {
        label = t('statusClosedToday').replace('{T}', fmt(todaySlot.open));
      }
    }

    if (!isOpen && label === t('statusByAppt', 'By appointment')) {
      const dayEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const dayHi = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
      for (let i = 1; i <= 7; i += 1) {
        const nextIdx = (weekdayIdx + i) % 7;
        const nextSlot = schedule[String(nextIdx)];
        if (nextSlot && nextSlot.open) {
          const dayWord = i === 1 ? (hi ? 'कल' : 'tomorrow') : hi ? dayHi[nextIdx] : dayEn[nextIdx];
          label = t('statusClosedNext').replace('{D}', dayWord).replace('{T}', fmt(nextSlot.open));
          break;
        }
      }
    }

    pills.forEach(function (pill) {
      pill.classList.toggle('is-open', isOpen);
      pill.classList.toggle('is-closed', !isOpen);
      const span = pill.querySelector('[data-live-status-text]');
      if (span) span.textContent = label;
    });
  }

  /* ------------------------------------------------------------------------
     2. WhatsApp Builder (language-matched + "(Demo site)" prefix in DEMO_MODE)
     ------------------------------------------------------------------------ */
  function buildWaUrl(baseMsg, extra) {
    const hi = currentLang === 'hi-IN';
    const num = encodeURIComponent(CONFIG.whatsappNumber || '[YOUR NUMBER]');
    const prefix = CONFIG.demoMode ? (hi ? '(डेमो साइट) ' : '(Demo site) ') : '';
    const defaultMsg = hi ? CONFIG.whatsappGreetingHi || CONFIG.whatsappGreeting : CONFIG.whatsappGreeting;
    const parts = [prefix + (baseMsg || defaultMsg)];
    if (extra) parts.push(extra);
    if (selectedSlotValue) {
      parts.push((hi ? 'पसंदीदा समय: ' : 'Preferred slot: ') + selectedSlotValue + '.');
    }
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(parts.join(' '));
  }

  function refreshWhatsAppLinks() {
    document.querySelectorAll('a[data-wa-base]').forEach(function (a) {
      const base = currentLang === 'hi-IN' ? '' : a.getAttribute('data-wa-base');
      a.setAttribute('href', buildWaUrl(base));
    });
    const note = document.getElementById('slot-wa-note');
    if (note) {
      if (selectedSlotValue) {
        note.hidden = false;
        note.textContent = t('slotSyncedPrefix') + ' ' + selectedSlotValue;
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
        qKey: 'helperQ1',
        options: [
          { id: 'checkup', en: 'Routine check-up / cleaning', hi: 'नियमित जाँच / सफाई', service: 'General Check-up and Cleaning' },
          { id: 'discomfort', en: 'Tooth sensitivity / discomfort', hi: 'दाँत में संवेदनशीलता / तकलीफ़', service: 'Root Canal Treatment' },
          { id: 'align', en: 'Spacing, braces or whitening', hi: 'दाँतों की सीध या सफ़ेदी', service: 'Braces and Aligners' },
          { id: 'missing', en: 'Missing tooth options', hi: 'छूटे हुए दाँत के विकल्प', service: 'Dental Implants' },
          { id: 'child', en: 'Child’s check-up', hi: 'बच्चे की दंत जाँच', service: 'Kids Dentistry' },
          { id: 'unsure', en: 'General consultation / not sure', hi: 'सामान्य परामर्श', service: 'General Consultation / Other' },
        ],
      },
      {
        key: 'who',
        qKey: 'helperQ2',
        options: [
          { id: 'self', en: 'Myself', hi: 'मेरे लिए' },
          { id: 'child', en: 'A child', hi: 'बच्चे के लिए' },
          { id: 'senior', en: 'A senior family member', hi: 'बुज़ुर्ग सदस्य के लिए' },
          { id: 'family', en: 'Multiple family members', hi: 'परिवार के कई सदस्य' },
        ],
      },
      {
        key: 'when',
        qKey: 'helperQ3',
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
        slotBadge.textContent = selectedSlotValue ? t('helperSlotSynced') : t('helperNonDiag');
      }

      if (step < steps.length) {
        const s = steps[step];
        stepLabel.textContent = t('helperStepLabel').replace('{N}', String(step + 1));

        const q = document.createElement('p');
        q.className = 'helper-step__q';
        q.textContent = t(s.qKey);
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
            if (step === steps.length) track('helper_complete', { location: 'helper' });
            render();
          });
          list.appendChild(btn);
        });
        stage.appendChild(list);

        if (step > 0) {
          const backBtn = document.createElement('button');
          backBtn.type = 'button';
          backBtn.className = 'helper-reset';
          backBtn.textContent = t('helperBack');
          backBtn.addEventListener('click', function () {
            step -= 1;
            render();
          });
          stage.appendChild(backBtn);
        }
        return;
      }

      stepLabel.textContent = t('helperReady');
      const suggestedService =
        answers.who && answers.who.id === 'child'
          ? 'Kids Dentistry'
          : (answers.reason && answers.reason.service) || 'General Consultation / Other';
      const whoText = (answers.who && (hi ? answers.who.hi : answers.who.en)) || '';
      const reasonText = (answers.reason && (hi ? answers.reason.hi : answers.reason.en)) || '';
      const whenText = (answers.when && (hi ? answers.when.hi : answers.when.en)) || '';

      const tag = document.createElement('span');
      tag.className = 'helper-result__tag';
      tag.textContent = t('helperSuggestedTag');

      const title = document.createElement('h3');
      title.className = 'helper-result__title';
      title.textContent = suggestedService;

      const summary = document.createElement('p');
      summary.className = 'helper-result__summary';
      summary.textContent = reasonText + ' · ' + whoText + ' · ' + whenText;

      const msgText = hi
        ? 'नमस्ते, मुझे ' + suggestedService + ' (' + whoText + ') के बारे में जानकारी चाहिए।'
        : 'Hi, I would like to ask about ' + suggestedService + ' (' + whoText + ').';

      const actions = document.createElement('div');
      actions.className = 'helper-result__actions';

      const waBtn = document.createElement('a');
      waBtn.className = 'btn btn--whatsapp';
      waBtn.href = buildWaUrl(msgText);
      waBtn.target = '_blank';
      waBtn.rel = 'noopener noreferrer';
      waBtn.setAttribute('data-contact-kind', 'whatsapp');
      waBtn.setAttribute('data-track-loc', 'helper_result');
      waBtn.textContent = t('helperSendWa');

      const formBtn = document.createElement('a');
      formBtn.className = 'btn btn--outline';
      formBtn.href = '#contact';
      formBtn.textContent = t('helperFillForm');
      formBtn.addEventListener('click', function () {
        const svc = document.getElementById('service');
        const msg = document.getElementById('message');
        if (svc) svc.value = suggestedService;
        if (msg && !msg.value.trim()) msg.value = 'Enquiry: ' + suggestedService;
        const nameInput = document.getElementById('name');
        if (nameInput) window.setTimeout(function () { nameInput.focus({ preventScroll: true }); }, 400);
      });

      actions.appendChild(waBtn);
      actions.appendChild(formBtn);

      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'helper-reset';
      reset.textContent = t('helperStartOver');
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
     4. One-Tap EN | हिंदी Toggle (try/catch localStorage persistence — F2)
     ------------------------------------------------------------------------ */
  function applyLanguage(lang, userInitiated) {
    currentLang = lang === 'hi-IN' ? 'hi-IN' : 'en-IN';
    document.documentElement.setAttribute('lang', currentLang);
    const fLang = document.getElementById('f-language');
    if (fLang) fLang.value = currentLang;

    if (userInitiated) {
      try {
        window.localStorage.setItem('bs_lang', currentLang);
      } catch (_) {
        // Ignore storage errors
      }
      track('language_toggle', { location: currentLang });
    }

    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lang-btn') === currentLang));
    });

    const dict = I18N[currentLang] || {};
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const key = el.getAttribute('data-i18n');
      if (dict[key] !== undefined) el.textContent = dict[key];
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      const key = el.getAttribute('data-i18n-html');
      if (dict[key] !== undefined) el.innerHTML = dict[key];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      const key = el.getAttribute('data-i18n-placeholder');
      if (dict[key] !== undefined) el.setAttribute('placeholder', dict[key]);
    });

    updateLiveStatus();
    refreshWhatsAppLinks();
    if (typeof window.__rerenderHelper__ === 'function') window.__rerenderHelper__();
  }

  function initLangToggle() {
    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyLanguage(btn.getAttribute('data-lang-btn'), true);
      });
    });
  }

  /* ------------------------------------------------------------------------
     5. Tracking Click Listeners + Demo Link Interceptor Dialog
     ------------------------------------------------------------------------ */
  function initLinkHandlers() {
    const dialog = document.getElementById('demo-dialog');
    const titleEl = document.getElementById('demo-dialog-title');
    const bodyEl = document.getElementById('demo-dialog-body');
    const closeBtn = document.getElementById('demo-dialog-close');
    const formLink = document.getElementById('demo-dialog-form-link');
    let lastTrigger = null;

    const closeDialog = function () {
      if (!dialog) return;
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      else dialog.removeAttribute('open');
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    };

    if (closeBtn) closeBtn.addEventListener('click', closeDialog);
    if (formLink) {
      formLink.addEventListener('click', function () {
        if (dialog && typeof dialog.close === 'function' && dialog.open) dialog.close();
      });
    }
    if (dialog) {
      dialog.addEventListener('cancel', function () {
        if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
      });
    }

    document.addEventListener('click', function (event) {
      const dirLink = event.target.closest('a[data-track-dir]');
      if (dirLink) {
        track('click_directions', { location: dirLink.getAttribute('data-track-dir') || 'location' });
      }

      const link = event.target.closest('a[data-contact-kind]');
      if (!link) return;
      const kind = link.getAttribute('data-contact-kind');
      const loc = link.getAttribute('data-track-loc') || 'page';

      if (kind === 'whatsapp') track('click_whatsapp', { location: loc });
      if (kind === 'phone') track('click_call', { location: loc });

      const blocked =
        (kind === 'whatsapp' && CONFIG.waIsPlaceholder) ||
        (kind === 'phone' && CONFIG.phoneIsPlaceholder);
      if (!blocked || !dialog) return;

      event.preventDefault();
      lastTrigger = link;
      if (titleEl) titleEl.textContent = kind === 'whatsapp' ? t('dialogWaTitle') : t('dialogPhoneTitle');
      if (bodyEl) bodyEl.textContent = kind === 'whatsapp' ? t('dialogWaBody') : t('dialogPhoneBody');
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
     7. Hidden Attribution & Timestamp Fields (C6)
     ------------------------------------------------------------------------ */
  function initHiddenFormFields() {
    const params = new URLSearchParams(window.location.search);
    const setVal = function (id, v) {
      const el = document.getElementById(id);
      if (el) el.value = v || '';
    };
    setVal('f-utm-source', params.get('utm_source'));
    setVal('f-utm-medium', params.get('utm_medium'));
    setVal('f-utm-campaign', params.get('utm_campaign'));
    setVal('f-utm-content', params.get('utm_content'));
    setVal('f-referrer', document.referrer || '');
    setVal('f-landing-path', window.location.pathname || '/');
    setVal('f-language', currentLang);
    setVal('f-loaded-at', String(Date.now()));
  }

  /* ------------------------------------------------------------------------
     8. Sticky Header Shadow + Mobile Menu Focus Trap & inert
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
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024 && nav.classList.contains('is-open')) setMenuOpen(false, false);
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     9. Active Nav, Scroll Reveal, Service Preselect, FAQ, Map Facade
     ------------------------------------------------------------------------ */
  function initActiveNav() {
    const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
    if (!navLinks.length || !('IntersectionObserver' in window)) return;
    const sectionMap = new Map();
    navLinks.forEach(function (link) {
      const s = document.getElementById(link.getAttribute('href').slice(1));
      if (s) sectionMap.set(s, link);
    });
    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          navLinks.forEach(function (l) { l.classList.remove('is-active'); });
          const active = sectionMap.get(entry.target);
          if (active) active.classList.add('is-active');
        }
      });
    }, { rootMargin: '-38% 0px -52% 0px', threshold: 0 });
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
    const observer = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px 100px 0px', threshold: 0.04 });
    elements.forEach(function (el) { observer.observe(el); });
    revealAbove();
    window.addEventListener('hashchange', function () { window.setTimeout(revealAbove, 120); });
    window.addEventListener('scroll', revealAbove, { passive: true });
  }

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
        if (!isExpanded) track('faq_open', { location: trigger.id });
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
      track('map_load', { location: 'location' });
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
     10. Hardened Form Validation & Submit (+ post-submit WhatsApp CTA — B6)
     ------------------------------------------------------------------------ */
  function initContactForm() {
    const form = document.getElementById('appointment-form');
    if (!form) return;
    const statusEl = document.getElementById('form-status');
    const submitBtn = document.getElementById('form-submit');
    const dateInput = document.getElementById('preferred-date');
    const dateHint = document.getElementById('preferred-date-hint');
    let isSubmitting = false;
    let formStarted = false;
    let statusHideTimer = null;
    let statusFadeTimer = null;

    const clearStatusTimers = function () {
      if (statusHideTimer) { window.clearTimeout(statusHideTimer); statusHideTimer = null; }
      if (statusFadeTimer) { window.clearTimeout(statusFadeTimer); statusFadeTimer = null; }
    };

    const dismissStatus = function () {
      clearStatusTimers();
      if (!statusEl || statusEl.hidden) return;
      statusEl.classList.add('is-fading');
      statusFadeTimer = window.setTimeout(function () {
        statusEl.hidden = true;
        statusEl.classList.remove('is-fading');
        statusEl.textContent = '';
      }, 350);
    };

    const scheduleStatusAutoHide = function (delayMs) {
      clearStatusTimers();
      statusHideTimer = window.setTimeout(dismissStatus, delayMs);
    };

    if (statusEl) {
      statusEl.addEventListener('mouseenter', clearStatusTimers);
      statusEl.addEventListener('focusin', clearStatusTimers);
    }

    form.addEventListener('focusin', function () {
      if (!formStarted) {
        formStarted = true;
        track('form_start', { location: 'appointment_form' });
      }
    });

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
        dateHint.textContent = picked.getDay() === 0 ? t('sundayHint') : '';
      });
    }

    const validators = {
      name: function (v) {
        const s = v.trim();
        if (!s) return t('errNameReq');
        if (s.length < 2) return t('errNameShort');
        if (s.length > 80) return t('errNameLong');
        return '';
      },
      phone: function (v) {
        const cleaned = v.trim().replace(/[\s()-]/g, '');
        if (!cleaned) return t('errPhoneReq');
        const digits = cleaned.replace(/\D/g, '');
        if (/^(\d)\1+$/.test(digits)) return t('errPhoneRepeat');
        if (!/^(?:\+91|91|0)?[6-9]\d{9}$/.test(cleaned)) return t('errPhoneInvalid');
        return '';
      },
      'preferred-date': function (v) {
        if (!v) return '';
        if (dateInput && dateInput.min && v < dateInput.min) return t('errDatePast');
        if (dateInput && dateInput.max && v > dateInput.max) return t('errDateFar');
        return '';
      },
      consent: function () {
        const box = document.getElementById('consent');
        return box && box.checked ? '' : t('errConsent');
      },
    };

    const setErr = function (id, msg) {
      const inp = document.getElementById(id);
      const err = document.getElementById(id + '-error');
      if (!inp || !err) return;
      if (msg) { inp.setAttribute('aria-invalid', 'true'); err.textContent = msg; }
      else { inp.removeAttribute('aria-invalid'); err.textContent = ''; }
    };

    const showStatus = function (type, heading, message, waFollowup) {
      if (!statusEl) return;
      clearStatusTimers();
      statusEl.hidden = false;
      statusEl.className = 'form-status form-status--' + type;
      statusEl.textContent = '';

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'form-status__close';
      closeBtn.setAttribute('aria-label', currentLang === 'hi-IN' ? 'संदेश बंद करें' : 'Dismiss message');
      closeBtn.textContent = '×';
      closeBtn.addEventListener('click', dismissStatus);
      statusEl.appendChild(closeBtn);

      const s = document.createElement('strong');
      s.textContent = heading;
      const b = document.createElement('span');
      b.textContent = message;
      statusEl.appendChild(s);
      statusEl.appendChild(b);

      if (waFollowup && waFollowup.href) {
        const waBtn = document.createElement('a');
        waBtn.className = 'btn btn--whatsapp btn--sm';
        waBtn.href = waFollowup.href;
        waBtn.target = '_blank';
        waBtn.rel = 'noopener noreferrer';
        waBtn.setAttribute('data-contact-kind', 'whatsapp');
        waBtn.setAttribute('data-track-loc', 'form_success');
        waBtn.textContent = t('formOkWaBtn');
        statusEl.appendChild(document.createElement('br'));
        statusEl.appendChild(waBtn);
      }

      statusEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      statusEl.focus({ preventScroll: true });

      // Auto-dismiss success banners after 10s so the form resets cleanly without a jarring page reload
      if (type === 'success') {
        scheduleStatusAutoHide(10000);
      }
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
        showStatus('success', t('formOkHeading'), t('formOkBody'));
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
        showStatus('error', t('formErrHeading'), t('formErrBody'));
        return;
      }

      // Stamp consent time and current language right before POST (C6)
      const consentTimeEl = document.getElementById('f-consent-time');
      if (consentTimeEl) consentTimeEl.value = new Date().toISOString();
      const langEl = document.getElementById('f-language');
      if (langEl) langEl.value = currentLang;

      const submittedName = (document.getElementById('name').value || '').trim().slice(0, 80);
      const submittedSlot = selectedSlotValue;
      const waSuccessBase =
        currentLang === 'hi-IN'
          ? 'नमस्ते, मैंने अभी फ़ॉर्म भेजा है। नाम: ' + submittedName + '.'
          : 'Hi, I just sent an enquiry. Name: ' + submittedName + '.';
      const waSuccessHref = buildWaUrl(waSuccessBase, submittedSlot ? '' : '');

      isSubmitting = true;
      const orig = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = t('formSubmitting'); }
      const actionUrl = (CONFIG.form && CONFIG.form.action) || form.getAttribute('action') || '/';
      fetch(actionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
      })
        .then(function (r) {
          if (!r.ok) throw new Error('Submission failed');
          track('form_submit', { location: 'appointment_form' });
          form.reset();
          initHiddenFormFields();
          selectedSlotValue = '';
          refreshWhatsAppLinks();
          if (dateHint) dateHint.textContent = '';
          Object.keys(validators).forEach(function (id) { setErr(id, ''); });
          showStatus('success', t('formOkHeading'), t('formOkBody'), { href: waSuccessHref });
        })
        .catch(function () {
          showStatus('error', t('formFailHeading'), t('formFailBody'));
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

  currentLang = getInitialLang();
  initTimeSlotSync();
  initTreatmentHelper();
  initLangToggle();
  applyLanguage(currentLang, false);
  window.setInterval(updateLiveStatus, 60000);
  initLinkHandlers();
  initObfuscatedEmails();
  initHiddenFormFields();
  initHeaderAndNav();
  initActiveNav();
  initScrollReveal();
  initServicePreselect();
  initAccordion();
  initMapFacade();
  initContactForm();
  setCurrentYear();
})();
