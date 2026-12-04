(() => {
'use strict';

// ---------- constants ----------
const AVATARS = ['🐶', '🐱', '🦊', '🐼', '🐸', '🐵', '🦁', '🐯', '🐨', '🐷', '🐙', '🦄',
  '🐝', '🐧', '🦉', '🐢', '🦖', '👽', '🤖', '👻', '🎃', '🍕', '🌵', '⭐'];
const REACTIONS = ['👍', '😂', '🔥', '😮', '😭', '😡'];
const COLORS = ['#e5484d', '#22a861', '#f2b705', '#3a7bf0'];
const COLOR_NAMES = ['Red', 'Green', 'Yellow', 'Blue'];
const SEAT_LAYOUT = { 1: [0], 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
const TURN_TIMES = [0, 10, 15, 20, 30, 45, 60];
const FINISH = 56;
const LAST_TRACK = 50;
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

// Board geometry on a 15x15 grid, [column, row].
// The shared track starts at Red's start square and runs clockwise.
const TRACK = (() => {
  const t = [];
  const seg = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) t.push([x + dx * i, y + dy * i]); };
  seg(1, 6, 1, 0, 5); seg(6, 5, 0, -1, 6); seg(7, 0, 1, 0, 1); seg(8, 0, 0, 1, 6);
  seg(9, 6, 1, 0, 6); seg(14, 7, 0, 1, 1); seg(14, 8, -1, 0, 6); seg(8, 9, 0, 1, 6);
  seg(7, 14, -1, 0, 1); seg(6, 14, 0, -1, 6); seg(5, 8, -1, 0, 6); seg(0, 7, 0, -1, 1); seg(0, 6, 0, -1, 1);
  return t;
})();
const LANES = [
  [1, 2, 3, 4, 5].map((x) => [x, 7]),
  [1, 2, 3, 4, 5].map((y) => [7, y]),
  [13, 12, 11, 10, 9].map((x) => [x, 7]),
  [13, 12, 11, 10, 9].map((y) => [7, y]),
];
const YARDS = [[0, 0], [9, 0], [9, 9], [0, 9]];
const HOMES = [[6.55, 7.5], [7.5, 6.55], [8.45, 7.5], [7.5, 8.45]];
const absOf = (seat, p) => (seat * 13 + p) % 52;

function posXY(seat, p, k) {
  if (p < 0) {
    const [ox, oy] = YARDS[seat];
    return [ox + 1.9 + (k % 2) * 2.2, oy + 1.9 + Math.floor(k / 2) * 2.2];
  }
  if (p <= LAST_TRACK) { const [x, y] = TRACK[absOf(seat, p)]; return [x + 0.5, y + 0.5]; }
  if (p < FINISH) { const [x, y] = LANES[seat][p - 51]; return [x + 0.5, y + 0.5]; }
  return HOMES[seat].slice();
}

// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const SVGNS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
  return e;
};
const randInt = (n) => Math.floor(Math.random() * n);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const session = {
  get() { try { return JSON.parse(sessionStorage.getItem('pl-session')); } catch { return null; } },
  set(v) { try { v ? sessionStorage.setItem('pl-session', JSON.stringify(v)) : sessionStorage.removeItem('pl-session'); } catch { /* ignore */ } },
};
const fairSession = {
  get() { try { return JSON.parse(sessionStorage.getItem('pl-fair')); } catch { return null; } },
  set(v) { try { sessionStorage.setItem('pl-fair', JSON.stringify(v)); } catch { /* ignore */ } },
};
const short = (h) => (h ? h.slice(0, 8) + '…' + h.slice(-6) : '');

const S = {
  ws: null, open: false, queue: [], retry: 0, retryTimer: null,
  state: null, you: null, busy: false,
  muted: store.get('pd-muted', false),
  avatar: store.get('pd-avatar', randInt(AVATARS.length)),
  name: store.get('pd-name', ''),
  lanBase: null, publicBase: null,
  // fair dice bookkeeping
  mySeed: FairDice.randomSeed(), seedFor: null, preCommit: null, gameCommit: null, gameSeed: null, watched: {}, verified: null,
  // animation bookkeeping
  animSeq: null, rollN: null, animating: new Set(), tokenEls: new Map(), boardKey: '',
};

// ---------- screens ----------
const appEl = $('#app');
function showScreen(name) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('active', s.id === 'screen-' + name);
  if (name === 'game') requestAnimationFrame(fitBoard);
  if (name !== 'game') $('#menu').hidden = true;
}
function toast(text, ms = 2200) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, ms);
}
function setRoomInUrl(code) {
  try { history.replaceState(null, '', code ? `/ludo?room=${code}` : '/ludo'); } catch { /* ignore */ }
}

// ---------- connection ----------
function connect() {
  clearTimeout(S.retryTimer);
  if (S.ws && (S.ws.readyState === 0 || S.ws.readyState === 1)) return;
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ludo-ws');
  S.ws = ws;
  ws.onopen = () => {
    S.open = true;
    S.retry = 0;
    updateConn();
    const s = session.get();
    if (s) ws.send(JSON.stringify({ type: 'rejoin', code: s.code, token: s.token }));
    const q = S.queue;
    S.queue = [];
    q.forEach((m) => ws.send(JSON.stringify(m)));
  };
  ws.onmessage = (e) => {
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    onMessage(m);
  };
  ws.onclose = () => {
    if (S.ws !== ws) return;
    S.open = false;
    S.ws = null;
    updateConn();
    S.retryTimer = setTimeout(connect, Math.min(5000, 300 * Math.pow(1.6, S.retry++)));
  };
  ws.onerror = () => { try { ws.close(); } catch { /* ignore */ } };
}
function send(m, queueIfClosed = false) {
  if (S.open && S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify(m));
  else if (queueIfClosed) { S.queue.push(m); connect(); }
}
function updateConn() {
  $('#conn').hidden = S.open || (!S.state && !session.get());
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (!S.ws || S.ws.readyState > 1) { S.retry = 0; connect(); }
    keepAwake();
  }
});
window.addEventListener('online', () => { S.retry = 0; connect(); });
window.addEventListener('pageshow', (e) => { if (e.persisted) { S.retry = 0; connect(); } });

