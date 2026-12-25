(async function () {
  await window.TCG.initShell();
  const d = await (await fetch(window.TCG.api('/api/highlights'))).json();
  const items = d.items || [];
  let filter = 'all';

  function buildMedia(i) {
    const url = (i.videoUrl || '').trim();
    const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (yt) {
      return `<iframe src="https://www.youtube.com/embed/${yt[1]}" allowfullscreen></iframe>`;
    }
    if (/\.(mp4|webm)(\?.*)?$/i.test(url)) {
      return `<video controls poster="${i.thumbnail}" src="${window.TCG.escapeHtml(url)}"></video>`;
    }
    return `<img src="${i.thumbnail}" alt="${window.TCG.escapeHtml(i.title)}" />`;
  }

  function render() {
    const list = filter === 'all' ? items : items.filter((x) => x.type === filter);
    const grid = document.getElementById('hlGrid');
    grid.innerHTML =
      list
        .map(
          (i) => `
      <article class="hl-card">
        <div class="hl-media">${buildMedia(i)}</div>
        <div class="hl-content">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;gap:7px;">
              <span class="status-badge status-DELIVERED">${i.type.toUpperCase()}</span>
              <span style="font-size:11.5px;color:var(--accent-light);font-weight:800;">${window.TCG.escapeHtml(i.game)}</span>
            </div>
            <span style="font-size:11px;color:var(--text-muted);">${window.TCG.timeAgo(i.createdAt)}</span>
          </div>
          <h2 style="font-size:15px;font-weight:800;">${window.TCG.escapeHtml(i.title)}</h2>
          <p style="font-size:13px;color:var(--text-secondary);flex:1;">${window.TCG.escapeHtml(i.summary)}</p>
          <div style="display:flex;gap:8px;margin-top:6px;">
            ${i.videoUrl ? `<a href="${window.TCG.escapeHtml(i.videoUrl)}" target="_blank" class="btn btn-primary btn-sm" style="flex:1;">Open Full Video</a>` : ''}
            <button type="button" class="btn btn-ghost btn-sm hl-share-btn" data-title="${window.TCG.escapeHtml(i.title)}" data-url="${window.TCG.escapeHtml(i.videoUrl || location.href)}">Share</button>
          </div>
        </div>
      </article>`
        )
        .join('') || '<div class="alert alert-info">ပို့စ်မရှိသေးပါ။</div>';

    grid.querySelectorAll('.hl-share-btn').forEach((btn) => {
      btn.onclick = () => window.TCG.openShareSheet({ title: btn.dataset.title, text: 'TCG Esports Highlight', url: btn.dataset.url });
    });
  }

  document.querySelectorAll('.f-btn').forEach((b) => {
    b.onclick = () => {
      filter = b.dataset.f;
      document.querySelectorAll('.f-btn').forEach((x) => (x.className = 'btn btn-ghost btn-sm f-btn'));
      b.className = 'btn btn-primary btn-sm f-btn';
      render();
    };
  });
  render();
})();
