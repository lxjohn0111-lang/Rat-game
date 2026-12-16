# Crooked Crew

A first-person physics heist comedy for the browser, built for CrazyGames.
You lead a crew of lovable, clumsy small-time crooks who owe **Don Pudding** one million dollars.
Every night the phone rings with a vague order. You sneak in, grab the loot, pack the truck,
get it home in one piece and call the Don. He takes his cut. Pay off the debt, unlock the town,
and steal the Golden Throne to become the boss yourself.

## Run it

```bash
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # production build in dist/
npm run preview  # serve dist/ on http://127.0.0.1:4173
```

To submit to CrazyGames, zip the **contents** of `dist/` (all paths are relative) and upload it.
The build is about 3 MB (about 1 MB gzipped).

## Controls

| Key | Action |
| --- | --- |
| WASD / Shift / Space / C | Move / sprint / jump / crouch (sneak) |
| Mouse | Look |
| Left mouse | Grab, drop or punch |
| Right mouse | Throw |
| Mouse wheel | Hold distance |
| E (hold) | Interact, pick locks, enter or exit the truck |
| R | Rotate the held item (in the truck: flip it back over) |
| Q | Crew member's ability |
| Tab | Switch crew member |
| F | Crew follow / wait |
| V | Camera view |
| H | Horn (truck) |
| P | Pause and settings |

If the browser refuses pointer lock (some embeds do), the game falls back to free mouse look: move the
cursor to the left or right edge of the screen to turn.

### Phones and tablets

Touch devices get on-screen controls automatically (landscape; portrait shows a "turn your phone" hint).

| Touch | Action |
| --- | --- |
| Left thumb | Floating joystick; push it all the way out to run |
| Drag on the right | Look |
| PUNCH / GRAB / DROP | Grab, drop or punch (label follows what you aim at) |
| USE (hold) | Doors, truck, phone; hold to pick a lock |
| THROW / TURN | Throw or rotate the held item |
| JUMP / SNEAK | Jump / toggle sneaking |
| Ability circle | Crew member's ability |
| Crew faces | Tap a face to switch to them, tap your own face for follow / wait |
| GAS / BRAKE / EXIT / HORN / FLIP | Truck controls |
| VIEW / II | Camera view / pause |

On mobile the game also lowers render resolution, shadow size and model detail, skips bloom and MSAA, and
scales the resolution down further on its own when the frame rate drops.

## The loop

1. **The phone rings** at the hideout. Answer it and Don Pudding gives you a vague order
   ("bring me stuff with buttons", "something shiny"). The job card shows the place, the target and the night's random event.
2. **Drive to the place** and get in: pick locks, smash windows, and dodge guards, cameras, laser tripwires and grannies.
3. **Carry the loot.** Heavy things need the strong crew member, or two of them. Fragile things lose value when they hit something.
4. **Pack the truck.** Loot only counts if it gets back to the hideout.
5. **Call the Don** from the pay phone at the hideout. On payday the cash is split between the Don and the gang,
   and the Don's share goes to the debt.
6. **Spend your gang cut** on recruits (8 crew members with their own size, speed, strength, ability and driver's licence),
   bail, bigger trucks, upgrades and '80s outfits.

The long-term goal is always on screen: the debt bar, the next unlock (new districts, recruits, trucks) and the
**Golden Throne** poster on the debt board. At $1,000,000 paid you can start the takeover job.

## Features

- Physics carrying and throwing, breakable glass, fragile loot, truck packing and driving
- 8 recruitable crew members with abilities: Quick Pick, Shove, Pack It, Charge, Stink Bomb, Dash, Grapple and EMP
- Driver's licences (valid, expired or none): driving without a valid licence draws heat. One job type sends you to the DMV for stamps.
- Guards, cameras, alarms, police with a heat meter, sleeping clerks, and grannies who wake up and chase you with a cane
- Getting busted means jail and bail. If the whole crew is busted, the Don bails someone out and adds it to the debt.
- 10 random events (golden gnome, lucky night, power cut, disco fever, donut break, the Don changing his mind mid-job and more), wanted-item bonuses and a ghost bonus for no alarms
- 4 districts, 4 trucks (the last one is the takeover reward), garage upgrades, wardrobe, daily streak bonus
- Adaptive funk soundtrack and procedural sound effects
- Progress saved through the CrazyGames data module, with a localStorage fallback

## CrazyGames SDK integration (`src/sdk/crazy.js`)

- `init`, `loadingStart` / `loadingStop` around the boot sequence
- `gameplayStart` / `gameplayStop` on pause, menus, cutscenes and ads
- `happytime` on payday milestones, `reportGameCompletedPercentage` for debt progress
- Midgame ads only at natural breaks after payday (at least 3 minutes apart).
  Rewarded ads are optional (double gang cut, free bail) and always have a non-ad alternative.
  Audio is muted and the game paused during ads, and there is no reward if the ad fails.
- Mute follows the SDK settings listener. Data module saves progress.
- The game starts straight in gameplay, one click to play. Important actions don't use Escape.

## Tech

Three.js, Rapier physics (WASM), Vite. Every character and prop is sculpted procedurally from signed-distance
fields in web workers (smooth unions, so limbs blend into bodies), meshed, simplified with meshoptimizer
and cached in IndexedDB. There are no external model files.

`dev/viewer.html` and `dev/town.html` are development viewers for the models and the town.
