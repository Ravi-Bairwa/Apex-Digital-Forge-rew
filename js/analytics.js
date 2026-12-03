/* Visitor journey tracking (PostHog) with consent.
   - Does nothing until POSTHOG_KEY is set below.
   - Loads PostHog only after the visitor clicks "Accept". Declining = nothing is tracked by this script.
   - When a visitor submits a form (contact, quick audit, guest-post checkout) their email/name/phone are
     attached to their earlier browsing, so the lead arrives with pages viewed + traffic source. */
(function () {
  var POSTHOG_KEY = 'phc_mQBbyeNT4V6yr56AY7VHENM7hNb7x9ZAZxQpTFdazshw';                       // <- paste your PostHog project API key (starts with phc_)
  var POSTHOG_HOST = 'https://us.i.posthog.com';
  var ASSETS_HOST = 'https://us-assets.i.posthog.com';
  if (!POSTHOG_KEY) return;

  var CK = 'adf-consent';
  function get() { try { return localStorage.getItem(CK); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(CK, v); } catch (e) {} }

  function loadPostHog() {
    if (window.__phLoaded) return; window.__phLoaded = true;
    !function (t, e) { var o, n, p, r; e.__SV || (window.posthog = e, e._i = [], e.init = function (i, s, a) { function g(t, e) { var o = e.split("."); 2 == o.length && (t = t[o[0]], e = o[1]), t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))) } } (p = t.createElement("script")).type = "text/javascript", p.crossOrigin = "anonymous", p.async = !0, p.src = s.api_host.replace(".i.posthog.com", "-assets.i.posthog.com") + "/static/array.js", (r = t.getElementsByTagName("script")[0]).parentNode.insertBefore(p, r); var u = e; for (void 0 !== a ? u = e[a] = [] : a = "posthog", u.people = u.people || [], u.toString = function (t) { var e = "posthog"; return "posthog" !== a && (e += "." + a), t || (e += " (stub)"), e }, u.people.toString = function () { return u.toString(1) + ".people (stub)" }, o = "init capture identify register reset opt_in_capturing opt_out_capturing".split(" "), n = 0; n < o.length; n++)g(u, o[n]); e._i.push([i, s, a]) }, e.__SV = 1) }(document, window.posthog || []);
    posthog.init(POSTHOG_KEY, { api_host: POSTHOG_HOST, person_profiles: 'identified_only', capture_pageview: true, capture_pageleave: true, autocapture: true, disable_session_recording: true });
    posthog.register({ site: location.hostname });
  }

  // Attach identity to the journey when a lead form is submitted successfully.
  var LEAD_URLS = ['/api/contact', '/api/quick-lead', '/api/guest-checkout', '/api/seo-audit'];
  var origFetch = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var p = origFetch.apply(this, arguments);
    try {
      if (init && init.method === 'POST' && LEAD_URLS.some(function (u) { return url.indexOf(u) === 0; })) {
        var body = JSON.parse(init.body || '{}');
        p.then(function (res) {
          if (!res.ok || get() !== 'yes' || !window.posthog || !posthog.identify) return;
          var c = body.customer || body;
          var email = (c.email || '').toLowerCase().trim(); if (!email) return;
          var props = { email: email }; if (c.name) props.name = c.name; if (c.phone) props.phone = c.phone; if (c.company) props.company = c.company;
          posthog.identify(email, props);
          posthog.capture('lead_submitted', { form: url, service: body.service || '', page: location.pathname, budget: body.budget || '' });
        }).catch(function () {});
      }
    } catch (e) {}
    return p;
  };

  function banner() {
    var d = document.createElement('div');
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Cookie consent');
    d.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;max-width:520px;z-index:99999;background:#111;color:#f5f5f5;padding:16px 18px;border-radius:12px;font:14px/1.5 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)';
    d.innerHTML = '<div style="margin-bottom:12px;">We use cookies to understand which pages and services interest visitors, so we can improve our site and reply to your enquiry with the right information. You can decline.</div><div style="display:flex;gap:10px;"><button id="adfYes" style="flex:1;padding:10px;border:0;border-radius:8px;background:#25D366;color:#000;font-weight:700;cursor:pointer">Accept</button><button id="adfNo" style="flex:1;padding:10px;border:1px solid #555;border-radius:8px;background:transparent;color:#f5f5f5;cursor:pointer">Decline</button></div>';
    document.body.appendChild(d);
    d.querySelector('#adfYes').onclick = function () { set('yes'); d.remove(); loadPostHog(); };
    d.querySelector('#adfNo').onclick = function () { set('no'); d.remove(); };
  }

  function start() { var c = get(); if (c === 'yes') loadPostHog(); else if (c !== 'no') banner(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
