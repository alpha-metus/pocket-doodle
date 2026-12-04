'use strict';
// The website around the games: the home page with game tiles, one page per game (about, how to play,
// scoring, tips and a Play button) and a not-found page. Every page is built once at startup from GAMES.

const GAMES = [
  {
    id: 'same-brain',
    play: '/same-brain',
    name: 'Same Brain',
    emoji: '🧠',
    theme: 't-brain',
    badge: 'NEW',
    players: '2–12 players',
    time: '5–10 min',
    kind: 'Co-op word game',
    short: 'Everyone types a word at once. Link them up, round after round, until the whole group thinks the same word.',
    tagline: 'Can your whole group think of the same word? Keep linking until you do.',
    about: [
      'Same Brain is a cooperative word game about thinking alike. It starts with two random words. Everyone secretly types one word that connects them, and all the words are revealed at the same moment.',
      'Then it gets interesting. Next round, you have to link every word that was just revealed. Each round pulls the group a little closer, until everyone types the exact same word and the whole group wins.',
      'It works with 2 people on a sofa or 12 on a video call, and every game takes a different path. Expect plenty of “how did you get THAT from wolf?”',
    ],
    how: [
      ['Create a room', 'One person taps Play, then Create a room, and shares the code, link or QR code. Everyone joins on their own phone.'],
      ['Link two words', 'Two random words appear, like “wolf + head”. Everyone secretly types one word that connects them.'],
      ['Reveal', 'When everyone has locked in, or time runs out, all the words appear at once. Matching words are grouped together.'],
      ['Link everything', 'Next round, the prompt is every word that was just revealed. Find one word that links them all.'],
      ['Become one brain', 'When everyone types the same word, you win together. Otherwise the game ends after the last round.'],
    ],
    scoringTitle: 'Scoring',
    scoring: [
      '+1 for each other player who typed the same word as you',
      '+5 each when the whole group types the same word, and the game is won',
      'Case, accents and simple plurals don’t matter: “Plants” matches “plant”',
    ],
    notes: [
      'A word can only be used once per game, starting words included',
      'You can change your word until the last person locks in',
      'Players whose phone drops out aren’t waited for',
      'The host picks the number of rounds (5–15) and thinking time (20–90 seconds)',
    ],
    tips: [
      'Think about what most people would say, not the cleverest answer',
      'Look for the word the others will meet you in the middle on',
      'In big groups, aim for the biggest group of matching words first',
    ],
  },
  {
    id: 'smugglers',
    play: '/smugglers',
    name: 'Word Smugglers',
    emoji: '🤫',
    theme: 't-smug',
    badge: 'NEW',
    players: '3–10 players',
    time: '10–15 min',
    kind: 'Bluffing chat game',
    short: 'A group chat where everyone is hiding a weird word. Sneak yours in. Catch theirs.',
    tagline: 'A group chat where everyone is hiding something. Sneak your word in. Catch theirs.',
    about: [
      'Word Smugglers turns a normal group chat into a game of secret agents. Everyone chats about an ordinary topic, like planning a trip to Goa, but each player has also been handed a secret odd word, like “penguin” or “karaoke”.',
      'Your mission is to slip your word into the conversation so naturally that nobody notices. Everyone else is doing the same, so the chat quickly gets wonderfully strange, and any odd word could be a bluff.',
      'Spot a word that doesn’t belong? Accuse that player and name their word. Get it right and you score. Get it wrong and you lose a point.',
    ],
    how: [
      ['Create a room', 'One person taps Play, then Create a room, and shares the code, link or QR code. You need at least 3 players.'],
      ['Get your secret word', 'Each player gets a different odd word, shown only on their own phone. Tap the purple banner to peek at it.'],
      ['Chat about the topic', 'A topic appears at the top, like “What would you cook to impress someone?”. Chat about it like a normal group chat.'],
      ['Smuggle your word', 'Use your word in a message as naturally as you can. The banner turns green once it’s in.'],
      ['Catch the others', 'Tap Accuse, pick a player and guess their secret word. You get 2 accusations per round.'],
      ['The reveal', 'When time runs out, every word is revealed along with the message it was hidden in.'],
    ],
    scoringTitle: 'Scoring',
    scoring: [
      '+3 if you smuggle your word in and nobody catches you',
      '+2 for catching someone (right player and right word)',
      '−1 for a wrong accusation',
    ],
    notes: [
      'Your word counts as soon as it appears as a whole word. Plurals count too',
      'Secret words are never sent to other players’ phones, so nobody can peek',
      'A round ends early if everyone has been caught',
      'People who join mid-round can chat straight away and get a word next round',
      'The host picks the number of rounds (2–5) and round length (1:30–4 min)',
    ],
    tips: [
      'Steer the conversation toward your word before you use it',
      'Drop a few odd words on purpose to send people the wrong way',
      'Don’t accuse too early. A wrong guess costs a point',
    ],
  },
  {
    id: 'doodle',
    play: '/doodle',
    name: 'Pocket Doodle',
    emoji: '✏️',
    theme: 't-doodle',
    players: '2–12 players',
    time: '10–20 min',
    kind: 'Draw & guess',
    short: 'One person draws, everyone races to guess. A huge word list and no repeated words.',
    tagline: 'Draw, guess and laugh. Made for drawing with your finger.',
    about: [
      'Pocket Doodle is the classic draw-and-guess party game, made for phones. Each turn, one player draws a word while everyone else races to guess it in the chat.',
      'It has a huge word list that never repeats a word in the same room, hints that reveal letters as time runs down, and drawing tools that work properly with one finger, without the page zooming or scrolling.',
    ],
    how: [
      ['Create a room', 'One person taps Play, then Create a room, and shares the code, link or QR code. Everyone joins on their own phone.'],
      ['Pick a word', 'When it’s your turn to draw, pick one of a few words. One is picked for you after 15 seconds.'],
      ['Draw it', 'Draw with your finger: brush, eraser, fill, sizes, colours and undo. No letters or numbers!'],
      ['Guess', 'Everyone else types guesses in the chat. Close guesses get a “so close!” hint.'],
      ['Take turns', 'Everyone draws once per round. The highest score after the last round wins.'],
    ],
    scoringTitle: 'Scoring',
    scoring: [
      'Guessers: the faster you guess correctly, the more you score',
      'Drawer: points for every player who guesses correctly',
      'Letters are revealed as hints while time runs down',
    ],
    notes: [
      'Players who already guessed can only chat with each other, so they can’t spoil it',
      'The drawer can’t type the word',
      'The host sets rounds, draw time, word choices and hints, and can add custom words',
      'Works in portrait and landscape, and the drawing looks the same on every screen',
    ],
    tips: [
      'Draw the big shape first, details later',
      'Stuck on a hard word? Draw something related to it',
      'Use the fill bucket for quick colour',
    ],
  },
  {
    id: 'ludo',
    play: '/ludo',
    name: 'Pocket Ludo',
    emoji: '🎲',
    theme: 't-ludo',
    players: '2–4 players',
    time: '10–30 min',
    kind: 'Board game',
    short: 'Classic Ludo with dice anyone can check, quick 2-token games and computer players.',
    tagline: 'Classic Ludo with dice you can check. No ads, no coins, no app.',
    about: [
      'Pocket Ludo is the board game everyone knows, rebuilt around what people complain about most in Ludo apps: dice that feel rigged, ads, coins, sign-ups, and games that drag on forever.',
      'Every roll can be checked. Before the game, the dice results are locked in, each phone adds its own random seed, and when the game ends every phone re-checks every roll. Nobody can pick the numbers, not even the server.',
    ],
    how: [
      ['Create a room', 'One person taps Play, then Create a room, and shares the code. Short on friends? Add computer players.'],
      ['Roll', 'Tap the dice on your turn. Roll a 6 to bring a token out of your yard.'],
      ['Move', 'Tap a token to move it that many squares. If there’s only one possible move, it’s made for you.'],
      ['Knock out', 'Land on an opponent’s token to send it back to their yard. Start squares and star squares are safe.'],
      ['Get home', 'The first player to bring all their tokens home wins.'],
    ],
    scoringTitle: 'Rules the host can change',
    scoring: [
      'Tokens per player: 2, 3 or 4',
      'Turn timer: 10–60 seconds, or off',
      'Extra roll for a knock-out or getting home',
      'Three 6s in a row ends your turn',
      'Leave the yard on a 1 or a 6',
      'Keep playing for 2nd and 3rd place',
    ],
    notes: [
      'Tap 🔒 Fair dice during a game to see how often each number came up',
      'If someone drops out, their turns are played for them until they’re back',
      'Computer players use the same fair dice',
      'No ads, no coins, nothing to unlock',
    ],
    tips: [
      'Spread your tokens out rather than racing just one',
      'Wait on safe squares when an opponent is close behind',
      'Play with 2 tokens for a quick 10-minute game',
    ],
  },
];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SITE = 'Pocket Games';

