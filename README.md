# Off Duty

A first-person multiplayer game about off-duty cops causing problems in Tipsy City.
Built from scratch: no game engine and nothing to install.

## Play

- **From this folder:** `npm start` (needs [Node.js](https://nodejs.org) 22 or newer)
- **As a PC download:** `npm run build`, then run `dist/Off Duty/Off Duty.exe`, or send friends the zip in `dist/`

The game opens in its own window using Microsoft Edge, which comes with Windows.

**With friends:** click *Host for friends* and give them the 4-digit code. Everyone has to be on the same Wi-Fi.
The first time you host, Windows may ask about network access for Node.js. Allow it on private networks.

| Key | Does |
|---|---|
| WASD, Shift, Space, C | Move, run, jump, crouch |
| Left / right click | Shoot / aim |
| E, Q, R | Interact, drop, reload |
| 1 2 3 or mouse wheel | Pick from the hotbar |
| I | Inventory |

## Where things are

- `shared/config.js`: every number worth tweaking (damage, cop speed, how long you stay wanted)
- `shared/city.js`: the map
- `server/sim.js`: the rules, pedestrians and cops
- `server/people.js`: names, jobs and dialogue
- `client/`: graphics, sound, controls and menus

`npm test` runs the tests.
