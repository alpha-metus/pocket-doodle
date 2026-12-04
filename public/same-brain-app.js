// Same Brain: everyone types a word at once, then tries to link the revealed words until the group matches.
(() => {
  'use strict';
  let ui = null; // built once per game screen, then updated in place so typing isn't interrupted

  function build(ctx) {
    const { el } = ctx;
    const root = el('div', 'pg');
    const scroll = el('div', 'pg-scroll');
    const prompt = el('div', 'card sb-prompt');
    const hint = el('div', 'sb-hint');
    const chips = el('div', 'chips');
    prompt.append(hint, chips);
    const reveal = el('div');
    const faces = el('div', 'faces');
    const waitNote = el('p', 'wait-note');
    const history = el('div', 'history');
    scroll.append(prompt, reveal, faces, waitNote, history);

    const foot = el('div', 'pg-foot');
    const form = el('form', 'row-form');
    const input = el('input', 'field');
    input.maxLength = 24;
    input.placeholder = 'Your word';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'none');
    input.setAttribute('enterkeyhint', 'send');
    const lockBtn = el('button', 'btn primary', 'Lock in');
    lockBtn.type = 'submit';
    form.append(input, lockBtn);
    const locked = el('div', 'sb-locked');
    const lockedText = el('div');
    const change = el('button', 'btn small ghost', 'Change');
    change.type = 'button';
    locked.append(lockedText, change);
    const next = el('button', 'btn primary big', 'Next round');
    next.type = 'button';
    foot.append(form, locked, next, ctx.reactionBar());
    root.append(scroll, foot);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const word = input.value.trim();
      if (!word) { input.focus(); return; }
      ctx.send({ type: 'submit', word });
      ctx.sfx('send');
      ctx.buzz(15);
    });
    change.addEventListener('click', () => {
      ctx.send({ type: 'unsubmit' });
      setTimeout(() => input.focus(), 50);
    });
    next.addEventListener('click', () => ctx.send({ type: 'next' }));

    ctx.body.textContent = '';
    ctx.body.append(root);
    return { root, scroll, hint, chips, reveal, faces, waitNote, history, form, input, locked, lockedText, next, promptKey: '', revealKey: '' };
  }

  function renderChips(ctx, g) {
    const key = g.round + ':' + g.prompt.join('|');
    if (ui.promptKey === key) return;
    ui.promptKey = key;
    ui.chips.textContent = '';
    const two = g.prompt.length === 2;
    ui.chips.classList.toggle('two', two);
    g.prompt.forEach((w, i) => {
      if (two && i === 1) ui.chips.append(ctx.el('span', 'plus', '+'));
      const c = ctx.el('span', 'chip', w);
      c.style.animationDelay = (i * 70) + 'ms';
      ui.chips.append(c);
    });
  }

  function renderReveal(ctx, st, g) {
    const r = g.reveal;
    const key = r ? g.round + ':' + r.groups.length : '';
    if (ui.revealKey === key) return;
    ui.revealKey = key;
    ui.reveal.textContent = '';
    if (!r) return;
    const { el, AVATARS } = ctx;
    if (r.solved) {
      const b = el('div', 'solved-banner');
      b.append(el('div', 'big', '🧠 SAME BRAIN!'), el('div', null, `Everyone said “${r.groups[0].word}” in round ${g.round}. +5 each!`));
      ui.reveal.append(b);
    } else {
      const m = el('div', 'meter');
      const top = el('div', 'meter-top');
      top.append(el('span', null, r.best >= 2 ? `${r.best} of ${r.of} brains matched` : 'No matches this time'), el('span', null, `${Math.round((r.best / r.of) * 100)}%`));
      const bar = el('div', 'meter-bar');
      const fill = el('div');
      fill.style.width = '0%';
      bar.append(fill);
      m.append(top, bar);
      ui.reveal.append(m);
      requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = Math.round((r.best / r.of) * 100) + '%'; }));
    }
    const list = el('div', 'groups');
    if (!r.groups.length) list.append(el('p', 'wait-note', 'Nobody typed anything. Same words again!'));
    r.groups.forEach((grp, i) => {
      const mine = grp.ids.includes(st.you);
      const row = el('div', 'group' + (grp.ids.length > 1 ? ' match' : '') + (mine ? ' mine' : ''));
      row.style.animationDelay = (i * 90) + 'ms';
      const who = el('div', 'who', grp.ids.map((id) => { const p = ctx.player(id); return p ? AVATARS[p.avatar] : '👤'; }).join(''));
      who.title = grp.ids.map((id) => { const p = ctx.player(id); return p ? p.name : 'Someone'; }).join(', ');
      row.append(el('div', 'gw', grp.word), who);
      const pts = grp.ids.length > 1 ? grp.ids.length - 1 + (r.solved ? 5 : 0) : 0;
      if (pts) row.append(el('div', 'pts', '+' + pts));
      list.append(row);
    });
    ui.reveal.append(list);
  }

  function renderFaces(ctx, st, g) {
    ui.faces.textContent = '';
    ui.faces.hidden = g.stage !== 'typing';
    if (ui.faces.hidden) return;
    for (const p of st.players.filter((q) => q.inGame)) {
      const f = ctx.el('div', 'face' + (g.submitted.includes(p.id) ? ' done' : '') + (p.id === st.you ? ' me' : ''));
      f.append(ctx.el('div', 'av', ctx.AVATARS[p.avatar]), ctx.el('div', 'nm', p.connected ? p.name : p.name + ' 💤'));
      ui.faces.append(f);
    }
  }

  function renderHistory(ctx, g) {
    ui.history.textContent = '';
    const past = g.history.filter((h) => !(g.stage === 'reveal' && h.round === g.round)).slice(-6);
    if (!past.length) return;
    ui.history.append(ctx.el('b', null, 'Earlier rounds'));
    for (const h of past) {
      const row = ctx.el('div', 'h');
      row.append(ctx.el('b', null, `R${h.round}`), ctx.el('span', null, h.words.join(' · ') || '—'));
      ui.history.append(row);
    }
  }

  const game = {
    key: 'sb',
    page: '/same-brain',
    wsPath: '/same-ws',
    title: 'Same Brain',
    logo: ['Same', 'Brain'],
    tagline: 'Can your whole group think of the same word? Keep linking until you do.',
    minPlayers: 2,
    how: [
      ['🧠 Two random words appear.', 'Everyone secretly types one word that links them.'],
      ['👀 All words are revealed at once.', 'Matching anyone scores points.'],
      ['🔗 Now link everything that was just said.', 'Round after round, the group drifts toward one word.'],
      ['🎉 Everyone types the same word?', 'You win together, with a big bonus.'],
      ['🚫 No repeats.', 'A word that has already come up can’t be used again.'],
    ],
    scoring: [
      'Match other people: +1 for each person who typed your word',
      'Whole group matches: +5 each, and the game is won',
      'Two people? Still fun: you win the moment you match',
    ],
    settings: [
      { key: 'rounds', label: 'Rounds', values: [5, 8, 10, 15] },
      { key: 'time', label: 'Time to think', values: [20, 30, 40, 60, 90], fmt: (v) => v + 's' },
    ],
    headline(st) {
      const g = st.game;
      if (!g) return {};
      const label = `Round ${g.round} of ${g.rounds}`;
      if (g.stage === 'typing') return { label, title: g.round === 1 ? 'Link these two words' : 'Link all of these words' };
      const r = g.reveal;
      return { label, title: r && r.solved ? 'Same brain! 🧠' : r ? `${r.best} of ${r.of} matched` : '' };
    },
    render(st, ctx) {
      const g = st.game;
      if (!g) return;
      if (!ui || !ctx.body.contains(ui.root)) ui = build(ctx);
      const typing = g.stage === 'typing' && st.phase === 'playing';
      const me = ctx.me();
      const inRound = !!(me && me.inGame);
      ui.hint.textContent = g.stage !== 'typing' ? 'You were linking:'
        : g.round === 1 ? 'Type one word that connects both. Try to think like everyone else!'
          : 'These are everyone’s words. Find one word that links them all.';
      renderChips(ctx, g);
      renderReveal(ctx, st, g);
      renderFaces(ctx, st, g);
      renderHistory(ctx, g);

      ui.form.hidden = !typing || !!g.mine || !inRound;
      ui.locked.hidden = !typing || !g.mine;
      ui.lockedText.textContent = '';
      if (g.mine) ui.lockedText.append(ctx.el('span', 'muted small', 'Locked in: '), ctx.el('b', null, g.mine));
      const waiting = g.stage === 'typing' ? st.players.filter((p) => p.inGame && p.connected && !g.submitted.includes(p.id)).length : 0;
      ui.waitNote.textContent = typing
        ? (!inRound ? 'You’ll join in next round.' : g.mine ? `Waiting for ${waiting} more…` : `${g.submitted.length} locked in`)
        : '';
      const last = g.reveal && (g.reveal.solved || g.round >= g.rounds);
      ui.next.hidden = !(g.stage === 'reveal' && st.phase === 'playing' && ctx.isHost());
      ui.next.textContent = last ? 'See the results' : 'Next round';
      if (g.stage === 'reveal' && st.phase === 'playing' && !ctx.isHost()) ui.waitNote.textContent = last ? 'Results coming up…' : 'Next round in a moment…';
    },
    onState(prev, st, ctx) {
      const g = st.game;
      const pg = prev && prev.game;
      if (!g || st.phase === 'lobby') return;
      if (g.stage === 'typing' && (!pg || pg.round !== g.round || pg.stage !== 'typing')) {
        if (ui) { ui.input.value = ''; }
        if (pg) { ctx.sfx('turn'); ctx.buzz(30); }
      }
      if (g.stage === 'typing' && pg && pg.stage === 'typing' && g.submitted.length > pg.submitted.length) ctx.sfx('ding');
      if (g.stage === 'reveal' && pg && pg.stage === 'typing' && g.reveal) {
        const gain = g.reveal.gains[st.you] || 0;
        if (g.reveal.solved) { ctx.sfx('win'); ctx.buzz([60, 40, 60, 40, 160]); } else if (gain) { ctx.sfx('good'); ctx.buzz([40, 30, 40]); } else ctx.sfx('reveal');
      }
    },
    gameOver(st, ctx) {
      const g = st.game;
      if (!g) return null;
      const box = ctx.el('div', 'chain');
      for (const h of g.history) {
        const row = ctx.el('div', 'h');
        row.append(ctx.el('b', null, `R${h.round} `), document.createTextNode(h.words.join(' · ') || '—'));
        box.append(row);
      }
      return { title: g.solved ? `🧠 One brain in ${g.round} ${g.round === 1 ? 'round' : 'rounds'}!` : '🤯 So close! Not one brain yet', node: box };
    },
    reset() { ui = null; },
  };

  window.Party(game);
})();
