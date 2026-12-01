# Gleam

**Mini-games that keep Discord communities active.**

Gleam is a Discord bot with a built-in game. Members play every day,
compete on the leaderboard, earn roles and badges, and talk about it
in the server. For server owners, that means more activity and
members who come back.

## The game: Gleam Mines
A small mining game that opens right inside Discord.

- Tap a block next to your miner — the miner walks there and digs
- Every hit costs energy, and energy refills over time
- Dig deeper for rarer ore: coal, copper, silver, gold and more
- Some blocks can't be broken, so every mine is a small maze
- Upgrade your pickaxe with ore to break strong blocks faster
- Buy new mines with coins, each with its own ore
- Unlock badges and climb the server leaderboard

Every player has their own mine, and the mine goes down forever.

> Gleam Mines is in development. The current version has a simple
> button-based game; the full game with graphics is being built now.

## What server owners get
- **Daily activity:** energy refills over time, so members come back every day
- **Reasons to talk:** stats and leaderboards are shared in chat
- **Rewards on the server:** colored roles, role icons, a separate section
  in the member list, and access to private channels for top miners
- **Your rules:** choose which rewards to turn on for your server *(coming soon)*

## Commands
- `/mine` — open the mining panel
- `/daily` — claim your daily coins
- `/balance` — show your coins
- `/profile` — show your stats
- `/leaderboard` — top 10 players on the server
- `/ping` — check that the bot is online

## Roadmap
- [x] Bot basics: daily rewards, profile, leaderboard
- [x] Button-based mining game
- [x] **Server API** — game logic and the mine map on the server
- [ ] **Game prototype** — the mining game with graphics in the browser
- [ ] **Discord integration** — the game opens inside Discord
- [ ] **Rewards and community** — new mines, badges, roles and stats

Game design: [docs/game-design.md](docs/game-design.md)

## Tech
Node.js · discord.js · SQLite · Express

## Setup
1. Clone the repo and run `npm install`
2. Copy `.env.example` to `.env` and fill in your values
3. Run `npm run deploy` once to register the commands
4. Start the bot with `npm start`

## Server API

The game talks to the server through a JSON API. All game rules
(energy, reachable blocks, pickaxe power, prices) are checked on the server.

> **Development only.** Until Discord login is added, the server trusts
> the `guildId` and `userId` sent in each request. Don't put it online yet.

### Start the server

```bash
npm run server
```

The server runs on `http://localhost:3000`.

### Errors

Every error is JSON with an `error` field.

| Status | Meaning | Example |
|---|---|---|
| 400 | Wrong input or a game rule was broken | `{ "error": "no_energy" }` |
| 404 | Unknown address | `{ "error": "not_found" }` |
| 500 | Unexpected server error | `{ "error": "server_error" }` |

---

### `GET /api/health`

Checks that the server is running.

```json
{ "status": "ok" }
```

---

### `GET /api/player`

Returns a player's stats. Energy is refreshed before returning.

**Query:** `guildId`, `userId`

```
/api/player?guildId=123&userId=456
```

```json
{
  "coins": 84,
  "energy": 7,
  "maxEnergy": 10,
  "pickaxe": 1,
  "shards": 5,
  "inventory": { "coal": 12, "copper": 2 },
  "nextUpgrade": { "coal": 10, "copper": 5 }
}
```

`nextUpgrade` is `null` when the pickaxe is at max level.

---

### `GET /api/map`

Returns a part of the player's mine. Missing rows are generated automatically.

**Query:**

| Name | Required | Default |
|---|---|---|
| `guildId` | yes | |
| `userId` | yes | |
| `mine` | no | `copper_cave` |
| `from` | no | `0` |
| `to` | no | `from + 19` |

At most 50 rows per request.

```
/api/map?guildId=123&userId=456&from=0&to=1
```

```json
{
  "mine": "copper_cave",
  "width": 7,
  "from": 0,
  "to": 1,
  "blocks": [
    { "x": 0, "y": 0, "type": "empty", "hitsLeft": 0, "dug": true },
    { "x": 0, "y": 1, "type": "copper", "hitsLeft": 1, "dug": false }
  ]
}
```

Block types: `empty`, `dirt`, `stone`, `coal`, `copper`, `silver`, `gold`, `bedrock`.

---

### `POST /api/hit`

Hits a block. Costs 1 energy. Damage equals the pickaxe level.

**Body:**

```json
{ "guildId": "123", "userId": "456", "x": 3, "y": 1 }
```

`mine` is optional, default `copper_cave`.

```json
{
  "block": { "x": 3, "y": 1, "type": "copper", "hitsLeft": 0, "dug": true },
  "broken": true,
  "ore": "copper",
  "energy": 9,
  "maxEnergy": 10
}
```

`ore` is `null` when nothing was found. Broken ore goes to the inventory.

**Errors:** `no_block`, `already_dug`, `bedrock`, `not_reachable`, `no_energy`

---

### `POST /api/sell`

Sells ore for coins.

**Body:**

```json
{ "guildId": "123", "userId": "456", "ore": "copper", "amount": 3 }
```

```json
{
  "ore": "copper",
  "sold": 3,
  "earned": 15,
  "coins": 99,
  "inventory": { "coal": 12, "copper": 2 }
}
```

**Prices:** coal 2, copper 5, silver 12, gold 30

**Errors:** `unknown_ore`, `not_enough_ore`

---

### `POST /api/upgrade`

Upgrades the pickaxe using ore.

**Body:**

```json
{ "guildId": "123", "userId": "456" }
```

```json
{
  "level": 2,
  "spent": { "coal": 10, "copper": 5 },
  "inventory": { "coal": 2, "copper": 0 }
}
```

**Recipes:**

| Level | Needs |
|---|---|
| 1 → 2 | 10 coal, 5 copper |
| 2 → 3 | 20 copper, 5 silver |
| 3 → 4 | 10 silver, 3 gold |
| 4 → 5 | 20 silver, 10 gold |

**Errors:** `max_level`, `not_enough_ore` (also returns `recipe` and `inventory`)