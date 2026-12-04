'use strict';
// Word Smugglers — a group-chat bluffing game. Everyone gets a secret odd word and chats about a topic.
// Slip your word into the chat without getting caught (+3). Spot someone else's word and accuse them
// (+2 if right, -1 if wrong). Everyone is dropping odd words, so the chat gets wonderfully weird.

const { createParty, cleanText, snap, pick, chatAllowed } = require('./party-core');

const ROUNDS = [2, 3, 4, 5];
const TIMES = [90, 120, 150, 180, 240];
const ACCUSATIONS = 2;
const REVEAL_MS = 14000;
const MAX_MSGS = 400;
const POINTS = { smuggled: 3, catch: 2, wrong: -1 };

const SECRETS = (
  'pineapple submarine grandma volcano disco penguin moustache spaghetti jellyfish trampoline karaoke samosa '
  + 'rickshaw unicorn dinosaur lizard pyjamas saxophone toaster helicopter cactus goat igloo kangaroo lollipop '
  + 'magnet noodles octopus parachute quicksand robot sandwich tornado umbrella vampire walrus xylophone yoga '
  + 'zombie avocado ballet broccoli cupcake dragon earthquake flamingo gorilla hamster iceberg jackfruit ketchup '
  + 'lighthouse mango ninja omelette pirate pumpkin rainbow scarecrow tiger treasure volleyball waffle yeti '
  + 'banana coconut donkey elephant ferrari giraffe hippo jalebi kebab lemon llama mermaid nachos ostrich panda '
  + 'popcorn quokka raccoon skeleton sloth teapot tractor tuxedo violin wizard zebra astronaut bagpipes butter '
  + 'camel chimney crocodile cucumber dentist detective dolphin dumpling eggplant fireworks ghost glitter goldfish '
  + 'hedgehog horoscope jacuzzi jetpack koala lasagna lobster marshmallow meteor mushroom nunchucks onion pancake '
  + 'pickle platypus pogo pretzel puppet radish rocket sausage seaweed shampoo snorkel sombrero spatula squirrel '
  + 'sushi tadpole tambourine tortoise turban turnip vacuum velcro waterfall wig yodel biryani chutney dosa '
  + 'ghee kulfi lassi paneer pakora tabla tiffin chappal dupatta mehndi cricket bollywood monsoon peacock '
  + 'mosquito tuktuk scooter selfie emoji wifi bubblegum confetti crayon fondue haggis hotdog jellybean kiwi '
  + 'muffin nutmeg oyster peanut quiche ravioli salami tofu vanilla wasabi yogurt zucchini'
).split(/\s+/).filter(Boolean);

const TOPICS = [
  'Plan the perfect Sunday together',
  'Plan a group trip to Goa',
  'What would you do with ₹1 crore?',
  'Describe your worst trip ever',
  'Pitch a startup idea to the group',
  'Plan a surprise birthday party for a friend',
  'What is the best street food and why?',
  'Design your dream house',
  'Your plan if zombies attacked tomorrow',
  'What would your superpower be?',
  'Describe your ideal wedding',
  'Plan a movie night: what are we watching?',
  'Tell the story of your most embarrassing moment',
  'What would you do as Prime Minister for a day?',
  'Plan the menu for a big family dinner',
  'You are stuck on an island: what do you bring?',
  'Design the ultimate theme park ride',
  'What is your morning routine?',
  'Describe the worst job you can imagine',
  'Plan a road trip across India',
  'Which festival is the best and why?',
  'What would you name your restaurant, and what does it serve?',
  'Argue about the best pizza toppings',
  'Plan the perfect first date',
  'Describe your favourite teacher (or worst)',
  'What would you do if you were invisible for a day?',
  'Pitch a new reality TV show',
  'Plan a heist (just for fun)',
  'What is the most useless gadget you own?',
  'You won a free holiday anywhere: where and why?',
  'Describe a normal day 100 years in the future',
  'What is your secret talent?',
  'Plan the ultimate sleepover',
  'What would you put in a time capsule?',
  'Design a new national holiday',
  'Your plan to become famous on the internet',
  'Describe your dream car',
  'Which animal would make the best roommate?',
  'Plan a cricket match between friends',
  'What would you cook to impress someone?',
  'Invent a new sport',
  'Describe the strangest dream you remember',
  'Plan your retirement',
  'What is the best way to spend a rainy day?',
  'Write the rules for the perfect hostel',
  'What would you do on a long train journey?',
  'Plan a music festival lineup',
  'Describe your favourite childhood game',
  'Design a school for the future',
  'What would your pet say if it could talk?',
];

// Does this message contain the word (or a simple plural of it) as a whole word?
const tokens = (text) => String(text).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
function containsWord(text, word) {
  const w = word.toLowerCase();
  return tokens(text).some((t) => t === w || t === w + 's' || t === w + 'es');
}
const sameWord = (guess, word) => {
  const t = tokens(guess).join('');
  const w = word.toLowerCase();
  return t === w || t === w + 's' || t === w + 'es';
};

function start(room, api) {
  room.game = {
    round: 0, stage: null, topic: '', msgs: [], seq: 0, secrets: new Map(), accLeft: new Map(),
    usedTopics: new Set(), usedSecrets: new Set(), reveal: null, deadline: null, duration: null,
  };
  nextRound(room, api);
}

