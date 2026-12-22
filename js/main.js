/**
 * BrightSmile Dental Care — Main JavaScript
 * Vanilla JS, zero dependencies, deferred execution
 */

(function () {
  'use strict';

  /* ========================================================================
     EDITABLE SAMPLE STATS (Single JS location for easy customization)
     ======================================================================== */
  const CLINIC_STATS = [
    { value: '10+', label: 'years experience' },
    { value: '5,000+', label: 'happy patients' },
    { value: '6', label: 'services' },
    { value: 'Mon–Sat', label: 'open' },
  ];

  // Mark document as JS-enabled for progressive reveal styling
  document.documentElement.classList.add('js-enabled');

  /* ------------------------------------------------------------------------
     1. Populate Stats Strip from CLINIC_STATS
     ------------------------------------------------------------------------ */
  function renderStats() {
    const container = document.getElementById('stats-list');
    if (!container) return;

    const fragment = document.createDocumentFragment();
    CLINIC_STATS.forEach(function (item) {
      const div = document.createElement('div');
      div.className = 'stat-item';

      const valueEl = document.createElement('strong');
      valueEl.className = 'stat-item__value';
      valueEl.textContent = item.value;

      const labelEl = document.createElement('span');
      labelEl.className = 'stat-item__label';
      labelEl.textContent = item.label;

      div.appendChild(valueEl);
      div.appendChild(labelEl);
      fragment.appendChild(div);
    });

    container.textContent = '';
    container.appendChild(fragment);
  }

  /* ------------------------------------------------------------------------
     2. Sticky Header Shadow & Mobile Hamburger Navigation
     ------------------------------------------------------------------------ */
  function initHeaderAndNav() {
    const header = document.getElementById('site-header');
    const toggle = document.getElementById('nav-toggle');
    const nav = document.getElementById('site-nav');

    if (header) {
      const onScroll = function () {
        header.classList.toggle('is-scrolled', window.scrollY > 12);
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    if (!toggle || !nav) return;

    const setMenuOpen = function (isOpen, restoreFocus) {
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute(
        'aria-label',
        isOpen ? 'Close navigation menu' : 'Open navigation menu'
      );
      nav.classList.toggle('is-open', isOpen);
      if (!isOpen && restoreFocus) {
        toggle.focus();
      }
    };

    toggle.addEventListener('click', function () {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!expanded, false);
    });

    // Close menu on link or CTA click
    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        if (window.innerWidth < 1024) {
          setMenuOpen(false, false);
        }
      });
    });

    // Close on Escape key
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        setMenuOpen(false, true);
      }
    });

    // Close when clicking outside
    document.addEventListener('click', function (event) {
      if (
        nav.classList.contains('is-open') &&
        !nav.contains(event.target) &&
        !toggle.contains(event.target)
      ) {
        setMenuOpen(false, false);
      }
    });

    // Reset state when resizing to desktop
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
     3. Active Section Highlighting in Nav
     ------------------------------------------------------------------------ */
  function initActiveNav() {
    const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
    if (!navLinks.length || !('IntersectionObserver' in window)) return;

    const sectionMap = new Map();
    navLinks.forEach(function (link) {
      const id = link.getAttribute('href').slice(1);
      const section = document.getElementById(id);
      if (section) {
        sectionMap.set(section, link);
      }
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
      { rootMargin: '-40% 0px -50% 0px', threshold: 0 }
    );

    sectionMap.forEach(function (_, section) {
      observer.observe(section);
    });
  }

  /* ------------------------------------------------------------------------
     4. Scroll Reveal (respects prefers-reduced-motion)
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
      const viewBottom = window.innerHeight + 60;
      elements.forEach(function (el) {
        if (!el.classList.contains('is-visible')) {
          const rect = el.getBoundingClientRect();
          if (rect.top < viewBottom) {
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
      { rootMargin: '0px 0px -48px 0px', threshold: 0.08 }
    );

    elements.forEach(function (el) {
      observer.observe(el);
    });

    // Ensure elements already above viewport reveal when jumping straight to anchors
    revealVisibleAndAbove();
    window.addEventListener('hashchange', function () {
      window.setTimeout(revealVisibleAndAbove, 150);
    });
    window.addEventListener('scroll', revealVisibleAndAbove, { passive: true });
  }

  /* ------------------------------------------------------------------------
     5. Accessible FAQ Accordion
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

        // Close other items for a tidy reading flow
        triggers.forEach(function (other) {
          if (other !== trigger) {
            other.setAttribute('aria-expanded', 'false');
            const otherPanelId = other.getAttribute('aria-controls');
            const otherPanel = otherPanelId
              ? document.getElementById(otherPanelId)
              : null;
            if (otherPanel) otherPanel.setAttribute('aria-hidden', 'true');
            const otherItem = other.closest('.faq-item');
            if (otherItem) otherItem.classList.remove('is-open');
          }
        });

        trigger.setAttribute('aria-expanded', String(!isExpanded));
        if (panel) panel.setAttribute('aria-hidden', String(isExpanded));
        if (item) item.classList.toggle('is-open', !isExpanded);
      });

      // Optional arrow-key navigation across accordion buttons
      trigger.addEventListener('keydown', function (event) {
        let nextIndex = null;
        if (event.key === 'ArrowDown') {
          nextIndex = (index + 1) % triggers.length;
        } else if (event.key === 'ArrowUp') {
          nextIndex = (index - 1 + triggers.length) % triggers.length;
        } else if (event.key === 'Home') {
          nextIndex = 0;
        } else if (event.key === 'End') {
          nextIndex = triggers.length - 1;
        }
        if (nextIndex !== null) {
          event.preventDefault();
          triggers[nextIndex].focus();
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     6. Appointment Form Validation & Netlify AJAX Submit
     ------------------------------------------------------------------------ */
  function initContactForm() {
    const form = document.getElementById('appointment-form');
    if (!form) return;

    const statusEl = document.getElementById('form-status');
    const submitBtn = document.getElementById('form-submit');
    const dateInput = document.getElementById('preferred-date');

    // Set minimum selectable date to today
    if (dateInput) {
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      dateInput.min = yyyy + '-' + mm + '-' + dd;
    }

    const validators = {
      name: function (value) {
        const v = value.trim();
        if (!v) return 'Please enter your full name.';
        if (v.length < 2) return 'Please enter at least 2 characters for your name.';
        return '';
      },
      phone: function (value) {
        const digits = value.replace(/\D/g, '');
        if (!value.trim()) return 'Please enter your phone or WhatsApp number.';
        if (digits.length < 10 || digits.length > 15) {
          return 'Please enter a valid 10 to 15 digit phone number.';
        }
        return '';
      },
      'preferred-date': function (value) {
        if (!value) return 'Please pick a preferred appointment date.';
        if (dateInput && dateInput.min && value < dateInput.min) {
          return 'Please choose today or a future date.';
        }
        return '';
      },
      service: function (value) {
        if (!value) return 'Please select a service.';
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
    };

    // Validate individual fields on blur/input once touched
    Object.keys(validators).forEach(function (fieldId) {
      const input = document.getElementById(fieldId);
      if (!input) return;

      input.addEventListener('blur', function () {
        const err = validators[fieldId](input.value);
        setFieldError(fieldId, err);
      });

      input.addEventListener('input', function () {
        if (input.getAttribute('aria-invalid') === 'true') {
          const err = validators[fieldId](input.value);
          setFieldError(fieldId, err);
        }
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      if (statusEl) {
        statusEl.hidden = true;
      }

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
          'Complete the required details so we can confirm your appointment request.'
        );
        return;
      }

      const originalLabel = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending request…';
      }

      const formData = new FormData(form);
      const encoded = new URLSearchParams(formData).toString();

      fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: encoded,
      })
        .then(function (response) {
          if (!response.ok) {
            throw new Error('Network response was not ok');
          }
          form.reset();
          Object.keys(validators).forEach(function (fieldId) {
            setFieldError(fieldId, '');
          });
          showStatus(
            'success',
            'Thank you! Request received.',
            'Our clinic team will confirm your appointment shortly. For faster help, feel free to message us on WhatsApp. (Demo note: form submissions go to Netlify Forms once deployed.)'
          );
        })
        .catch(function () {
          showStatus(
            'error',
            'Could not send online right now',
            'If you are viewing this demo locally without Netlify, form submission is disabled. Please use the WhatsApp or Call buttons to reach us.'
          );
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalLabel;
          }
        });
    });
  }

  /* ------------------------------------------------------------------------
     7. Dynamic Footer Year
     ------------------------------------------------------------------------ */
  function setCurrentYear() {
    const yearEl = document.getElementById('current-year');
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }
  }

  /* Init */
  renderStats();
  initHeaderAndNav();
  initActiveNav();
  initScrollReveal();
  initAccordion();
  initContactForm();
  setCurrentYear();
})();
