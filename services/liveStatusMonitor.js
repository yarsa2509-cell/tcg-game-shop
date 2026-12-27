const offlineStrikes = new Map();

async function fetchTextWithTimeout(url, ms = 7000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36' },
      redirect: 'follow',
    });
    if (!res.ok) return { ok: false, status: res.status, text: '' };
    return { ok: true, status: res.status, text: await res.text() };
  } catch (_) {
    return { ok: false, status: 0, text: '' };
  } finally {
    clearTimeout(timer);
  }
}

function detectPlatform(url) {
  const u = String(url || '').toLowerCase();
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube';
  if (u.includes('facebook.com') || u.includes('fb.watch')) return 'facebook';
  if (u.includes('tiktok.com')) return 'tiktok';
  return 'other';
}

async function probeExternalLive(url) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl || !cleanUrl.startsWith('http')) return { status: 'unknown' };
  const platform = detectPlatform(cleanUrl);
  const resp = await fetchTextWithTimeout(cleanUrl, 7500);
  if (!resp.ok || !resp.text) {
    if (resp.status === 404 || resp.status === 410) return { status: 'ended', reason: 'HTTP 404/410' };
    return { status: 'unknown' };
  }
  const html = resp.text;
  if (platform === 'youtube') {
    if (/"isLiveNow"\s*:\s*true/i.test(html) || /"isLive"\s*:\s*true/i.test(html)) return { status: 'live' };
    if (/"isLiveNow"\s*:\s*false/i.test(html) || /"endDate"\s*:\s*"/i.test(html) || /Live stream offline/i.test(html) || /This live event has ended/i.test(html)) {
      return { status: 'ended', reason: 'YouTube live ended' };
    }
  } else if (platform === 'tiktok') {
    if (/"status"\s*:\s*2\b/i.test(html)) return { status: 'live' };
    if (/"status"\s*:\s*4\b/i.test(html) || /LIVE has ended/i.test(html)) return { status: 'ended', reason: 'TikTok LIVE ended' };
  } else if (platform === 'facebook') {
    if (/"is_live_streaming"\s*:\s*true/i.test(html) || /"broadcast_status"\s*:\s*"LIVE"/i.test(html)) return { status: 'live' };
    if (/"broadcast_status"\s*:\s*"(VOD|VOD_READY|SEAL_STARTED)"/i.test(html) || /"is_live_streaming"\s*:\s*false/i.test(html)) {
      return { status: 'ended', reason: 'Facebook Live ended' };
    }
  }
  return { status: 'unknown' };
}

function startMonitor({ getDb, onAutoEndRegular, onAutoEndTournament, onAutoEndRoom, intervalMs = 35000 }) {
  async function tick() {
    const db = getDb();
    if (!db) return;

    const rl = db.regularLive;
    if (rl && rl.isLive && rl.autoEndEnabled !== false) {
      const activeUrl = (rl.activePlatform === 'youtube' && rl.youtubeUrl) || (rl.activePlatform === 'facebook' && rl.facebookUrl) || (rl.activePlatform === 'tiktok' && rl.tiktokUrl) || rl.youtubeUrl || rl.facebookUrl || rl.tiktokUrl || '';
      if (activeUrl) {
        const probe = await probeExternalLive(activeUrl);
        rl.lastProbeStatus = probe.status;
        rl.lastCheckedAt = new Date().toISOString();
        if (probe.status === 'ended') {
          const s = (offlineStrikes.get('regular') || 0) + 1;
          offlineStrikes.set('regular', s);
          if (s >= 2) { offlineStrikes.set('regular', 0); onAutoEndRegular && onAutoEndRegular(probe.reason); }
        } else offlineStrikes.set('regular', 0);
      }
    } else offlineStrikes.set('regular', 0);

    const lm = db.liveMatch;
    if (lm && lm.isLive && !lm.recordLiveActive && lm.autoEndEnabled !== false) {
      const activeUrl = lm.streamSources?.youtube || lm.streamSources?.facebook || lm.streamSources?.tiktok || lm.streamUrl || '';
      if (activeUrl && detectPlatform(activeUrl) !== 'other') {
        const probe = await probeExternalLive(activeUrl);
        lm.lastProbeStatus = probe.status;
        lm.lastCheckedAt = new Date().toISOString();
        if (probe.status === 'ended') {
          const s = (offlineStrikes.get('tournament') || 0) + 1;
          offlineStrikes.set('tournament', s);
          if (s >= 2) { offlineStrikes.set('tournament', 0); onAutoEndTournament && onAutoEndTournament(probe.reason); }
        } else offlineStrikes.set('tournament', 0);
      }
    } else offlineStrikes.set('tournament', 0);

    // Auto-End Monitor for ALL active Multi-Room External Live Channels (YouTube / Facebook / TikTok)
    const rooms = Array.isArray(db.liveRooms) ? db.liveRooms : [];
    for (const rm of rooms) {
      if (!rm || !rm.isLive || rm.recordLiveActive || rm.autoEndEnabled === false) {
        offlineStrikes.delete(rm?.id);
        continue;
      }
      const activeUrl = rm.streamUrl || rm.youtubeUrl || rm.facebookUrl || rm.tiktokUrl || '';
      if (activeUrl && detectPlatform(activeUrl) !== 'other') {
        const probe = await probeExternalLive(activeUrl);
        rm.lastProbeStatus = probe.status;
        rm.lastCheckedAt = new Date().toISOString();
        if (probe.status === 'ended') {
          const s = (offlineStrikes.get(rm.id) || 0) + 1;
          offlineStrikes.set(rm.id, s);
          if (s >= 2) {
            offlineStrikes.delete(rm.id);
            onAutoEndRoom && onAutoEndRoom(rm.id, probe.reason);
          }
        } else {
          offlineStrikes.set(rm.id, 0);
        }
      }
    }
  }
  const handle = setInterval(() => tick().catch(() => {}), intervalMs);
  return { stop: () => clearInterval(handle), checkNow: tick };
}

module.exports = { startMonitor, probeExternalLive, detectPlatform };
