(function () {
  'use strict';
  const T = window.TIVO;
  async function loadArena() {
    const d = await (await fetch(T.api('/api/tournaments'), { cache: 'no-store' })).json();
    if (!d.ok) return;
    const lives = d.liveTournamentRooms || [];
    const strip = document.getElementById('arenaLiveStrip');
    if (lives.length) {
      strip.style.display = 'block';
      strip.innerHTML = lives.map((r) => `<a href="/live.html" class="card" style="display:flex;align-items:center;justify-content:space-between;gap:10px;border-color:rgba(244,63,94,0.5);margin-bottom:8px;"><div><span class="pill pill-red">TOURNAMENT LIVE</span> <strong style="margin-left:6px;">${T.esc(r.title)}</strong></div><strong>${T.esc(r.teamA?.name)} ${r.teamA?.score ?? 0} : ${r.teamB?.score ?? 0} ${T.esc(r.teamB?.name)}</strong></a>`).join('');
    }
    const grid = document.getElementById('arenaTrnGrid');
    grid.innerHTML = (d.tournaments || []).map((t) => `<div class="card" style="margin:0;background:var(--card);">
      <div class="card-head"><strong style="font-size:15px;">${T.esc(t.title)}</strong><span class="pill pill-green">${T.esc(t.status)}</span></div>
      <div style="font-size:12.5px;color:var(--cyan);font-weight:800;margin-bottom:6px;">Prize Pool: ${T.esc(t.prizePool)} • ${T.esc(t.game)}</div>
      <p style="font-size:12px;color:var(--sub);margin-bottom:12px;">${T.esc(t.rules)}</p>
      <button type="button" class="btn btn-primary btn-sm trn-reg-btn" data-tid="${T.esc(t.id)}">အသင်းစာရင်းသွင်းမည်</button>
    </div>`).join('');
    grid.querySelectorAll('.trn-reg-btn').forEach((b) => {
      b.onclick = async () => {
        if (!T.getToken()) return T.toast('စာရင်းသွင်းရန် အကောင့် အရင်ဝင်ပါ', false);
        const teamName = prompt('အသင်းအမည် (Team Name) ထည့်ပါ:');
        if (!teamName || !teamName.trim()) return;
        const captainContact = prompt('Captain ဖုန်း သို့မဟုတ် Telegram ထည့်ပါ:', '');
        const r = await (await fetch(T.api(`/api/tournaments/${encodeURIComponent(b.dataset.tid)}/register`), {
          method: 'POST', headers: T.authHeaders(), body: JSON.stringify({ teamName: teamName.trim(), captainContact: (captainContact || '').trim() }),
        })).json();
        T.toast(r.ok ? 'ပြိုင်ပွဲ စာရင်းသွင်းပြီးပါပြီ' : (r.error || 'Error'), r.ok);
      };
    });
  }
  loadArena();
})();
