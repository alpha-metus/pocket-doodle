// Shared phone client for the newer party games (Same Brain, Word Smugglers):
// home screen, lobby, invites, reconnecting, timer, game-over sheet, reactions, sounds.
// Each game supplies its rules text, settings and a render() for its own game screen.
window.Party = (cfg) => {
  'use strict';

  const AVATARS = ['🐶', '🐱', '🦊', '🐼', '🐸', '🐵', '🦁', '🐯', '🐨', '🐷', '🐙', '🦄',
    '🐝', '🐧', '🦉', '🐢', '🦖', '👽', '🤖', '👻', '🎃', '🍕', '🌵', '⭐'];
  const REACTIONS = ['👍', '😂', '🔥', '😮', '❤️', '👎'];

  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const randInt = (n) => Math.floor(Math.random() * n);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  const sessionKey = cfg.key + '-session';
  const session = {
    get() { try { return JSON.parse(sessionStorage.getItem(sessionKey)); } catch { return null; } },
    set(v) { try { v ? sessionStorage.setItem(sessionKey, JSON.stringify(v)) : sessionStorage.removeItem(sessionKey); } catch { /* ignore */ } },
  };

  const S = {
    ws: null, open: false, queue: [], retry: 0, retryTimer: null, state: null, you: null, offset: 0, synced: false, bestRtt: Infinity,
    muted: store.get('pd-muted', false), avatar: store.get('pd-avatar', randInt(AVATARS.length)), name: store.get('pd-name', ''),
    lanBase: null, publicBase: null, overClosed: false, overShown: false,
  };

  // ---------- page skeleton ----------
  const app = $('#app');
  app.innerHTML = `
  <section id="screen-home" class="screen active">
    <div class="home">
      <nav class="app-nav" aria-label="Site">
        <a class="brand-link" href="/">← Pocket<b>Games</b></a>
        ${cfg.info ? `<a href="${cfg.info}">📖 How to play</a>` : ""}
      </nav>
      <div class="logo">${cfg.logo[0]}<span>${cfg.logo[1]}</span></div>
      <p class="tagline"></p>
      <div class="card home-card">
        <button id="avatar-btn" class="avatar-btn" type="button" aria-label="Change avatar">🐶</button>
        <small class="muted">Tap to change your avatar</small>
        <input id="name-input" class="field" maxlength="16" placeholder="Your name" autocomplete="nickname" enterkeyhint="done" spellcheck="false">
        <div id="invite-box" class="invite-box" hidden>
          <p>You're invited to room <b id="invite-code"></b></p>
          <button id="join-invite-btn" class="btn primary big" type="button">Join game</button>
        </div>
        <button id="create-btn" class="btn primary big" type="button">Create a room</button>
        <div class="or"><span>or join with a code</span></div>
        <div class="join-row">
          <input id="code-input" class="field code-field" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go">
          <button id="join-btn" class="btn" type="button">Join</button>
        </div>
      </div>
    </div>
  </section>

  <section id="screen-lobby" class="screen">
    <div class="lobby">
      <header class="lobby-head">
        <button id="lobby-leave" class="icon-btn" type="button" aria-label="Leave room">←</button>
        <div class="room-code-box"><span class="muted small">Room code</span><span id="lobby-code" class="room-code">----</span></div>
        <button id="lobby-share" class="btn small" type="button">Invite</button>
      </header>
      <div class="card invite-card">
        <img id="qr" class="qr" alt="QR code to join this room" width="120" height="120">
        <div class="invite-text">
          <p id="invite-scope" class="small invite-scope"></p>
          <p class="small muted">Friends scan the QR code or open:</p>
          <p id="invite-link" class="invite-link"></p>
          <button id="copy-link" class="btn small" type="button">Copy link</button>
        </div>
      </div>
      <h3 class="section-title">Players <span id="lobby-count" class="muted"></span></h3>
      <div id="lobby-players" class="player-grid"></div>
      <h3 class="section-title">Settings <span id="host-note" class="muted small"></span></h3>
      <div class="card settings"><div id="steppers"></div></div>
      <div class="card rules-card"><b>Scoring</b><ul id="scoring"></ul></div>
    </div>
    <div class="lobby-foot">
      <button id="start-btn" class="btn primary big" type="button">Start game</button>
      <p id="wait-text" class="muted center" hidden></p>
    </div>
  </section>

  <section id="screen-game" class="screen">
    <header class="topbar">
      <div class="timer" id="timer">
        <svg viewBox="0 0 44 44" aria-hidden="true"><circle class="t-bg" cx="22" cy="22" r="19"/><circle class="t-fg" id="timer-ring" cx="22" cy="22" r="19"/></svg>
        <span id="timer-text"></span>
      </div>
      <div class="word-area">
        <div id="round-label" class="round-label"></div>
        <div id="headline" class="headline"></div>
      </div>
      <button id="menu-btn" class="icon-btn" type="button" aria-label="Menu">⋮</button>
    </header>
    <div id="game-body" class="game-body"></div>
    <div id="reactions" class="reactions"></div>
    <div id="menu" class="menu" hidden>
      <button id="m-sound" type="button"></button>
      <button id="m-invite" type="button">Copy invite link</button>
      <button id="m-leave" type="button" class="danger">Leave game</button>
    </div>
    <div id="gameover" class="modal" hidden>
      <div class="sheet">
        <h2 id="go-title">🏆 Final scores</h2>
        <div id="go-extra"></div>
        <div id="podium" class="podium"></div>
        <ol id="final-list" class="final-list"></ol>
        <div id="go-actions" class="go-actions"></div>
      </div>
    </div>
  </section>
  <div id="conn" class="conn" hidden>Reconnecting…</div>
  <div id="toast" class="toast" hidden></div>`;

  $('.tagline').textContent = cfg.tagline;
  for (const line of cfg.scoring) $('#scoring').append(el('li', null, line));

  // ---------- small helpers ----------
  function showScreen(name) {
    for (const s of document.querySelectorAll('.screen')) s.classList.toggle('active', s.id === 'screen-' + name);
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
    try { history.replaceState(null, '', code ? `${cfg.page}?room=${code}` : cfg.page); } catch { /* ignore */ }
  }
  const player = (id) => S.state && S.state.players.find((p) => p.id === id);
  const now = () => Date.now() + S.offset;

  // ---------- connection ----------
  function connect() {
    clearTimeout(S.retryTimer);
    if (S.ws && (S.ws.readyState === 0 || S.ws.readyState === 1)) return;
    const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + cfg.wsPath);
    S.ws = ws;
    ws.onopen = () => {
      S.open = true;
      S.retry = 0;
      updateConn();
      const s = session.get();
      if (s) ws.send(JSON.stringify({ type: 'rejoin', code: s.code, token: s.token }));
      S.bestRtt = Infinity;
      syncClock();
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
  // Clock sync: a few quick pings, keeping the one with the shortest round trip. Its offset is
  // accurate to a few milliseconds, so every phone agrees on when a timer ends (or a beat lands).
  function syncClock(count = 6) {
    for (let i = 0; i < count; i++) setTimeout(() => send({ type: 'sync', t: Date.now() }), i * 120);
  }
  function onSync(m) {
    const back = Date.now();
    const rtt = back - m.t;
    if (!(rtt >= 0) || rtt > S.bestRtt) return;
    S.bestRtt = rtt;
    S.offset = m.s - (m.t + back) / 2;
    S.synced = true;
  }
  function send(m, queueIfClosed = false) {
    if (S.open && S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify(m));
    else if (queueIfClosed) { S.queue.push(m); connect(); updateConn(); }
  }
  // Shown while we wait for the server. A free server that was asleep takes up to a minute
  // to answer, so after a few seconds say so instead of looking stuck.
  let slowTimer = 0;
  function updateConn() {
    const waiting = !S.open && !!(S.state || session.get() || S.queue.length);
    $('#conn').hidden = !waiting;
    if (!waiting) { clearTimeout(slowTimer); slowTimer = 0; return; }
    if (slowTimer) return;
    $('#conn').textContent = S.state ? 'Reconnecting…' : 'Connecting…';
    slowTimer = setTimeout(() => { $('#conn').textContent = 'Waking the server… up to a minute'; }, 4000);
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
      case 'state': {
        if (!S.synced) S.offset = m.now - Date.now();
        const prev = S.state;
        S.state = m;
        S.you = m.you;
        if (cfg.onState) cfg.onState(prev, m, ctx);
        if (prev && prev.phase === 'playing' && m.phase === 'over') { sfx('win'); buzz([50, 40, 50, 40, 120]); }
        render();
        break;
      }
      case 'react': showReaction(m); break;
      case 'sync': onSync(m); break;
      case 'note': toast(m.text, 3500); break;
      case 'error': setBusy(false); toast(m.message); buzz(40); break;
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
      default:
        if (cfg.onMessage) cfg.onMessage(m, ctx);
    }
    updateConn();
  }

  function leaveToHome() {
    S.state = null;
    setBusy(false);
    renderHome();
    showScreen('home');
    updateConn();
    if (cfg.reset) cfg.reset(ctx);
  }

  function render() {
    const st = S.state;
    if (!st) return showScreen('home');
    if (st.phase === 'lobby') {
      renderLobby(st);
      showScreen('lobby');
      return;
    }
    renderTop(st);
    cfg.render(st, ctx);
    renderGameOver(st);
    showScreen('game');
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
  function setBusy(b) { for (const id of ['#create-btn', '#join-btn', '#join-invite-btn']) $(id).disabled = b; }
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
    if (code.length !== 4) { toast('Room codes have 4 letters'); return; }
    setBusy(true);
    session.set(null);
    send({ type: 'join', code, name, avatar: S.avatar }, true);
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
    send({ type: 'create', name, avatar: S.avatar }, true);
  });
  $('#join-btn').addEventListener('click', () => joinRoom($('#code-input').value));
  $('#join-invite-btn').addEventListener('click', () => joinRoom(inviteCode));
  $('#code-input').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
  $('#code-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinRoom(e.target.value); });

  // ---------- invites ----------
  function inviteLink(code) {
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    const base = S.publicBase || (local && S.lanBase ? S.lanBase : location.origin);
    return `${base}${cfg.page}?room=${code}`;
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
      try { await navigator.share({ title: cfg.title, text: `Play ${cfg.title} with me! Room ${S.state.code}`, url }); return; } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    if (await copyText(url)) toast('Invite link copied');
    else window.prompt('Copy this link', url);
  }

  // ---------- lobby ----------
  const stepperEls = [];
  for (const def of cfg.settings) {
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
    stepperEls.push({ def, minus, plus, val });
  }

  function renderLobby(st) {
    const isHost = st.hostId === st.you;
    $('#lobby-code').textContent = st.code;
    const link = inviteLink(st.code);
    $('#invite-link').textContent = link.replace(/^https?:\/\//, '');
    const qrSrc = '/qr.svg?text=' + encodeURIComponent(link);
    if ($('#qr').getAttribute('src') !== qrSrc) $('#qr').src = qrSrc;
    const online = !!S.publicBase && link.startsWith(S.publicBase);
    $('#invite-scope').textContent = online ? '🌍 Works from anywhere' : '📶 Friends must be on the same Wi-Fi';
    $('#invite-scope').classList.toggle('online', online);
    $('#lobby-count').textContent = `${st.players.length}`;
    const grid = $('#lobby-players');
    grid.textContent = '';
    for (const p of st.players) {
      const c = el('div', 'pcard' + (p.id === st.you ? ' me' : '') + (p.connected ? '' : ' offline'));
      if (p.id === st.hostId) c.append(el('span', 'crown', '👑'));
      c.append(el('div', 'av', AVATARS[p.avatar] || '🙂'), el('div', 'nm', p.name + (p.id === st.you ? ' (you)' : '')));
      if (isHost && p.id !== st.you) {
        const k = el('button', 'kick', '✕');
        k.type = 'button';
        k.setAttribute('aria-label', 'Remove ' + p.name);
        k.addEventListener('click', () => { if (confirm(`Remove ${p.name}?`)) send({ type: 'kick', id: p.id }); });
        c.append(k);
      }
      grid.append(c);
    }
    for (const { def, minus, plus, val } of stepperEls) {
      const v = st.settings[def.key];
      val.textContent = def.fmt ? def.fmt(v) : String(v);
      const i = def.values.indexOf(v);
      minus.disabled = !isHost || i <= 0;
      plus.disabled = !isHost || i >= def.values.length - 1;
    }
    $('#host-note').textContent = isHost ? '' : '(the host picks)';
    const ready = st.players.filter((p) => p.connected).length;
    const need = cfg.minPlayers - ready;
    $('#start-btn').hidden = !isHost;
    $('#start-btn').disabled = need > 0;
    $('#start-btn').textContent = need > 0 ? `Invite ${need} more ${need === 1 ? 'friend' : 'friends'} to start` : 'Start game';
    $('#wait-text').hidden = isHost;
    const host = player(st.hostId);
    $('#wait-text').textContent = host ? `Waiting for ${host.name} to start…` : 'Waiting for the host…';
  }
  $('#lobby-share').addEventListener('click', shareInvite);
  $('#copy-link').addEventListener('click', async () => { if (S.state && await copyText(inviteLink(S.state.code))) toast('Invite link copied'); });
  $('#start-btn').addEventListener('click', () => { unlockAudio(); send({ type: 'start' }); });
  $('#lobby-leave').addEventListener('click', leaveGame);

  // ---------- top bar & timer ----------
  function renderTop(st) {
    const h = cfg.headline(st, ctx) || {};
    $('#round-label').textContent = h.label || '';
    $('#headline').textContent = h.title || '';
    updateTimer();
  }
  const RING = 2 * Math.PI * 19;
  let lastTick = -1;
  function updateTimer() {
    const st = S.state;
    const g = st && st.game;
    const box = $('#timer');
    if (!g || !g.deadline || st.phase !== 'playing') {
      box.style.visibility = 'hidden';
      return;
    }
    box.style.visibility = '';
    const left = Math.max(0, g.deadline - now());
    const secs = Math.ceil(left / 1000);
    $('#timer-text').textContent = secs;
    $('#timer-ring').style.strokeDasharray = RING;
    $('#timer-ring').style.strokeDashoffset = RING * (1 - left / g.duration);
    box.classList.toggle('urgent', secs <= 10);
    if (secs <= 5 && secs > 0 && secs !== lastTick) { lastTick = secs; sfx('tick'); }
  }
  setInterval(updateTimer, 250);

  // ---------- game over ----------
  function renderGameOver(st) {
    const modal = $('#gameover');
    if (st.phase !== 'over') { modal.hidden = true; S.overShown = false; S.overClosed = false; return; }
    if (S.overClosed) return;
    S.overShown = true;
    modal.hidden = false;
    const sorted = st.players.filter((p) => p.inGame || p.score).slice().sort((a, b) => b.score - a.score);
    const extra = $('#go-extra');
    extra.textContent = '';
    const custom = cfg.gameOver ? cfg.gameOver(st, ctx) : null;
    if (custom) {
      if (custom.title) $('#go-title').textContent = custom.title;
      if (custom.node) extra.append(custom.node);
    } else {
      $('#go-title').textContent = sorted[0] && sorted[0].id === st.you ? '🏆 You win!' : '🏆 Final scores';
    }
    const podium = $('#podium');
    podium.textContent = '';
    const top = sorted.slice(0, 3);
    const order = top.length >= 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[1], top[0]] : top;
    for (const p of order) {
      const place = top.indexOf(p) + 1;
      const d = el('div', 'pod p' + place);
      d.append(el('div', 'av', AVATARS[p.avatar]), el('div', 'nm', p.name), el('div', 'pts', `${p.score} pts`), el('div', 'block', String(place)));
      podium.append(d);
    }
    const list = $('#final-list');
    list.textContent = '';
    sorted.slice(3).forEach((p) => list.append(el('li', null, `${AVATARS[p.avatar]} ${p.name} — ${p.score}`)));
    list.start = 4;
    const actions = $('#go-actions');
    actions.textContent = '';
    const btn = (text, cls, fn) => { const b = el('button', 'btn ' + cls, text); b.type = 'button'; b.addEventListener('click', fn); actions.append(b); };
    if (st.hostId === st.you) {
      btn('Play again', 'primary big', () => send({ type: 'start' }));
      btn('Change settings', 'big', () => send({ type: 'again' }));
    } else {
      const host = player(st.hostId);
      actions.append(el('p', 'muted', `Waiting for ${host ? host.name : 'the host'} to start the next game…`));
    }
    btn('See the last round', 'ghost', () => { modal.hidden = true; S.overClosed = true; });
    btn('Leave', 'ghost', leaveGame);
  }

  // ---------- reactions ----------
  function showReaction(m) {
    const layer = $('#reactions');
    const f = el('div', 'floaty', m.e);
    f.style.left = (10 + Math.random() * 75) + '%';
    layer.append(f);
    setTimeout(() => f.remove(), 2300);
    if (m.from !== S.you) sfx('pop');
  }
  function reactionBar() {
    const row = el('div', 'react-row');
    for (const e of REACTIONS) {
      const b = el('button', null, e);
      b.type = 'button';
      b.addEventListener('click', () => { send({ type: 'react', e }); buzz(10); });
      row.append(b);
    }
    return row;
  }

  // ---------- menu ----------
  function renderMenu() { $('#m-sound').textContent = S.muted ? '🔇 Sound off' : '🔊 Sound on'; }
  $('#menu-btn').addEventListener('click', (e) => { e.stopPropagation(); renderMenu(); $('#menu').hidden = !$('#menu').hidden; });
  document.addEventListener('click', (e) => { if (!$('#menu').hidden && !$('#menu').contains(e.target)) $('#menu').hidden = true; });
  $('#m-sound').addEventListener('click', () => { S.muted = !S.muted; store.set('pd-muted', S.muted); renderMenu(); });
  $('#m-invite').addEventListener('click', async () => {
    $('#menu').hidden = true;
    if (S.state && await copyText(inviteLink(S.state.code))) toast('Invite link copied');
  });
  $('#m-leave').addEventListener('click', () => { $('#menu').hidden = true; leaveGame(); });
  function leaveGame() {
    if (S.state && S.state.phase === 'playing' && !confirm('Leave this game?')) return;
    send({ type: 'leave' });
    session.set(null);
    setRoomInUrl(null);
    leaveToHome();
  }

  // ---------- layout: follow the visible screen (keyboard, notch) ----------
  function fitViewport() {
    const vv = window.visualViewport;
    const h = vv ? vv.height : window.innerHeight;
    document.documentElement.style.setProperty('--app-h', h + 'px');
    app.style.transform = vv && vv.offsetTop > 0 ? `translateY(${vv.offsetTop}px)` : '';
    document.body.classList.toggle('compact', h < 560);
  }
  if (window.visualViewport) {
    visualViewport.addEventListener('resize', fitViewport);
    visualViewport.addEventListener('scroll', fitViewport);
  }
  window.addEventListener('resize', fitViewport);

  // ---------- wake lock ----------
  let wakeLock = null;
  async function keepAwake() {
    if (!('wakeLock' in navigator) || wakeLock || !S.state || document.visibilityState !== 'visible') return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch { /* not allowed */ }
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
  document.addEventListener('keydown', unlockAudio);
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
    good: () => { tone(660, 0, 0.12); tone(880, 0.1, 0.12); tone(1320, 0.2, 0.28); },
    bad: () => { tone(220, 0, 0.18, 'sawtooth', 0.08); tone(160, 0.14, 0.25, 'sawtooth', 0.07); },
    ding: () => tone(1040, 0, 0.15, 'triangle', 0.1),
    send: () => tone(820, 0, 0.05, 'sine', 0.05),
    turn: () => { tone(523, 0, 0.15, 'triangle'); tone(784, 0.15, 0.3, 'triangle'); },
    tick: () => tone(1500, 0, 0.04, 'square', 0.03),
    reveal: () => [392, 523, 659].forEach((f, i) => tone(f, i * 0.09, 0.2, 'triangle', 0.1)),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle')),
    pop: () => tone(720, 0, 0.06, 'sine', 0.08),
  };
  function sfx(name) {
    if (S.muted || !actx || actx.state !== 'running') return;
    try { SFX[name](); } catch { /* ignore */ }
  }
  function buzz(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* ignore */ } }

  // What each game gets to work with.
  const ctx = {
    $, el, AVATARS, send, toast, sfx, buzz, player, now, reactionBar,
    body: $('#game-body'),
    get state() { return S.state; },
    get you() { return S.you; },
    isHost: () => !!S.state && S.state.hostId === S.you,
    me: () => player(S.you),
    rerender: render,
    syncClock,
    refit: fitViewport,
  };

  // ---------- boot ----------
  renderHome();
  fitViewport();
  const saved = session.get();
  if (saved && inviteCode && saved.code !== inviteCode) session.set(null);
  if (session.get()) { setBusy(true); updateConn(); }
  connect();
  return ctx;
};
