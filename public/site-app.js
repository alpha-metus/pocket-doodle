// Website behaviour: the room-code ticket, the Play bar on game pages, and the motion layer
// (reveals as you scroll, scroll-linked movement, the sealed secrets and the letter demos).
// Everything degrades to a plain, fully visible page: hidden "before" states only exist while
// <html> has the .intro class, which the head script sets only when motion is welcome.
(() => {
  'use strict';
  const html = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const moving = () => !reduce.matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // restart a CSS animation that is tied to a class
  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  // run fn once, the first time each element scrolls into view
  const once = (els, fn, opts = { threshold: 0.25 }) => {
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) { els.forEach(fn); return; }
    const io = new IntersectionObserver((list) => list.forEach((e) => {
      if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); }
    }), opts);
    els.forEach((el) => io.observe(el));
  };

  // ---------- the room-code ticket: find which game the room belongs to and open it ----------
  const form = $('#join');
  if (form) {
    const input = $('#code-input');
    const msg = $('#code-msg');
    const btn = $('#code-btn');
    const field = input.closest('.code-field');
    const cells = field ? $$('.code-cells span', field) : [];
    let shown = '';
    // The input is invisible; the four cells show what's in it, stamp each new letter, and mark where the next goes.
    const paint = () => {
      const v = input.value;
      const focused = document.activeElement === input;
      cells.forEach((c, i) => {
        c.textContent = v[i] || '';
        c.classList.toggle('filled', !!v[i]);
        c.classList.toggle('on', focused && i === Math.min(v.length, cells.length - 1));
        if (v[i] && v[i] !== shown[i]) restart(c, 'stamp');
      });
      shown = v;
    };
    const toEnd = () => { const n = input.value.length; try { input.setSelectionRange(n, n); } catch {} };
    const say = (t) => {
      msg.textContent = t; msg.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      if (field) { field.classList.add('bad'); restart(field, 'shake'); }
    };
    input.addEventListener('input', () => {
      input.value = input.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      msg.hidden = true;
      input.removeAttribute('aria-invalid');
      if (field) field.classList.remove('bad');
      toEnd();
      paint();
    });
    input.addEventListener('focus', () => { toEnd(); paint(); });
    input.addEventListener('blur', paint);
    input.addEventListener('click', toEnd);
    paint();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = input.value.trim();
      if (code.length !== 4) { say('Room codes have 4 letters.'); input.focus(); return; }
      btn.disabled = true;
      btn.textContent = 'Finding…';
      try {
        const r = await fetch('/api/find?code=' + encodeURIComponent(code), { cache: 'no-store' });
        if (!r.ok) { say('No room with that code. Check it with your friends.'); return; }
        const { url } = await r.json();
        if (moving()) { form.classList.add('torn'); await wait(320); }   // tear the stub, then go in
        location.href = url;
        return;
      } catch {
        say('No connection. Try again.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Join';
      }
    });

    // "Join a room" in the header: bring the ticket to you, ready to type
    const joinLink = $('.top-join');
    if (joinLink) joinLink.addEventListener('click', (e) => {
      e.preventDefault();
      input.focus({ preventScroll: true });
      form.scrollIntoView({ behavior: moving() ? 'smooth' : 'auto', block: 'center' });
      if (moving()) restart(form, 'nudge');
      history.replaceState(null, '', '#join');
    });
  }

  // ---------- game pages: a Play bar appears on phones once the cover's Play button scrolls away ----------
  const bar = $('#playbar');
  const coverPlay = $('#cover-play');
  if (bar && coverPlay && 'IntersectionObserver' in window) {
    const barBtn = bar.querySelector('a');
    new IntersectionObserver(([entry]) => {
      const show = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      bar.classList.toggle('show', show);
      barBtn.tabIndex = show ? 0 : -1;
    }).observe(coverPlay);
  }

  // ---------- scroll-linked work, batched into one animation frame ----------
  const tasks = [];
  let queued = false;
  const frame = () => { queued = false; tasks.forEach((t) => t()); };
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };

  // Home: the header takes the colour of the envelope you're reading (and so does the phone's browser bar).
  const top = $('.top');
  const games = $('.games');
  const envs = $$('.env');
  const envBox = $('.envs');
  // on phones the envelopes are a row you swipe through rather than a table
  const swiping = () => !!envBox && envBox.scrollWidth > envBox.clientWidth + 4;
  let current = 0;   // the envelope you're on in the swipe row
  const themeMeta = $('meta[name="theme-color"]');
  const baseTheme = themeMeta && themeMeta.content;
  const THEME = { 't-doodle': '#f7b32b', 't-brain': '#f06fa5', 't-smug': '#0e6e6a', 't-ludo': '#2448c9', 't-beat': '#6b45c9' };
  if (top && games && envs.length) {
    let tone = '';
    tasks.push(() => {
      // the envelope you're reading is the one whose top has passed the upper third of the screen
      const line = Math.max(top.getBoundingClientRect().bottom + 4, innerHeight * 0.38);
      const g = games.getBoundingClientRect();
      let next = '';
      if (g.top <= line && g.bottom >= line) {
        // in the swipe row it's the envelope you're on (its dot); a row of the table holds three,
        // so there the header keeps its own colour
        const r = envBox.getBoundingClientRect();
        if (swiping() && r.top <= line && r.bottom >= line) next = [...envs[current].classList].find((c) => c.startsWith('t-')) || '';
      }
      if (next === tone) return;
      if (tone) top.classList.remove(tone);
      tone = next;
      top.classList.toggle('tinted', !!tone);
      if (tone) top.classList.add(tone);
      if (themeMeta) themeMeta.content = tone ? THEME[tone] : baseTheme;
    });
  }

  // Game pages: the dashed path between the steps inks in as you read down it.
  const steps = $$('.steps li');
  if (steps.length) {
    tasks.push(() => {
      const mark = innerHeight * 0.62;
      steps.forEach((li) => {
        const r = li.getBoundingClientRect();
        li.classList.toggle('done', r.top < mark);
        li.classList.toggle('past', r.bottom < mark);
      });
    });
  }

  // Game pages: the letter follows the pointer a little, and slides back into its envelope as you scroll away.
  const letter = $('.opened-letter');
  const gHero = $('.g-hero');
  if (letter && gHero && moving()) {
    let px = 0, py = 0, sink = 0;
    const place = () => { letter.style.translate = `${px.toFixed(1)}px ${(sink + py).toFixed(1)}px`; };
    tasks.push(() => {
      // sinks at most 20% of the envelope's height: the letter's bottom edge stays inside the pocket
      const next = clamp(scrollY / gHero.offsetHeight, 0, 1) * letter.parentNode.offsetHeight * 0.2;
      if (Math.abs(next - sink) < 0.5) return;
      sink = next;
      place();
    });
    if (mouse.matches) {
      gHero.addEventListener('pointermove', (e) => {
        const r = gHero.getBoundingClientRect();
        px = ((e.clientX - r.left) / r.width - 0.5) * 16;
        py = ((e.clientY - r.top) / r.height - 0.5) * 10;
        requestAnimationFrame(place);
      });
      gHero.addEventListener('pointerleave', () => { px = py = 0; requestAnimationFrame(place); });
    }
  }

  if (tasks.length) {
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll, { passive: true });
    frame();
  }

  // ---------- the swipe row's dots: which envelope you're on, and a tap to jump to one ----------
  const dots = $$('.env-pager button');
  if (envBox && dots.length === envs.length) {
    const sync = () => {
      const left = envBox.getBoundingClientRect().left + parseFloat(getComputedStyle(envBox).scrollPaddingLeft || 0);
      let best = 0, d = Infinity;
      envs.forEach((el, i) => { const x = Math.abs(el.getBoundingClientRect().left - left); if (x < d) { d = x; best = i; } });
      // at the end of the row the last envelopes can't line up on the left: the last one is yours
      if (envBox.scrollLeft >= envBox.scrollWidth - envBox.clientWidth - 2) best = envs.length - 1;
      if (best === current) return;
      current = best;
      dots.forEach((b, i) => b.setAttribute('aria-current', i === current ? 'true' : 'false'));
      if (envs[current].classList.contains('in')) playOnce(envs[current]);
      onScroll();   // the header follows the envelope in front
    };
    let queued = false;
    envBox.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; sync(); }); } }, { passive: true });
    dots.forEach((b, i) => b.addEventListener('click', () => {
      const pad = parseFloat(getComputedStyle(envBox).scrollPaddingLeft || 0);
      const x = envBox.scrollLeft + envs[i].getBoundingClientRect().left - envBox.getBoundingClientRect().left - pad;
      envBox.scrollTo({ left: x, behavior: moving() ? 'smooth' : 'auto' });
    }));
  }

  // ---------- reveals: each kind of thing has its own entrance ----------
  once($$('.redact'), (el) => el.classList.add('in'), { threshold: 0.9 });
  // the table: each envelope is dealt as you reach it and plays its moment.
  // the swipe row: all five are dealt together, and each plays its moment when you swipe to it.
  const played = new Set();
  const playOnce = (el) => { if (!played.has(el) && html.classList.contains('intro')) { played.add(el); el.classList.add('play'); } };
  once(envs, (el) => {
    if (!swiping()) { el.classList.add('in'); playOnce(el); return; }
    envs.forEach((e) => e.classList.add('in'));
    playOnce(envs[current]);
  }, { threshold: 0.2 });
  once($$('.rit li'), (el) => el.classList.add('go'), { threshold: 0.45 });
  once($$('.marks'), (el) => el.classList.add('in'), { threshold: 0.4 });

  // Seeing it again: hover an envelope (mouse) or tap a game-night step to replay its moment.
  if (mouse.matches) {
    envs.forEach((el) => el.addEventListener('mouseenter', () => { if (el.classList.contains('in')) restart(el, 'play'); }));
    $$('.rit li').forEach((li) => li.addEventListener('mouseenter', () => { if (li.classList.contains('go')) restart(li, 'go'); }));
    // the envelope window's glassine film catches the light where the cursor is
    $$('.env-window').forEach((w) => w.addEventListener('pointermove', (e) => {
      const r = w.getBoundingClientRect();
      w.style.setProperty('--gx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
      w.style.setProperty('--gy', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
    }));
  }
  $$('.rit li').forEach((li) => li.addEventListener('click', () => restart(li, 'go')));

  // "Sealed inside": the secret is covered until you open it (tap again to seal it back up).
  $$('.env-secret').forEach((b) => {
    b.classList.add('sealed');
    b.addEventListener('click', () => b.classList.toggle('sealed'));
  });

  // ---------- the opened letter on each game page is a tiny, playable moment of that game ----------
  if (letter) {
    const scene = $('.scene', letter);
    const announce = $('#demo-say');
    const later = (ms, fn) => (moving() ? setTimeout(fn, ms) : fn());
    const DEMOS = {
      doodle() {
        const word = $('.pd-word', scene), bubble = $('.pd-guess', scene);
        const guesses = [['Sam', 'dog?'], ['Jo', 'cow?'], ['Ria', 'cat!']];
        let i = 0;
        return () => {
          if (i === guesses.length) {   // start a fresh drawing
            i = 0;
            word.textContent = '_ _ _'; word.classList.remove('right');
            bubble.classList.remove('right'); bubble.innerHTML = '<b>Ria</b> fox?';
            letter.style.setProperty('--d', '0s'); restart(letter, 'play');
            return 'A new drawing starts.';
          }
          const [who, what] = guesses[i++];
          bubble.innerHTML = `<b>${who}</b> ${what}`;
          restart(bubble, 'bump');
          if (what.endsWith('!')) {
            bubble.classList.add('right'); word.textContent = 'C A T'; word.classList.add('right'); restart(word, 'bump');
            return `${who} guessed it: cat.`;
          }
          return `${who} guessed ${what.slice(0, -1)}. Not it.`;
        };
      },
      'same-brain'() {
        const rounds = [['wolf', 'head', ['pack', 'pack', 'moon', 'pack']], ['fire', 'truck', ['engine', 'engine', 'red', 'engine']], ['honey', 'comb', ['bee', 'bee', 'bear', 'bee']]];
        let r = 0, open = false;
        const prompt = $('.pb-prompt', scene), list = $('.pb-ans', scene), note = $('.pb-note', scene);
        return () => {
          const [a, b, ans] = rounds[r];
          if (!open) {   // the odd one out changes their mind: everyone matches
            open = true;
            const odd = $$('li', list).find((li) => !li.classList.contains('m'));
            restart(odd, 'turn');
            later(220, () => { odd.textContent = ans[0]; odd.classList.add('m'); });
            note.textContent = '4 of 4 · same brain! +5'; note.classList.add('right'); restart(note, 'bump');
            return `Everyone wrote ${ans[0]}. Same brain, plus 5.`;
          }
          open = false;
          r = (r + 1) % rounds.length;
          const [na, nb, nans] = rounds[r];
          prompt.innerHTML = `${na} <i>+</i> ${nb}`;
          list.innerHTML = nans.map((w, k) => `<li${k === 2 ? '' : ' class="m"'}>${w}</li>`).join('');
          note.textContent = '3 of 4 matched'; note.classList.remove('right');
          letter.style.setProperty('--d', '0s'); restart(letter, 'play');
          return `New clue: ${na} plus ${nb}.`;
        };
      },
      smugglers() {
        const rounds = [
          ['Plan a trip to Goa', 'who’s booking the train?', ['me. also packing my ', 'penguin', ' slippers'], 'wait. penguin??'],
          ['Birthday plans', 'cake or ice cream?', ['both. and a ', 'tuba', ' for the music'], 'a TUBA??'],
          ['Monday at work', 'anyone in the office today?', ['yes, finishing the ', 'volcano', ' report'], 'the what report'],
        ];
        let r = 0, caught = false;
        return () => {
          if (!caught) {
            caught = true;
            const stamp = document.createElement('span');
            stamp.className = 'ps-stamp'; stamp.textContent = 'Caught +3';
            scene.appendChild(stamp);
            return `Caught! The smuggled word was ${rounds[r][2][1]}. Plus 3.`;
          }
          caught = false;
          r = (r + 1) % rounds.length;
          const [topic, a, [b1, w, b2], c] = rounds[r];
          scene.innerHTML = `<p class="ps-topic">${topic}</p><p class="ps-b ps-l">${a}</p><p class="ps-b ps-r">${b1}<mark>${w}</mark>${b2}</p><p class="ps-b ps-l">${c}</p>`;
          letter.style.setProperty('--d', '0s'); restart(letter, 'play');
          return `New chat: ${topic}.`;
        };
      },
      ludo() {
        const die = $('.pl-die', scene);
        const dd = $$('.pl-proof dd', scene), dt = $$('.pl-proof dt', scene);
        const FACES = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
        die.classList.add('g9');
        die.innerHTML = '<i></i>'.repeat(9);
        const face = (n) => $$('i', die).forEach((p, k) => p.classList.toggle('off', !FACES[n].includes(k)));
        face(6);
        let roll = 14;
        const hex = () => Math.random().toString(16).slice(2, 6);
        return () => {
          const n = 1 + Math.floor(Math.random() * 6);
          roll += 1;
          restart(die, 'rolling');
          later(260, () => face(n));
          dt[0].textContent = `Roll ${roll}`; dd[0].textContent = n;
          dd[1].textContent = `${hex()}…${hex()}`;
          restart(dd[2].parentNode, 'bump');
          return `Rolled a ${n}. The sealed roll matches.`;
        };
      },
      'off-beat'() {
        // tap: point at the phone that drifted. Tap again: a new round, someone else is off.
        const phones = $$('.pt-ph', scene), q = $('.pt-q', scene);
        const name = (p) => $('b', p).textContent;
        let odd = phones.findIndex((p) => p.classList.contains('off')), caught = false;
        return () => {
          if (!caught) {
            caught = true;
            phones[odd].classList.add('caught');
            q.textContent = `${name(phones[odd])} was off! +2`;
            restart(q, 'bump');
            return `${name(phones[odd])} was off-beat. Plus 2.`;
          }
          caught = false;
          odd = (odd + 1 + Math.floor(Math.random() * (phones.length - 1))) % phones.length;
          phones.forEach((p, k) => { p.classList.remove('caught'); p.classList.toggle('off', k === odd); });
          q.textContent = 'Who’s off?';
          scene.classList.add('reset'); void scene.offsetWidth; scene.classList.remove('reset');   // every beat starts again together
          letter.style.setProperty('--d', '0s'); restart(letter, 'play');
          return 'New round. Watch the four phones: one of them is off the beat.';
        };
      },
    };
    const make = DEMOS[letter.dataset.demo];
    if (make) {
      const act = make();
      const run = () => { const said = act(); if (announce) announce.textContent = said; };
      letter.addEventListener('click', run);
      letter.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } });
    }
    // on arrival the letter slides out, then its moment plays once
    // (checked on the first frame: a page that arrives through a view transition has dropped .intro by then)
    requestAnimationFrame(() => { if (html.classList.contains('intro')) letter.classList.add('play'); });
  }

  // Coming back with the Back button can restore a half-finished state from the page cache.
  window.addEventListener('pageshow', () => {
    const b = $('#code-btn');
    if (b) { b.disabled = false; b.textContent = 'Join'; }
    if (form) form.classList.remove('torn');
  });
})();