function onMessage(m) {
  switch (m.type) {
    case 'joined':
      S.you = m.you;
      session.set({ code: m.code, token: m.token });
      setRoomInUrl(m.code);
      setBusy(false);
      keepAwake();
      loadInfo();
      break;
    case 'state': applyState(m); break;
    case 'react': showReaction(m); break;
    case 'error': setBusy(false); toast(m.message); break;
    case 'rejoinFailed':
      session.set(null);
      leaveToHome();
      toast('That game has ended.');
      break;
    case 'kicked':
      session.set(null);
      setRoomInUrl(null);
      leaveToHome();
      toast('You were removed from the room.');
      break;
  }
  updateConn();
}

function leaveToHome() {
  S.state = null;
  S.animSeq = null;
  S.rollN = null;
  setBusy(false);
  renderHome();
  showScreen('home');
  updateConn();
}

// ---------- state ----------
const mySeat = (st) => {
  const me = st.players.find((p) => p.id === st.you);
  return me ? me.seat : null;
};

function applyState(m) {
  S.offset = m.now - Date.now();
  const prev = S.state;
  S.state = m;
  S.you = m.you;
  trackFairness(prev, m);
  feedback(prev, m);
  render();
}

// Remember the dice lock we saw *before* each game and the rolls we watched, to check them at the end.
function trackFairness(prev, st) {
  if (st.phase !== 'playing') {
    S.preCommit = st.fair.commit;
    if (S.seedFor !== st.fair.commit) {
      S.seedFor = st.fair.commit;
      S.mySeed = FairDice.randomSeed();
      send({ type: 'seed', seed: S.mySeed });
    }
  }
  const starting = st.phase === 'playing' && (!prev || prev.phase !== 'playing');
  if (starting) {
    S.verified = null;
    const saved = fairSession.get();
    if (!prev && saved && saved.commit === st.fair.commit) {
      // Reloaded the page mid-game: pick up what this tab saw before.
      S.gameCommit = saved.commit;
      S.gameSeed = saved.seed;
      S.watched = saved.watched || {};
    } else {
      S.gameCommit = prev ? S.preCommit : null;
      S.gameSeed = prev && mySeat(st) != null ? S.mySeed : null;
      S.watched = {};
      if (S.gameCommit && S.gameCommit !== st.fair.commit) toast('⚠️ The dice lock changed when the game started!', 5000);
    }
  }
  const g = st.game;
  if (g && g.lastRoll && st.phase === 'playing') {
    S.watched[g.lastRoll.n] = g.lastRoll.v;
    if (S.gameCommit) fairSession.set({ commit: S.gameCommit, seed: S.gameSeed, watched: S.watched });
  }
  if (st.phase === 'over' && st.reveal && !S.verified) {
    S.verified = FairDice.verify(st.reveal, { commit: S.gameCommit, mySeed: S.gameSeed, watched: S.watched });
  }
}

function feedback(prev, cur) {
  const g = cur.game;
  if (!g || !prev || !prev.game) return;
  const me = mySeat(cur);
  if (cur.phase === 'playing' && g.turn === me && g.rolled == null && !(prev.game.turn === me && prev.game.rolled == null)) {
    sfx('turn'); buzz([60, 40, 60]);
  }
  if (prev.phase === 'playing' && cur.phase === 'over') { sfx('win'); buzz([50, 40, 50, 40, 120]); }
}

function render() {
  const st = S.state;
  if (!st) { showScreen('home'); return; }
  if (st.phase === 'lobby') {
    renderLobby(st);
    showScreen('lobby');
  } else {
    renderGame(st);
    showScreen('game');
  }
}

