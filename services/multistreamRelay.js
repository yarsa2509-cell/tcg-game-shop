const { spawn } = require('child_process');

/**
 * Multi-Platform RTMP Restream Relay Manager
 * Allows Admin to simultaneously broadcast a live HLS/RTMP source to:
 * Website Live Arena + YouTube Live + Facebook Live + TikTok Live
 * Uses system FFmpeg when available; gracefully reports status if FFmpeg is not installed.
 */
const activeProcesses = new Map();

function getRelayStatus() {
  const status = {};
  for (const [platform, entry] of activeProcesses.entries()) {
    status[platform] = {
      running: true,
      startedAt: entry.startedAt,
      pid: entry.proc.pid,
    };
  }
  return status;
}

function stopPlatformRelay(platform) {
  const entry = activeProcesses.get(platform);
  if (entry) {
    try {
      entry.proc.kill('SIGTERM');
    } catch (_) {}
    activeProcesses.delete(platform);
    return true;
  }
  return false;
}

function stopAllRelays() {
  for (const key of Array.from(activeProcesses.keys())) {
    stopPlatformRelay(key);
  }
}

function startMultiPlatformRelay(sourceUrl, targets = {}) {
  stopAllRelays();
  const results = {};

  if (!sourceUrl) {
    return { ok: false, error: 'Source Stream URL (.m3u8 သို့မဟုတ် RTMP URL) အရင်ထည့်ပါ။', results };
  }

  const platforms = [
    { key: 'youtube', cfg: targets.youtube, defaultBase: 'rtmp://a.rtmp.youtube.com/live2/' },
    { key: 'facebook', cfg: targets.facebook, defaultBase: 'rtmps://live-api-s.facebook.com:443/rtmp/' },
    { key: 'tiktok', cfg: targets.tiktok, defaultBase: '' },
  ];

  for (const p of platforms) {
    if (!p.cfg || !p.cfg.enabled || !p.cfg.streamKey) continue;
    const base = (p.cfg.serverUrl || p.defaultBase || '').trim();
    const key = p.cfg.streamKey.trim();
    if (!base) {
      results[p.key] = { started: false, reason: 'RTMP Server URL လိုအပ်ပါသည်' };
      continue;
    }
    const fullRtmp = base.endsWith('/') ? `${base}${key}` : `${base}/${key}`;
    try {
      const proc = spawn('ffmpeg', [
        '-re',
        '-i',
        sourceUrl,
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-ar',
        '44100',
        '-f',
        'flv',
        fullRtmp,
      ]);

      proc.on('error', () => {
        activeProcesses.delete(p.key);
      });
      proc.on('exit', () => {
        activeProcesses.delete(p.key);
      });

      activeProcesses.set(p.key, { proc, startedAt: new Date().toISOString() });
      results[p.key] = { started: true, pid: proc.pid };
    } catch (err) {
      results[p.key] = { started: false, reason: `FFmpeg unavailable (${err.message})` };
    }
  }

  return { ok: true, results, active: getRelayStatus() };
}

module.exports = {
  getRelayStatus,
  startMultiPlatformRelay,
  stopPlatformRelay,
  stopAllRelays,
};
