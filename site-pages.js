'use strict';
// The website around the games. Every Pocket Game keeps a secret on someone's phone until a reveal,
// so the site is built from things that keep secrets: each game is a security envelope in its own
// colour (its window shows a moment from the game), the room code is a ticket, the logo a wax seal.
// Pages: home, one page per game (idea, how to play, scoring, tips, Play) and not-found, built once at startup.

const GAMES = [
  {
    id: 'doodle',
    play: '/doodle',
    name: 'Pocket Doodle',
    theme: 't-doodle',
    players: '2–12 players',
    time: '10–20 min',
    kind: 'Draw & guess',
    short: 'One person draws, everyone else races to guess. A huge word list that never repeats a word.',
    tagline: 'Draw, guess and laugh. Built for drawing with a finger, or an Apple Pencil.',
    about: [
      'The classic draw-and-guess game, made for phones. Each turn one player draws a word while everyone else races to guess it in the chat.',
      'The word list is huge and never repeats a word in the same room. Letters are revealed as time runs down, and the drawing tools work properly with one finger, without the page zooming or scrolling.',
    ],
    how: [
      ['Make a room', 'One person taps Play, then Create a room, and shares the code, link or QR code. Everyone joins on their own phone.'],
      ['Pick a word', 'When it’s your turn, choose one of a few words. One is picked for you after 15 seconds.'],
      ['Draw it', 'Brush, eraser, fill, sizes, colours and undo. No letters or numbers.'],
      ['Guess', 'Everyone else types guesses in the chat. A near miss gets a “so close!” hint.'],
      ['Take turns', 'Everyone draws once per round. The highest score after the last round wins.'],
    ],
    scoringTitle: 'Scoring',
    scoring: [
      ['Guessers', 'The faster you guess correctly, the more you score'],
      ['Drawer', 'Points for every player who guesses correctly'],
    ],
    notes: [
      'The word’s blanks and letter count are shown to guessers, and letters are revealed as time runs down',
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
    id: 'same-brain',
    play: '/same-brain',
    name: 'Same Brain',
    theme: 't-brain',
    isNew: true,
    players: '2–12 players',
    time: '5–10 min',
    kind: 'Co-op word game',
    short: 'Everyone types a word at once. Keep linking the words until the whole group types the same one.',
    tagline: 'Can your whole group think of the same word? Keep linking until you do.',
    about: [
      'A cooperative game about thinking alike. It starts with two random words. Everyone secretly types one word that connects them, and all the words are revealed at the same moment.',
      'Next round you have to link every word that was just revealed. Each round pulls the group a little closer, until everyone types the exact same word and you all win.',
      'It works with 2 people on a sofa or 12 on a video call, and every game takes a different path. Expect plenty of “how did you get that from wolf?”',
    ],
    how: [
      ['Make a room', 'One person taps Play, then Create a room, and shares the code, link or QR code. Everyone joins on their own phone.'],
      ['Link two words', 'Two random words appear, like “wolf + head”. Everyone secretly types one word that connects them.'],
      ['Reveal', 'When everyone has locked in, or time runs out, all the words appear at once. Matching words are grouped.'],
      ['Link everything', 'Next round, the prompt is every word that was just revealed. Find one word that links them all.'],
      ['Become one brain', 'When everyone types the same word, you win together. Otherwise the game ends after the last round.'],
    ],
    scoringTitle: 'Scoring',
    scoring: [
      ['+1', 'For each other player who typed the same word as you'],
      ['+5', 'Each, when the whole group types the same word and wins'],
    ],
    notes: [
      'Case, accents and simple plurals don’t matter: “Plants” matches “plant”',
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
    theme: 't-smug',
    isNew: true,
    players: '3–10 players',
    time: '10–15 min',
    kind: 'Bluffing chat game',
    short: 'A group chat where everyone is hiding an odd word. Sneak yours in. Catch theirs.',
    tagline: 'A group chat where everyone is hiding something. Sneak your word in. Catch theirs.',
    about: [
      'A normal group chat with a secret underneath. Everyone chats about an ordinary topic, like planning a trip to Goa, but each player has also been handed a secret odd word, like “penguin” or “karaoke”.',
      'Your mission is to slip your word into the conversation so naturally that nobody notices. Everyone else is doing the same, so the chat quickly gets strange, and any odd word could be a bluff.',
      'Spot a word that doesn’t belong? Accuse that player and name their word. Get it right and you score. Get it wrong and you lose a point.',
    ],
    how: [
      ['Make a room', 'One person taps Play, then Create a room, and shares the code, link or QR code. You need at least 3 players.'],
      ['Get your secret word', 'Each player gets a different odd word, shown only on their own phone. Tap the purple banner to peek at it.'],
      ['Chat about the topic', 'A topic appears at the top, like “What would you cook to impress someone?”. Chat as you normally would.'],
      ['Smuggle your word', 'Use your word in a message as naturally as you can. The banner turns green once it’s in.'],
      ['Catch the others', 'Tap Accuse, pick a player and guess their secret word. You get 2 accusations per round.'],
      ['The reveal', 'When time runs out, every word is revealed along with the message it was hidden in.'],
    ],
    scoringTitle: 'Scoring',
    scoring: [
      ['+3', 'You smuggle your word in and nobody catches you'],
      ['+2', 'You catch someone: right player and right word'],
      ['−1', 'You accuse someone and get it wrong'],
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
    id: 'ludo',
    play: '/ludo',
    name: 'Pocket Ludo',
    theme: 't-ludo',
    players: '2–4 players',
    time: '10–30 min',
    kind: 'Board game',
    short: 'Classic Ludo with dice anyone can check, quick two-token games and computer players.',
    tagline: 'Classic Ludo with dice you can check. No ads, no coins, no app.',
    about: [
      'The board game everyone knows, rebuilt around what people complain about most in Ludo apps: dice that feel rigged, ads, coins, sign-ups, and games that drag on forever.',
      'Every roll can be checked. Before the game the dice results are locked in, each phone adds its own random seed, and when the game ends every phone re-checks every roll. Nobody can pick the numbers, not even the server.',
    ],
    how: [
      ['Make a room', 'One person taps Play, then Create a room, and shares the code. Short on friends? Add computer players.'],
      ['Roll', 'Tap the dice on your turn. Roll a 6 to bring a token out of your yard.'],
      ['Move', 'Tap a token to move it that many squares. If there’s only one possible move, it’s made for you.'],
      ['Knock out', 'Land on an opponent’s token to send it back to their yard. Start squares and star squares are safe.'],
      ['Get home', 'The first player to bring all their tokens home wins.'],
    ],
    scoringTitle: 'House rules',
    scoringNote: 'The host sets these before the game starts.',
    scoring: [
      ['Tokens', '2, 3 or 4 per player. Two makes a 10-minute game'],
      ['Turn timer', '10–60 seconds, or off'],
      ['Extra roll', 'For a knock-out or for getting a token home'],
      ['Three 6s', 'Three in a row can end your turn'],
      ['Leaving the yard', 'On a 6 only, or on a 1 or a 6'],
      ['Finishing', 'Stop at the winner, or play on for 2nd and 3rd place'],
    ],
    notes: [
      'Tap Fair dice during a game to see how often each number came up',
      'If someone drops out, their turns are played for them until they’re back',
      'Computer players use the same fair dice',
      'No ads, no coins, nothing to unlock',
    ],
    tips: [
      'Spread your tokens out rather than racing just one',
      'Wait on safe squares when an opponent is close behind',
      'Play with 2 tokens for a quick game',
    ],
  },
  {
    id: 'off-beat',
    play: '/off-beat',
    name: 'Off-Beat',
    theme: 't-beat',
    isNew: true,
    players: '3–12 players',
    time: '5–10 min',
    kind: 'Rhythm game',
    short: 'Everyone taps along to a beat on their own phone. One beat is secretly off. Find whose.',
    tagline: 'Everyone taps along to the beat on their phone. One beat is secretly off, and nobody knows whose.',
    about: [
      'A game you play with your eyes and hands, not your screen. Every phone flashes a beat and everyone taps along on the table, out loud.',
      'One player’s beat is secretly a little faster or slower. Nobody is told who, not even them. So you watch everyone’s hands, and your own, and argue about who drifted.',
      'Each round the difference gets smaller. Round one is easy. By the last round the whole room is squinting at each other.',
    ],
    how: [
      ['Make a room', 'One person taps Play, then Create a room, and shares the code, link or QR code. You need at least 3 players.'],
      ['Count in', 'Every phone counts down 3, 2, 1 and starts flashing at the same moment. Put your phone flat on the table.'],
      ['Tap along', 'Tap the beat on the table with your hand, and keep an eye on everyone else’s hands.'],
      ['Vote', 'When the beat stops, tap whoever you think was off. It could be you.'],
      ['The reveal', 'See who was off and both of their tempos. The next round starts a little harder.'],
    ],
    scoringTitle: 'Scoring',
    scoring: [
      ['+2', 'You vote for the off-beat player (yourself included)'],
      ['+3', 'You were off-beat and most of the room missed you'],
    ],
    notes: [
      'Every phone syncs its clock with the server, so the beats line up to within a few milliseconds',
      'Not even the off-beat player is told until the reveal',
      'The beat is silent, so it works in a noisy room or on a video call',
      'People who join mid-game play from the next round',
      'The host picks the number of rounds (4–10) and beat length (12–20 seconds)',
    ],
    tips: [
      'Watch hands, not screens',
      'If your own tapping starts to feel wrong, it might be you',
      'In late rounds, compare two players side by side',
    ],
  },
];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SITE = 'Pocket Games';
const pad2 = (n) => String(n).padStart(2, '0');

// The secret each game keeps until the reveal. Every Pocket Game has one: it is what makes
// "everyone on their own phone" matter, and it is the idea the whole site is built around.
const SECRETS = {
  doodle: 'Only the drawer knows the word.',
  'same-brain': 'Nobody sees your word until everyone locks in.',
  smugglers: 'Everyone is hiding a different odd word.',
  ludo: 'The dice are sealed before the game and opened at the end.',
  'off-beat': 'One beat is off, and not even its owner knows.',
};

// ---------- what you see through each envelope's window: a moment from the game ----------
const CAT = `<svg class="pd-cat" viewBox="0 0 200 150" role="presentation" focusable="false">
  <path pathLength="1" d="M61 72 Q57 42 74 31 L86 53 Q100 48 115 53 L126 31 Q143 42 139 72 Q141 109 100 113 Q60 110 61 72 Z"/>
  <path pathLength="1" d="M96 86 L104 86 L100 91 Z M100 91 Q95 99 88 95 M100 91 Q105 99 112 95"/>
  <path pathLength="1" d="M80 88 L50 83 M80 94 L53 99 M120 88 L150 83 M120 94 L147 99"/>
  <circle cx="86" cy="75" r="4.5"/><circle cx="114" cy="75" r="4.5"/></svg>`;

const SCENES = {
  doodle: `
      <div class="pd-top"><span class="pd-word">_ _ _</span><span class="pd-count">3</span></div>
      <div class="pd-canvas">${CAT}</div>
      <p class="pd-guess"><b>Ria</b> fox?</p>`,
  'same-brain': `
      <p class="pb-prompt">wolf <i>+</i> head</p>
      <ul class="pb-ans"><li class="m">pack</li><li class="m">pack</li><li>moon</li><li class="m">pack</li></ul>
      <p class="pb-note">3 of 4 matched</p>`,
  smugglers: `
      <p class="ps-topic">Plan a trip to Goa</p>
      <p class="ps-b ps-l">who’s booking the train?</p>
      <p class="ps-b ps-r">me. also packing my <mark>penguin</mark> slippers</p>
      <p class="ps-b ps-l">wait. penguin??</p>`,
  ludo: `
      <span class="pl-die"><i></i><i></i><i></i><i></i><i></i><i></i></span>
      <dl class="pl-proof"><div><dt>Roll 14</dt><dd>6</dd></div><div><dt>Sealed</dt><dd>9f2c…e81a</dd></div><div><dt>Opened</dt><dd>✓ matches</dd></div></dl>`,
  // four phones on a table, pulsing; the third is very slightly faster
  'off-beat': `
      <div class="pt-row">${['Ana', 'Raj', 'Mo', 'Lea'].map((n, i) => `<span class="pt-ph${i === 2 ? ' off' : ''}"><i></i><b>${n}</b></span>`).join('')}</div>
      <p class="pt-q">Who’s off?</p>`,
};
const scene = (g) => `<div class="scene sc-${g.id}" aria-hidden="true">${SCENES[g.id]}</div>`;

// ---------- page frame ----------
const THEME_COLOR = { 't-doodle': '#f7b32b', 't-brain': '#f06fa5', 't-smug': '#0e6e6a', 't-ludo': '#2448c9', 't-beat': '#6b45c9' };

function head(title, description, themeColor = '#e8452a') {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="${themeColor}">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="${SITE}">
  <meta name="description" content="${esc(description)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <title>${esc(title)}</title>
  <script>(function(c){c.add('js');if(!matchMedia('(prefers-reduced-motion: reduce)').matches)c.add('intro');function q(v){v.ready.catch(function(){});v.finished.catch(function(){})}addEventListener('pageswap',function(e){if(e.viewTransition)q(e.viewTransition)});addEventListener('pagereveal',function(e){if(e.viewTransition){c.remove('intro');q(e.viewTransition)}})})(document.documentElement.classList)</script>
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="icon" href="/icon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Familjen+Grotesk:wght@400..700&family=Martian+Mono:wdth,wght@87.5,400..700&display=swap">
  <link rel="stylesheet" href="/site.css">
</head>`;
}

// The logo is a wax seal pressed with five pips, like the five on a die: one per game.
const SEAL = '<span class="seal" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';

function header() {
  return `
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="wrap top-in">
    <a class="brand" href="/">${SEAL}<span>Pocket Games</span></a>
    <nav class="top-nav" aria-label="Site">
      <a href="/#games">Games</a>
      <a class="top-join" href="/#join">Join a room</a>
    </nav>
  </div>
</header>`;
}

function footer() {
  return `
<footer class="foot">
  <div class="wrap foot-in">
    <div>
      <a class="brand" href="/">${SEAL}<span>Pocket Games</span></a>
      <p>Free party games for phones. No app, no ads, no sign-up.</p>
    </div>
    <nav class="foot-nav" aria-label="All games">
      ${GAMES.map((g) => `<a class="${g.theme}" href="/games/${g.id}">${esc(g.name)}</a>`).join('\n      ')}
    </nav>
  </div>
</footer>`;
}

// ---------- the envelope: one per game ----------
function envelope(g, i) {
  return `
    <article class="env ${g.theme}">
      <a class="env-window" href="/games/${g.id}" tabindex="-1" aria-hidden="true">${scene(g)}</a>
      <div class="env-body">
        <p class="serial">No.${pad2(i + 1)} <span>${esc(g.kind)}</span>${g.isNew ? '<span class="new">New</span>' : ''}</p>
        <h3 class="env-name"><a href="/games/${g.id}">${esc(g.name)}</a></h3>
        <p class="env-meta">${esc(g.players)} · ${esc(g.time)}</p>
        <p class="env-short">${esc(g.short)}</p>
        <button type="button" class="env-secret"><span class="secret-label">Sealed inside</span><span class="secret-text">${esc(SECRETS[g.id])}</span></button>
        <div class="env-actions">
          <a class="btn btn-open" href="${g.play}">Play</a>
          <a class="link-more" href="/games/${g.id}">How to play <span aria-hidden="true">→</span></a>
        </div>
      </div>
    </article>`;
}

// The room-code ticket. One real input, shown as four perforated cells.
const TICKET = `
      <div class="ticket-shadow">
      <form class="ticket" id="join" action="/" novalidate>
        <div class="ticket-main">
          <label class="ticket-label" for="code-input">Got a room code?</label>
          <p class="ticket-help">Type the four letters on your friend’s screen.</p>
          <div class="ticket-row">
            <div class="code-field">
              <input id="code-input" class="code-input" maxlength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="code-msg">
              <div class="code-cells" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
            </div>
            <button type="submit" id="code-btn" class="btn btn-ink">Join</button>
          </div>
          <p id="code-msg" class="ticket-msg" role="status" hidden></p>
        </div>
        <p class="ticket-stub" aria-hidden="true"><span>Admit</span><b>All</b><span>Free</span></p>
      </form>
      </div>`;

function renderHome() {
  return `${head(`${SITE}: party games for everyone’s phone`, 'Free multiplayer party games that run in the browser. Everyone plays on their own phone: no app, no ads, no sign-up.')}
<body class="home">${header()}
<main id="main">
  <section class="hero">
    <div class="wrap hero-grid">
      <div class="hero-copy">
        <p class="serial">Party games for phones · 2–12 players</p>
        <h1>Everyone gets a secret.<br><span class="redact">Then everyone finds out.</span></h1>
        <p class="hero-lede">Five games played on your own phones, in the same room or on a call. One person makes a room, everyone joins with four letters. No app, no ads, no sign-up.</p>
      </div>
      ${TICKET}
    </div>
    <nav class="deal wrap" aria-label="Jump to a game">
      ${GAMES.map((g) => `<a class="deal-env ${g.theme}" href="/games/${g.id}"><span class="deal-name">${esc(g.name)}</span><span class="deal-kind">${esc(g.kind)}</span></a>`).join('\n      ')}
    </nav>
  </section>

  <section class="games" id="games" aria-labelledby="games-h">
    <div class="wrap">
      <header class="sec-head">
        <h2 id="games-h">Five games, five kinds of <span class="redact">secret.</span></h2>
        <p>Each one keeps something hidden on someone’s phone until the moment it all comes out.</p>
      </header>
      <div class="envs" id="envs">${GAMES.map(envelope).join('')}
      </div>
      <div class="env-pager" role="group" aria-label="Choose a game">
        ${GAMES.map((g, i) => `<button type="button" class="${g.theme}" aria-controls="envs" aria-label="${esc(g.name)}"${i ? '' : ' aria-current="true"'}></button>`).join('\n        ')}
      </div>
    </div>
  </section>

  <section class="ritual" aria-labelledby="ritual-h">
    <div class="wrap">
      <header class="sec-head">
        <h2 id="ritual-h">How a game night goes</h2>
        <p>About thirty seconds from “let’s play something” to the first round.</p>
      </header>
      <ol class="rit">
        <li>
          <div class="rit-art" aria-hidden="true"><div class="mini-ticket"><span>Room</span><b><i>K</i><i>Q</i><i>Z</i><i>T</i></b></div></div>
          <h3><span>1</span>Make a room</h3>
          <p>One person opens a game and taps Create a room. A four-letter code and a QR code appear.</p>
        </li>
        <li>
          <div class="rit-art" aria-hidden="true"><div class="mini-phones"><i></i><i class="mine">penguin</i><i></i></div></div>
          <h3><span>2</span>Everyone gets their own screen</h3>
          <p>Friends join with the code, the invite link or the QR. What’s on your phone stays on your phone.</p>
        </li>
        <li>
          <div class="rit-art" aria-hidden="true"><div class="mini-reveal"><i>pack</i><i>pack</i><i>pack</i></div></div>
          <h3><span>3</span>Reveal together</h3>
          <p>Words, drawings and dice come out at the same moment. That’s where the shouting starts.</p>
        </li>
      </ol>
      <ul class="marks" aria-label="Good to know">
        <li><span>No app</span>opens in the browser</li>
        <li><span>No ads</span>no coins, nothing to unlock</li>
        <li><span>No sign-up</span>just a name</li>
        <li><span>Rejoins</span>if a phone locks or drops</li>
      </ul>
    </div>
  </section>
</main>
${footer()}
<script src="/site-app.js"></script>
</body>
</html>`;
}

// ---------- game page ----------
function miniEnvelopes(list) {
  return list.map((x) => `
        <a class="mini-env ${x.theme}" href="/games/${x.id}">
          <span class="serial">${esc(x.kind)}</span>
          <span class="mini-name">${esc(x.name)}</span>
          <span class="mini-secret">${esc(SECRETS[x.id])}</span>
          <span class="mini-go">How to play <span aria-hidden="true">→</span></span>
        </a>`).join('');
}

const DEMO_LABEL = {
  doodle: 'Try it: see the guesses come in',
  'same-brain': 'Try it: reveal everyone’s answer',
  smugglers: 'Try it: catch the smuggled word',
  ludo: 'Try it: roll the die',
  'off-beat': 'Try it: find who is off-beat',
};

function renderGame(g) {
  const idx = GAMES.indexOf(g);
  const others = GAMES.filter((x) => x.id !== g.id);
  const [standfirst, ...rest] = g.about;
  const points = g.scoring.every(([k]) => /^[+−-]\d+$/.test(k));
  return `${head(`${g.name}: how to play · ${SITE}`, `${g.short} Free, in the browser, on everyone's phone.`, THEME_COLOR[g.theme])}
<body class="game ${g.theme}">${header()}
<main id="main">
  <section class="g-hero">
    <div class="wrap g-hero-grid">
      <div class="g-copy">
        <a class="back" href="/#games"><span aria-hidden="true">←</span> All games</a>
        <p class="serial">No.${pad2(idx + 1)} <span>${esc(g.kind)}</span></p>
        <h1>${esc(g.name)}</h1>
        <p class="g-tagline">${esc(g.tagline)}</p>
        <p class="g-meta">${esc(g.players)} · ${esc(g.time)} · A phone each</p>
        <a class="btn btn-open big" id="cover-play" href="${g.play}">Play ${esc(g.name)}</a>
      </div>
      <div class="opened">
        <div class="opened-back" aria-hidden="true"></div>
        <div class="opened-letter" role="button" tabindex="0" data-demo="${g.id}" aria-label="${esc(DEMO_LABEL[g.id])}">${scene(g)}</div>
        <div class="opened-front" aria-hidden="true"><span>Try it · <span class="tap-word"></span> the letter</span></div>
        <p class="sr-only" id="demo-say" aria-live="polite"></p>
      </div>
    </div>
  </section>

  <div class="g-body">
    <div class="wrap g-grid">
      <article class="g-main">
        <section class="g-sec" aria-labelledby="idea-h">
          <h2 id="idea-h">The idea</h2>
          <p class="standfirst">${esc(standfirst)}</p>
          ${rest.map((p) => `<p>${esc(p)}</p>`).join('\n          ')}
          <p class="g-secret"><span>Sealed inside</span>${esc(SECRETS[g.id])}</p>
        </section>

        <section id="how" class="g-sec" aria-labelledby="how-h">
          <h2 id="how-h">How to play</h2>
          <ol class="steps">
            ${g.how.map(([t, d], i) => `<li><span class="step-n" aria-hidden="true">${pad2(i + 1)}</span><div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></li>`).join('\n            ')}
          </ol>
        </section>

        <section id="scoring" class="g-sec" aria-labelledby="score-h">
          <h2 id="score-h">${esc(g.scoringTitle)}</h2>
          ${g.scoringNote ? `<p class="sec-note">${esc(g.scoringNote)}</p>` : ''}
          <ul class="${points ? 'stubs' : 'house'}">
            ${g.scoring.map(([k, v]) => `<li${points && /^[−-]/.test(k) ? ' class="neg"' : ''}><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join('\n            ')}
          </ul>
        </section>

        <section class="g-sec" aria-labelledby="know-h">
          <h2 id="know-h">Good to know</h2>
          <ul class="know">${g.notes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        </section>
      </article>

      <aside class="g-side" aria-label="${esc(g.name)} at a glance">
        <div class="side-card">
          <dl class="glance">
            <div><dt>Players</dt><dd>${esc(g.players.replace(' players', ''))}</dd></div>
            <div><dt>Time</dt><dd>${esc(g.time)}</dd></div>
            <div><dt>You need</dt><dd>A phone each</dd></div>
          </dl>
          <a class="btn btn-open" href="${g.play}">Play ${esc(g.name)}</a>
        </div>
        <div class="side-tips">
          <h2>Tips</h2>
          <ul>${g.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        </div>
      </aside>
    </div>
  </div>

  <section class="more" aria-labelledby="more-h">
    <div class="wrap">
      <h2 id="more-h">More games</h2>
      <div class="minis">${miniEnvelopes(others)}
      </div>
    </div>
  </section>
</main>
<div class="playbar" id="playbar">
  <span class="playbar-name">${esc(g.name)}</span>
  <a class="btn btn-open" href="${g.play}" tabindex="-1">Play</a>
</div>
${footer()}
<script src="/site-app.js"></script>
</body>
</html>`;
}

function renderNotFound() {
  return `${head(`Page not found · ${SITE}`, 'Page not found')}
<body class="lost">${header()}
<main id="main">
  <section class="lost-hero">
    <div class="wrap">
      <p class="serial">Error 404</p>
      <h1>This envelope is empty.</h1>
      <p class="hero-lede">The link might be old or mistyped. These are the games that do exist:</p>
      <div class="minis">${miniEnvelopes(GAMES)}
      </div>
    </div>
  </section>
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
