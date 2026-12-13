# Pocket Games

Multiplayer party games built phone-first, on one server. **https://pocket-doodle.onrender.com** is the website: a home page with a tile for each game (plus a box to join any room by its code). Each tile opens that game's page (`/games/<game>`) with what the game is about, how to play, scoring, tips and a **Play** button that launches it.

- **🧠 Same Brain** (new): everyone types a word at once, then keeps linking the revealed words until the whole group types the same one. `/same-brain`
- **🤫 Word Smugglers** (new): a group chat where everyone hides a secret odd word. Sneak yours in, catch theirs. `/smugglers`
- **🥁 Off-Beat** (new): every phone flashes a beat and everyone taps along on the table. One beat is secretly off; find whose. `/off-beat`
- **✏️ Pocket Doodle**: draw and guess. `/doodle`
- **🎲 Pocket Ludo**: classic Ludo with dice anyone can check. `/ludo`

Open one on your phone, create a room and share the invite. Old `/?room=CODE` Doodle links still work.

## Put it online permanently

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/alpha-metus/pocket-doodle)

Render's free plan runs the server (WebSockets included) using [`render.yaml`](render.yaml). Every push to `main` redeploys it. The site's own address becomes the invite link automatically.

Free-plan notes: after ~15 minutes with nobody connected the server sleeps, and the first visit then takes about a minute to wake it. Waking up or redeploying ends any games in progress.

## Run it on your computer

```
npm install
npm run online
```

`npm run online` starts the game and opens a free Cloudflare link (`https://….trycloudflare.com`) that **works from anywhere**, including mobile data and other Wi-Fi networks. It's printed in the window with a QR code. Create a room and the lobby's invite link and QR code use that online link automatically.

- The link works only while that window stays open, so keep this computer on and awake.
- You get a **new link each time** you start it, so share the room's invite again after a restart.
- It needs [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) installed.

Use `npm start` for same-Wi-Fi only (no online link). It prints `http://192.168.x.x:3000` for phones on your network.

For a permanent link that doesn't need your computer on, deploy this folder to any Node host (Render, Railway, Fly.io…). It reads `PORT` from the environment; set `PUBLIC_URL` to the site's address so invites use it.

Over https you also get the native share sheet and the "keep screen awake" feature.

## What's made for phones

- **The board stays visible when the keyboard opens.** The layout follows the visible screen area, and the score strip hides on short screens.
- **No accidental zoom, scroll or pull-to-refresh while drawing.** One finger draws; a second finger is ignored.
- **Big tap targets.** 18-colour palette, brush / eraser / fill / size / undo / clear, and word choices as large buttons.
- **The keyboard stays open after sending a guess**, with no autocorrect or auto-capitals messing up guesses.
- **Survives lock screen and app switching.** It reconnects automatically and you keep your seat, score and turn for 2 minutes. A host who reloads stays host.
- **The drawing is the same on every screen size** because all phones share one 800×600 coordinate space.
- **Portrait and landscape layouts.** Landscape puts the board on the left and tools/chat on the right.
- **Feedback:** vibration on your turn and on a correct guess (Android), small sound effects (mute in the ⋮ menu), "so close!" hints for near-misses, and emoji reactions instead of typing.
- **Installable:** "Add to Home Screen" opens it full-screen like an app.

## Game rules

- Each round, everyone draws once. The drawer picks one of several words (auto-picks after 15s).
- Guessers type in the chat. Faster guesses score more, and the drawer earns points for each correct guess.
- Letters are revealed as hints over time. Players who already guessed can only chat among themselves, and the drawer can't type the word.
- The host can set rounds, draw time, word choices, hints, and custom words (optionally only custom words). The host can also remove players in the lobby.

## Pocket Ludo

Classic Ludo for 2 to 4 players, built around what people complain about in popular Ludo apps.