function head(title, description) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#1d1b3a">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="${SITE}">
  <meta name="description" content="${esc(description)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <title>${esc(title)}</title>
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="icon" href="/icon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/site.css">
</head>
<body>`;
}

function header(activeId) {
  const links = GAMES.map((g) => `<a href="/games/${g.id}"${g.id === activeId ? ' aria-current="page"' : ''}><span aria-hidden="true">${g.emoji}</span> ${esc(g.name)}</a>`).join('');
  return `
<header class="site-head">
  <div class="wrap head-inner">
    <a class="brand" href="/" aria-label="${SITE} home"><span class="brand-ico" aria-hidden="true">🎮</span>Pocket<b>Games</b></a>
    <nav class="site-nav" aria-label="Games">${links}</nav>
  </div>
</header>`;
}

function footer() {
  const links = GAMES.map((g) => `<a href="/games/${g.id}">${esc(g.name)}</a>`).join('');
  return `
<footer class="site-foot">
  <div class="wrap foot-inner">
    <div>
      <a class="brand" href="/">Pocket<b>Games</b></a>
      <p>Free party games for phones. No app, no ads, no sign-up.</p>
    </div>
    <nav aria-label="All games">${links}</nav>
  </div>
</footer>`;
}

function tile(g, headingLevel = 'h3') {
  return `
  <a class="tile ${g.theme}" href="/games/${g.id}">
    ${g.badge ? `<span class="badge">${esc(g.badge)}</span>` : ''}
    <span class="tile-ico" aria-hidden="true">${g.emoji}</span>
    <${headingLevel}>${esc(g.name)}</${headingLevel}>
    <p>${esc(g.short)}</p>
    <div class="chips"><span>👥 ${esc(g.players)}</span><span>⏱ ${esc(g.time)}</span><span>${esc(g.kind)}</span></div>
    <span class="tile-go">See how it works <span aria-hidden="true">→</span></span>
  </a>`;
}

function renderHome() {
  return `${head(`${SITE}: free party games for your phones`, 'Free multiplayer party games that run in the browser. Everyone plays on their own phone: no app, no ads, no sign-up.')}
