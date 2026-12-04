// Fair dice checker for Pocket Ludo: re-computes every roll on the phone itself.
// Plain SHA-256 / HMAC-SHA256 so it also works on http:// (Wi-Fi) addresses, where browsers hide crypto.subtle.
(function (root) {
  'use strict';

  const sha256 = (() => {
    const K = [];
    const H0 = [];
    const isPrime = (x) => { for (let f = 2; f * f <= x; f++) if (x % f === 0) return false; return true; };
    const frac = (x) => ((x - Math.floor(x)) * 4294967296) >>> 0;
    for (let n = 2; K.length < 64; n++) {
      if (!isPrime(n)) continue;
      if (H0.length < 8) H0.push(frac(Math.pow(n, 1 / 2)));
      K.push(frac(Math.pow(n, 1 / 3)));
    }
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    const w = new Uint32Array(64);

    return (bytes) => {
      const len = bytes.length;
      const total = ((len + 9 + 63) >> 6) << 6;
      const m = new Uint8Array(total);
      m.set(bytes);
      m[len] = 0x80;
      const dv = new DataView(m.buffer);
      dv.setUint32(total - 8, Math.floor(len / 0x20000000));
      dv.setUint32(total - 4, (len * 8) >>> 0);
      const h = H0.slice();
      for (let o = 0; o < total; o += 64) {
        for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
        for (let i = 16; i < 64; i++) {
          const a = w[i - 15];
          const b = w[i - 2];
          const s0 = rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3);
          const s1 = rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        let [A, B, C, D, E, F, G, H] = h;
        for (let i = 0; i < 64; i++) {
          const t1 = (H + (rotr(E, 6) ^ rotr(E, 11) ^ rotr(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) >>> 0;
          const t2 = ((rotr(A, 2) ^ rotr(A, 13) ^ rotr(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) >>> 0;
          H = G; G = F; F = E; E = (D + t1) >>> 0; D = C; C = B; B = A; A = (t1 + t2) >>> 0;
        }
        const add = [A, B, C, D, E, F, G, H];
        for (let i = 0; i < 8; i++) h[i] = (h[i] + add[i]) >>> 0;
      }
      const out = new Uint8Array(32);
      const odv = new DataView(out.buffer);
      h.forEach((x, i) => odv.setUint32(i * 4, x));
      return out;
    };
  })();

  const utf8 = (s) => new TextEncoder().encode(s);
  const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

  function hmac(key, msg) {
    let k = key.length > 64 ? sha256(key) : key;
    const kp = new Uint8Array(64);
    kp.set(k);
    const inner = new Uint8Array(64 + msg.length);
    const outer = new Uint8Array(96);
    for (let i = 0; i < 64; i++) { inner[i] = kp[i] ^ 0x36; outer[i] = kp[i] ^ 0x5c; }
    inner.set(msg, 64);
    outer.set(sha256(inner), 64);
    return sha256(outer);
  }

  // Must match rollFrom() in ludo-server.js exactly.
  function rollFrom(seed, key, i) {
    const k = utf8(seed);
    for (let salt = ''; ; salt += '+') {
      const h = hmac(k, utf8(`${key}${salt}:${i}`));
      for (const b of h) if (b < 252) return (b % 6) + 1;
    }
  }

  const sha256Hex = (s) => hex(sha256(utf8(s)));

  function randomSeed() {
    const b = new Uint8Array(8);
    (root.crypto || globalThis.crypto).getRandomValues(b);
    return hex(b);
  }

  // Checks a finished game: the revealed secret matches the lock shown before the game,
  // and every roll (including the ones this phone watched happen) follows from it.
  function verify(reveal, expect) {
    const out = { lockMatches: false, lockSameAsBefore: null, mySeedUsed: null, total: 0, mismatches: 0, watched: 0, watchedMismatches: 0 };
    if (!reveal) return out;
    out.lockMatches = sha256Hex(reveal.seed) === reveal.commit;
    if (expect && expect.commit) out.lockSameAsBefore = expect.commit === reveal.commit;
    if (expect && expect.mySeed) out.mySeedUsed = reveal.seeds.some((s) => s.seed === expect.mySeed) && reveal.key === reveal.seeds.map((s) => s.seed).join('|');
    out.total = reveal.rolls.length;
    for (let i = 0; i < reveal.rolls.length; i++) {
      if (rollFrom(reveal.seed, reveal.key, i) !== reveal.rolls[i]) out.mismatches++;
    }
    if (expect && expect.watched) {
      for (const [n, v] of Object.entries(expect.watched)) {
        out.watched++;
        if (rollFrom(reveal.seed, reveal.key, Number(n) - 1) !== v) out.watchedMismatches++;
      }
    }
    out.ok = out.lockMatches && out.lockSameAsBefore !== false && out.mySeedUsed !== false && !out.mismatches && !out.watchedMismatches;
    return out;
  }

  const api = { sha256Hex, rollFrom, verify, randomSeed };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FairDice = api;
})(typeof window !== 'undefined' ? window : globalThis);
