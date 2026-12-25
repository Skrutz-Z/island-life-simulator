// Shared helpers for the account and admin pages.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function getJSON(url) {
  const r = await fetch(url, { credentials: 'same-origin' });
  if (r.status === 401) { location.href = '/login.html'; throw new Error('signed out'); }
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

const LABELS = {
  sign_in: 'Signed in', sign_out: 'Signed out', open_game: 'Opened the game', leave: 'Left the game',
  power: 'Used a power', move: 'Moved someone', weather: 'Changed the weather', pick: 'Picked something to add',
  describe_own: 'Described their own creation', speed: 'Changed speed', play: 'Pressed play', pause: 'Paused',
  scenario: 'Changed scenario', new_island: 'Started a new island', snapshot: 'World summary',
};
const label = t => LABELS[t] || t;

const TOOL_NAMES = { spawn: 'Add', bless: 'Bless', smite: 'Lightning', fire: 'Fire', meteor: 'Meteor', tornado: 'Tornado', grab: 'Grab' };

function details(e) {
  const d = e.data || {};
  switch (e.type) {
    case 'power': return `${TOOL_NAMES[d.tool] || d.tool}${d.what ? ': ' + d.what : ''} at ${d.x},${d.y} (year ${d.year})`;
    case 'move': return `${d.who}${d.kind && d.kind !== d.who ? ' (' + d.kind + ')' : ''}, year ${d.year}`;
    case 'weather': return d.type;
    case 'pick': return d.name;
    case 'describe_own': return `“${d.text}”`;
    case 'speed': return `${d.speed}×`;
    case 'scenario': case 'new_island': return d.preset || '';
    case 'snapshot': return `Year ${d.year} · ${d.people} people · ${d.civs} civilisations${d.top ? ' · ' + d.top : ''}`;
    case 'sign_in': return d.method === 'dev' ? 'local test sign-in' : 'GitHub';
    case 'open_game': return d.w ? `${d.w}×${d.h} window` : '';
    default: { const s = JSON.stringify(d); return s === '{}' ? '' : s; }
  }
}

function ago(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(ts).toLocaleDateString();
}

function renderEvents(tbody, events, withUser) {
  const cols = withUser ? 4 : 3;
  tbody.innerHTML = events.length
    ? events.map(e => `<tr><td title="${esc(new Date(e.ts).toLocaleString())}">${ago(e.ts)}</td>${withUser ? `<td>${esc(e.login)}</td>` : ''}<td>${esc(label(e.type))}</td><td class="muted">${esc(details(e))}</td></tr>`).join('')
    : `<tr><td colspan="${cols}" class="muted">Nothing recorded yet.</td></tr>`;
}
