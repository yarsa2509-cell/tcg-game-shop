'use strict';

const geoCache = new Map();

function extractClientIp(reqOrSocket) {
  const hdrs = reqOrSocket?.headers || reqOrSocket?.handshake?.headers || {};
  const xff = String(hdrs['x-forwarded-for'] || hdrs['x-real-ip'] || '').split(',')[0].trim();
  const raw = xff || String(reqOrSocket?.ip || reqOrSocket?.socket?.remoteAddress || reqOrSocket?.handshake?.address || '').trim();
  return raw.replace(/^::ffff:/i, '');
}

function isPrivateIp(ip) {
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') return true;
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|fc|fd)/i.test(ip);
}

function ipMatchesRule(ip, rule) {
  const r = String(rule || '').trim();
  if (!ip || !r) return false;
  if (r === ip) return true;
  if (r.includes('/')) {
    const [base, bitsStr] = r.split('/');
    const bits = Number(bitsStr);
    if (!Number.isFinite(bits) || bits < 0 || bits > 32) return false;
    const toNum = (addr) => {
      const ps = addr.split('.').map(Number);
      if (ps.length !== 4 || ps.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
      return (((ps[0] << 24) >>> 0) + (ps[1] << 16) + (ps[2] << 8) + ps[3]) >>> 0;
    };
    const a = toNum(ip), b = toNum(base);
    if (a === null || b === null) return false;
    const mask = bits === 0 ? 0 : ((0xFFFFFFFF << (32 - bits)) >>> 0);
    return (a & mask) === (b & mask);
  }
  return ip.startsWith(r);
}

async function resolveGeo(reqOrSocket) {
  const hdrs = reqOrSocket?.headers || reqOrSocket?.handshake?.headers || {};
  const ip = extractClientIp(reqOrSocket);
  const hdrCountry = String(
    hdrs['cf-ipcountry'] || hdrs['x-vercel-ip-country'] || hdrs['x-appengine-country'] || hdrs['x-geo-country'] || hdrs['cloudfront-viewer-country'] || ''
  ).trim().toUpperCase();
  const hdrRegion = String(
    hdrs['x-vercel-ip-country-region'] || hdrs['x-appengine-region'] || hdrs['x-geo-region'] || ''
  ).trim();
  if (hdrCountry && hdrCountry !== 'XX' && hdrCountry !== 'T1') {
    return { ip, country: hdrCountry, region: hdrRegion, source: 'header' };
  }
  if (!ip || isPrivateIp(ip)) return { ip, country: '', region: '', source: 'local' };
  const hit = geoCache.get(ip);
  if (hit && Date.now() - hit.ts < 6 * 60 * 60 * 1000) return hit.data;

  try {
    const ctrl = new AbortController();
    const tmr = setTimeout(() => ctrl.abort(), 1400);
    const resp = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country_code,region,city`, { signal: ctrl.signal });
    clearTimeout(tmr);
    if (resp.ok) {
      const j = await resp.json();
      if (j && j.success !== false) {
        const data = { ip, country: String(j.country_code || '').toUpperCase(), region: [j.region, j.city].filter(Boolean).join(', '), source: 'ipwho.is' };
        geoCache.set(ip, { ts: Date.now(), data });
        if (geoCache.size > 2000) geoCache.delete(geoCache.keys().next().value);
        return data;
      }
    }
  } catch (_) {}
  return { ip, country: '', region: '', source: 'unknown' };
}

function evaluateGeoRules({ ip, country, region }, rules) {
  if (!rules || !rules.enabled) return { blocked: false, reason: 'Geo-block disabled' };
  const allowIps = Array.isArray(rules.allowlistIps) ? rules.allowlistIps : [];
  if (ip && allowIps.some((r) => ipMatchesRule(ip, r))) return { blocked: false, reason: 'IP in allowlist' };
  const blockIps = Array.isArray(rules.blockedIps) ? rules.blockedIps : [];
  if (ip && blockIps.some((r) => ipMatchesRule(ip, r))) return { blocked: true, reason: `IP blocked (${ip})` };

  const c = String(country || '').trim().toUpperCase();
  const rText = String(region || '').trim().toLowerCase();
  const countries = (Array.isArray(rules.countries) ? rules.countries : []).map((x) => String(x || '').trim().toUpperCase()).filter(Boolean);
  const regions = (Array.isArray(rules.regions) ? rules.regions : []).map((x) => String(x || '').trim().toLowerCase()).filter(Boolean);

  const countryMatch = Boolean(c && countries.includes(c));
  const regionMatch = Boolean(rText && regions.some((rg) => rText.includes(rg)));

  if (rules.mode === 'whitelist') {
    if (!c && !countries.length) return { blocked: false, reason: 'No whitelist countries configured' };
    if (countryMatch || regionMatch) return { blocked: false, reason: 'Matched whitelist' };
    return { blocked: true, reason: c ? `Country ${c} not in whitelist` : 'Unknown country blocked by whitelist' };
  }
  if (countryMatch) return { blocked: true, reason: `Country blocked (${c})` };
  if (regionMatch) return { blocked: true, reason: `Region blocked (${region})` };
  return { blocked: false, reason: 'Allowed' };
}

function isGeoExemptPath(pathname) {
  const p = String(pathname || '').toLowerCase();
  return (
    p === '/admin' || p === '/admin.html' ||
    p.startsWith('/api/admin') || p.startsWith('/css/admin') || p.startsWith('/js/admin') ||
    p.startsWith('/assets/') || p === '/favicon.ico' || p === '/robots.txt'
  );
}

function createGeoMiddleware(getRules) {
  return async (req, res, next) => {
    try {
      const rules = getRules();
      if (!rules || !rules.enabled) return next();
      if (isGeoExemptPath(req.path)) return next();
      const geo = await resolveGeo(req);
      const verdict = evaluateGeoRules(geo, rules);
      if (!verdict.blocked) return next();
      const msgMy = rules.blockMessageMy || 'သင့်ဒေသ/နိုင်ငံမှ ဝင်ရောက်ခွင့် ပိတ်ထားပါသည်။';
      const msgEn = rules.blockMessageEn || 'Access restricted in your region.';
      if (req.path.startsWith('/api/')) {
        return res.status(451).json({ ok: false, geoBlocked: true, country: geo.country, region: geo.region, reason: verdict.reason, error: `${msgMy} (${msgEn})` });
      }
      return res.status(451).send(`<!DOCTYPE html><html lang="my"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>Regional Restriction</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#070B14;color:#F8FAFC;font-family:system-ui,'Noto Sans Myanmar',sans-serif;padding:20px;text-align:center}.card{max-width:440px;width:100%;background:#0F172A;border:1px solid rgba(244,63,94,.45);border-radius:18px;padding:28px}.pill{display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(244,63,94,.16);color:#FB7185;font-weight:800;font-size:12px;margin-bottom:14px}h1{font-size:20px;margin:0 0 10px}p{font-size:14px;line-height:1.6;color:#CBD5E1;margin:6px 0}.meta{margin-top:16px;padding-top:12px;border-top:1px solid rgba(148,163,184,.2);font-size:12px;color:#94A3B8}</style></head><body><div class="card"><div class="pill">HTTP 451 • REGIONAL RESTRICTION</div><h1>ဝင်ရောက်ခွင့် ပိတ်ပင်ထားပါသည်</h1><p>${msgMy}</p><p style="color:#94A3B8;font-size:13px;">${msgEn}</p><div class="meta">Region: ${geo.country || 'N/A'}${geo.region ? ' / ' + geo.region : ''} • Policy: ${verdict.reason}</div></div></body></html>`);
    } catch (_) {
      return next();
    }
  };
}

module.exports = { extractClientIp, resolveGeo, evaluateGeoRules, createGeoMiddleware };
