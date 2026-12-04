// Home page: the "Got a room code?" box finds which game the room belongs to and opens it.
(() => {
  'use strict';
  const form = document.getElementById('code-form');
  if (!form) return;
  const input = document.getElementById('code-input');
  const msg = document.getElementById('code-msg');
  const btn = document.getElementById('code-btn');
  const say = (t) => { msg.textContent = t; msg.hidden = false; };
  input.addEventListener('input', () => {
    input.value = input.value.toUpperCase().replace(/[^A-Z]/g, '');
    msg.hidden = true;
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = input.value.trim();
    if (code.length !== 4) { say('Room codes have 4 letters.'); input.focus(); return; }
    btn.disabled = true;
    try {
      const r = await fetch('/api/find?code=' + encodeURIComponent(code), { cache: 'no-store' });
      if (!r.ok) { say("Couldn't find that room. Check the code with your friends."); return; }
      location.href = (await r.json()).url;
    } catch {
      say('No connection. Try again.');
    } finally {
      btn.disabled = false;
    }
  });
})();
