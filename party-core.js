'use strict';
// Shared room plumbing for the newer party games: room codes, joining, reconnecting after a phone
// locks, host hand-over, lobby settings, reactions and game timers. Each game only supplies its rules.

const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const RECONNECT_GRACE_MS = 2 * 60 * 1000;
const HOST_AWAY_MS = 20 * 1000;
const AVATAR_COUNT = 24;
const REACTIONS = ['👍', '😂', '🔥', '😮', '❤️', '👎'];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const newId = () => crypto.randomBytes(6).toString('hex');
const newToken = () => crypto.randomBytes(16).toString('hex');
const pick = (arr) => arr[crypto.randomInt(arr.length)];

function cleanText(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
const cleanName = (s) => cleanText(s, 16) || 'Player';
const cleanAvatar = (v) => clamp(Math.floor(Number(v)) || 0, 0, AVATAR_COUNT - 1);

// Snap a number to the nearest allowed value.
function snap(v, allowed, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return allowed.reduce((best, a) => (Math.abs(a - n) < Math.abs(best - n) ? a : best), allowed[0]);
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// def: { minPlayers, maxPlayers, defaults, cleanSettings(input, prev), start(room, api), message(room, p, msg, api),
//        view(room, viewer, api), playerLeft?(room, p, api), playerAway?(room, p, api), welcome?(room, p, api),
//        lateJoin?(room, p, api) }
function createParty(def) {
  const rooms = new Map();

  function makeCode() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code;
    do {
      code = '';
      for (let i = 0; i < 4; i++) code += A[crypto.randomInt(A.length)];
    } while (rooms.has(code) || (def.codeTaken && def.codeTaken(code)));
    return code;
  }

  function send(p, msg) {
    if (p && p.ws && p.ws.readyState === 1) p.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  function broadcast(room, msg, filter) {
    const s = JSON.stringify(msg);
    for (const p of room.players.values()) if (!filter || filter(p)) send(p, s);
  }
  function snapshot(room, viewer) {
    return {
      type: 'state',
      now: Date.now(),
      you: viewer.id,
      code: room.code,
      hostId: room.hostId,
      phase: room.phase,
      settings: room.settings,
      players: [...room.players.values()].map((p) => ({
        id: p.id, name: p.name, avatar: p.avatar, connected: p.connected, score: p.score, inGame: p.inGame,
      })),
      game: room.game ? def.view(room, viewer, api) : null,
    };
  }
  function broadcastState(room) {
    for (const p of room.players.values()) send(p, snapshot(room, p));
  }

  const api = {
    send,
    broadcast,
    broadcastState,
    sendState: (room, p) => send(p, snapshot(room, p)),
    setTimer(room, ms, fn) {
      room.timers.push(setTimeout(() => { try { fn(); } catch (e) { console.error(e); } }, ms));
    },
    clearTimers(room) {
      room.timers.forEach(clearTimeout);
      room.timers = [];
    },
    // Players taking part right now (in the game and with their phone connected).
    active: (room) => [...room.players.values()].filter((p) => p.inGame && p.connected),
    inGame: (room) => [...room.players.values()].filter((p) => p.inGame),
    endGame(room) {
      api.clearTimers(room);
      room.phase = 'over';
      broadcastState(room);
    },
    note(room, text) { broadcast(room, { type: 'note', text }); },
    pick,
    shuffle,
    cleanText,
  };

  function toLobby(room) {
    api.clearTimers(room);
    room.phase = 'lobby';
    room.game = null;
    for (const p of room.players.values()) p.inGame = true;
    broadcastState(room);
  }

  function createRoom() {
    const room = { code: makeCode(), hostId: null, players: new Map(), phase: 'lobby', settings: { ...def.defaults }, game: null, timers: [] };
    rooms.set(room.code, room);
    return room;
  }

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
      id: newId(), token: newToken(), name: cleanName(msg.name), avatar: cleanAvatar(msg.avatar),
      connected: true, ws: null, leaveTimer: null, hostTimer: null, score: 0, inGame: room.phase === 'lobby',
      lastReact: 0, chatTokens: 6, lastChat: 0,
    };
    room.players.set(p.id, p);
    if (!room.hostId) room.hostId = p.id;
    attach(ws, room, p);
    if (room.phase === 'playing' && def.lateJoin) def.lateJoin(room, p, api);
    send(p, { type: 'joined', code: room.code, token: p.token, you: p.id });
    if (room.game && def.welcome) def.welcome(room, p, api);
    broadcastState(room);
  }

  function removePlayer(room, p) {
    if (room.players.get(p.id) !== p) return;
    clearTimeout(p.leaveTimer);
    clearTimeout(p.hostTimer);
    room.players.delete(p.id);
    if (p.ws) { p.ws.player = null; p.ws.room = null; p.ws = null; }
    if (room.players.size === 0) {
      api.clearTimers(room);
      rooms.delete(room.code);
      return;
    }
    if (room.hostId === p.id) {
      const all = [...room.players.values()];
      room.hostId = (all.find((q) => q.connected) || all[0]).id;
    }
    if (room.phase === 'playing') {
      if (api.inGame(room).length < def.minPlayers) {
        api.note(room, 'Not enough players left. Back to the lobby.');
        return toLobby(room);
      }
      if (def.playerLeft) def.playerLeft(room, p, api);
    }
    broadcastState(room);
  }

  function onClose(ws) {
    const p = ws.player;
    const room = ws.room;
    if (!p || !room || p.ws !== ws) return;
    p.ws = null;
    p.connected = false;
    p.leaveTimer = setTimeout(() => removePlayer(room, p), RECONNECT_GRACE_MS);
    clearTimeout(p.hostTimer);
    p.hostTimer = setTimeout(() => {
      if (room.hostId !== p.id || p.connected || !room.players.has(p.id)) return;
      const other = [...room.players.values()].find((q) => q.connected);
      if (!other) return;
      room.hostId = other.id;
      broadcastState(room);
    }, HOST_AWAY_MS);
    if (room.phase === 'playing' && def.playerAway) def.playerAway(room, p, api);
    broadcastState(room);
  }

  function handle(ws, msg) {
    // Clock sync: the phone sends its time, gets ours back, and works out the offset from the round trip.
    if (msg.type === 'sync') {
      const t = Number(msg.t);
      if (Number.isFinite(t)) send({ ws }, { type: 'sync', t, s: Date.now() });
      return;
    }
    if (msg.type === 'create' || msg.type === 'join' || msg.type === 'rejoin') {
      if (ws.player && ws.room) removePlayer(ws.room, ws.player);
    }
    switch (msg.type) {
      case 'create':
        return addPlayer(createRoom(), ws, msg);
      case 'join': {
        const room = rooms.get(String(msg.code || '').toUpperCase().trim());
        if (!room) return send({ ws }, { type: 'error', message: "Couldn't find that room. Check the code." });
        if (room.players.size >= def.maxPlayers) return send({ ws }, { type: 'error', message: 'That room is full.' });
        return addPlayer(room, ws, msg);
      }
      case 'rejoin': {
        const room = rooms.get(String(msg.code || '').toUpperCase());
        const p = room && [...room.players.values()].find((q) => q.token === msg.token);
        if (!p) return send({ ws }, { type: 'rejoinFailed' });
        attach(ws, room, p);
        send(p, { type: 'joined', code: room.code, token: p.token, you: p.id });
        if (room.game && def.welcome) def.welcome(room, p, api);
        return broadcastState(room);
      }
    }

    const p = ws.player;
    const room = ws.room;
    if (!p || !room) return;
    const isHost = room.hostId === p.id;

    switch (msg.type) {
      case 'settings':
        if (!isHost || room.phase !== 'lobby') return;
        room.settings = def.cleanSettings(msg.settings, room.settings);
        return broadcastState(room);
      case 'start': {
        if (!isHost || room.phase === 'playing') return;
        const ready = [...room.players.values()].filter((q) => q.connected);
        if (ready.length < def.minPlayers) {
          return send(p, { type: 'error', message: `You need at least ${def.minPlayers} players to start.` });
        }
        api.clearTimers(room);
        for (const q of room.players.values()) { q.score = 0; q.inGame = q.connected; }
        room.phase = 'playing';
        return def.start(room, api);
      }
      case 'again':
        if (isHost && room.phase === 'over') toLobby(room);
        return;
      case 'kick': {
        const target = room.players.get(msg.id);
        if (!isHost || !target || target === p) return;
        send(target, { type: 'kicked' });
        return removePlayer(room, target);
      }
      case 'leave':
        return removePlayer(room, p);
      case 'react': {
        const now = Date.now();
        if (!REACTIONS.includes(msg.e) || now - p.lastReact < 600) return;
        p.lastReact = now;
        return broadcast(room, { type: 'react', from: p.id, avatar: p.avatar, e: msg.e });
      }
    }
    if (room.phase === 'playing' && room.game) def.message(room, p, msg, api);
  }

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

  return { wss, rooms };
}

// Chat spam guard: a bucket of 6 messages that refills at about 2 per second.
function chatAllowed(p) {
  const now = Date.now();
  p.chatTokens = Math.min(6, p.chatTokens + (now - p.lastChat) / 500);
  p.lastChat = now;
  if (p.chatTokens < 1) return false;
  p.chatTokens -= 1;
  return true;
}

module.exports = { createParty, cleanText, snap, shuffle, pick, chatAllowed };
