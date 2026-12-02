// /api/guest-wa.js
// Called (via sendBeacon) when a visitor taps a WhatsApp button on /guest-posts.
// Tells the owner WHAT the visitor was interested in (sites in bucket, niche filter, traffic source)
// so the incoming WhatsApp chat can be answered with context. Stores/collects no name, email or phone.
// Prices are recalculated from data/guest-sites.json. Needs RESEND_API_KEY (already used elsewhere).

const L = require('./_guest-lib');
const hits = new Map(); // best-effort per-IP throttle (resets on cold start)

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  try {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter(t => now - t < 3600e3);
    if (recent.length >= 5) { res.status(200).json({ ok: true }); return; }
    hits.set(ip, recent.concat(now));

    const b = req.body || {};
    const country = String(req.headers['x-vercel-ip-country'] || '').toUpperCase();
    const order = L.buildOrder(b.items, !!b.contentProvided, country);
    const cat = String(b.cat || '').slice(0, 60);
    const q = String(b.q || '').slice(0, 80);
    if (!order.lines.length && !cat && !q) { res.status(200).json({ ok: true }); return; }
    const e = L.escapeHtml;
    const src = [b.utm_source, b.utm_medium, b.utm_campaign].filter(Boolean).map(x => String(x).slice(0, 60)).join(' / ');
    const info = `<p style="font-size:14px;"><strong>Niche filter:</strong> ${e(cat || '—')}<br><strong>Search text:</strong> ${e(q || '—')}<br><strong>Traffic source:</strong> ${e(src || 'none')}<br><strong>Referrer:</strong> ${e(String(b.ref || 'direct').slice(0, 200))}<br><strong>Visitor country:</strong> ${e(country || 'unknown')}</p>`;
    await L.sendMail({
      to: L.OWNER_EMAIL,
      subject: order.lines.length ? `WhatsApp chat started — ${order.lines.length} site(s), ${L.fmt(order.total, order.currency)}` : `WhatsApp chat started — browsing ${cat || q}`,
      html: `<h2>A visitor tapped WhatsApp on /guest-posts</h2><p>Their chat should arrive on WhatsApp shortly, with this list pre-filled in the message. Reply there; this email is for context only.</p>${info}${order.lines.length ? L.linesTable(order, true) : '<p>Bucket was empty.</p>'}`
    });
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('guest-wa error:', err);
    res.status(200).json({ ok: true });
  }
};
