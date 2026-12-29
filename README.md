# Off Duty

A first-person multiplayer game about off-duty cops causing problems in Tipsy City.
Built from scratch: no game engine. It's a desktop app for Windows with nothing to install.

## Play

1. Download the zip from the [latest release](https://github.com/kinyewest/Off-Duty/releases/latest) and unzip it.
2. Open `Off Duty.exe`. It can put an icon on your desktop and in the Start menu for you.

Windows may say it "protected your PC", because the game isn't signed. Click *More info*, then *Run anyway*.
The game starts in full screen. F11 switches to a window and back.

**With friends:** click *Host for friends* and give them the 4-digit code. Everyone has to be on the same Wi-Fi.
The first time you host, Windows may ask about network access for Off Duty. Allow it on private networks.

| Key | Does |
|---|---|
| WASD, Shift, Space, C | Move, run, jump, crouch |
| Left / right click | Shoot / aim |
| E, Q, R | Interact, drop, reload |
| F | Pick the lock when you're cuffed |
| 1 2 3 or mouse wheel | Pick from the hotbar |
| I | Inventory |

| In a car | Does |
|---|---|
| W, S | Gas, brake and reverse |
| A, D | Steer |
| Space | Handbrake |
| H | Horn (or the siren, in a police cruiser) |
| E | Get out, moving or not |

## Cars

- Press E next to a car to get in. The driver's seat goes first, and up to three friends can ride along
  and shoot out the windows.
- Want one that's already taken? Stand in the road until it stops, then press E. The owner won't be happy.
- Cops can't grab you from a moving car, but if you stop they'll reach in and pull you out.
- Crash too much and the car dies. Hit something hard enough and so do you.
- The back wall of the jail went to the lowest bidder. It's at the end of the alley next to Dale's.

## Handcuffs and jail

- Hold the cuffs and press E on someone, then push a cuff onto each wrist with the mouse.
  Stop after one wrist and you can lock the other end to a pipe, a lamp post or another person.
- Cuffing someone gives you the key. Press E on them again to let them out.
- Cuffed to something? Pick the lock with F. Sprint against it for too long and your hand comes off:
  pick it up and take it to the hospital.
- When a cop catches you, talk your way out. Every cop has a weakness, and their first line hints at it.
- In the cell you can talk to a passing cop, pick the lock with a paperclip, wait it out, or have a friend
  open it from outside (with their hands, or with a car). Your things are in the evidence locker.

## Make it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

- `npm start` plays the game from this folder.
- `npm run build` makes `dist/Off Duty/Off Duty.exe` and a zip of it to send to friends.
- `npm test` runs the tests.

The first time, this downloads [Electron](https://www.electronjs.org) (159 MB), the empty app the game goes into.

## Where things are

- `shared/config.js`: every number worth tweaking (damage, cop speed, how long you stay wanted)
- `shared/city.js`: the map
- `shared/car.js`: how cars drive and crash
- `server/sim.js`: the rules, pedestrians and cops
- `server/cars.js`: seats, traffic, stealing cars and running people over
- `server/cuffs.js`, `server/jail.js`: handcuffs, arrests and the holding cell
- `server/people.js`: names, jobs and dialogue
- `client/`: graphics, sound, controls and menus
- `desktop/`: the app's window and icon
