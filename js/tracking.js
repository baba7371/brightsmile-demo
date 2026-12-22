/**
 * Privacy-friendly event tracking wrapper (D1, D2).
 * Supports provider: "umami" | "plausible" | "none" (default "none").
 * Zero cookies, honours Do Not Track, loads nothing when unconfigured.
 */

(function () {
  'use strict';

  const cfg = (window.__SITE_CONFIG__ && window.__SITE_CONFIG__.tracking) || {
    provider: 'none',
    host: '',
    siteId: '',
  };

  const dnt =
    navigator.doNotTrack === '1' ||
    window.doNotTrack === '1' ||
    navigator.msDoNotTrack === '1';

  const provider = dnt ? 'none' : cfg.provider || 'none';
  const canLoad =
    provider !== 'none' &&
    Boolean(cfg.host) &&
    Boolean(cfg.siteId) &&
    /^https:\/\//.test(cfg.host);

  if (canLoad) {
    const script = document.createElement('script');
    script.defer = true;
    if (provider === 'umami') {
      script.src = cfg.host.replace(/\/+$/, '') + '/script.js';
      script.setAttribute('data-website-id', cfg.siteId);
    } else if (provider === 'plausible') {
      script.src = cfg.host.replace(/\/+$/, '') + '/js/script.js';
      script.setAttribute('data-domain', cfg.siteId);
    }
    document.head.appendChild(script);
  }

  function track(eventName, props) {
    const payload = Object.assign({ location: 'page' }, props || {});
    if (!canLoad) return;

    try {
      if (provider === 'umami' && window.umami && typeof window.umami.track === 'function') {
        window.umami.track(eventName, payload);
      } else if (provider === 'plausible' && typeof window.plausible === 'function') {
        window.plausible(eventName, { props: payload });
      }
    } catch (_) {
      // Never break user interactions on analytics failures
    }
  }

  window.__trackEvent__ = track;
  track('pageview', { location: window.location.pathname || '/' });
})();
