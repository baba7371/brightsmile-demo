/**
 * Doctor Clinic Template — Client JS (vanilla, zero cookies)
 * Features: Asia/Kolkata multi-venue schedule status, HI/EN toggle, A+ text-size toggle,
 * visit planner print/share, vCard download, click-to-load map, hardened appointment form.
 */

(function () {
  'use strict';

  const CONFIG = window.__DOCTOR_CONFIG__ || {};
  const I18N = window.__DOCTOR_I18N__ || { 'en-IN': {}, 'hi-IN': {} };

  let currentLang = 'en-IN';
  const track = function (eventName, props) {
    if (typeof window.__trackEvent__ === 'function') {
      window.__trackEvent__(eventName, props);
    }
  };

  function t(key, fallback) {
    const dict = I18N[currentLang] || I18N['en-IN'] || {};
    return dict[key] !== undefined ? dict[key] : fallback || '';
  }

  function getInitialLang() {
    try {
      const saved = window.localStorage.getItem('dr_lang');
      if (saved === 'hi-IN' || saved === 'en-IN') return saved;
    } catch (_) {
      // ignore storage errors
    }
    const navLang = (navigator.language || '').toLowerCase();
    return navLang.startsWith('hi') ? 'hi-IN' : 'en-IN';
  }

  function format12h(hhmm) {
    const parts = String(hhmm).split(':');
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1] || '0', 10);
    const period = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return m === 0 ? h12 + ' ' + period : h12 + ':' + String(m).padStart(2, '0') + ' ' + period;
  }

  function toMinutes(hhmm) {
    const parts = String(hhmm).split(':');
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1] || '0', 10);
  }

  function buildWaUrl(extraMsg) {
    if (CONFIG.waIsPlaceholder) return '#request-appointment';
    const prefix = CONFIG.demoMode ? (currentLang === 'hi-IN' ? '(डेमो साइट) ' : '(Demo site) ') : '';
    const base =
      extraMsg ||
      (currentLang === 'hi-IN'
        ? (CONFIG.waDefaultMsgHi || 'मैं अपॉइंटमेंट के बारे में पूछना चाहता/चाहती हूँ। नाम: ___')
        : (CONFIG.waDefaultMsg || 'I would like to ask about an appointment. Name: ___'));
    const num = encodeURIComponent(CONFIG.whatsapp || '');
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(prefix + base);
  }

  function refreshWaLinks() {
    document.querySelectorAll('[data-wa-link]').forEach(function (el) {
      el.setAttribute('href', buildWaUrl());
    });
  }

  function getIstNow() {
    const tz = CONFIG.timeZone || 'Asia/Kolkata';
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(new Date());
      const wkMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const getPart = function (type) { return (parts.find(function (p) { return p.type === type; }) || {}).value || ''; };
      const wk = getPart('weekday');
      const yr = getPart('year');
      const mo = getPart('month');
      const dy = getPart('day');
      const hr = parseInt(getPart('hour'), 10) % 24;
      const mn = parseInt(getPart('minute'), 10);
      return {
        isoDate: yr + '-' + mo + '-' + dy,
        weekdayIdx: wkMap[wk] !== undefined ? wkMap[wk] : 0,
        minutes: hr * 60 + mn,
      };
    } catch (_) {
      const d = new Date();
      const pad = function (n) { return String(n).padStart(2, '0'); };
      return {
        isoDate: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()),
        weekdayIdx: d.getDay(),
        minutes: d.getHours() * 60 + d.getMinutes(),
      };
    }
  }

  function addDaysIso(isoDate, days) {
    const d = new Date(isoDate + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function findHoliday(isoDate) {
    const list = CONFIG.holidays || [];
    for (let i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].date === isoDate) return list[i];
    }
    return null;
  }

  function updateTodayPanel() {
    const statusEl = document.getElementById('live-status-pill');
    const statusTextEl = document.getElementById('live-status-text');
    const todayDetailEl = document.getElementById('today-hours-summary');
    const quickHoursEl = document.getElementById('quick-today-hours');
    const schedule = CONFIG.schedule || [];
    const hi = currentLang === 'hi-IN';

    const now = getIstNow();
    const todayHoliday = findHoliday(now.isoDate);
    const todayRows = todayHoliday
      ? []
      : schedule
          .filter(function (s) { return s.weekdayIdx === now.weekdayIdx; })
          .sort(function (a, b) { return toMinutes(a.start) - toMinutes(b.start); });

    document.querySelectorAll('[data-sched-day]').forEach(function (tr) {
      const idx = parseInt(tr.getAttribute('data-sched-day'), 10);
      tr.classList.toggle('is-today', idx === now.weekdayIdx);
    });

    const activeRow = todayRows.find(function (s) {
      return now.minutes >= toMinutes(s.start) && now.minutes < toMinutes(s.end);
    });

    if (quickHoursEl) {
      if (todayHoliday) {
        const hName = hi ? (todayHoliday.nameHi || todayHoliday.name) : todayHoliday.name;
        quickHoursEl.textContent = (hi ? 'अवकाश: ' : 'Holiday: ') + hName;
      } else {
        quickHoursEl.textContent = todayRows.length
          ? todayRows.map(function (s) { return format12h(s.start) + '–' + format12h(s.end); }).join(', ')
          : (hi ? 'आज बंद' : 'Closed today');
      }
    }

    let badgeText = '';
    let isClosed = false;
    let detailText = '';

    if (activeRow) {
      const venue = hi && activeRow.venueHi ? activeRow.venueHi : activeRow.venue;
      badgeText = hi
        ? 'अभी खुला · ' + format12h(activeRow.end) + ' तक'
        : 'Open now · Closes ' + format12h(activeRow.end);
      detailText = (hi ? 'आज (' + venue + '): ' : 'Today (' + venue + '): ') + format12h(activeRow.start) + ' – ' + format12h(activeRow.end);
    } else {
      isClosed = true;
      const laterToday = todayRows.find(function (s) { return toMinutes(s.start) > now.minutes; });
      if (laterToday) {
        const venue = hi && laterToday.venueHi ? laterToday.venueHi : laterToday.venue;
        badgeText = hi
          ? 'अभी बंद · आज ' + format12h(laterToday.start) + ' पर खुलेगा'
          : 'Closed · Opens today ' + format12h(laterToday.start);
        detailText = (hi ? 'अगला परामर्श (' + venue + '): ' : 'Next sitting (' + venue + '): ') + format12h(laterToday.start) + ' – ' + format12h(laterToday.end);
      } else {
        let next = null;
        for (let offset = 1; offset <= 14; offset += 1) {
          const checkIso = addDaysIso(now.isoDate, offset);
          if (findHoliday(checkIso)) continue;
          const checkDay = (now.weekdayIdx + offset) % 7;
          const matches = schedule
            .filter(function (s) { return s.weekdayIdx === checkDay; })
            .sort(function (a, b) { return toMinutes(a.start) - toMinutes(b.start); });
          if (matches.length) {
            next = matches[0];
            break;
          }
        }
        const holidayPrefix = todayHoliday
          ? ((hi ? 'आज अवकाश (' + (todayHoliday.nameHi || todayHoliday.name) + ') · ' : 'Closed (' + todayHoliday.name + ') · '))
          : (hi ? 'अभी बंद · ' : 'Closed · ');
        if (next) {
          const dayMapHi = {
            Sunday: 'रविवार', Monday: 'सोमवार', Tuesday: 'मंगलवार',
            Wednesday: 'बुधवार', Thursday: 'गुरुवार', Friday: 'शुक्रवार', Saturday: 'शनिवार',
          };
          const dayLabel = hi ? (dayMapHi[next.weekday] || next.weekday) : next.weekday;
          const venue = hi && next.venueHi ? next.venueHi : next.venue;
          badgeText = holidayPrefix + (hi
            ? 'अगला परामर्श ' + dayLabel + ' ' + format12h(next.start)
            : 'Next sitting ' + dayLabel + ' ' + format12h(next.start));
          detailText = (hi ? 'अगला दिन: ' : 'Next sitting day: ') + dayLabel + ', ' + format12h(next.start) + ' – ' + format12h(next.end) + ' (' + venue + ')';
        } else {
          badgeText = hi ? 'समय की पुष्टि कॉल पर करें' : 'Call clinic to confirm hours';
          detailText = badgeText;
        }
      }
    }

    if (statusTextEl) statusTextEl.textContent = badgeText;
    if (statusEl) statusEl.classList.toggle('is-closed', isClosed);
    if (todayDetailEl) todayDetailEl.textContent = detailText;
  }

  function applyLanguage(lang, persist) {
    currentLang = lang === 'hi-IN' ? 'hi-IN' : 'en-IN';
    document.documentElement.setAttribute('lang', currentLang);
    const dict = I18N[currentLang] || I18N['en-IN'] || {};

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const k = el.getAttribute('data-i18n');
      if (dict[k] !== undefined) el.textContent = dict[k];
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      const k = el.getAttribute('data-i18n-html');
      if (dict[k] !== undefined) el.innerHTML = dict[k];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      const k = el.getAttribute('data-i18n-placeholder');
      if (dict[k] !== undefined) el.setAttribute('placeholder', dict[k]);
    });

    const toggleBtn = document.getElementById('lang-toggle-btn');
    if (toggleBtn) {
      toggleBtn.textContent = currentLang === 'hi-IN' ? 'EN' : 'हिंदी';
      toggleBtn.setAttribute('aria-label', currentLang === 'hi-IN' ? 'Switch to English' : 'हिंदी में बदलें');
      toggleBtn.setAttribute('lang', currentLang === 'hi-IN' ? 'en' : 'hi');
    }

    const langHidden = document.getElementById('f-language');
    if (langHidden) langHidden.value = currentLang;

    refreshWaLinks();
    updateTodayPanel();

    if (persist) {
      try {
        window.localStorage.setItem('dr_lang', currentLang);
      } catch (_) {
        // ignore storage errors
      }
      track('language_toggle', { location: 'header', lang: currentLang });
    }
  }

  function initTextSize() {
    const btn = document.getElementById('text-size-btn');
    if (!btn) return;
    let isLarge = false;
    try {
      isLarge = window.localStorage.getItem('dr_text_lg') === '1';
    } catch (_) {
      isLarge = false;
    }
    const apply = function (lg) {
      document.documentElement.classList.toggle('text-lg', lg);
      btn.setAttribute('aria-pressed', lg ? 'true' : 'false');
    };
    apply(isLarge);
    btn.addEventListener('click', function () {
      isLarge = !isLarge;
      apply(isLarge);
      try {
        window.localStorage.setItem('dr_text_lg', isLarge ? '1' : '0');
      } catch (_) {
        // ignore storage errors
      }
      track('text_size_toggle', { location: 'header', large: isLarge });
    });
  }

  function initDemoDialog() {
    const dialog = document.getElementById('demo-dialog');
    const closeBtn = document.getElementById('demo-dialog-close');
    if (closeBtn && dialog) {
      closeBtn.addEventListener('click', function () { dialog.close(); });
    }
    document.addEventListener('click', function (ev) {
      const link = ev.target.closest('a[data-contact-kind]');
      if (!link) return;
      const kind = link.getAttribute('data-contact-kind');
      const loc = link.getAttribute('data-track-loc') || 'page';
      track(kind === 'phone' ? 'click_call' : 'click_whatsapp', { location: loc });

      const isPlaceholder = kind === 'phone' ? CONFIG.phoneIsPlaceholder : CONFIG.waIsPlaceholder;
      if (isPlaceholder && dialog && typeof dialog.showModal === 'function') {
        ev.preventDefault();
        const titleEl = document.getElementById('demo-dialog-title');
        const bodyEl = document.getElementById('demo-dialog-body');
        if (titleEl) titleEl.textContent = kind === 'phone' ? t('dialogPhoneTitle') : t('dialogWaTitle');
        if (bodyEl) bodyEl.textContent = kind === 'phone' ? t('dialogPhoneBody') : t('dialogWaBody');
        dialog.showModal();
      } else if (isPlaceholder) {
        link.setAttribute('href', '#request-appointment');
      }
    });
    document.addEventListener('click', function (ev) {
      const dir = ev.target.closest('a[data-track-dir]');
      if (dir) track('click_directions', { location: dir.getAttribute('data-track-dir') || 'location' });
    });
  }

  function initMapFacade() {
    const box = document.getElementById('map-container');
    const btn = document.getElementById('load-map-btn');
    if (!box || !btn) return;
    btn.addEventListener('click', function () {
      const src = box.getAttribute('data-map-src');
      if (!src) return;
      const iframe = document.createElement('iframe');
      iframe.src = src;
      iframe.title = box.getAttribute('data-map-title') || 'Clinic map';
      iframe.loading = 'eager';
      iframe.referrerPolicy = 'no-referrer-when-downgrade';
      box.textContent = '';
      box.appendChild(iframe);
      track('map_load', { location: 'find_us' });
    });
  }

  function initVcardAndShare() {
    const vcardBtn = document.getElementById('download-vcard-btn');
    if (vcardBtn) {
      vcardBtn.addEventListener('click', function () {
        const lines = [
          'BEGIN:VCARD',
          'VERSION:3.0',
          'FN:' + (CONFIG.clinicName || 'Clinic'),
          'ORG:' + (CONFIG.clinicName || 'Clinic'),
          'TEL;TYPE=WORK,VOICE:' + (CONFIG.phoneIsPlaceholder ? '' : (CONFIG.phone || '')),
          'ADR;TYPE=WORK:;;' + (CONFIG.address || '') + ';;;' + (CONFIG.pin || '') + ';India',
          'URL:' + (window.location.origin || ''),
          'END:VCARD',
        ];
        const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'clinic-contact.vcf';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        track('vcard_download', { location: 'find_us' });
      });
    }

    const shareClinicBtn = document.getElementById('share-clinic-btn');
    if (shareClinicBtn) {
      shareClinicBtn.addEventListener('click', function () {
        const text = (CONFIG.clinicName || '') + '\n' + (CONFIG.doctorName || '') + '\n' + (CONFIG.address || '') + '\n' + window.location.href;
        if (navigator.share) {
          navigator.share({ title: CONFIG.clinicName || '', text: text, url: window.location.href }).catch(function () {});
        } else {
          window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener,noreferrer');
        }
      });
    }

    const printBtn = document.getElementById('print-planner-btn');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        track('print_visit_planner', { location: 'visit_planner' });
        window.print();
      });
    }

    const sharePlannerBtn = document.getElementById('share-planner-btn');
    if (sharePlannerBtn) {
      sharePlannerBtn.addEventListener('click', function () {
        const items = Array.prototype.slice
          .call(document.querySelectorAll('#visit-checklist li span'))
          .map(function (el) { return '- ' + el.textContent.trim(); });
        const text = t('plannerHeading') + '\n' + items.join('\n');
        if (navigator.share) {
          navigator.share({ title: t('plannerHeading'), text: text }).catch(function () {});
        } else {
          window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener,noreferrer');
        }
      });
    }
  }

  function initAccordion() {
    document.querySelectorAll('.faq-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const expanded = btn.getAttribute('aria-expanded') === 'true';
        const panel = document.getElementById(btn.getAttribute('aria-controls'));
        btn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        if (panel) panel.hidden = expanded;
      });
    });
  }

  function initHiddenFields() {
    const params = new URLSearchParams(window.location.search);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach(function (k) {
      const el = document.getElementById('f-' + k.replace(/_/g, '-'));
      if (el) el.value = (params.get(k) || '').slice(0, 80);
    });
    const ref = document.getElementById('f-referrer');
    if (ref) ref.value = (document.referrer || '').slice(0, 200);
    const lp = document.getElementById('f-landing-path');
    if (lp) lp.value = (window.location.pathname || '/').slice(0, 120);
    const loaded = document.getElementById('f-loaded-at');
    if (loaded) loaded.value = String(Date.now());
  }

  function initForm() {
    const form = document.getElementById('doctor-appointment-form');
    if (!form) return;
    const statusEl = document.getElementById('form-status');
    const submitBtn = document.getElementById('form-submit');
    const msgInput = document.getElementById('message');
    const charCount = document.getElementById('msg-count');
    const dateInput = document.getElementById('preferred-date');
    const dateWarn = document.getElementById('preferred-date-warn');
    let submitting = false;
    let hideTimer = null;
    let fadeTimer = null;

    if (dateInput) {
      dateInput.setAttribute('min', getIstNow().isoDate);
      const checkPreferredDate = function () {
        if (!dateWarn) return;
        const val = dateInput.value;
        if (!val) {
          dateWarn.textContent = '';
          return;
        }
        const hol = findHoliday(val);
        if (hol) {
          const hName = currentLang === 'hi-IN' ? (hol.nameHi || hol.name) : hol.name;
          dateWarn.textContent = t('warnHolidayDate') + ' ' + hName;
          return;
        }
        const pickedDay = new Date(val + 'T00:00:00Z').getUTCDay();
        const closedDays = CONFIG.closedDayIdxs || [0];
        if (closedDays.indexOf(pickedDay) !== -1) {
          dateWarn.textContent = t('warnClosedDay');
        } else {
          dateWarn.textContent = '';
        }
      };
      dateInput.addEventListener('change', checkPreferredDate);
      dateInput.addEventListener('input', checkPreferredDate);
    }

    if (msgInput && charCount) {
      const updateCount = function () {
        charCount.textContent = msgInput.value.length + '/200';
      };
      updateCount();
      msgInput.addEventListener('input', updateCount);
    }

    const clearTimers = function () {
      if (hideTimer) { window.clearTimeout(hideTimer); hideTimer = null; }
      if (fadeTimer) { window.clearTimeout(fadeTimer); fadeTimer = null; }
    };

    const dismiss = function () {
      clearTimers();
      if (!statusEl || statusEl.hidden) return;
      statusEl.classList.add('is-fading');
      fadeTimer = window.setTimeout(function () {
        statusEl.hidden = true;
        statusEl.classList.remove('is-fading');
        statusEl.textContent = '';
      }, 350);
    };

    if (statusEl) {
      statusEl.addEventListener('mouseenter', clearTimers);
      statusEl.addEventListener('focusin', clearTimers);
    }

    const showStatus = function (type, heading, body, waHref) {
      if (!statusEl) return;
      clearTimers();
      statusEl.hidden = false;
      statusEl.className = 'form-status form-status--' + type;
      statusEl.textContent = '';

      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'form-status__close';
      close.setAttribute('aria-label', currentLang === 'hi-IN' ? 'संदेश बंद करें' : 'Dismiss message');
      close.textContent = '×';
      close.addEventListener('click', dismiss);
      statusEl.appendChild(close);

      const s = document.createElement('strong');
      s.textContent = heading;
      const p = document.createElement('span');
      p.textContent = body;
      statusEl.appendChild(s);
      statusEl.appendChild(p);

      if (waHref) {
        const waBtn = document.createElement('a');
        waBtn.className = 'btn btn--whatsapp btn--sm';
        waBtn.href = waHref;
        waBtn.target = '_blank';
        waBtn.rel = 'noopener noreferrer';
        waBtn.setAttribute('data-contact-kind', 'whatsapp');
        waBtn.setAttribute('data-track-loc', 'form_success');
        waBtn.textContent = t('formOkWaBtn');
        statusEl.appendChild(document.createElement('br'));
        statusEl.appendChild(waBtn);
      }

      statusEl.focus({ preventScroll: true });
      if (type === 'success') {
        hideTimer = window.setTimeout(dismiss, 10000);
      }
    };

    const setErr = function (id, msg) {
      const inp = document.getElementById(id);
      const err = document.getElementById(id + '-error');
      if (!inp || !err) return;
      if (msg) { inp.setAttribute('aria-invalid', 'true'); err.textContent = msg; }
      else { inp.removeAttribute('aria-invalid'); err.textContent = ''; }
    };

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (submitting) return;

      const hp = form.querySelector('[name="bot-field"]');
      if (hp && hp.value.trim() !== '') {
        form.reset();
        showStatus('success', t('formOkHeading'), t('formOkBody'));
        return;
      }

      const nameVal = (document.getElementById('name').value || '').trim();
      const phoneVal = (document.getElementById('phone').value || '').trim().replace(/[\s()-]/g, '');
      const consentEl = document.getElementById('consent');
      let valid = true;

      if (nameVal.length < 2) { setErr('name', t('errName')); valid = false; } else { setErr('name', ''); }
      const digits = phoneVal.replace(/\D/g, '');
      if (!/^(?:\+91|91|0)?[6-9]\d{9}$/.test(phoneVal) || /^(\d)\1+$/.test(digits)) {
        setErr('phone', t('errPhone'));
        valid = false;
      } else {
        setErr('phone', '');
      }
      if (!consentEl || !consentEl.checked) {
        setErr('consent', t('errConsent'));
        valid = false;
      } else {
        setErr('consent', '');
      }

      if (!valid) {
        showStatus('error', t('formErrHeading'), t('formErrBody'));
        return;
      }

      const consentTime = document.getElementById('f-consent-time');
      if (consentTime) consentTime.value = new Date().toISOString();

      const slotChecked = form.querySelector('input[name="preferred-time"]:checked');
      const slotTxt = slotChecked ? slotChecked.value : '';
      const waFollow =
        currentLang === 'hi-IN'
          ? 'नमस्ते, मैंने अपॉइंटमेंट अनुरोध भेजा है। नाम: ' + nameVal + (slotTxt ? ', समय: ' + slotTxt : '') + '.'
          : 'Hi, I sent an appointment request. Name: ' + nameVal + (slotTxt ? ', Slot: ' + slotTxt : '') + '.';
      const waHref = buildWaUrl(waFollow);

      submitting = true;
      const origText = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = t('formSending'); }

      fetch(form.getAttribute('action') || '/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
      })
        .then(function (r) {
          if (!r.ok) throw new Error('failed');
          track('form_submit', { location: 'appointment_form' });
          form.reset();
          if (charCount) charCount.textContent = '0/200';
          initHiddenFields();
          showStatus('success', t('formOkHeading'), t('formOkBody'), waHref);
        })
        .catch(function () {
          showStatus('error', t('formFailHeading'), t('formFailBody'));
        })
        .finally(function () {
          submitting = false;
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origText; }
        });
    });
  }

  function initLangToggle() {
    const btn = document.getElementById('lang-toggle-btn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      applyLanguage(currentLang === 'hi-IN' ? 'en-IN' : 'hi-IN', true);
    });
  }

  function initDemoRibbon() {
    const ribbon = document.getElementById('demo-ribbon');
    const closeBtn = document.getElementById('demo-ribbon-close');
    if (!ribbon || !closeBtn) return;
    closeBtn.addEventListener('click', function () {
      ribbon.hidden = true;
    });
  }

  initDemoRibbon();
  initHiddenFields();
  initTextSize();
  initLangToggle();
  applyLanguage(getInitialLang(), false);
  window.setInterval(updateTodayPanel, 60000);
  initDemoDialog();
  initMapFacade();
  initVcardAndShare();
  initAccordion();
  initForm();
})();