${header()}
<main>
  <section class="home-hero">
    <div class="wrap hero-grid">
      <div>
        <h1>Party games for<br><span class="grad">everyone’s phone</span></h1>
        <p class="lead">Pick a game, share a 4-letter code and play together, in the same room or on a call. No app, no ads, no sign-up.</p>
        <div class="cta">
          <a class="btn-play" href="#games">Choose a game</a>
        </div>
      </div>
      <form class="code-box" id="code-form">
        <h2>Got a room code?</h2>
        <p>Friends already playing? Type their code to jump straight in.</p>
        <div class="code-row">
          <input id="code-input" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="Room code">
          <button type="submit" id="code-btn">Join</button>
        </div>
        <p id="code-msg" class="code-msg" role="status" hidden></p>
      </form>
    </div>
  </section>

  <section class="wrap section" id="games">
    <h2 class="section-h">Games</h2>
    <p class="section-sub">Tap a game to read how it works, then press Play.</p>
    <div class="tiles">${GAMES.map((g) => tile(g)).join('')}
    </div>
  </section>

  <section class="wrap section">
    <h2 class="section-h">How it works</h2>
    <ol class="how3">
      <li><span class="num">1</span><h3>Pick a game</h3><p>Open a game and press Play. You’ll get a room with a 4-letter code.</p></li>
      <li><span class="num">2</span><h3>Invite friends</h3><p>Share the link or let them scan the QR code. Each person uses their own phone.</p></li>
      <li><span class="num">3</span><h3>Play</h3><p>The host starts the game. Lost signal? You rejoin automatically and keep your score.</p></li>
    </ol>
  </section>

  <section class="wrap section">
    <h2 class="section-h">Why Pocket Games</h2>
    <div class="features">
      <div><span aria-hidden="true">📱</span><h3>Made for phones</h3><p>Big buttons, works in portrait and landscape, and stays usable with the keyboard open.</p></div>
      <div><span aria-hidden="true">🚫</span><h3>No ads or sign-ups</h3><p>Nothing to install, no accounts, no coins. Open a link and play.</p></div>
      <div><span aria-hidden="true">🔌</span><h3>Survives drop-outs</h3><p>Phone locked or signal lost? You keep your seat and score for 2 minutes.</p></div>
      <div><span aria-hidden="true">🏠</span><h3>Add to Home Screen</h3><p>Install it like an app and it opens full-screen.</p></div>
    </div>
  </section>
