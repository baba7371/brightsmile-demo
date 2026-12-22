/**
 * BrightSmile Dental Care — Main JavaScript
 * Vanilla JS, zero dependencies, strict-CSP safe, config-driven
 */

(function () {
  'use strict';

  const CONFIG = window.__SITE_CONFIG__ || {
    demoMode: true,
    brandName: 'BrightSmile Dental Care',
    waIsPlaceholder: true,
    phoneIsPlaceholder: true,
    emailIsPlaceholder: true,
    mapEmbedUrl: '',
    form: { provider: 'netlify', action: '/', name: 'appointment' },
    stats: [],
  };

  document.documentElement.classList.add('js-enabled');

  /* ------------------------------------------------------------------------
     1. Accessible Demo Notice Dialog for placeholder WA / Call links (A-01, A-02)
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
      if (typeof dialog.close === 'function' && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    };

    if (closeBtn) closeBtn.addEventListener('click', closeDialog);
    if (formLink) {
      formLink.addEventListener('click', function () {
        if (typeof dialog.close === 'function' && dialog.open) dialog.close();
        else dialog.removeAttribute('open');
      });
    }

    dialog.addEventListener('cancel', function () {
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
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
        titleEl.textContent =
          kind === 'whatsapp' ? 'Demo WhatsApp Button' : 'Demo Call Button';
      }
      if (bodyEl) {
        bodyEl.textContent =
          kind === 'whatsapp'
            ? 'This sample demo uses a placeholder WhatsApp number ([YOUR NUMBER]). On a live clinic website, tapping this opens WhatsApp with a pre-filled booking message.'
            : 'This sample demo uses a placeholder phone number ([YOUR NUMBER]). On a live clinic website, tapping this dials the clinic directly.';
      }

      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. Obfuscated Email Hydration (F-07)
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
     3. Sticky Header Shadow & Mobile Menu with Focus Trap + inert (A-03, E-07)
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
      return [toggle].concat(
        Array.from(nav.querySelectorAll('a[href], button:not([disabled])'))
      );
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
      toggle.setAttribute(
        'aria-label',
        isOpen ? 'Close navigation menu' : 'Open navigation menu'
      );
      nav.classList.toggle('is-open', isOpen);
      setBackgroundInert(isOpen);
      if (!isOpen && restoreFocus) {
        toggle.focus();
      }
    };

    toggle.addEventListener('click', function () {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!expanded, false);
    });

    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        if (window.innerWidth < 1024) {
          setMenuOpen(false, false);
        }
      });
    });

    // Focus trap & Escape handling when menu is open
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
      if (
        nav.classList.contains('is-open') &&
        !nav.contains(event.target) &&
        !toggle.contains(event.target)
      ) {
        setMenuOpen(false, false);
      }
    });

    window.addEventListener(
      'resize',
      function () {
        if (window.innerWidth >= 1024 && nav.classList.contains('is-open')) {
          setMenuOpen(false, false);
        }
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------------
     4. Active Section Highlighting in Nav
     ------------------------------------------------------------------------ */
  function initActiveNav() {
    const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
    if (!navLinks.length || !('IntersectionObserver' in window)) return;

    const sectionMap = new Map();
    navLinks.forEach(function (link) {
      const id = link.getAttribute('href').slice(1);
      const section = document.getElementById(id);
      if (section) sectionMap.set(section, link);
    });

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            navLinks.forEach(function (l) {
              l.classList.remove('is-active');
            });
            const activeLink = sectionMap.get(entry.target);
            if (activeLink) activeLink.classList.add('is-active');
          }
        });
      },
      { rootMargin: '-38% 0px -52% 0px', threshold: 0 }
    );

    sectionMap.forEach(function (_, section) {
      observer.observe(section);
    });
  }

  /* ------------------------------------------------------------------------
     5. Scroll Reveal (respects prefers-reduced-motion, eager above-viewport)
     ------------------------------------------------------------------------ */
  function initScrollReveal() {
    const elements = document.querySelectorAll('.reveal');
    if (!elements.length) return;

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !('IntersectionObserver' in window)) {
      elements.forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    const revealVisibleAndAbove = function () {
      const viewBottom = window.innerHeight + 120;
      elements.forEach(function (el) {
        if (!el.classList.contains('is-visible')) {
          if (el.getBoundingClientRect().top < viewBottom) {
            el.classList.add('is-visible');
          }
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

    elements.forEach(function (el) {
      observer.observe(el);
    });

    revealVisibleAndAbove();
    window.addEventListener('hashchange', function () {
      window.setTimeout(revealVisibleAndAbove, 120);
    });
    window.addEventListener('scroll', revealVisibleAndAbove, { passive: true });
  }

  /* ------------------------------------------------------------------------
     6. Service Card "Request slot" -> Pre-select Dropdown & Focus Name
     ------------------------------------------------------------------------ */
  function initServicePreselect() {
    const serviceSelect = document.getElementById('service');
    const nameInput = document.getElementById('name');
    if (!serviceSelect) return;

    document.querySelectorAll('a[data-select-service]').forEach(function (link) {
      link.addEventListener('click', function () {
        const value = link.getAttribute('data-select-service');
        if (value) serviceSelect.value = value;
        if (nameInput) {
          window.setTimeout(function () {
            nameInput.focus({ preventScroll: true });
          }, 400);
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     7. Accessible FAQ Accordion (with hidden attribute safety — E-09)
     ------------------------------------------------------------------------ */
  function initAccordion() {
    const triggers = Array.from(document.querySelectorAll('.faq-trigger'));
    if (!triggers.length) return;

    triggers.forEach(function (trigger, index) {
      trigger.addEventListener('click', function () {
        const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
        const panelId = trigger.getAttribute('aria-controls');
        const panel = panelId ? document.getElementById(panelId) : null;
        const item = trigger.closest('.faq-item');

        triggers.forEach(function (other) {
          if (other !== trigger) {
            other.setAttribute('aria-expanded', 'false');
            const otherPanel = document.getElementById(other.getAttribute('aria-controls'));
            if (otherPanel) {
              otherPanel.setAttribute('aria-hidden', 'true');
              otherPanel.hidden = true;
            }
            const otherItem = other.closest('.faq-item');
            if (otherItem) otherItem.classList.remove('is-open');
          }
        });

        trigger.setAttribute('aria-expanded', String(!isExpanded));
        if (panel) {
          panel.hidden = isExpanded;
          panel.setAttribute('aria-hidden', String(isExpanded));
        }
        if (item) item.classList.toggle('is-open', !isExpanded);
      });

      trigger.addEventListener('keydown', function (event) {
        let nextIndex = null;
        if (event.key === 'ArrowDown') nextIndex = (index + 1) % triggers.length;
        else if (event.key === 'ArrowUp')
          nextIndex = (index - 1 + triggers.length) % triggers.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = triggers.length - 1;
        if (nextIndex !== null) {
          event.preventDefault();
          triggers[nextIndex].focus();
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     8. Click-to-Load Google Maps Facade (C-04)
     ------------------------------------------------------------------------ */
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
     9. Appointment Form Validation & Submission (A-04..A-08, F-01, G-03)
     ------------------------------------------------------------------------ */
  function initContactForm() {
    const form = document.getElementById('appointment-form');
    if (!form) return;

    const statusEl = document.getElementById('form-status');
    const submitBtn = document.getElementById('form-submit');
    const dateInput = document.getElementById('preferred-date');
    const dateHint = document.getElementById('preferred-date-hint');
    let isSubmitting = false;

    const formatLocalIso = function (dateObj) {
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      return yyyy + '-' + mm + '-' + dd;
    };

    // Set min=today and max=+90 days (A-06)
    if (dateInput) {
      const today = new Date();
      const maxDate = new Date(today.getTime());
      maxDate.setDate(maxDate.getDate() + 90);
      dateInput.min = formatLocalIso(today);
      dateInput.max = formatLocalIso(maxDate);

      dateInput.addEventListener('change', function () {
        if (!dateHint) return;
        if (!dateInput.value) {
          dateHint.textContent = '';
          return;
        }
        const picked = new Date(dateInput.value + 'T00:00:00');
        dateHint.textContent =
          picked.getDay() === 0
            ? 'Sunday visits are by prior appointment — we will confirm availability.'
            : '';
      });
    }

    const validators = {
      name: function (value) {
        const v = value.trim();
        if (!v) return 'Please enter your full name.';
        if (v.length < 2) return 'Please enter at least 2 characters.';
        if (v.length > 80) return 'Name must be 80 characters or fewer.';
        return '';
      },
      phone: function (value) {
        const cleaned = value.trim().replace(/[\s()-]/g, '');
        if (!cleaned) return 'Please enter your phone or WhatsApp number.';
        const digitsOnly = cleaned.replace(/\D/g, '');
        if (/^(\d)\1+$/.test(digitsOnly)) {
          return 'Please enter a valid mobile number (not repeated digits).';
        }
        const isValidIndian = /^(?:\+91|91|0)?[6-9]\d{9}$/.test(cleaned);
        if (!isValidIndian) {
          return 'Please enter a valid 10-digit Indian mobile number.';
        }
        return '';
      },
      'preferred-date': function (value) {
        if (!value) return ''; // Optional (G-03)
        if (dateInput && dateInput.min && value < dateInput.min) {
          return 'Please choose today or a future date.';
        }
        if (dateInput && dateInput.max && value > dateInput.max) {
          return 'Please choose a date within the next 90 days.';
        }
        return '';
      },
      consent: function () {
        const box = document.getElementById('consent');
        if (!box || !box.checked) {
          return 'Please tick the box to consent to us contacting you about this enquiry.';
        }
        return '';
      },
    };

    const setFieldError = function (fieldId, message) {
      const input = document.getElementById(fieldId);
      const errorEl = document.getElementById(fieldId + '-error');
      if (!input || !errorEl) return;

      if (message) {
        input.setAttribute('aria-invalid', 'true');
        errorEl.textContent = message;
      } else {
        input.removeAttribute('aria-invalid');
        errorEl.textContent = '';
      }
    };

    const showStatus = function (type, heading, message) {
      if (!statusEl) return;
      statusEl.hidden = false;
      statusEl.className = 'form-status form-status--' + type;
      statusEl.textContent = '';

      const title = document.createElement('strong');
      title.textContent = heading;
      const body = document.createElement('span');
      body.textContent = message;

      statusEl.appendChild(title);
      statusEl.appendChild(body);
      statusEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      statusEl.focus({ preventScroll: true });
    };

    Object.keys(validators).forEach(function (fieldId) {
      const input = document.getElementById(fieldId);
      if (!input) return;

      const evt = input.type === 'checkbox' ? 'change' : 'blur';
      input.addEventListener(evt, function () {
        setFieldError(fieldId, validators[fieldId](input.value));
      });

      if (input.type !== 'checkbox') {
        input.addEventListener('input', function () {
          if (input.getAttribute('aria-invalid') === 'true') {
            setFieldError(fieldId, validators[fieldId](input.value));
          }
        });
      }
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (isSubmitting) return; // Double-submit guard (A-07)

      // Client-side honeypot short-circuit (silent fake success for bots)
      const hp = form.querySelector('[name="bot-field"]');
      if (hp && hp.value.trim() !== '') {
        form.reset();
        showStatus('success', 'Thank you! Request received.', 'We have noted your enquiry.');
        return;
      }

      if (statusEl) statusEl.hidden = true;

      let firstInvalid = null;
      let isValid = true;

      Object.keys(validators).forEach(function (fieldId) {
        const input = document.getElementById(fieldId);
        if (!input) return;
        const message = validators[fieldId](input.value);
        setFieldError(fieldId, message);
        if (message) {
          isValid = false;
          if (!firstInvalid) firstInvalid = input;
        }
      });

      if (!isValid) {
        if (firstInvalid) firstInvalid.focus();
        showStatus(
          'error',
          'Please check the highlighted fields',
          'Enter your name, a valid 10-digit mobile number, and tick the consent box to proceed.'
        );
        return;
      }

      isSubmitting = true;
      const originalLabel = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending request…';
      }

      const actionUrl = (CONFIG.form && CONFIG.form.action) || form.getAttribute('action') || '/';
      const formData = new FormData(form);
      const encoded = new URLSearchParams(formData).toString();

      fetch(actionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: encoded,
      })
        .then(function (response) {
          if (!response.ok) throw new Error('Submission failed');
          form.reset();
          if (dateHint) dateHint.textContent = '';
          Object.keys(validators).forEach(function (fieldId) {
            setFieldError(fieldId, '');
          });
          showStatus(
            'success',
            'Thank you! Request received.',
            'Our clinic team will contact you during clinic hours to confirm availability.'
          );
        })
        .catch(function () {
          showStatus(
            'error',
            'Could not send online right now',
            'Please try again shortly or reach the clinic directly using Call or WhatsApp above.'
          );
        })
        .finally(function () {
          isSubmitting = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalLabel;
          }
        });
    });
  }

  /* ------------------------------------------------------------------------
     10. Dynamic Footer Year
     ------------------------------------------------------------------------ */
  function setCurrentYear() {
    const yearEl = document.getElementById('current-year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  }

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
