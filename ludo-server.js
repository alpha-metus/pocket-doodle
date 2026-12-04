'use strict';
// Pocket Ludo — classic Ludo for phones, played over a WebSocket at /ludo-ws.
//
// Built around what players complain about in popular Ludo apps:
//  - "The dice are rigged": every roll comes from a secret seed the server locks in before the
//    game (everyone sees its fingerprint), mixed with a seed from every player's phone. The secret
//    is revealed when the game ends, so any phone can re-check every single roll.
//  - Ads, coins, sign-ups, app installs: none. Open a link and play.
//  - Games drag on: quick mode (2 or 3 tokens), auto-move when there is only one choice, turn timer.
//  - Someone drops out or goes AFK and the game is ruined: their turns are played automatically,
//    and they can come back to their seat.

const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const RECONNECT_GRACE_MS = 2 * 60 * 1000;
const HOST_AWAY_MS = 20 * 1000;
const AWAY_PLAY_MS = 1500;  // play for a disconnected player after this long
const BOT_PLAY_MS = 850;    // computer players and auto-play think this long
const AUTO_MOVE_MS = 700;   // pause before an automatic "only choice" move
const NO_MOVE_MS = 1200;    // show a roll with no possible move for this long
const AFK_STRIKES = 2;      // timeouts in a row before a player is auto-played instantly
const MAX_SEATS = 4;
const MAX_ROOM = 8;         // seated players plus watchers
const AVATAR_COUNT = 24;
const BOT_AVATAR = 18;      // 🤖
const REACTIONS = ['👍', '😂', '🔥', '😮', '😭', '😡'];
const EVENT_LOG = 6;

// Board: 52 shared squares; each colour starts 13 squares after the previous one.
// A token's progress p: -1 = in its yard, 0..50 = on the shared track, 51..55 = its home lane, 56 = home.
const TRACK_LEN = 52;
const LAST_TRACK = 50;
const FINISH = 56;
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]); // start squares and stars
const SEAT_LAYOUT = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] }; // two players sit opposite
const COLOR = ['Red', 'Green', 'Yellow', 'Blue'];
const TURN_TIMES = [0, 10, 15, 20, 30, 45, 60];
const DEFAULTS = { tokens: 4, turnTime: 20, exitOnOne: false, autoMove: true, bonusRolls: true, threeSixes: true, playOn: false };

const rooms = new Map();

// ---------- helpers ----------
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const newId = () => crypto.randomBytes(6).toString('hex');
const newToken = () => crypto.randomBytes(16).toString('hex');
const sha256hex = (s) => crypto.createHash('sha256').update(s).digest('hex');
const absOf = (seat, p) => (seat * 13 + p) % TRACK_LEN;

function cleanText(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
const cleanName = (s) => cleanText(s, 16) || 'Player';
const cleanAvatar = (v) => clamp(Math.floor(Number(v)) || 0, 0, AVATAR_COUNT - 1);
const cleanSeed = (s) => (typeof s === 'string' && /^[0-9a-f]{8,64}$/i.test(s) ? s.toLowerCase() : crypto.randomBytes(8).toString('hex'));

function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do {
    code = '';
    for (let i = 0; i < 4; i++) code += A[crypto.randomInt(A.length)];
  } while (rooms.has(code));
  return code;
}

function cleanSettings(input, prev) {
  const s = { ...prev };
  if (!input || typeof input !== 'object') return s;
  if ('tokens' in input && Number.isFinite(Number(input.tokens))) s.tokens = clamp(Math.round(Number(input.tokens)), 2, 4);
  if ('turnTime' in input && Number.isFinite(Number(input.turnTime))) {
    const t = Number(input.turnTime);
    s.turnTime = TURN_TIMES.reduce((best, v) => (Math.abs(v - t) < Math.abs(best - t) ? v : best), TURN_TIMES[0]);
  }
  for (const k of ['exitOnOne', 'autoMove', 'bonusRolls', 'threeSixes', 'playOn']) if (k in input) s[k] = !!input[k];
  return s;
}

