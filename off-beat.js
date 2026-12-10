'use strict';
// Off-Beat: every phone pulses a beat and everyone taps along out loud, on the table. One player's
// beat is secretly a little faster or slower, and nobody knows who, not even them. Watch hands, then
// vote for who was off. The gap between the two tempos shrinks every round.

const crypto = require('crypto');
const { createParty, snap } = require('./party-core');

const COUNT_IN_MS = 3500;   // "3, 2, 1" before the beat starts, so every phone is ready
const VOTE_MS = 25000;
const REVEAL_MS = 9000;
const ROUNDS = [4, 6, 8, 10];
const LISTEN = [12, 16, 20];
// How far off the odd beat is, as a share of the main tempo: easy to spot at first, then much harder.
const GAPS = [0.2, 0.15, 0.12, 0.1, 0.08, 0.07, 0.06, 0.05];
const CATCH_POINTS = 2;
const FOOL_POINTS = 3;

const randInt = (lo, hi) => lo + crypto.randomInt(hi - lo + 1);

function start(room, api) {
  room.game = { round: 0, stage: null, odd: null, lastOdd: null, base: 0, oddBpm: 0, startAt: 0, endAt: 0, deadline: null, duration: null, votes: new Map(), reveal: null, history: [] };
  nextRound(room, api);
}

function nextRound(room, api) {
  const g = room.game;
  api.clearTimers(room);
  const players = api.active(room);
  if (players.length < 2) return api.endGame(room);
  g.round++;
  // Anyone can be the odd one, but not the same person twice in a row.
  const pool = players.length > 2 ? players.filter((p) => p.id !== g.lastOdd) : players;
  g.odd = api.pick(pool).id;
  g.lastOdd = g.odd;
  g.base = randInt(84, 112);
  const gap = GAPS[Math.min(g.round - 1, GAPS.length - 1)];
  const sign = crypto.randomInt(2) ? 1 : -1;
  g.oddBpm = Math.round(g.base * (1 + sign * gap) * 10) / 10;
  g.stage = 'beat';
  g.startAt = Date.now() + COUNT_IN_MS;
  g.endAt = g.startAt + room.settings.listen * 1000;
  g.deadline = g.endAt;
  g.duration = g.endAt - Date.now();
  g.votes = new Map();
  g.reveal = null;
  api.setTimer(room, g.endAt - Date.now(), () => toVote(room, api));
  api.broadcastState(room);
}

function toVote(room, api) {
  const g = room.game;
  if (g.stage !== 'beat') return;
  api.clearTimers(room);
  g.stage = 'vote';
  g.duration = VOTE_MS;
  g.deadline = Date.now() + VOTE_MS;
  api.setTimer(room, VOTE_MS, () => reveal(room, api));
  api.broadcastState(room);
}

function allVoted(room, api) {
  const active = api.active(room);
  return active.length > 0 && active.every((p) => room.game.votes.has(p.id));
}

function reveal(room, api) {
  const g = room.game;
  if (g.stage !== 'vote') return;
  api.clearTimers(room);
  g.stage = 'reveal';
  g.deadline = null;
  const gains = {};
  const caughtBy = [];
  let others = 0;
  for (const [id, target] of g.votes) {
    if (!room.players.has(id)) continue;
    if (id !== g.odd) others++;
    if (target === g.odd) {
      caughtBy.push(id);
      gains[id] = (gains[id] || 0) + CATCH_POINTS;
    }
  }
  // The odd one fools the room if fewer than half of the other voters picked them.
  const caughtByOthers = caughtBy.filter((id) => id !== g.odd).length;
  const fooled = room.players.has(g.odd) && caughtByOthers * 2 < Math.max(others, 1);
  if (fooled) gains[g.odd] = (gains[g.odd] || 0) + FOOL_POINTS;
  for (const [id, pts] of Object.entries(gains)) {
    const p = room.players.get(id);
    if (p) p.score += pts;
  }
  const votes = {};
  for (const [id, target] of g.votes) votes[id] = target;
  g.reveal = { odd: g.odd, base: g.base, oddBpm: g.oddBpm, votes, caughtBy, fooled, gains };
  g.history.push({ round: g.round, odd: g.odd, base: g.base, oddBpm: g.oddBpm, caught: caughtByOthers, of: others });
  api.broadcastState(room);
  if (g.round >= room.settings.rounds) api.setTimer(room, REVEAL_MS, () => api.endGame(room));
  else api.setTimer(room, REVEAL_MS, () => nextRound(room, api));
}

function message(room, p, msg, api) {
  const g = room.game;
  if (msg.type === 'vote') {
    if (g.stage !== 'vote' || !p.inGame) return;
    const target = room.players.get(msg.id);
    if (!target || !target.inGame) return;
    g.votes.set(p.id, target.id);
    if (allVoted(room, api)) return reveal(room, api);
    return api.broadcastState(room);
  }
  if (msg.type === 'next') {
    if (room.hostId !== p.id || g.stage !== 'reveal') return;
    api.clearTimers(room);
    if (g.round >= room.settings.rounds) return api.endGame(room);
    return nextRound(room, api);
  }
}

function view(room, viewer) {
  const g = room.game;
  const done = g.stage === 'reveal' || room.phase === 'over';
  return {
    round: g.round,
    rounds: room.settings.rounds,
    stage: g.stage,
    // Each phone only learns its own tempo. Who is odd stays on the server until the reveal.
    bpm: viewer.id === g.odd ? g.oddBpm : g.base,
    startAt: g.startAt,
    endAt: g.endAt,
    deadline: g.stage === 'beat' || g.stage === 'vote' ? g.deadline : null,
    duration: g.duration,
    voted: [...g.votes.keys()],
    myVote: g.votes.get(viewer.id) || null,
    reveal: done ? g.reveal : null,
    history: g.history, // finished rounds only: the current one is added at its reveal
  };
}

function oddLeft(room, p, api) {
  const g = room.game;
  if (p.id !== g.odd || (g.stage !== 'beat' && g.stage !== 'vote')) return false;
  api.note(room, `${p.name} left. They were the off-beat one! New round.`);
  g.round--;
  nextRound(room, api);
  return true;
}

function createOffBeat(opts = {}) {
  return createParty({
    minPlayers: 3,
    maxPlayers: 12,
    defaults: { rounds: 6, listen: 16 },
    cleanSettings(input, prev) {
      const s = { ...prev };
      if (input && typeof input === 'object') {
        if ('rounds' in input) s.rounds = snap(input.rounds, ROUNDS, prev.rounds);
        if ('listen' in input) s.listen = snap(input.listen, LISTEN, prev.listen);
      }
      return s;
    },
    start,
    message,
    view,
    // Someone who joins mid-game sits out the current beat and plays from the next round.
    lateJoin: (room, p) => { p.inGame = true; },
    playerLeft(room, p, api) {
      if (oddLeft(room, p, api)) return;
      if (room.game.stage === 'vote' && allVoted(room, api)) reveal(room, api);
    },
    playerAway(room, p, api) {
      if (room.game.stage === 'vote' && allVoted(room, api)) reveal(room, api);
    },
    codeTaken: opts.codeTaken,
  });
}

module.exports = { createOffBeat, GAPS };