function pickFresh(list, used) {
  const fresh = list.filter((x) => !used.has(x));
  const choice = pick(fresh.length ? fresh : list);
  used.add(choice);
  return choice;
}

function nextRound(room, api) {
  const g = room.game;
  api.clearTimers(room);
  g.round++;
  g.stage = 'chat';
  g.topic = pickFresh(TOPICS, g.usedTopics);
  g.msgs = [];
  g.secrets = new Map();
  g.accLeft = new Map();
  g.reveal = null;
  const pool = SECRETS.filter((w) => !containsWord(g.topic, w)); // too easy if the topic already says it
  for (const p of api.inGame(room)) {
    g.secrets.set(p.id, { word: pickFresh(pool, g.usedSecrets), smuggled: null, caughtBy: null });
    g.accLeft.set(p.id, ACCUSATIONS);
  }
  g.duration = room.settings.time * 1000;
  g.deadline = Date.now() + g.duration;
  api.setTimer(room, g.duration, () => endRound(room, api));
  api.broadcast(room, { type: 'history', msgs: [] });
  api.broadcastState(room);
}

function post(room, api, m) {
  const g = room.game;
  m.id = ++g.seq;
  g.msgs.push(m);
  if (g.msgs.length > MAX_MSGS) g.msgs.shift();
  api.broadcast(room, { type: 'chat', m });
  return m;
}

function endRound(room, api) {
  const g = room.game;
  if (g.stage !== 'chat') return;
  api.clearTimers(room);
  g.stage = 'reveal';
  g.deadline = null;
  const results = [];
  for (const [id, s] of g.secrets) {
    const p = room.players.get(id);
    const success = !!s.smuggled && !s.caughtBy;
    if (success && p) p.score += POINTS.smuggled;
    const msg = s.smuggled ? g.msgs.find((m) => m.id === s.smuggled) : null;
    results.push({ id, word: s.word, smuggled: !!s.smuggled, line: msg ? msg.text : null, caughtBy: s.caughtBy, points: success ? POINTS.smuggled : 0 });
  }
  g.reveal = results;
  api.broadcastState(room);
  if (g.round >= room.settings.rounds) api.setTimer(room, REVEAL_MS, () => api.endGame(room));
  else api.setTimer(room, REVEAL_MS, () => nextRound(room, api));
}

function message(room, p, msg, api) {
  const g = room.game;
  if (msg.type === 'say') {
    if (g.stage !== 'chat' || !p.inGame) return;
    const text = cleanText(msg.text, 140);
    if (!text) return;
    if (!chatAllowed(p)) return api.send(p, { type: 'error', message: 'Slow down a little!' });
    const m = post(room, api, { from: p.id, text });
    const s = g.secrets.get(p.id);
    if (s && !s.smuggled && !s.caughtBy && containsWord(text, s.word)) {
      s.smuggled = m.id;
      api.sendState(room, p);
    }
    return;
  }
  if (msg.type === 'accuse') {
    if (g.stage !== 'chat') return;
    const target = room.players.get(msg.target);
    const ts = target && g.secrets.get(target.id);
    const left = g.accLeft.get(p.id) || 0;
    const guess = cleanText(msg.guess, 24);
    if (!ts || target === p || !guess || left <= 0) return;
    if (ts.caughtBy) return api.send(p, { type: 'error', message: `${target.name} was already caught` });
    g.accLeft.set(p.id, left - 1);
    const correct = sameWord(guess, ts.word);
    if (correct) {
      ts.caughtBy = p.id;
      p.score += POINTS.catch;
    } else {
      p.score += POINTS.wrong;
    }
    post(room, api, { sys: true, kind: correct ? 'caught' : 'miss', by: p.id, target: target.id, guess, word: correct ? ts.word : null });
    // Everyone caught: no point waiting for the timer.
    if ([...g.secrets.values()].every((s) => s.caughtBy)) return endRound(room, api);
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
  const mine = g.secrets.get(viewer.id);
  const showAll = g.stage === 'reveal' || room.phase === 'over';
  return {
    round: g.round,
    rounds: room.settings.rounds,
    stage: g.stage,
    topic: g.topic,
    deadline: g.stage === 'chat' ? g.deadline : null,
    duration: g.duration,
    secret: mine ? mine.word : null,
    smuggled: mine ? !!mine.smuggled : false,
    caughtBy: mine ? mine.caughtBy : null,
    accLeft: g.accLeft.get(viewer.id) || 0,
    suspects: [...g.secrets.keys()],
    caught: [...g.secrets.entries()].filter(([, s]) => s.caughtBy).map(([id]) => id),
    reveal: showAll ? g.reveal : null,
  };
}

function createWordSmugglers(opts = {}) {
  return createParty({
    minPlayers: 3,
    maxPlayers: 10,
    defaults: { rounds: 3, time: 150 },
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
    lateJoin: (room, p) => { p.inGame = true; }, // they get a secret word from the next round
    welcome(room, p, api) { api.send(p, { type: 'history', msgs: room.game.msgs }); },
    playerLeft(room, p, api) {
      const g = room.game;
      g.secrets.delete(p.id);
      if (g.stage === 'chat' && g.secrets.size && [...g.secrets.values()].every((s) => s.caughtBy)) endRound(room, api);
    },
    codeTaken: opts.codeTaken,
  });
}

module.exports = { createWordSmugglers, containsWord, sameWord, SECRETS, TOPICS };