// ---------- home ----------
const params = new URLSearchParams(location.search);
const inviteCode = (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

function renderHome() {
  $('#avatar-btn').textContent = AVATARS[S.avatar];
  $('#name-input').value = S.name;
  const s = session.get();
  const code = inviteCode && !(s && s.code === inviteCode) ? inviteCode : '';
  $('#invite-box').hidden = !code;
  $('#invite-code').textContent = code;
  $('#create-btn').classList.toggle('primary', !code);
  if (code) $('#code-input').value = code;
}
function setBusy(b) {
  S.busy = b;
  for (const id of ['#create-btn', '#join-btn', '#join-invite-btn']) $(id).disabled = b;
}
function readName() {
  const input = $('#name-input');
  const name = input.value.trim().slice(0, 16);
  if (!name) {
    input.classList.remove('shake');
    void input.offsetWidth;
    input.classList.add('shake');
    input.focus();
    toast('Enter your name first');
    return null;
  }
  S.name = name;
  store.set('pd-name', name);
  return name;
}
function joinRoom(code) {
  const name = readName();
  if (!name) return;
  code = (code || '').toUpperCase().trim();
  if (code.length !== 4) { toast('Room codes have 4 letters'); $('#code-input').focus(); return; }
  setBusy(true);
  session.set(null);
  send({ type: 'join', code, name, avatar: S.avatar, seed: S.mySeed }, true);
}
$('#avatar-btn').addEventListener('click', () => {
  S.avatar = (S.avatar + 1) % AVATARS.length;
  store.set('pd-avatar', S.avatar);
  $('#avatar-btn').textContent = AVATARS[S.avatar];
  sfx('pop');
});
$('#name-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
$('#create-btn').addEventListener('click', () => {
  const name = readName();
  if (!name) return;
  setBusy(true);
  session.set(null);
  send({ type: 'create', name, avatar: S.avatar, seed: S.mySeed }, true);
});
$('#join-btn').addEventListener('click', () => joinRoom($('#code-input').value));
$('#join-invite-btn').addEventListener('click', () => joinRoom(inviteCode));
$('#code-input').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
$('#code-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinRoom(e.target.value); });

// ---------- invite ----------
function inviteLink(code) {
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const base = S.publicBase || (local && S.lanBase ? S.lanBase : location.origin);
  return `${base}/ludo?room=${code}`;
}
function loadInfo() {
  fetch('/api/info', { cache: 'no-store' }).then((r) => r.json()).then((info) => {
    if (!info) return;
    const changed = info.public !== S.publicBase;
    if (info.lan && info.lan[0]) S.lanBase = info.lan[0];
    S.publicBase = info.public || null;
    if (changed && S.state) render();
  }).catch(() => {});
}
loadInfo();
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* insecure context */ }
  const ta = el('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* ignore */ }
  ta.remove();
  return ok;
}
async function shareInvite() {
  if (!S.state) return;
  const url = inviteLink(S.state.code);
  if (navigator.share) {
    try { await navigator.share({ title: 'Pocket Ludo', text: `Play Ludo with me! Room ${S.state.code}`, url }); return; } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  if (await copyText(url)) toast('Invite link copied');
  else window.prompt('Copy this link', url);
}

// ---------- lobby ----------
const SETTING_DEFS = [
  { key: 'tokens', label: 'Tokens each', values: [2, 3, 4], fmt: (v) => (v === 2 ? '2 ⚡' : String(v)) },
  { key: 'turnTime', label: 'Turn timer', values: TURN_TIMES, fmt: (v) => (v ? v + 's' : 'Off') },
];
const stepperEls = {};
for (const def of SETTING_DEFS) {
  const row = el('div', 'stepper');
  const minus = el('button', null, '−');
  const plus = el('button', null, '+');
  const val = el('span', 'val');
  minus.type = plus.type = 'button';
  minus.setAttribute('aria-label', 'Less ' + def.label);
  plus.setAttribute('aria-label', 'More ' + def.label);
  const ctl = el('div', 'ctl');
  ctl.append(minus, val, plus);
  row.append(el('span', 'lbl', def.label), ctl);
  $('#steppers').append(row);
  const step = (d) => {
    const st = S.state;
    if (!st || st.hostId !== st.you) return;
    const i = def.values.indexOf(st.settings[def.key]);
    const next = def.values[Math.max(0, Math.min(def.values.length - 1, (i < 0 ? 0 : i) + d))];
    send({ type: 'settings', settings: { [def.key]: next } });
    sfx('pop');
  };
  minus.addEventListener('click', () => step(-1));
  plus.addEventListener('click', () => step(1));
  stepperEls[def.key] = { minus, plus, val, def };
}
for (const box of document.querySelectorAll('#settings input[type=checkbox]')) {
  box.addEventListener('change', () => send({ type: 'settings', settings: { [box.dataset.key]: box.checked } }));
}

function renderLobby(st) {
  const isHost = st.hostId === st.you;
  $('#lobby-code').textContent = st.code;
  const link = inviteLink(st.code);
  $('#invite-link').textContent = link.replace(/^https?:\/\//, '');
  const qrSrc = '/qr.svg?text=' + encodeURIComponent(link);
  if ($('#qr').getAttribute('src') !== qrSrc) $('#qr').src = qrSrc;
  const online = !!S.publicBase && link.startsWith(S.publicBase);
  const scope = $('#invite-scope');
  scope.textContent = online ? '🌍 Works from anywhere' : '📶 Friends must be on the same Wi-Fi';
  scope.classList.toggle('online', online);

  const players = st.players;
  const playing = players.slice(0, 4);
  const layout = SEAT_LAYOUT[Math.max(1, playing.length)] || SEAT_LAYOUT[4];
  $('#lobby-count').textContent = `${players.length}${players.length > 4 ? ' — first 4 play, the rest watch' : '/4'}`;
  const grid = $('#lobby-players');
  grid.textContent = '';
  players.forEach((p, i) => {
    const c = el('div', 'pcard' + (p.id === st.you ? ' me' : '') + (p.connected ? '' : ' offline'));
    if (p.id === st.hostId) c.append(el('span', 'crown', '👑'));
    c.append(el('div', 'av', AVATARS[p.avatar] || '🙂'), el('div', 'nm', p.name + (p.id === st.you ? ' (you)' : '')));
    const tag = el('div', 'tag');
    if (i < 4) {
      const dot = el('span', 'seat-dot');
      dot.style.background = COLORS[layout[i]];
      tag.append(dot, COLOR_NAMES[layout[i]] + (p.bot ? ' · computer' : ''));
    } else tag.append('watching');
    c.append(tag);
    if (isHost && p.id !== st.you) {
      const k = el('button', 'kick', '✕');
      k.type = 'button';
      k.setAttribute('aria-label', 'Remove ' + p.name);
      k.addEventListener('click', () => {
        if (p.bot || confirm(`Remove ${p.name}?`)) send({ type: 'kick', id: p.id });
      });
      c.append(k);
    }
    grid.append(c);
  });
  $('#add-bot').hidden = !isHost || players.length >= 4;

  for (const { minus, plus, val, def } of Object.values(stepperEls)) {
    const v = st.settings[def.key];
    val.textContent = def.fmt(v);
    const i = def.values.indexOf(v);
    minus.disabled = !isHost || i <= 0;
    plus.disabled = !isHost || i >= def.values.length - 1;
  }
  for (const box of document.querySelectorAll('#settings input[type=checkbox]')) {
    box.checked = !!st.settings[box.dataset.key];
    box.disabled = !isHost;
  }
  $('#host-note').textContent = isHost ? '' : '(the host picks)';
  $('#lobby-commit').textContent = short(st.fair.commit);
  $('#lobby-seed').textContent = S.mySeed;

  const ready = players.filter((p) => p.connected).length;
  $('#start-btn').hidden = !isHost;
  $('#start-btn').disabled = ready < 2;
  $('#start-btn').textContent = ready < 2 ? 'Invite a friend or add a computer' : 'Start game';
  const wait = $('#wait-text');
  wait.hidden = isHost;
  const host = players.find((p) => p.id === st.hostId);
  wait.textContent = host ? `Waiting for ${host.name} to start…` : 'Waiting for the host…';
}

$('#lobby-share').addEventListener('click', shareInvite);
$('#copy-link').addEventListener('click', async () => {
  if (S.state && await copyText(inviteLink(S.state.code))) toast('Invite link copied');
});
$('#add-bot').addEventListener('click', () => { send({ type: 'addBot' }); sfx('pop'); });
$('#start-btn').addEventListener('click', () => { unlockAudio(); send({ type: 'start' }); });
$('#lobby-leave').addEventListener('click', leaveGame);

// ---------- board ----------
const boardSvg = $('#lboard');
const tokLayer = svgEl('g');
const destLayer = svgEl('g');

function buildBoard() {
  const add = (parent, tag, attrs, text) => { const e = svgEl(tag, attrs); if (text) e.textContent = text; parent.append(e); return e; };
  const base = svgEl('g');
  YARDS.forEach(([ox, oy], s) => {
    add(base, 'rect', { x: ox, y: oy, width: 6, height: 6, fill: COLORS[s] });
    add(base, 'rect', { x: ox + 0.75, y: oy + 0.75, width: 4.5, height: 4.5, rx: 0.6, class: 'yard-inner' });
    for (let k = 0; k < 4; k++) {
      const [x, y] = posXY(s, -1, k);
      add(base, 'circle', { cx: x, cy: y, r: 0.62, class: 'spot', fill: COLORS[s], stroke: COLORS[s] });
    }
  });
  TRACK.forEach(([x, y], i) => {
    const start = i % 13 === 0;
    add(base, 'rect', { x, y, width: 1, height: 1, class: 'cell', ...(start ? { style: `fill:${COLORS[i / 13]}` } : {}) });
    if (SAFE.has(i)) add(base, 'text', { x: x + 0.5, y: y + 0.53, class: 'star', ...(start ? { style: 'fill:#fff' } : {}) }, '★');
  });
  LANES.forEach((lane, s) => lane.forEach(([x, y]) => add(base, 'rect', { x, y, width: 1, height: 1, class: 'cell', style: `fill:${COLORS[s]}` })));
  const c = 7.5;
  [[6, 6, 6, 9], [6, 6, 9, 6], [9, 6, 9, 9], [6, 9, 9, 9]].forEach(([x1, y1, x2, y2], s) => {
    add(base, 'polygon', { points: `${x1},${y1} ${x2},${y2} ${c},${c}`, fill: COLORS[s], stroke: '#fff', 'stroke-width': 0.04 });
  });
  boardSvg.append(base, destLayer, tokLayer);
}
buildBoard();

// One element per token, created when a game starts.
function ensureTokens(g) {
  const key = g.seats.map((s) => (s ? s.id : '-')).join(',') + ':' + g.tokens;
  if (S.boardKey === key) return;
  S.boardKey = key;
  tokLayer.textContent = '';
  S.tokenEls.clear();
  S.animating.clear();
  g.seats.forEach((seat, s) => {
    if (!seat) return;
    for (let k = 0; k < g.tokens; k++) {
      const t = svgEl('g', { class: 'tok' });
      t.append(
        svgEl('circle', { class: 'hit', r: 0.72 }),
        svgEl('circle', { class: 'ring', r: 0.47 }),
        svgEl('circle', { class: 'body', r: 0.36, fill: COLORS[s] }),
        svgEl('circle', { class: 'core', r: 0.13 }),
      );
      t.addEventListener('click', () => tapToken(s, k));
      tokLayer.append(t);
      S.tokenEls.set(`${s}-${k}`, t);
    }
  });
}

const STACK = {
  1: [[0, 0]], 2: [[-0.2, 0], [0.2, 0]], 3: [[-0.2, 0.14], [0.2, 0.14], [0, -0.2]], 4: [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]],
};
function layoutTokens(g) {
  const spots = new Map();
  g.seats.forEach((seat, s) => {
    if (!seat || seat.left) return;
    g.pos[s].forEach((p, k) => {
      const [x, y] = posXY(s, p, k);
      const key = x.toFixed(2) + ',' + y.toFixed(2);
      if (!spots.has(key)) spots.set(key, []);
      spots.get(key).push({ s, k, x, y });
    });
  });
  const out = new Map();
  for (const list of spots.values()) {
    const n = Math.min(list.length, 4);
    list.forEach((t, i) => {
      const [dx, dy] = (STACK[n] || STACK[4])[i % 4];
      out.set(`${t.s}-${t.k}`, { x: t.x + dx, y: t.y + dy, sc: list.length > 1 ? 0.72 : 1 });
    });
  }
  return out;
}
const tf = (x, y, sc = 1) => `translate(${x}px, ${y}px) scale(${sc})`;

function placeTokens(st) {
  const g = st.game;
  const me = mySeat(st);
  const spots = layoutTokens(g);
  const myMoves = st.phase === 'playing' && g.turn === me && g.rolled != null ? g.moves : [];
  for (const [key, t] of S.tokenEls) {
    const [s, k] = key.split('-').map(Number);
    const seat = g.seats[s];
    t.classList.toggle('left', !seat || seat.left);
    const spot = spots.get(key);
    if (spot && !S.animating.has(key)) t.style.transform = tf(spot.x, spot.y, spot.sc);
    t.classList.toggle('can', s === me && myMoves.includes(k) && !S.animating.size);
  }
  // Keep the moving player's tokens on top.
  if (g.turn != null) for (const [key, t] of S.tokenEls) if (key.startsWith(g.turn + '-')) tokLayer.append(t);
  // Show where each possible move would land.
  destLayer.textContent = '';
  if (myMoves.length && !S.animating.size) {
    const seen = new Set();
    for (const k of myMoves) {
      const from = g.pos[me][k];
      const to = from === -1 ? 0 : from + g.rolled;
      if (seen.has(to)) continue;
      seen.add(to);
      const [x, y] = posXY(me, to, 0);
      destLayer.append(svgEl('circle', { cx: x, cy: y, r: 0.4, class: 'dest', stroke: COLORS[me] }));
    }
  }
}

function tapToken(s, k) {
  const st = S.state;
  if (!st || st.phase !== 'playing') return;
  const g = st.game;
  const me = mySeat(st);
  if (s !== me || g.turn !== me || g.rolled == null) return;
  if (!g.moves.includes(k)) {
    // Tapped a token in a stack: move any equivalent token that can move.
    const same = g.moves.find((t) => g.pos[me][t] === g.pos[me][k]);
    if (same == null) { toast(g.pos[me][k] === -1 ? 'You need a 6 to leave the yard' : "That token can't move that far"); return; }
    k = same;
  }
  send({ type: 'move', token: k });
  buzz(15);
}

// Walk the token square by square, then knock captured tokens back to their yards.
function animateMove(st) {
  const g = st.game;
  const L = g.last;
  if (!L || L.seq === S.animSeq) return;
  const first = S.animSeq == null;
  S.animSeq = L.seq;
  if (first) return;
  const key = `${L.seat}-${L.token}`;
  const t = S.tokenEls.get(key);
  if (!t) return;
  const path = [];
  if (L.from === -1) path.push(0);
  else for (let p = L.from + 1; p <= L.to; p++) path.push(p);
  const victims = (L.captured || []).map((c) => ({ key: `${c.seat}-${c.token}`, ...c }));
  S.animating.add(key);
  for (const v of victims) {
    S.animating.add(v.key);
    const ve = S.tokenEls.get(v.key);
    const [x, y] = posXY(v.seat, v.from, v.token);
    if (ve) ve.style.transform = tf(x, y);
  }
  path.forEach((p, i) => {
    setTimeout(() => {
      const [x, y] = posXY(L.seat, p, L.token);
      t.style.transform = tf(x, y, 1.12);
      sfx('step');
    }, i * 140);
  });
  setTimeout(() => {
    S.animating.delete(key);
    if (victims.length) { sfx('hit'); buzz([80, 40, 80]); }
    else if (L.to === FINISH) sfx('home');
    for (const v of victims) {
      const ve = S.tokenEls.get(v.key);
      if (ve) { ve.classList.add('slow'); setTimeout(() => ve.classList.remove('slow'), 400); }
      S.animating.delete(v.key);
    }
    if (S.state && S.state.game) placeTokens(S.state);
  }, path.length * 140 + 40);
}

// ---------- dice ----------
const dieEl = $('#die');
for (let i = 0; i < 9; i++) dieEl.append(el('i'));
function showFace(v) {
  const on = new Set(PIPS[v] || []);
  [...dieEl.children].forEach((p, i) => p.classList.toggle('on', on.has(i)));
}
function animateRoll(st) {
  const lr = st.game.lastRoll;
  if (!lr) { showFace(0); return; }
  if (lr.n === S.rollN) return;
  const first = S.rollN == null;
  S.rollN = lr.n;
  if (first) { showFace(lr.v); return; }
  dieEl.classList.remove('rolling');
  void dieEl.offsetWidth;
  dieEl.classList.add('rolling');
  sfx('roll');
  let i = 0;
  const spin = setInterval(() => {
    showFace(1 + randInt(6));
    if (++i >= 5) {
      clearInterval(spin);
      showFace(lr.v);
      if (lr.v === 6) sfx('six');
    }
  }, 75);
}
dieEl.addEventListener('click', () => {
  const st = S.state;
  if (!st || st.phase !== 'playing') return;
  const g = st.game;
  if (g.turn !== mySeat(st) || g.rolled != null) return;
  unlockAudio();
  send({ type: 'roll' });
  buzz(20);
});

// ---------- game screen ----------
function renderGame(st) {
  const g = st.game;
  ensureTokens(g);
  animateMove(st);
  animateRoll(st);
  placeTokens(st);
  renderSeats(st);
  renderTurn(st);
  renderFeed(st);
  $('#room-chip').textContent = 'ROOM ' + st.code;
  if (!$('#fair-sheet').hidden) renderFair(st);
  renderGameOver(st);
  renderMenu();
}

function renderSeats(st) {
  const g = st.game;
  const box = $('#seats');
  box.textContent = '';
  const byId = new Map(st.players.map((p) => [p.id, p]));
  g.seats.forEach((seat, s) => {
    if (!seat) return;
    const p = byId.get(seat.id);
    const home = g.pos[s].filter((q) => q === FINISH).length;
    const c = el('div', 'seat' + (g.turn === s ? ' turn' : '') + (seat.id === st.you ? ' me' : '') + (seat.left ? ' gone' : ''));
    c.style.setProperty('--sc', COLORS[s]);
    const meta = el('div', 'meta');
    let status = `🏠 ${home}/${g.tokens}`;
    if (seat.left) status = 'left the game';
    else if (seat.bot) status += ' · computer';
    else if (p && !p.connected) status += ' · away, auto-playing';
    else if (p && p.auto) status += ' · auto-playing';
    meta.append(el('div', 'nm', seat.name), el('div', 'sub', status));
    c.append(el('div', 'av', AVATARS[seat.avatar] || '🙂'), meta);
    if (seat.place) c.append(el('div', 'place', ['🥇', '🥈', '🥉', '4️⃣'][seat.place - 1] || ''));
    box.append(c);
  });
}

function renderTurn(st) {
  const g = st.game;
  const me = mySeat(st);
  const title = $('#turn-title');
  const sub = $('#turn-sub');
  const turnSeat = g.turn != null ? g.seats[g.turn] : null;
  dieEl.style.setProperty('--dc', g.turn != null ? COLORS[g.turn] : 'var(--line)');
  const myTurn = st.phase === 'playing' && g.turn === me && me != null;
  const canRoll = myTurn && g.rolled == null;
  dieEl.classList.toggle('mine', canRoll);
  // Don't leave the previous player's number on the die when it's your turn to roll.
  dieEl.classList.toggle('ready', canRoll && !dieEl.classList.contains('rolling'));
  dieEl.classList.toggle('idle', !canRoll && !(g.turn != null && g.rolled != null));
  dieEl.disabled = !canRoll;
  const meP = st.players.find((p) => p.id === st.you);

  if (st.phase === 'over') {
    const w = g.finished.length ? g.seats[g.finished[0]] : null;
    title.textContent = w ? `${w.name} wins! 🎉` : 'Game over';
    sub.textContent = '';
  } else if (me == null) {
    title.textContent = turnSeat ? `${turnSeat.name}'s turn` : '';
    sub.textContent = "You're watching. You'll play next game.";
  } else if (canRoll) {
    title.textContent = 'Your turn!';
    sub.textContent = meP && meP.auto ? 'You timed out, so your turns are being played for you. Tap the dice to take over.' : 'Tap the dice to roll';
  } else if (myTurn) {
    if (g.moves.length) {
      title.textContent = `You rolled a ${g.rolled}`;
      const onlyOne = new Set(g.moves.map((t) => g.pos[me][t])).size === 1;
      sub.textContent = onlyOne && st.settings.autoMove ? 'Moving your only option…' : 'Tap a glowing token';
    } else {
      title.textContent = `You rolled a ${g.rolled}`;
      sub.textContent = g.sixes === 3 && st.settings.threeSixes ? 'Three 6s in a row: your turn is over'
        : g.pos[me].every((q) => q === -1) ? `You need a 6${st.settings.exitOnOne ? ' or a 1' : ''} to leave the yard` : 'No move possible';
    }
  } else if (turnSeat) {
    const p = st.players.find((q) => q.id === turnSeat.id);
    title.textContent = `${turnSeat.name}'s turn`;
    if (g.rolled != null) sub.textContent = `Rolled a ${g.rolled}`;
    else if (turnSeat.bot) sub.textContent = 'Thinking…';
    else if (p && !p.connected) sub.textContent = 'Away. Playing for them…';
    else sub.textContent = 'Rolling…';
  }
  updateTimer();
}

function renderFeed(st) {
  const feed = $('#feed');
  feed.textContent = '';
  for (const e of (st.events || []).slice(-3)) feed.append(el('div', 'ev-' + e.kind, e.text));
}

function updateTimer() {
  const st = S.state;
  const bar = $('#tbar-fill');
  const g = st && st.game;
  if (!g || !g.deadline || st.phase !== 'playing') { bar.style.transition = 'none'; bar.style.width = '0'; return; }
  bar.style.transition = '';
  const left = Math.max(0, g.deadline - (Date.now() + (S.offset || 0)));
  bar.style.width = (100 * left / g.duration).toFixed(1) + '%';
  bar.parentElement.classList.toggle('urgent', left < 5000);
}
setInterval(updateTimer, 250);

// ---------- fair dice sheet ----------
function statsTable(st) {
  const g = st.game;
  const table = el('table', 'stat-table');
  const head = el('tr');
  ['Player', 'Rolls', '1', '2', '3', '4', '5', '6'].forEach((h) => head.append(el('th', null, h)));
  table.append(head);
  g.seats.forEach((seat, s) => {
    if (!seat) return;
    const row = el('tr');
    const name = el('td');
    const sw = el('span', 'sw');
    sw.style.background = COLORS[s];
    name.append(sw, document.createTextNode(seat.name));
    const counts = g.stats[s];
    const total = counts.reduce((a, b) => a + b, 0);
    row.append(name, el('td', null, String(total)));
    counts.forEach((c) => row.append(el('td', null, String(c))));
    table.append(row);
  });
  return table;
}

function verifyList(v) {
  const box = el('div');
  const ul = el('ul');
  const li = (t) => ul.append(el('li', null, t));
  li(v.lockMatches ? '✓ The revealed secret matches the lock shown before the game' : '✗ The revealed secret does NOT match the lock');
  if (v.lockSameAsBefore === true) li('✓ The lock is the same one your phone saw before the game started');
  else if (v.lockSameAsBefore === false) li('✗ The lock changed after your phone saw it');
  if (v.mySeedUsed === true) li("✓ Your phone's own seed was mixed into every roll");
  else if (v.mySeedUsed === false) li("✗ Your phone's seed was not used");
  li(v.mismatches ? `✗ ${v.mismatches} of ${v.total} rolls don't match` : `✓ All ${v.total} rolls re-calculated on your phone and they match`);
  if (v.watched) li(v.watchedMismatches ? `✗ ${v.watchedMismatches} rolls you watched were different` : `✓ The ${v.watched} rolls you watched live match too`);
  box.append(ul);
  return box;
}

function renderFair(st) {
  const body = $('#fair-body');
  body.textContent = '';
  const p = (html) => { const e = el('p'); e.innerHTML = html; body.append(e); };
  p('Before the game, the server locks in a secret and shows everyone its fingerprint (the <b>dice lock</b>). '
    + "Every player's phone then adds its own random seed. Each roll is calculated from all of these together, "
    + 'so nobody can pick or change the numbers.');
  p('When the game ends, the secret is revealed and your phone re-calculates every roll to check them.');
  const lock = el('p');
  lock.append('Dice lock: ', el('code', null, short(st.phase === 'over' && st.reveal ? st.reveal.commit : st.fair.commit)));
  body.append(lock);
  if (S.gameSeed) { const s = el('p'); s.append('Your seed: ', el('code', null, S.gameSeed)); body.append(s); }
  if (st.game) {
    body.append(el('p', null, 'Rolls so far. Each face should come up about 1 time in 6:'));
    body.append(statsTable(st));
  }
  if (st.phase === 'over' && S.verified) {
    const v = S.verified;
    const box = el('div', 'verify-box ' + (v.ok ? 'ok' : 'bad'));
    box.append(el('b', null, v.ok ? '✅ Every roll checks out' : '⚠️ Something does not match'), verifyList(v));
    body.append(box);
  } else if (st.phase === 'playing') {
    p('The secret will be revealed and checked when this game ends.');
  }
}
$('#fair-btn').addEventListener('click', () => { if (S.state) { renderFair(S.state); $('#fair-sheet').hidden = false; } });
$('#fair-close').addEventListener('click', () => { $('#fair-sheet').hidden = true; });
$('#fair-sheet').addEventListener('click', (e) => { if (e.target.id === 'fair-sheet') $('#fair-sheet').hidden = true; });

// ---------- game over ----------
function renderGameOver(st) {
  const modal = $('#gameover');
  if (st.phase !== 'over') { modal.hidden = true; S.overShown = false; return; }
  if (S.overClosed && S.overShown) return;
  S.overShown = true;
  S.overClosed = false;
  modal.hidden = false;
  const g = st.game;
  const winner = g.finished.length ? g.seats[g.finished[0]] : null;
  $('#go-title').textContent = winner ? (winner.id === st.you ? '🏆 You win!' : `🏆 ${winner.name} wins!`) : 'Game over';
  const podium = $('#podium');
  podium.textContent = '';
  const order = g.finished.slice(0, 3);
  const showOrder = order.length >= 3 ? [order[1], order[0], order[2]] : order.length === 2 ? [order[1], order[0]] : order;
  for (const s of showOrder) {
    const seat = g.seats[s];
    const d = el('div', 'pod p' + seat.place);
    const sw = el('div', 'sw');
    sw.style.background = COLORS[s];
    d.append(el('div', 'av', AVATARS[seat.avatar]), el('div', 'nm', seat.name), sw, el('div', 'block', String(seat.place)));
    podium.append(d);
  }
  const vb = $('#verify-box');
  vb.textContent = '';
  if (S.verified) {
    vb.className = 'verify-box ' + (S.verified.ok ? 'ok' : 'bad');
    vb.append(el('b', null, S.verified.ok ? '✅ Dice check: every roll was fair' : '⚠️ Dice check failed'), verifyList(S.verified));
  } else {
    vb.className = 'verify-box';
    vb.append(el('b', null, '🔒 Dice check'), el('div', 'muted', 'Join a game from the start to check its dice.'));
  }
  const actions = $('#go-actions');
  actions.textContent = '';
  const btn = (text, cls, fn) => { const b = el('button', 'btn ' + cls, text); b.type = 'button'; b.addEventListener('click', fn); actions.append(b); };
  if (st.hostId === st.you) {
    btn('Play again', 'primary big', () => send({ type: 'start' }));
    btn('Change rules or players', 'big', () => send({ type: 'again' }));
  } else {
    const host = st.players.find((p) => p.id === st.hostId);
    actions.append(el('p', 'muted', `Waiting for ${host ? host.name : 'the host'} to start the next game…`));
  }
  btn('See the board', 'ghost', () => { modal.hidden = true; S.overClosed = true; });
  btn('Leave', 'ghost', leaveGame);
}

// ---------- reactions ----------
const reactRow = $('#react-row');
for (const e of REACTIONS) {
  const b = el('button', null, e);
  b.type = 'button';
  b.addEventListener('click', () => { send({ type: 'react', e }); buzz(10); });
  reactRow.append(b);
}
function showReaction(m) {
  const layer = $('#reactions');
  const f = el('div', 'floaty', m.e);
  f.style.left = (10 + Math.random() * 75) + '%';
  layer.append(f);
  setTimeout(() => f.remove(), 2300);
  if (m.from !== S.you) sfx('pop');
}

// ---------- menu ----------
function renderMenu() {
  $('#m-sound').textContent = S.muted ? '🔇 Sound off' : '🔊 Sound on';
}
$('#menu-btn').addEventListener('click', (e) => { e.stopPropagation(); renderMenu(); $('#menu').hidden = !$('#menu').hidden; });
document.addEventListener('click', (e) => { if (!$('#menu').hidden && !$('#menu').contains(e.target)) $('#menu').hidden = true; });
$('#m-sound').addEventListener('click', () => { S.muted = !S.muted; store.set('pd-muted', S.muted); renderMenu(); });
$('#m-invite').addEventListener('click', async () => {
  $('#menu').hidden = true;
  if (S.state && await copyText(inviteLink(S.state.code))) toast('Invite link copied');
});
$('#m-full').addEventListener('click', () => {
  $('#menu').hidden = true;
  const d = document.documentElement;
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (d.requestFullscreen) { const r = d.requestFullscreen(); if (r && r.catch) r.catch(() => toast('Use "Add to Home Screen" for full screen')); }
    else toast('Use "Add to Home Screen" for full screen');
  } catch { toast('Use "Add to Home Screen" for full screen'); }
});
$('#m-leave').addEventListener('click', () => { $('#menu').hidden = true; leaveGame(); });

function leaveGame() {
  if (S.state && S.state.phase === 'playing' && mySeat(S.state) != null && !confirm('Leave this game? Your tokens will be taken off the board.')) return;
  send({ type: 'leave' });
  session.set(null);
  setRoomInUrl(null);
  S.boardKey = '';
  leaveToHome();
}

// ---------- layout ----------
const lstage = $('#lstage');
const boardBox = $('#board-box');
function isLandscape() {
  return window.innerWidth > window.innerHeight * 1.1 && window.innerWidth >= 560;
}
function fitViewport() {
  const vv = window.visualViewport;
  const h = vv ? vv.height : window.innerHeight;
  document.documentElement.style.setProperty('--app-h', h + 'px');
  document.body.classList.toggle('landscape', isLandscape());
  document.body.classList.toggle('compact', !isLandscape() && h < 680);
  fitBoard();
}
function fitBoard() {
  if (!$('#screen-game').classList.contains('active')) return;
  let size;
  if (document.body.classList.contains('landscape')) {
    size = Math.min(lstage.clientWidth, lstage.clientHeight);
  } else {
    const appH = appEl.clientHeight;
    const top = $('#screen-game .topbar').offsetHeight;
    const side = $('#seats').offsetHeight + $('#turn-panel').offsetHeight + $('#react-row').offsetHeight + 22 + 8 * 4 + 8;
    const pad = parseFloat(getComputedStyle($('#screen-game')).paddingTop) + parseFloat(getComputedStyle($('#screen-game')).paddingBottom);
    size = Math.min(lstage.clientWidth - 12, appH - top - side - pad - 8);
  }
  size = Math.max(180, Math.floor(size));
  boardBox.style.width = boardBox.style.height = size + 'px';
}
if (window.visualViewport) visualViewport.addEventListener('resize', fitViewport);
window.addEventListener('resize', fitViewport);
window.addEventListener('orientationchange', () => setTimeout(fitViewport, 250));
if (window.ResizeObserver) new ResizeObserver(fitBoard).observe(lstage);

// ---------- wake lock ----------
let wakeLock = null;
async function keepAwake() {
  if (!('wakeLock' in navigator) || wakeLock || !S.state || document.visibilityState !== 'visible') return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch { /* not allowed (e.g. not https) */ }
}

// ---------- sound & haptics ----------
let actx = null;
function unlockAudio() {
  if (!actx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C) actx = new C();
  }
  if (actx && actx.state === 'suspended') actx.resume();
}
document.addEventListener('pointerdown', unlockAudio, { passive: true });
function tone(freq, start, dur, type = 'sine', vol = 0.15) {
  const t = actx.currentTime + start;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(actx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}
const SFX = {
  roll: () => { for (let i = 0; i < 5; i++) tone(180 + Math.random() * 260, i * 0.07, 0.05, 'square', 0.04); },
  six: () => { tone(784, 0, 0.12, 'triangle'); tone(1175, 0.1, 0.22, 'triangle'); },
  step: () => tone(900, 0, 0.04, 'sine', 0.05),
  hit: () => { tone(200, 0, 0.18, 'sawtooth', 0.12); tone(120, 0.12, 0.3, 'sawtooth', 0.1); },
  home: () => { tone(660, 0, 0.12); tone(880, 0.1, 0.12); tone(1320, 0.2, 0.28); },
  turn: () => { tone(523, 0, 0.15, 'triangle'); tone(784, 0.15, 0.3, 'triangle'); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle')),
  pop: () => tone(720, 0, 0.06, 'sine', 0.08),
};
function sfx(name) {
  if (S.muted || !actx || actx.state !== 'running') return;
  try { SFX[name](); } catch { /* ignore */ }
}
function buzz(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* ignore */ }
}

// ---------- boot ----------
showFace(0);
renderHome();
fitViewport();
const saved = session.get();
if (saved && inviteCode && saved.code !== inviteCode) session.set(null);
if (session.get()) { setBusy(true); updateConn(); }
connect();
})();
