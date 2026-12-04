// Word Smugglers: chat about the topic, sneak your secret word in, and catch everyone else's.
(() => {
  'use strict';
  let ui = null;
  let msgs = [];
  let peekTimer = null;
  let picked = null;

  const tokens = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const isWord = (t, w) => t === w || t === w + 's' || t === w + 'es';

  function build(ctx) {
    const { el } = ctx;
    const root = el('div', 'pg');
    const secret = el('button', 'ws-secret');
    secret.type = 'button';
    const sLeft = el('div');
    const sLbl = el('div', 'lbl', '🤫 Your secret word · tap to peek');
    const sWord = el('div', 'sw');
    sLeft.append(sLbl, sWord);
    const sStat = el('div', 'st');
    secret.append(sLeft, sStat);

    const scroll = el('div', 'pg-scroll');
    const chat = el('div', 'chat');
    const results = el('div', 'results');
    scroll.append(chat, results);

    const foot = el('div', 'pg-foot');
    const form = el('form', 'row-form');
    const input = el('input', 'field');
    input.maxLength = 140;
    input.placeholder = 'Chat about the topic…';
    input.autocomplete = 'off';
    input.setAttribute('enterkeyhint', 'send');
    const sendBtn = el('button', 'btn primary', 'Send');
    sendBtn.type = 'submit';
    form.append(input, sendBtn);
    const actions = el('div', 'ws-actions');
    const accuseBtn = el('button', 'btn accuse', '🕵️ Accuse');
    accuseBtn.type = 'button';
    actions.append(accuseBtn);
    const waitNote = el('p', 'wait-note');
    const next = el('button', 'btn primary big', 'Next round');
    next.type = 'button';
    foot.append(form, actions, next, waitNote, ctx.reactionBar());

    // Accuse sheet
    const modal = el('div', 'modal');
    modal.hidden = true;
    const sheet = el('div', 'sheet accuse-sheet');
    const h = el('h2', null, '🕵️ Who is smuggling what?');
    const intro = el('p', null, 'Pick a player and guess their secret word. Right: +2. Wrong: −1.');
    const grid = el('div', 'pick-grid');
    const guess = el('input', 'field');
    guess.maxLength = 24;
    guess.placeholder = 'Their secret word';
    guess.autocomplete = 'off';
    guess.spellcheck = false;
    guess.setAttribute('autocapitalize', 'none');
    guess.setAttribute('enterkeyhint', 'go');
    const go = el('button', 'btn primary big', 'Accuse');
    go.type = 'button';
    const cancel = el('button', 'btn ghost big', 'Cancel');
    cancel.type = 'button';
    const btns = el('div', 'go-actions');
    btns.append(go, cancel);
    sheet.append(h, intro, grid, guess, btns);
    modal.append(sheet);

    root.append(secret, scroll, foot, modal);
    ctx.body.textContent = '';
    ctx.body.append(root);

    secret.addEventListener('click', () => {
      ui.peek = !ui.peek;
      clearTimeout(peekTimer);
      if (ui.peek) peekTimer = setTimeout(() => { ui.peek = false; renderSecret(ctx, ctx.state); }, 4000);
      renderSecret(ctx, ctx.state);
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      ctx.send({ type: 'say', text });
      input.value = '';
      ctx.sfx('send');
    });
    accuseBtn.addEventListener('click', () => {
      picked = null;
      guess.value = '';
      renderPicker(ctx, ctx.state);
      modal.hidden = false;
    });
    cancel.addEventListener('click', () => { modal.hidden = true; });
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.hidden = true; });
    const doAccuse = () => {
      if (!picked) { ctx.toast('Pick a player first'); return; }
      const word = guess.value.trim();
      if (!word) { guess.focus(); ctx.toast('Guess their word'); return; }
      ctx.send({ type: 'accuse', target: picked, guess: word });
      modal.hidden = true;
      guess.blur();
    };
    go.addEventListener('click', doAccuse);
    guess.addEventListener('keydown', (e) => { if (e.key === 'Enter') doAccuse(); });
    next.addEventListener('click', () => ctx.send({ type: 'next' }));

    const out = { root, secret, sWord, sStat, scroll, chat, results, form, input, actions, accuseBtn, waitNote, next, modal, grid, guess, peek: false, shown: 0, resultsKey: '' };
    return out;
  }

  function nameOf(ctx, id) { const p = ctx.player(id); return p ? p.name : 'Someone'; }
  function avOf(ctx, id) { const p = ctx.player(id); return p ? ctx.AVATARS[p.avatar] : '👤'; }

  // Message text with the reader's own secret word highlighted (only they can see that).
  function textWithMark(ctx, text, word) {
    const frag = document.createDocumentFragment();
    if (!word) { frag.append(text); return frag; }
    const w = word.toLowerCase();
    const parts = String(text).split(/([A-Za-zÀ-ÿ0-9]+)/);
    for (const part of parts) {
      if (part && isWord(tokens(part), w)) frag.append(ctx.el('mark', null, part));
      else if (part) frag.append(part);
    }
    return frag;
  }

  function msgNode(ctx, m, st) {
    const { el } = ctx;
    if (m.sys) {
      const by = nameOf(ctx, m.by);
      const target = nameOf(ctx, m.target);
      const text = m.kind === 'caught'
        ? `🚨 ${by} caught ${target}! The secret word was “${m.word}”. (+2)`
        : `❌ ${by} accused ${target} of “${m.guess}”. Wrong! (−1)`;
      return el('div', 'sys ' + m.kind, text);
    }
    const mine = m.from === st.you;
    const row = el('div', 'msg' + (mine ? ' mine' : ''));
    const bub = el('div', 'bub');
    if (!mine) bub.append(el('div', 'by', nameOf(ctx, m.from)));
    const body = el('div');
    body.append(textWithMark(ctx, m.text, mine && st.game ? st.game.secret : null));
    bub.append(body);
    row.append(el('div', 'av', avOf(ctx, m.from)), bub);
    return row;
  }

  function nearBottom() { return ui.scroll.scrollHeight - ui.scroll.scrollTop - ui.scroll.clientHeight < 80; }
  function toBottom() { ui.scroll.scrollTop = ui.scroll.scrollHeight; }

  function renderChat(ctx, st, full) {
    if (!ui) return;
    const stick = nearBottom();
    if (full) { ui.chat.textContent = ''; ui.shown = 0; }
    if (!msgs.length && !ui.chat.querySelector('.empty')) {
      ui.chat.append(ctx.el('div', 'empty', 'Chat about the topic like normal people… while slipping in your secret word. Watch for words that don’t belong!'));
    }
    if (msgs.length) { const e = ui.chat.querySelector('.empty'); if (e) e.remove(); }
    for (; ui.shown < msgs.length; ui.shown++) ui.chat.append(msgNode(ctx, msgs[ui.shown], st));
    if (stick || full) toBottom();
  }

  function renderSecret(ctx, st) {
    const g = st && st.game;
    if (!ui || !g) return;
    const reveal = g.stage === 'reveal' || st.phase === 'over';
    ui.secret.classList.toggle('ok', !!g.smuggled && !g.caughtBy);
    ui.secret.classList.toggle('bust', !!g.caughtBy);
    if (!g.secret) {
      ui.sWord.textContent = 'next round';
      ui.sWord.classList.add('hidden-word');
      ui.sStat.textContent = 'You joined mid-round';
      return;
    }
    const show = ui.peek || reveal || !!g.caughtBy;
    ui.sWord.textContent = show ? g.secret : '••••••';
    ui.sWord.classList.toggle('hidden-word', !show);
    ui.sStat.textContent = g.caughtBy ? `🚨 Caught by ${nameOf(ctx, g.caughtBy)}` : g.smuggled ? '✅ Smuggled! Stay cool' : 'Not used yet';
  }

  function renderPicker(ctx, st) {
    const g = st.game;
    ui.grid.textContent = '';
    const options = g.suspects.filter((id) => id !== st.you && ctx.player(id));
    for (const id of options) {
      const caught = g.caught.includes(id);
      const b = ctx.el('button', 'pick' + (picked === id ? ' on' : ''));
      b.type = 'button';
      b.disabled = caught;
      b.append(ctx.el('div', 'av', avOf(ctx, id)), ctx.el('div', 'nm', caught ? '🚨 caught' : nameOf(ctx, id)));
      b.addEventListener('click', () => {
        picked = id;
        renderPicker(ctx, ctx.state);
        ui.guess.focus();
      });
      ui.grid.append(b);
    }
  }

  function renderResults(ctx, st, g) {
    const key = g.reveal ? g.round + ':' + g.reveal.length : '';
    if (ui.resultsKey === key) return;
    ui.resultsKey = key;
    ui.results.textContent = '';
    if (!g.reveal) return;
    const { el } = ctx;
    ui.results.append(el('h3', 'section-title', 'Round results'));
    g.reveal.forEach((r, i) => {
      const cls = r.caughtBy ? 'bust' : r.points ? 'win' : 'none';
      const card = el('div', 'res ' + cls);
      card.style.animationDelay = (i * 120) + 'ms';
      const top = el('div', 'res-top');
      top.append(el('span', 'av', avOf(ctx, r.id)), el('span', 'nm', nameOf(ctx, r.id) + (r.id === st.you ? ' (you)' : '')), el('span', 'wd', r.word));
      card.append(top);
      if (r.line) card.append(el('div', 'line', `“${r.line}”`));
      const verdict = r.caughtBy ? `🚨 Caught by ${nameOf(ctx, r.caughtBy)}`
        : r.points ? `✅ Smuggled it past everyone (+${r.points})`
          : '😶 Never slipped it in';
      card.append(el('div', 'verdict', verdict));
      ui.results.append(card);
    });
  }

  const game = {
    key: 'ws',
    page: '/smugglers',
    wsPath: '/smuggle-ws',
    title: 'Word Smugglers',
    logo: ['Word', 'Smugglers'],
    tagline: 'A group chat where everyone is hiding something. Sneak your word in. Catch theirs.',
    minPlayers: 3,
    how: [
      ['💬 Everyone chats about a topic', 'on their phone, like a normal group chat.'],
      ['🤫 You each get a secret odd word', '(like “penguin” or “karaoke”). Slip it into a message naturally.'],
      ['🕵️ Spot a word that doesn’t belong?', 'Accuse that player and guess their word.'],
      ['🎭 Everyone is smuggling', 'so the chat gets gloriously weird. Bluff, distract, and play it cool.'],
    ],
    scoring: [
      'Smuggle your word and nobody catches you: +3',
      'Catch someone (right player and right word): +2',
      'Wrong accusation: −1 (2 accusations per round)',
    ],
    settings: [
      { key: 'rounds', label: 'Rounds', values: [2, 3, 4, 5] },
      { key: 'time', label: 'Round length', values: [90, 120, 150, 180, 240], fmt: (v) => (v % 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : `${v / 60} min`) },
    ],
    headline(st) {
      const g = st.game;
      if (!g) return {};
      return { label: `Round ${g.round} of ${g.rounds} · ${g.stage === 'reveal' ? 'Results' : 'Topic'}`, title: g.topic };
    },
    render(st, ctx) {
      const g = st.game;
      if (!g) return;
      const fresh = !ui || !ctx.body.contains(ui.root);
      if (fresh) ui = build(ctx);
      const chatting = g.stage === 'chat' && st.phase === 'playing';
      const me = ctx.me();
      const inRound = !!(me && me.inGame && g.secret);
      renderSecret(ctx, st);
      renderChat(ctx, st, fresh);
      renderResults(ctx, st, g);
      ui.chat.hidden = !chatting && !!g.reveal;
      ui.form.hidden = !chatting || !(me && me.inGame);
      ui.actions.hidden = !chatting || !inRound;
      ui.accuseBtn.textContent = `🕵️ Accuse · ${g.accLeft} left`;
      ui.accuseBtn.disabled = g.accLeft <= 0;
      if (!chatting) ui.modal.hidden = true;
      else if (!ui.modal.hidden) renderPicker(ctx, st);
      const last = g.round >= g.rounds;
      ui.next.hidden = !(g.stage === 'reveal' && st.phase === 'playing' && ctx.isHost());
      ui.next.textContent = last ? 'See final scores' : 'Next round';
      ui.waitNote.textContent = g.stage === 'reveal' && st.phase === 'playing' && !ctx.isHost()
        ? (last ? 'Final scores coming up…' : 'Next round in a moment…')
        : chatting && !inRound ? 'You joined mid-round. Chat away, you get a secret word next round.' : '';
      if (g.stage === 'reveal' && fresh) ui.scroll.scrollTop = 0;
    },
    onMessage(m, ctx) {
      if (m.type === 'history') {
        msgs = Array.isArray(m.msgs) ? m.msgs.slice() : [];
        if (ui && ctx.state && ctx.state.game) renderChat(ctx, ctx.state, true);
      } else if (m.type === 'chat') {
        msgs.push(m.m);
        if (msgs.length > 400) { msgs.shift(); if (ui) ui.shown = Math.max(0, ui.shown - 1); }
        if (ui && ctx.state && ctx.state.game) renderChat(ctx, ctx.state, false);
        if (m.m.sys) {
          const st = ctx.state;
          if (m.m.kind === 'caught' && m.m.target === st.you) { ctx.sfx('bad'); ctx.buzz([120, 60, 120]); } else if (m.m.by === st.you) { ctx.sfx(m.m.kind === 'caught' ? 'good' : 'bad'); ctx.buzz(m.m.kind === 'caught' ? [40, 30, 40] : 80); } else ctx.sfx('ding');
        } else if (m.m.from !== ctx.you) ctx.sfx('pop');
      }
    },
    onState(prev, st, ctx) {
      const g = st.game;
      const pg = prev && prev.game;
      if (!g || st.phase === 'lobby') return;
      if (g.stage === 'chat' && pg && (pg.round !== g.round || pg.stage !== 'chat')) {
        if (ui) { ui.peek = true; clearTimeout(peekTimer); peekTimer = setTimeout(() => { if (ui) { ui.peek = false; renderSecret(ctx, ctx.state); } }, 4000); }
        ctx.sfx('turn');
        ctx.buzz(30);
      }
      if (g.smuggled && pg && !pg.smuggled && !g.caughtBy) { ctx.sfx('good'); ctx.buzz([30, 30, 30]); ctx.toast('✅ Word smuggled! Now act natural.'); }
      if (g.stage === 'reveal' && pg && pg.stage === 'chat') {
        ctx.sfx('reveal');
        if (ui) ui.scroll.scrollTop = 0;
      }
    },
    reset() { ui = null; msgs = []; },
  };

  window.Party(game);
})();