// ---------- fair dice ----------
// Roll i = first byte below 252 of HMAC-SHA256(key = server seed, message = "<player seeds>:<i>"), mod 6, plus 1.
// 252 is the largest multiple of 6 below 256, so every face is exactly as likely.
function newFair() {
  const seed = crypto.randomBytes(32).toString('hex');
  return { seed, commit: sha256hex(seed) };
}
function rollFrom(seed, key, i) {
  for (let salt = ''; ; salt += '+') {
    const h = crypto.createHmac('sha256', seed).update(`${key}${salt}:${i}`).digest();
    for (const b of h) if (b < 252) return (b % 6) + 1;
  }
}

// ---------- messaging ----------
function send(p, msg) {
  if (p && p.ws && p.ws.readyState === 1) p.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
}
function broadcast(room, msg) {
  const s = JSON.stringify(msg);
  for (const p of room.players.values()) send(p, s);
}
function event(room, text, kind = 'info') {
  room.events.push({ id: ++room.eventSeq, text, kind });
  if (room.events.length > EVENT_LOG) room.events.shift();
}

function snapshot(room, viewer) {
  const g = room.game;
  return {
    type: 'state',
    now: Date.now(),
    you: viewer.id,
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    settings: room.settings,
    players: [...room.players.values()].map((p) => ({
      id: p.id, name: p.name, avatar: p.avatar, bot: !!p.bot, connected: !!(p.bot || p.connected),
      seat: g && g.seatOf[p.id] != null ? g.seatOf[p.id] : null,
      auto: !!(g && !p.bot && p.strikes >= AFK_STRIKES),
    })),
    fair: { commit: g && room.phase === 'playing' ? g.commit : room.fair.commit, yourSeed: viewer.seed },
    game: g ? {
      seats: g.seats, pos: g.pos, tokens: g.n, turn: g.turn, rolled: g.rolled, lastRoll: g.lastRoll,
      moves: g.moves, sixes: g.sixes, deadline: g.deadline, duration: g.duration, stats: g.stats,
      rollCount: g.rolls.length, last: g.last, finished: g.finished,
    } : null,
    events: room.events,
    reveal: room.phase === 'over' ? room.reveal : null,
  };
}
function broadcastState(room) {
  for (const p of room.players.values()) send(p, snapshot(room, p));
}

// ---------- timers ----------
function setStep(room, ms, fn) {
  clearTimeout(room.timer);
  room.timer = setTimeout(() => { room.timer = null; try { fn(); } catch (e) { console.error(e); } }, ms);
}
function clearStep(room) {
  clearTimeout(room.timer);
  room.timer = null;
}

// ---------- rooms ----------
function createRoom() {
  const room = {
    code: makeCode(), hostId: null, players: new Map(), phase: 'lobby', settings: { ...DEFAULTS },
    game: null, timer: null, fair: newFair(), reveal: null, events: [], eventSeq: 0, botSeq: 0,
  };
  rooms.set(room.code, room);
  return room;
}
const humans = (room) => [...room.players.values()].filter((p) => !p.bot);

// ---------- game rules ----------
const seatPlayer = (room, seat) => room.game && room.game.seats[seat] && room.players.get(room.game.seats[seat].id);
const activeSeats = (g) => g.order.filter((s) => !g.seats[s].left && g.seats[s].place == null);

function legalMoves(g, seat, v, settings) {
  const out = [];
  g.pos[seat].forEach((q, i) => {
    if (q === -1) { if (v === 6 || (settings.exitOnOne && v === 1)) out.push(i); }
    else if (q < FINISH && q + v <= FINISH) out.push(i);
  });
  return out;
}

// Tokens of other colours standing on this shared square (and not protected by a safe square).
function victimsAt(g, seat, p) {
  if (p < 0 || p > LAST_TRACK) return [];
  const a = absOf(seat, p);
  if (SAFE.has(a)) return [];
  const out = [];
  for (const s of g.order) {
    if (s === seat || g.seats[s].left) continue;
    g.pos[s].forEach((q, k) => { if (q >= 0 && q <= LAST_TRACK && absOf(s, q) === a) out.push({ seat: s, token: k, from: q }); });
  }
  return out;
}

