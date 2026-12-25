const { spawn } = require('child_process');
let activeProcs = [];
function stopAllRelays() { activeProcs.forEach((p) => { try { p.kill('SIGTERM'); } catch (_) {} }); activeProcs = []; }
function startMultiPlatformRelay(sourceUrl, config) {
  stopAllRelays();
  if (!sourceUrl) return { ok: false, error: 'Source stream URL required' };
  const targets = [];
  ['youtube', 'facebook', 'tiktok'].forEach((p) => {
    const c = config?.[p];
    if (c?.enabled && c.serverUrl && c.streamKey) targets.push({ platform: p, rtmp: `${c.serverUrl.replace(/\/$/, '')}/${c.streamKey}` });
  });
  if (!targets.length) return { ok: false, error: 'Enable at least one platform stream key' };
  targets.forEach((t) => { try { activeProcs.push(spawn('ffmpeg', ['-re', '-i', sourceUrl, '-c', 'copy', '-f', 'flv', t.rtmp], { stdio: 'ignore' })); } catch (_) {} });
  return { ok: true, started: targets.map((t) => t.platform) };
}
module.exports = { startMultiPlatformRelay, stopAllRelays };
