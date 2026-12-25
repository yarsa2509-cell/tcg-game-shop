(async function () {
  await window.TCG.initShell();
  const user = window.TCG.getUser();
  const socket = io(window.TCG_API_BASE || undefined);
  const bodyEl = document.getElementById('supportMessages');
  const textIn = document.getElementById('supTextInput');
  const sendBtn = document.getElementById('supSendBtn');

  let thread = null;
  let pendingImage = null;

  function renderMessages(t) {
    thread = t;
    bodyEl.innerHTML = (t.messages || [])
      .map((m) => {
        const cls = m.sender === 'user' ? 'me' : m.sender === 'admin' ? 'them admin' : 'them';
        return `
          <div class="msg-group ${cls}">
            <div class="msg-sender-tag">${window.TCG.escapeHtml(m.senderName || m.sender)} &bull; ${window.TCG.timeAgo(m.createdAt)}</div>
            <div class="msg-bubble">
              ${m.imageUrl ? `<img src="${m.imageUrl}" style="max-width:220px;border-radius:10px;margin-bottom:6px;" />` : ''}
              <div>${window.TCG.escapeHtml(m.text).replace(/\n/g, '<br>')}</div>
              ${m.escalated ? `<div style="margin-top:6px;font-size:11px;color:#FDE047;font-weight:800;">⚡ Priority Alert sent to TCG Admin</div>` : ''}
            </div>
          </div>`;
      })
      .join('');
    bodyEl.scrollTop = bodyEl.scrollHeight;
  }

  const init = await (await fetch(
    window.TCG.api(`/api/support/thread?userId=${encodeURIComponent(user.userId)}&userName=${encodeURIComponent(user.name)}&lang=${window.TCG_I18N.detectLang()}`),
    { headers: window.TCG.authHeaders() }
  )).json();

  if (init.ok && init.thread) {
    renderMessages(init.thread);
    socket.on(`support:thread:${init.thread.id}`, ({ thread: updated }) => renderMessages(updated));
  }

  document.getElementById('supImgInput').onchange = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    pendingImage = await window.TCG.fileToBase64(f);
    textIn.placeholder = `ပုံရွေးပြီး (${f.name}) — စာသားထည့်ပြီး Send နှိပ်ပါ`;
  };

  async function sendMessage(overrideText = null) {
    const text = overrideText !== null ? overrideText : textIn.value.trim();
    if (!text && !pendingImage) return;
    sendBtn.disabled = true;
    sendBtn.textContent = '...';
    try {
      const r = await (await fetch(window.TCG.api('/api/support/message'), {
        method: 'POST',
        headers: window.TCG.authHeaders(),
        body: JSON.stringify({
          userId: user.userId,
          userName: user.name,
          userAvatar: user.avatar,
          text,
          imageBase64: pendingImage,
          lang: window.TCG_I18N.detectLang(),
        }),
      })).json();
      if (r.ok && r.thread) {
        renderMessages(r.thread);
        textIn.value = '';
        pendingImage = null;
        document.getElementById('supImgInput').value = '';
        textIn.placeholder = 'မေးလိုရာ သို့မဟုတ် ပြဿနာကို မြန်မာ/English ဖြင့် ရေးပို့ပါ...';
      }
    } finally {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send';
    }
  }

  document.getElementById('supportForm').onsubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  document.getElementById('callAdminBtn').onclick = () => {
    sendMessage('Admin နဲ့ တိုက်ရိုက်ဆက်သွယ်ပြောဆိုလိုပါသည်။ (Need direct Admin support)');
  };
})();
