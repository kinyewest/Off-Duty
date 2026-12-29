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
| Left / right click | Shoot (or eat, or drink) / aim |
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

## Days and nights

- You wake up at 7:00 AM in your own apartment. Your uniform is in the closet. Put it on, get to the police
  station by 9:00 and clock in at the front desk. What you do on the way is your business.
- Then it's 6:00 PM and you're at Dale's in your own clothes. The night lasts 30 minutes, until 4:00 AM.
  After dark there are more cops out, with flashlights.
- Had enough? Go home and get in bed. With friends, time only skips once everybody is in bed, or at work.
- If you're in jail at 4:00 AM, that's where you wake up.
- Break out of jail and you're wanted until somebody catches you, so home isn't safe. Ask Dale to hide you:
  he'll let you sleep in his back room. Still out on the street at 4:00 AM? The cops find you.

## Money

- You start with $27 in cash and a credit card with a $5,000 limit. A day at work pays $120, minus whatever
  gear you lost.
- Press E at a counter to buy something. Most stores take cash or card, but the sketchy ones only want cash.
- Whatever you put on your card is debt, and it grows 10% every morning. Pay it back at the bank any time.
  Reach the limit and the card stops working until you've paid back ALL of it.
- Your cash and card are in your wallet. Drop it, and whoever picks it up can use them.
- Aim a gun at somebody up close and they'll hand over their cash. It works on stores and the bank too.
  Most people will call the cops. The sketchy stores shoot back.
- The game doesn't save yet. When the host quits, everybody starts over.

| Store | What it's for |
|---|---|
| TIPSY MART | Coffee makes you faster, hot dogs heal you. Also paperclips and scratch tickets |
| DONUT EMERGENCY | Donuts. No cop can say no to them |
| GUNS & BUNS | A shotgun, a bulletproof vest, and buns |
| MOE'S PAWN (cash) | A police scanner that shows you every cop, and bolt cutters |
| WIGS | New hair, so the cops don't recognize you |
| LAST CALL TAXI | A car of your own |
| BAIL BONDS | Gets a friend out of jail |
| FIRST TIPSY BANK | Pay back your card, or get cash from it |
| CHOP SHOP AUTO (cash) | Buys any car you leave out front |
| CASH 4 STUFF (cash) | Buys your gear |
| VINNY'S MEATS (cash) | Buys hands |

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
- `npm start -- --evening` skips the first morning and starts at Dale's.
- `npm run build` makes `dist/Off Duty/Off Duty.exe` and a zip of it to send to friends.
- `npm test` runs the tests.
- To look at every model up close, start the game with `npm start` and open
  http://localhost:47420/client/viewer.html in a browser.

The first time, this downloads [Electron](https://www.electronjs.org) (159 MB), the empty app the game goes into.

## Where things are

- `shared/config.js`: every number worth tweaking (damage, cop speed, how long you stay wanted)
- `shared/city.js`, `shared/home.js`: the map, and the building everybody lives in
- `shared/shops.js`: every store, who runs it and what things cost
- `shared/car.js`: how cars drive and crash
- `server/sim.js`: the rules, pedestrians and cops
- `server/cars.js`: seats, traffic, stealing cars and running people over
- `server/cuffs.js`, `server/jail.js`: handcuffs, arrests and the holding cell
- `server/nights.js`: the clock, going to work, sleeping, and hiding in Dale's back room
- `server/money.js`: cash, debt, buying, selling and robbing
- `server/people.js`: names, jobs and dialogue
- `client/models.js`, `client/carmodel.js`: what people, items and cars look like. The shapes they're built from
  are in `client/gl.js`
- `client/`: graphics, sound, controls and menus (`client/sky.js` is what the sky looks like at every hour)
- `desktop/`: the app's window and icon
