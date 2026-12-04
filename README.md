# Pocket Doodle + Pocket Ludo

Two multiplayer party games built phone-first, on one server:

- **Pocket Doodle**: draw and guess. **https://pocket-doodle.onrender.com**
- **Pocket Ludo**: classic Ludo with dice anyone can check. **https://pocket-doodle.onrender.com/ludo**

Open either one on your phone, create a room and share the invite.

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