// Could another colour land on this square with its next roll?
function inDanger(g, seat, p) {
  if (p < 0 || p > LAST_TRACK) return false;
  const a = absOf(seat, p);
  if (SAFE.has(a)) return false;
  for (const s of g.order) {
    if (s === seat || g.seats[s].left) continue;
    for (const q of g.pos[s]) {
      if (q < 0 || q > LAST_TRACK) continue;
      const d = (a - absOf(s, q) + TRACK_LEN) % TRACK_LEN;
      if (d >= 1 && d <= 6 && q + d <= LAST_TRACK) return true;
    }
  }
  return false;
}

// The move a sensible player would make: used for computer players, AFK players and timeouts.
function bestMove(g, seat, v) {
  let best = g.moves[0];
  let bestScore = -Infinity;
  for (const t of g.moves) {
    const from = g.pos[seat][t];
    const to = from === -1 ? 0 : from + v;
    let score = to / 10;
    if (victimsAt(g, seat, to).length) score += 100;
    if (to === FINISH) score += 80;
    if (from === -1) score += 60;
    if (from <= LAST_TRACK && to > LAST_TRACK) score += 40;
    if (to <= LAST_TRACK && SAFE.has(absOf(seat, to))) score += 20;
    if (inDanger(g, seat, from)) score += 30;
    if (inDanger(g, seat, to)) score -= 45;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best;
}

function startGame(room) {
  const parts = [...room.players.values()].filter((p) => p.bot || p.connected).slice(0, MAX_SEATS);
  const layout = SEAT_LAYOUT[parts.length];
  const n = room.settings.tokens;
  const g = {
    seats: [null, null, null, null], pos: [null, null, null, null], stats: [null, null, null, null], seatOf: {},
    order: layout.slice(), n, turn: null, rolled: null, lastRoll: null, moves: [], sixes: 0,
    deadline: null, duration: null, rolls: [], finished: [], last: null, moveSeq: 0,
    seed: room.fair.seed, commit: room.fair.commit, key: '', seeds: [],
  };
  parts.forEach((p, i) => {
    const s = layout[i];
    g.seats[s] = { id: p.id, name: p.name, avatar: p.avatar, bot: !!p.bot, left: false, place: null };
    g.pos[s] = new Array(n).fill(-1);
    g.stats[s] = [0, 0, 0, 0, 0, 0];
    g.seatOf[p.id] = s;
    g.seeds.push({ seat: s, name: p.name, seed: p.seed });
    p.strikes = 0;
  });
  g.key = g.seeds.map((x) => x.seed).join('|');
  room.game = g;
  room.phase = 'playing';
  room.reveal = null;
  room.events = [];
  event(room, `Game on! ${COLOR[layout[0]]} goes first.`);
  beginTurn(room, layout[0], false);
}

function beginTurn(room, seat, keepSixes) {
  const g = room.game;
  clearStep(room);
  g.turn = seat;
  g.rolled = null;
  g.moves = [];
  g.deadline = null;
  g.duration = null;
  if (!keepSixes) g.sixes = 0;
  const p = seatPlayer(room, seat);
  const t = room.settings.turnTime;
  if (!p || p.bot || p.strikes >= AFK_STRIKES) setStep(room, BOT_PLAY_MS, () => doRoll(room, seat, true));
  else if (!p.connected) setStep(room, AWAY_PLAY_MS, () => doRoll(room, seat, true));
  else if (t) {
    g.duration = t * 1000;
    g.deadline = Date.now() + g.duration;
    setStep(room, g.duration, () => { p.strikes++; doRoll(room, seat, true); });
  }
  broadcastState(room);
}

function doRoll(room, seat, automatic) {
  const g = room.game;
  if (room.phase !== 'playing' || g.turn !== seat || g.rolled !== null) return;
  clearStep(room);
  const v = rollFrom(g.seed, g.key, g.rolls.length);
  g.rolls.push(v);
  g.stats[seat][v - 1]++;
  g.rolled = v;
  g.lastRoll = { seat, v, n: g.rolls.length };
  g.sixes = v === 6 ? g.sixes + 1 : 0;
  g.deadline = null;
  g.duration = null;
  const name = g.seats[seat].name;

  if (room.settings.threeSixes && g.sixes === 3) {
    event(room, `${name} rolled three 6s in a row — turn over.`, 'warn');
    g.moves = [];
    broadcastState(room);
    return setStep(room, NO_MOVE_MS, () => nextTurn(room));
  }
  g.moves = legalMoves(g, seat, v, room.settings);
  if (!g.moves.length) {
    broadcastState(room);
    return setStep(room, NO_MOVE_MS, () => (v === 6 ? beginTurn(room, seat, true) : nextTurn(room)));
  }
  const p = seatPlayer(room, seat);
  const onlyChoice = new Set(g.moves.map((t) => g.pos[seat][t])).size === 1;
  if (!p || p.bot || !p.connected || p.strikes >= AFK_STRIKES) {
    setStep(room, BOT_PLAY_MS, () => doMove(room, seat, bestMove(g, seat, v)));
  } else if (room.settings.autoMove && onlyChoice) {
    setStep(room, AUTO_MOVE_MS, () => doMove(room, seat, g.moves[0]));
  } else if (automatic) {
    // The player ran out of time to roll: give them a moment to see it, then move for them.
    setStep(room, 1500, () => doMove(room, seat, bestMove(g, seat, v)));
  } else if (room.settings.turnTime) {
    g.duration = room.settings.turnTime * 1000;
    g.deadline = Date.now() + g.duration;
    setStep(room, g.duration, () => { p.strikes++; doMove(room, seat, bestMove(g, seat, v)); });
  }
  broadcastState(room);
}

function doMove(room, seat, t) {
  const g = room.game;
  if (room.phase !== 'playing' || g.turn !== seat || g.rolled === null || !g.moves.includes(t)) return;
  clearStep(room);
  const v = g.rolled;
  const from = g.pos[seat][t];
  const to = from === -1 ? 0 : from + v;
  const captured = victimsAt(g, seat, to);
  g.pos[seat][t] = to;
  for (const c of captured) g.pos[c.seat][c.token] = -1;
  g.last = { seq: ++g.moveSeq, seat, token: t, from, to, captured };
  g.rolled = null;
  g.moves = [];

  const name = g.seats[seat].name;
  if (captured.length) {
    const victims = [...new Set(captured.map((c) => g.seats[c.seat].name))].join(' & ');
    event(room, `${name} knocked out ${victims}! 💥`, 'hit');
  }
  if (to === FINISH) event(room, `${name} got a token home 🏠`, 'home');

  const done = g.pos[seat].every((q) => q === FINISH);
  if (done) {
    g.seats[seat].place = g.finished.length + 1;
    g.finished.push(seat);
    event(room, `${name} finished ${ordinal(g.seats[seat].place)}! 🏆`, 'win');
    if (!room.settings.playOn || activeSeats(g).length <= 1) return endGame(room);
    return nextTurn(room);
  }
  const bonus = v === 6 || (room.settings.bonusRolls && (captured.length > 0 || to === FINISH));
  if (bonus) return beginTurn(room, seat, v === 6);
  nextTurn(room);
}

function nextTurn(room) {
  const g = room.game;
  const active = activeSeats(g);
  if (active.length <= 1) return endGame(room);
  const i = g.order.indexOf(g.turn);
  for (let k = 1; k <= g.order.length; k++) {
    const s = g.order[(i + k) % g.order.length];
    if (active.includes(s)) return beginTurn(room, s, false);
  }
  endGame(room);
}

const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
const progress = (g, s) => g.pos[s].reduce((sum, q) => sum + q + 1, 0);

function endGame(room) {
  const g = room.game;
  clearStep(room);
  // Everyone still playing is ranked by how far their tokens got.
  const rest = activeSeats(g).sort((a, b) => progress(g, b) - progress(g, a));
  for (const s of rest) { g.seats[s].place = g.finished.length + 1; g.finished.push(s); }
  g.turn = null;
  g.rolled = null;
  g.moves = [];
  g.deadline = null;
  room.phase = 'over';
  room.reveal = { seed: g.seed, commit: g.commit, key: g.key, seeds: g.seeds, rolls: g.rolls };
  room.fair = newFair(); // locked in now for the next game
  const winner = g.finished.length ? g.seats[g.finished[0]].name : null;
  if (winner) event(room, `${winner} wins! 🎉`, 'win');
  broadcastState(room);
}

function toLobby(room) {
  clearStep(room);
  room.phase = 'lobby';
  room.game = null;
  room.events = [];
  broadcastState(room);
}

// ---------- players ----------
function attach(ws, room, p) {
  if (p.ws && p.ws !== ws) {
    p.ws.player = null;
    p.ws.room = null;
    try { p.ws.close(); } catch { /* ignore */ }
  }
  clearTimeout(p.leaveTimer);
  p.leaveTimer = null;
  p.ws = ws;
  p.connected = true;
  ws.player = p;
  ws.room = room;
}

function addPlayer(room, ws, msg) {
  const p = {
    id: newId(), token: newToken(), name: cleanName(msg.name), avatar: cleanAvatar(msg.avatar), seed: cleanSeed(msg.seed),
    bot: false, connected: true, ws: null, leaveTimer: null, hostTimer: null, lastReact: 0, strikes: 0,
  };
  room.players.set(p.id, p);
  if (!room.hostId) room.hostId = p.id;
  attach(ws, room, p);
  send(p, { type: 'joined', code: room.code, token: p.token, you: p.id });
  if (room.phase !== 'lobby') event(room, `${p.name} is watching — they'll play next game.`);
  broadcastState(room);
}

function addBot(room) {
  const n = ++room.botSeq;
  const p = {
    id: newId(), name: `Computer ${n}`, avatar: BOT_AVATAR, seed: `computer-${n}`, bot: true, connected: true, strikes: 0,
  };
  room.players.set(p.id, p);
  broadcastState(room);
}

function removePlayer(room, p, verb = 'left') {
  if (room.players.get(p.id) !== p) return;
  clearTimeout(p.leaveTimer);
  clearTimeout(p.hostTimer);
  room.players.delete(p.id);
  if (p.ws) { p.ws.player = null; p.ws.room = null; p.ws = null; }
  if (!humans(room).length) {
    clearStep(room);
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === p.id) {
    const hs = humans(room);
    room.hostId = (hs.find((q) => q.connected) || hs[0]).id;
  }
  const g = room.game;
  const seat = g ? g.seatOf[p.id] : undefined;
  if (room.phase === 'playing' && seat != null && g.seats[seat].place == null) {
    g.seats[seat].left = true;
    event(room, `${p.name} ${verb}. Their tokens are off the board.`, 'warn');
    if (activeSeats(g).length <= 1) return endGame(room);
    if (g.turn === seat) return nextTurn(room);
  }
  broadcastState(room);
}

function onClose(ws) {
  const p = ws.player;
  const room = ws.room;
  if (!p || !room || p.ws !== ws) return;
  p.ws = null;
  p.connected = false;
  p.leaveTimer = setTimeout(() => removePlayer(room, p, 'left'), RECONNECT_GRACE_MS);
  // If they vanish in the middle of their own turn, play it for them shortly.
  // (A roll with no possible move already has its own step queued to pass the turn on.)
  const g = room.game;
  if (room.phase === 'playing' && g.seatOf[p.id] === g.turn && (g.rolled === null || g.moves.length)) {
    const seat = g.turn;
    setStep(room, AWAY_PLAY_MS, () => {
      if (g.rolled === null) doRoll(room, seat, true);
      else doMove(room, seat, bestMove(g, seat, g.rolled));
    });
  }
  clearTimeout(p.hostTimer);
  p.hostTimer = setTimeout(() => {
    if (room.hostId !== p.id || p.connected || !room.players.has(p.id)) return;
    const other = humans(room).find((q) => q.connected);
    if (!other) return;
    room.hostId = other.id;
    broadcastState(room);
  }, HOST_AWAY_MS);
  broadcastState(room);
}

// ---------- message router ----------
function handle(ws, msg) {
  if (msg.type === 'create' || msg.type === 'join' || msg.type === 'rejoin') {
    if (ws.player && ws.room) removePlayer(ws.room, ws.player, 'left');
  }
  switch (msg.type) {
    case 'create':
      return addPlayer(createRoom(), ws, msg);
    case 'join': {
      const room = rooms.get(String(msg.code || '').toUpperCase().trim());
      if (!room) return send({ ws }, { type: 'error', message: "Couldn't find that room. Check the code." });
      if (room.players.size >= MAX_ROOM) return send({ ws }, { type: 'error', message: 'That room is full.' });
      return addPlayer(room, ws, msg);
    }
    case 'rejoin': {
      const room = rooms.get(String(msg.code || '').toUpperCase());
      const p = room && [...room.players.values()].find((q) => !q.bot && q.token === msg.token);
      if (!p) return send({ ws }, { type: 'rejoinFailed' });
      attach(ws, room, p);
      p.strikes = 0;
      send(p, { type: 'joined', code: room.code, token: p.token, you: p.id });
      // Back in time for their own turn: hand control back instead of auto-playing it.
      const g = room.game;
      if (room.phase === 'playing' && g.seatOf[p.id] === g.turn) {
        if (g.rolled === null) return beginTurn(room, g.turn, true);
        if (!g.moves.length) return broadcastState(room); // the turn is already passing on
        clearStep(room);
        g.deadline = null;
        g.duration = null;
        const t = room.settings.turnTime;
        if (t) {
          const seat = g.turn;
          g.duration = t * 1000;
          g.deadline = Date.now() + g.duration;
          setStep(room, g.duration, () => { p.strikes++; doMove(room, seat, bestMove(g, seat, g.rolled)); });
        }
        return broadcastState(room);
      }
      return broadcastState(room);
    }
  }

  const p = ws.player;
  const room = ws.room;
  if (!p || !room) return;
  const isHost = room.hostId === p.id;
  const g = room.game;

  switch (msg.type) {
    case 'seed':
      if (room.phase === 'playing') return;
      p.seed = cleanSeed(msg.seed);
      return;
    case 'settings':
      if (!isHost || room.phase !== 'lobby') return;
      room.settings = cleanSettings(msg.settings, room.settings);
      return broadcastState(room);
    case 'addBot':
      if (!isHost || room.phase !== 'lobby' || room.players.size >= MAX_SEATS) return;
      return addBot(room);
    case 'kick': {
      const target = room.players.get(msg.id);
      if (!isHost || !target || target === p) return;
      if (target.bot) {
        if (room.phase !== 'lobby') return;
        room.players.delete(target.id);
        return broadcastState(room);
      }
      send(target, { type: 'kicked' });
      return removePlayer(room, target, 'was removed');
    }
    case 'start': {
      if (!isHost || room.phase === 'playing') return;
      const ready = [...room.players.values()].filter((q) => q.bot || q.connected).length;
      if (ready < 2) return send(p, { type: 'error', message: 'Invite a friend or add a computer player first.' });
      return startGame(room);
    }
    case 'roll':
      if (room.phase !== 'playing' || g.seatOf[p.id] !== g.turn) return;
      p.strikes = 0;
      return doRoll(room, g.turn, false);
    case 'move':
      if (room.phase !== 'playing' || g.seatOf[p.id] !== g.turn) return;
      p.strikes = 0;
      return doMove(room, g.turn, Number(msg.token));
    case 'again':
      if (isHost && room.phase === 'over') toLobby(room);
      return;
    case 'react': {
      const now = Date.now();
      if (!REACTIONS.includes(msg.e) || now - p.lastReact < 600) return;
      p.lastReact = now;
      return broadcast(room, { type: 'react', from: p.id, avatar: p.avatar, e: msg.e });
    }
    case 'leave':
      return removePlayer(room, p, 'left');
  }
}

function createLudo() {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('message', (data) => {
      let msg;
      try { msg = JSON.parse(data); } catch { return; }
      if (!msg || typeof msg.type !== 'string') return;
      try { handle(ws, msg); } catch (e) { console.error(e); }
    });
    ws.on('close', () => onClose(ws));
    ws.on('error', () => {});
  });
  setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      try { ws.ping(); } catch { /* ignore */ }
    }
  }, 20000).unref();
  return { wss };
}

module.exports = { createLudo, rollFrom, legalMoves, bestMove, rooms, _internals: { createRoom, startGame, doRoll, doMove, absOf, SAFE } };
