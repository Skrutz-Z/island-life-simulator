// Sends the game's actions to the server in small batches, and shows the signed-in player's account chip.
(() => {
  const play = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)).slice(0, 36);
  let queue = [];

  window.__islandTrack = (type, data) => {
    queue.push({ type, data, t: Date.now() });
    if (queue.length >= 50) flush();
  };

  async function flush(useBeacon) {
    if (!queue.length) return;
    const batch = queue.splice(0, 100);
    const body = JSON.stringify({ play, events: batch });
    if (useBeacon && navigator.sendBeacon) {
      navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }));
      return;
    }
    try {
      const r = await fetch('/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, credentials: 'same-origin' });
      if (r.status === 401) location.href = '/login.html';
      else if (!r.ok) queue.unshift(...batch);
    } catch {
      queue.unshift(...batch); // offline: try again later
    }
  }

  setInterval(flush, 10000);
  addEventListener('pagehide', () => { window.__islandTrack('leave', {}); flush(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(true); });
  window.__islandTrack('open_game', { w: innerWidth, h: innerHeight });

  // Account chip, bottom-right.
  fetch('/api/me', { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).then(me => {
    if (!me) return;
    const css = document.createElement('style');
    css.textContent = `
      #acct{position:fixed;right:12px;bottom:12px;z-index:50;font:600 13px system-ui,sans-serif}
      #acct>button{display:flex;align-items:center;gap:8px;padding:5px 12px 5px 5px;border-radius:999px;border:1px solid rgba(255,255,255,.35);
        background:rgba(235,242,246,.78);backdrop-filter:blur(14px);color:#13232e;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.18)}
      #acct img,#acct .av{width:26px;height:26px;border-radius:50%;background:#2a9d8f;color:#fff;display:grid;place-items:center}
      #acct menu{position:absolute;right:0;bottom:44px;margin:0;padding:6px;list-style:none;min-width:170px;border-radius:14px;
        background:rgba(245,249,251,.96);box-shadow:0 12px 30px rgba(0,0,0,.25);display:none}
      #acct.open menu{display:block}
      #acct menu a{display:block;padding:8px 10px;border-radius:9px;color:#13232e;text-decoration:none}
      #acct menu a:hover{background:rgba(0,0,0,.06)}`;
    document.head.appendChild(css);
    const box = document.createElement('div');
    box.id = 'acct';
    const av = me.avatar ? `<img alt="" src="${encodeURI(me.avatar)}">` : `<span class="av">${(me.login[0] || '?').toUpperCase()}</span>`;
    box.innerHTML = `<button type="button" aria-haspopup="menu">${av}<span></span></button>
      <menu><li><a href="/account">My data</a></li>${me.admin ? '<li><a href="/admin">Admin dashboard</a></li>' : ''}<li><a href="/auth/logout">Sign out</a></li></menu>`;
    box.querySelector('button span').textContent = me.login;
    box.querySelector('button').onclick = () => box.classList.toggle('open');
    document.addEventListener('click', e => { if (!box.contains(e.target)) box.classList.remove('open'); });
    document.body.appendChild(box);
  });
})();