</main>
${footer()}
<script src="/site-app.js"></script>
</body>
</html>`;
}

function list(items, cls) {
  return `<ul class="${cls}">${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
}

function renderGame(g) {
  const others = GAMES.filter((x) => x.id !== g.id);
  return `${head(`${g.name}: how to play · ${SITE}`, `${g.short} Free, in the browser, on everyone's phone.`)}
${header(g.id)}
<main>
  <section class="game-hero ${g.theme}">
    <div class="wrap">
      <a class="crumb" href="/#games">← All games</a>
      <div class="hero-row">
        <span class="hero-ico" aria-hidden="true">${g.emoji}</span>
        <div>
          ${g.badge ? `<span class="badge">${esc(g.badge)}</span>` : ''}
          <h1>${esc(g.name)}</h1>
          <p class="lead">${esc(g.tagline)}</p>
          <div class="chips"><span>👥 ${esc(g.players)}</span><span>⏱ ${esc(g.time)}</span><span>${esc(g.kind)}</span></div>
        </div>
      </div>
      <div class="cta">
        <a class="btn-play big" href="${g.play}">▶ Play ${esc(g.name)}</a>
        <a class="btn-sec" href="#how">How to play</a>
      </div>
      <p class="free">Free · No app · No sign-up · Everyone plays on their own phone</p>
    </div>
  </section>

  <div class="wrap game-cols">
    <article class="main-col">
      <section id="about" class="block">
        <h2>About the game</h2>
        ${g.about.map((p) => `<p>${esc(p)}</p>`).join('\n        ')}
      </section>
      <section id="how" class="block">
        <h2>How to play</h2>
        <ol class="steps">
          ${g.how.map(([t, d], i) => `<li><span class="num">${i + 1}</span><div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></li>`).join('\n          ')}
        </ol>
      </section>
      <section id="scoring" class="block">
        <h2>${esc(g.scoringTitle)}</h2>
        ${list(g.scoring, 'ticks')}
      </section>
    </article>
    <aside class="side-col">
      <div class="box glance">
        <h3>At a glance</h3>
        <dl>
          <div><dt>Players</dt><dd>${esc(g.players)}</dd></div>
          <div><dt>Game length</dt><dd>${esc(g.time)}</dd></div>
          <div><dt>Type</dt><dd>${esc(g.kind)}</dd></div>
          <div><dt>You need</dt><dd>A phone each</dd></div>
        </dl>
        <a class="btn-play" href="${g.play}">▶ Play now</a>
      </div>
      <div class="box">
        <h3>Good to know</h3>
        ${list(g.notes, 'dots')}
      </div>
      <div class="box">
        <h3>Tips</h3>
        ${list(g.tips, 'bulbs')}
      </div>
    </aside>
  </div>

  <section class="band ${g.theme}">
    <div class="wrap band-inner">
      <div>
        <h2>Ready to play?</h2>
        <p>One person creates a room. Everyone else joins with the code, link or QR code.</p>
      </div>
      <a class="btn-play big" href="${g.play}">▶ Play ${esc(g.name)}</a>
    </div>
  </section>

  <section class="wrap section">
    <h2 class="section-h">More games</h2>
    <div class="tiles">${others.map((x) => tile(x)).join('')}
    </div>
  </section>
</main>
${footer()}
</body>
</html>`;
}

function renderNotFound() {
  return `${head(`Page not found · ${SITE}`, 'Page not found')}
${header()}
<main class="wrap section notfound">
  <h1>🤔 Page not found</h1>
  <p>That page doesn’t exist. Pick a game instead:</p>
  <div class="tiles">${GAMES.map((g) => tile(g, 'h2')).join('')}</div>
</main>
${footer()}
</body>
</html>`;
}

// Built once: path → html.
function buildPages() {
  const pages = new Map();
  pages.set('/', renderHome());
  for (const g of GAMES) pages.set(`/games/${g.id}`, renderGame(g));
  return { pages, notFound: renderNotFound() };
}

module.exports = { GAMES, buildPages };