- **"The dice are rigged."** Before a game, the server locks in a secret and shows everyone its fingerprint (SHA-256). Each phone adds its own random seed *after* seeing that lock. Roll *n* is `HMAC-SHA256(secret, seeds + ":" + n)` mapped evenly to 1 to 6. When the game ends, the secret is revealed and every phone re-calculates every roll, including the ones it watched live, and shows the result. The **Fair dice** button shows how often each face has come up for each player.
- **Ads, coins, sign-ups, installs:** none. Open the link and play.
- **Games take forever:** quick mode with 2 or 3 tokens, automatic moves when there is only one option, and a turn timer (10 to 60 seconds, or off).
- **Someone drops out or goes AFK:** their turns are played for them, and they get their seat back when they return. Two timeouts in a row switch a player to auto-play until they tap the dice again. If someone leaves, their tokens come off the board and the game carries on.
- **Not enough friends:** add computer players. They use the same dice.

Rules the host can change: tokens per player (2 to 4), turn timer, auto-move, an extra roll for a knock-out or getting home, three 6s in a row ending your turn, leaving the yard on a 1 or a 6, and playing on for 2nd and 3rd place. Start squares and star squares are safe.

Files: `ludo-server.js` (rules and rooms, WebSocket at `/ludo-ws`), `public/ludo.html`, `public/ludo-app.js`, `public/ludo.css`, `public/fair-dice.js` (the in-browser checker).

## Same Brain (2 to 12 players, co-op)

1. Two random words appear. Everyone secretly types one word that links them.
2. All words are revealed at once. Each player gets +1 for every other player who typed the same word (case, accents and simple plurals are ignored).
3. Next round, the prompt is every word that was just revealed. Link them all.
4. When everyone types the same word, the group wins and each player gets +5. Otherwise it ends after the set number of rounds.

No word can be used twice in a game. The host sets rounds (5 to 15) and thinking time (20 to 90 seconds). The round reveals early once everyone has locked in, and players whose phone drops aren't waited for.

## Word Smugglers (3 to 10 players, bluffing)

Everyone chats about a topic (like "Plan a group trip to Goa"). Each player gets a different secret odd word, like "penguin" or "karaoke", shown only on their own phone.

- Use your word in a message and don't get caught: **+3**.
- Accuse someone and guess their word correctly: **+2**. Guess wrong: **−1**. Two accusations per round.
- A round ends when time runs out or everyone has been caught. Then every word, and the line it was hidden in, is revealed.

Your word counts as soon as it appears as a whole word (plurals too). Secret words are never sent to other players' phones, chat is rate-limited, and people who join mid-round get chat history and a word from the next round.

## How the code fits together

- `site-pages.js`: the website. All game descriptions, rules and tips live here, and the home page, the game pages and the not-found page are built from them when the server starts. Styles in `public/site.css`: the "sealed" look, since every game keeps a secret until a reveal. Each game is a security envelope in its own colour with a window showing a moment from the game, the room code goes on a perforated ticket, and the logo is a wax seal; set in Familjen Grotesk and Martian Mono from Google Fonts. `public/site-app.js` runs the home page's room-code ticket (one real input shown as four cells), the motion (things are revealed as you scroll, the header takes the colour of the envelope you're reading, "Sealed inside" panels open when tapped, and each game page's letter is a tiny playable moment of that game; all of it is skipped when the device asks for reduced motion, and pages morph into each other in browsers with cross-document view transitions) and the Play bar that appears on phones once you scroll past a game's Play button.
- `server.js`: the website pages, the games' static files, `/api/find?code=` (finds which game a room code belongs to), and one WebSocket path per game.
- `party-core.js`: shared rooms for the newer games: codes, joining, reconnecting, host hand-over, settings, reactions and timers. Each game only adds its rules (`same-brain.js`, `word-smugglers.js`, `off-beat.js`). It also answers clock-sync pings, so every phone agrees on the time to within a few milliseconds.
- `public/party-client.js` + `public/party.css`: the shared phone screens (home, lobby, invite/QR, timer, final scores). Each game adds its own screen (`same-brain-app.js`, `smugglers-app.js`, `off-beat-app.js`).
- `public/game-theme.css`: loaded last on all five game pages; dresses them in the website's sealed look (the game's envelope colour on the start screen, its pale tint while playing, paper cards edged in ink, vermilion buttons). The `t-doodle` / `t-brain` / `t-smug` / `t-ludo` / `t-beat` class on `<html>` picks the colour.
