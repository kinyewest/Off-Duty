# The meeting point

A friend types a 4-digit code. This is what knows which PC that is. It introduces the two PCs to each other, and from
then on they talk directly. The game, your voice and your saves never come through here, and it keeps nothing except
who guessed too many wrong codes in the last 15 minutes.

- `meet.js`: the rules
- `worker.js`, `wrangler.jsonc`: running it on Cloudflare
- `../scripts/meet.js`: running it on your own PC, to test

Ours runs at `offduty-meet.tipsycity.workers.dev`, and Cloudflare updates it whenever `main` changes.

## Putting up your own

It fits in Cloudflare's free plan, which allows 100,000 requests a day. Joining a game takes a handful.

1. Make a free account at https://dash.cloudflare.com/sign-up.
2. Go to *Workers & Pages*, create a Worker, and pick importing a repository from GitHub. Choose this repository.
3. Under *Advanced settings*, set the *path* to `online`. Empty the build command, leave the deploy command on `npx wrangler deploy`, and deploy.
4. You get an address like `offduty-meet.your-name.workers.dev`. Put it in `ONLINE.meet` in `shared/config.js` as
   `wss://offduty-meet.your-name.workers.dev`, and release a new version of the game.

As long as `ONLINE.meet` is empty, the game only works with friends on the same Wi-Fi.

## Good to know

- The PCs connect directly, so the host and a friend can find out each other's internet address, like in many games.
- Some networks, like at schools or offices, don't allow direct connections. Then the game says so.
- The host's PC runs the game. It uses about 0.3 Mbit/s of upload for every friend.
