// Off-Beat: every phone pulses a beat and everyone taps along on the table. One beat is secretly off.
// The beat is drawn every frame from the shared clock (party-client syncs it to the server), so all
// phones with the same tempo pulse together however late their message arrived.
(() => {
  'use strict';
  let ui = null;
  let raf = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  function build(ctx) {
    const { el } = ctx;
    const root = el('div', 'pg ob');
    const scroll = el('div', 'pg-scroll');

    const stage = el('div', 'ob-stage');
    const disc = el('div', 'ob-disc');
    const count = el('div', 'ob-count');
    disc.append(count);
    const say = el('p', 'ob-say');
    stage.append(disc, say);

    const vote = el('div', 'ob-vote');
    const voteHint = el('p', 'ob-hint', 'Tap who you think was off. It could be you!');
    const grid = el('div', 'pick-grid');
    vote.append(voteHint, grid);

    const reveal = el('div', 'ob-reveal');
    const waitNote = el('p', 'wait-note');
    const history = el('div', 'history');
    scroll.append(stage, vote, reveal, waitNote, history);

    const foot = el('div', 'pg-foot');
    const next = el('button', 'btn primary big', 'Next round');
    next.type = 'button';
    const reactions = ctx.reactionBar();
    foot.append(next, reactions);
    root.append(scroll, foot);
    next.addEventListener('click', () => ctx.send({ type: 'next' }));

    ctx.body.textContent = '';
    ctx.body.append(root);
    return { root, stage, disc, count, say, vote, grid, reveal, waitNote, history, next, reactions, voteKey: '', revealKey: '' };
  }

  // ---------- the beat ----------
  function tick(ctx) {
    raf = 0;
    const st = ctx.state;
    const g = st && st.game;
    if (!ui || !g || g.stage !== 'beat' || st.phase !== 'playing') { stopBeat(); return; }
    const t = ctx.now() - g.startAt;
    const len = g.endAt - g.startAt;
    let k = 0;
    if (t < 0) {
      ui.count.textContent = String(Math.ceil(-t / 1000));
      ui.say.textContent = 'Get ready to tap along on the table';
      ui.stage.classList.remove('going', 'done');
    } else if (t < len) {
      const period = 60000 / g.bpm;
      const phase = (t % period) / period;
      k = Math.max(0, 1 - phase / 0.22); // bright on the beat, fading over the first fifth of it
      k = k * k;
      ui.count.textContent = '';
      ui.say.textContent = 'Tap along. Now watch everyone’s hands.';
      ui.stage.classList.add('going');
    } else {
      ui.count.textContent = '';
      ui.say.textContent = 'Stop! Who was off?';
      ui.stage.classList.remove('going');
      ui.stage.classList.add('done');
    }
    ui.stage.style.setProperty('--k', k.toFixed(3));
    ui.disc.style.transform = reduce.matches ? '' : `scale(${(0.8 + 0.2 * k).toFixed(3)})`;
    raf = requestAnimationFrame(() => tick(ctx));
  }
  function startBeat(ctx) { if (!raf) raf = requestAnimationFrame(() => tick(ctx)); }
  function stopBeat() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  // ---------- voting ----------
  function renderVote(ctx, st, g) {
    const me = ctx.me();
    const show = g.stage === 'vote' && st.phase === 'playing' && !!(me && me.inGame);
    ui.vote.hidden = !show;
    if (!show) return;
    const players = st.players.filter((p) => p.inGame);
    const key = players.map((p) => p.id + p.name).join() + '|' + g.myVote;
    if (ui.voteKey === key) return;
    ui.voteKey = key;
    ui.grid.textContent = '';
    for (const p of players) {
      const b = ctx.el('button', 'pick' + (g.myVote === p.id ? ' on' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(g.myVote === p.id));
      b.append(ctx.el('div', 'av', ctx.AVATARS[p.avatar]), ctx.el('div', 'nm', p.id === st.you ? 'Me?' : p.name));
      b.addEventListener('click', () => { ctx.send({ type: 'vote', id: p.id }); ctx.sfx('pop'); ctx.buzz(15); });
      ui.grid.append(b);
    }
  }

  // ---------- the reveal ----------
  function renderReveal(ctx, st, g) {
    const r = g.reveal;
    const key = r ? g.round + ':' + r.odd : '';
    if (ui.revealKey === key) return;
    ui.revealKey = key;
    ui.reveal.textContent = '';
    ui.reveal.hidden = !r;
    if (!r) return;
    const { el, AVATARS } = ctx;
    const name = (id) => { const p = ctx.player(id); return p ? p.name : 'Someone'; };
    const av = (id) => { const p = ctx.player(id); return p ? AVATARS[p.avatar] : '👤'; };
    const mine = r.odd === st.you;
    const caught = r.caughtBy.filter((id) => id !== r.odd).length;

    const card = el('div', 'ob-verdict' + (r.fooled ? ' fooled' : ''));
    card.append(
      el('div', 'ob-who', av(r.odd)),
      el('div', 'ob-line', mine ? 'You were off-beat!' : `${name(r.odd)} was off-beat`),
      el('div', 'ob-bpm', `${mine ? 'Your' : 'Their'} beat ${fmt(r.oddBpm)} · everyone else ${fmt(r.base)} (beats a minute)`),
      el('div', 'ob-result', r.fooled ? `Got away with it! +3 for ${mine ? 'you' : name(r.odd)}` : `Caught by ${caught} ${caught === 1 ? 'player' : 'players'}`),
    );
    ui.reveal.append(card);

    const list = el('div', 'groups');
    for (const [voter, target] of Object.entries(r.votes)) {
      const right = target === r.odd;
      const row = el('div', 'group' + (right ? ' match' : '') + (voter === st.you ? ' mine' : ''));
      row.append(el('div', 'gw', `${av(voter)} ${voter === st.you ? 'You' : name(voter)} → ${target === voter ? 'themself' : name(target)}`));
      if (right) row.append(el('div', 'pts', '+2'));
      list.append(row);
    }
    if (!Object.keys(r.votes).length) list.append(el('p', 'wait-note', 'Nobody voted this round.'));
    ui.reveal.append(list);
  }
  const fmt = (bpm) => (Math.round(bpm * 10) / 10).toString();

  function renderHistory(ctx, g) {
    ui.history.textContent = '';
    const past = g.history.filter((h) => !(g.stage === 'reveal' && h.round === g.round)).slice(-6);
    if (!past.length) return;
    ui.history.append(ctx.el('b', null, 'Earlier rounds'));
    for (const h of past) {
      const p = ctx.player(h.odd);
      const row = ctx.el('div', 'h');
      row.append(ctx.el('b', null, `R${h.round}`), ctx.el('span', null, `${p ? ctx.AVATARS[p.avatar] + ' ' + p.name : 'Someone'}: ${fmt(h.oddBpm)} vs ${fmt(h.base)} · caught by ${h.caught} of ${h.of}`));
      ui.history.append(row);
    }
  }

  const game = {
    key: 'ob',
    page: '/off-beat',
    wsPath: '/beat-ws',
    title: 'Off-Beat',
    logo: ['Off', 'Beat'],
    tagline: 'Everyone taps along to the beat on their own phone. One beat is secretly off, and nobody knows whose. Watch hands, find it.',
    minPlayers: 3,
    info: '/games/off-beat',
    scoring: [
      'Your phone pulses a beat: tap along on the table, out loud',
      'One player’s beat is a little off. Not even they know',
      'Vote for who was off: +2 if you’re right (you can vote for yourself)',
      'The off-beat player: +3 if most of the room missed them',
      'Each round the difference gets smaller',
    ],
    settings: [
      { key: 'rounds', label: 'Rounds', values: [4, 6, 8, 10] },
      { key: 'listen', label: 'Beat length', values: [12, 16, 20], fmt: (v) => v + 's' },
    ],
    headline(st) {
      const g = st.game;
      if (!g) return {};
      const label = `Round ${g.round} of ${g.rounds}`;
      if (g.stage === 'beat') return { label, title: 'Tap along with your screen' };
      if (g.stage === 'vote') return { label, title: 'Who was off-beat?' };
      const r = g.reveal;
      return { label, title: !r ? '' : r.fooled ? 'Got away with it!' : 'Caught!' };
    },
    render(st, ctx) {
      const g = st.game;
      if (!g) return;
      if (!ui || !ctx.body.contains(ui.root)) ui = build(ctx);
      const playing = st.phase === 'playing';
      const me = ctx.me();
      const inRound = !!(me && me.inGame);
      ui.stage.hidden = g.stage !== 'beat' || !playing;
      ui.reactions.hidden = g.stage === 'beat' && playing;
      if (g.stage === 'beat' && playing) startBeat(ctx); else stopBeat();
      renderVote(ctx, st, g);
      renderReveal(ctx, st, g);
      renderHistory(ctx, g);
      const waiting = g.stage === 'vote' ? st.players.filter((p) => p.inGame && p.connected && !g.voted.includes(p.id)).length : 0;
      ui.waitNote.textContent = !playing ? ''
        : g.stage === 'vote' ? (!inRound ? 'You’ll join in next round.' : g.myVote ? `Vote in. Waiting for ${waiting} more…` : `${g.voted.length} voted`)
          : g.stage === 'reveal' ? (ctx.isHost() ? '' : g.round >= g.rounds ? 'Results coming up…' : 'Next round in a moment…')
            : '';
      ui.next.hidden = !(g.stage === 'reveal' && playing && ctx.isHost());
      ui.next.textContent = g.round >= g.rounds ? 'See the results' : 'Next round';
    },
    onState(prev, st, ctx) {
      const g = st.game;
      const pg = prev && prev.game;
      if (!g || st.phase === 'lobby') { stopBeat(); return; }
      if (g.stage === 'beat' && (!pg || pg.round !== g.round || pg.stage !== 'beat')) {
        ctx.syncClock(4); // top up the clock sync just before the beat starts
        ctx.sfx('turn');
      }
      if (g.stage === 'vote' && pg && pg.stage === 'beat') { ctx.sfx('ding'); ctx.buzz(30); }
      if (g.stage === 'reveal' && pg && pg.stage === 'vote' && g.reveal) {
        const gain = g.reveal.gains[st.you] || 0;
        if (gain) { ctx.sfx('good'); ctx.buzz([40, 30, 40]); } else ctx.sfx('reveal');
      }
    },
    reset() { stopBeat(); ui = null; },
  };

  window.Party(game);
})();
