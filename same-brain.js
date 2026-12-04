'use strict';
// Same Brain — a co-op word game. Everyone secretly types a word at the same time. Then everyone tries
// to type one word that links all the words just revealed, round after round, until the whole group
// types the same word. Matching anyone scores points; the whole group matching wins the game.

const { createParty, cleanText, snap, pick } = require('./party-core');
const WORDS = require('./words');

const STARTERS = WORDS.filter((w) => /^[A-Za-z]{3,10}$/.test(w));
const REVEAL_MS = 7000;
const SOLVED_BONUS = 5;
const ROUNDS = [5, 8, 10, 15];
const TIMES = [20, 30, 40, 60, 90];

// Words count as the same regardless of case, accents, punctuation or a simple plural.
function norm(raw) {
  return String(raw || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()
    .split(' ').map((w) => {
      if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
      if (w.length > 4 && /(s|x|z|ch|sh)es$/.test(w)) return w.slice(0, -2);
      if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
      return w;
    }).join(' ');
}

function start(room, api) {
  room.game = { round: 0, stage: null, prompt: [], subs: new Map(), used: new Set(), history: [], solved: false, reveal: null, deadline: null, duration: null };
  let a = pick(STARTERS);
  let b = pick(STARTERS);
  while (b === a) b = pick(STARTERS);
  nextRound(room, api, [a, b]);
}

function nextRound(room, api, prompt) {
  const g = room.game;
  api.clearTimers(room);
  g.round++;
  g.stage = 'typing';
  g.prompt = prompt;
  for (const w of prompt) g.used.add(norm(w));
  g.subs = new Map();
  g.reveal = null;
  g.duration = room.settings.time * 1000;
  g.deadline = Date.now() + g.duration;
  api.setTimer(room, g.duration, () => reveal(room, api));
  api.broadcastState(room);
}

function allIn(room, api) {
  const g = room.game;
  const active = api.active(room);
  return active.length > 0 && active.every((p) => g.subs.has(p.id));
}

function reveal(room, api) {
  const g = room.game;
  if (g.stage !== 'typing') return;
  api.clearTimers(room);
  g.stage = 'reveal';
  g.deadline = null;
  const groups = new Map();
  for (const [id, s] of g.subs) {
    if (!room.players.has(id)) continue;
    if (!groups.has(s.n)) groups.set(s.n, { word: s.raw, ids: [] });
    groups.get(s.n).ids.push(id);
  }
  const list = [...groups.values()].sort((a, b) => b.ids.length - a.ids.length);
  const gains = {};
  for (const grp of list) {
    if (grp.ids.length < 2) continue;
    for (const id of grp.ids) gains[id] = grp.ids.length - 1;
  }
  const playing = api.inGame(room).length;
  // Solved when every connected player typed the same word.
  const solved = list.length === 1 && list[0].ids.length >= 2 && list[0].ids.length >= api.active(room).length;
  if (solved) for (const id of list[0].ids) gains[id] = (gains[id] || 0) + SOLVED_BONUS;
  for (const [id, pts] of Object.entries(gains)) {
    const p = room.players.get(id);
    if (p) p.score += pts;
  }
  for (const n of groups.keys()) g.used.add(n);
  const best = list.length ? list[0].ids.length : 0;
  g.reveal = { groups: list, gains, solved, best, of: Math.max(playing, 1) };
  g.history.push({ round: g.round, words: list.map((x) => x.word), best });
  g.solved = solved;
  api.broadcastState(room);

  if (solved || g.round >= room.settings.rounds) {
    api.setTimer(room, REVEAL_MS, () => api.endGame(room));
  } else {
    // Next round: link everything that was just said. If nobody typed anything, keep the old prompt.
    const next = list.length >= 2 ? list.slice(0, 12).map((x) => x.word) : list.length === 1 ? [...g.prompt.slice(0, 1), list[0].word] : g.prompt;
    g.nextPrompt = next;
    api.setTimer(room, REVEAL_MS, () => nextRound(room, api, next));
  }
}

function message(room, p, msg, api) {
  const g = room.game;
  if (msg.type === 'submit') {
    if (g.stage !== 'typing' || !p.inGame) return;
    const raw = cleanText(msg.word, 24);
    const n = norm(raw);
    if (!n) return api.send(p, { type: 'error', message: 'Type a word first' });
    if (n.split(' ').length > 3) return api.send(p, { type: 'error', message: 'Keep it to one word (or a short phrase)' });
    if (g.used.has(n)) return api.send(p, { type: 'error', message: `"${raw}" has already been used. Think of a new one!` });
    g.subs.set(p.id, { raw, n });
    if (allIn(room, api)) return reveal(room, api);
    return api.broadcastState(room);
  }
  if (msg.type === 'unsubmit') {
    if (g.stage !== 'typing') return;
    g.subs.delete(p.id);
    return api.broadcastState(room);
  }
  if (msg.type === 'next') {
    if (room.hostId !== p.id || g.stage !== 'reveal') return;
    api.clearTimers(room);
    if (g.solved || g.round >= room.settings.rounds) return api.endGame(room);
    return nextRound(room, api, g.nextPrompt);
  }
}

function view(room, viewer) {
  const g = room.game;
  const mine = g.subs.get(viewer.id);
  const showAll = g.stage === 'reveal' || room.phase === 'over';
  return {
    round: g.round,
    rounds: room.settings.rounds,
    stage: g.stage,
    prompt: g.prompt,
    deadline: g.stage === 'typing' ? g.deadline : null,
    duration: g.duration,
    submitted: [...g.subs.keys()],
    mine: mine ? mine.raw : null,
    reveal: showAll ? g.reveal : null,
    solved: g.solved,
    history: g.history,
  };
}

function createSameBrain(opts = {}) {
  return createParty({
    minPlayers: 2,
    maxPlayers: 12,
    defaults: { rounds: 8, time: 40 },
    cleanSettings(input, prev) {
      const s = { ...prev };
      if (input && typeof input === 'object') {
        if ('rounds' in input) s.rounds = snap(input.rounds, ROUNDS, prev.rounds);
        if ('time' in input) s.time = snap(input.time, TIMES, prev.time);
      }
      return s;
    },
    start,
    message,
    view,
    lateJoin: (room, p) => { p.inGame = true; },
    playerLeft(room, p, api) { if (room.game.stage === 'typing' && allIn(room, api)) reveal(room, api); },
    playerAway(room, p, api) { if (room.game.stage === 'typing' && allIn(room, api)) reveal(room, api); },
    codeTaken: opts.codeTaken,
  });
}

module.exports = { createSameBrain, norm };
