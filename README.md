# Mandelbattle

[**Play Mandelbattle**](https://battle.fractaldiver.com) · Single player · Keyboard, mouse or touch

Battle along the edge of the Mandelbrot set. Every 100 m doubles the zoom around your knight. Steer to follow a branch, knock enemies into the wall, or dash through a volley to turn it against the shooter. Stay in empty space too long and the tentacles will throw you back.

[![A knight counters an attack against the blue branches of Glass Reef](docs/mandelbattle.jpg)](https://battle.fractaldiver.com)

## One continuous dive

Version 1.5 starts with the whole set in view. The dive accelerates from 15 to 29 m/s over the first 800 m. Hold **Z** or **Dive** to double your speed. Scroll up for a short boost. The landscape and music gradually change as you pass through Ember Coast, Glass Reef, Sunken Gold, Orchid Rift and Jade Sea. Each transition spans 760 m, then the cycle repeats.

Every three waves bring a boss. The first appears at 800 m, then each new boss arrives 800 m after the last one fell. A victory restores one heart and starts the next wave right where you fought. Your branch, gear, experience, nearby enemies and incoming shots all carry through. The run lasts until you lose your last heart or choose **End run** from the pause menu.

| Boss | Watch for |
| --- | --- |
| Spiral King | Rings of bolts and a straight charge |
| Frostwing | Two fans of ice shards bending in opposite directions |
| Sun Scarab | Rows of sun rays with gaps between them |

## Fight along the edge

- **Use the wall.** The glowing edge and dark interior cost two hearts and throw you back, even during a dash. A 1.55-second cooldown protects you in tight bends. Ordinary enemies lose at least half their health on impact. Shove them hard to deal extra damage.
- **Read the guard.** Blue arcs on elites and bosses absorb 82% of frontal damage. Strike from behind, land a charged attack or force a wall crash. An open guard turns gold and takes 50% extra damage.
- **Parry.** Dash just as a bolt or charge reaches you. The counter hits the attacker, shortens the dash cooldown and gives normal attacks a 70% damage bonus for 1.65 seconds.
- **Bait the blast.** A red ring predicts your path. Lead it over an enemy, then turn as soon as the ring locks. The explosion breaks guards and costs you two hearts if you stay inside.
- **Follow the arrows.** Up to five tentacles can reach for you in deep space. Dodge the pink circles or dash sideways after a tentacle releases you. The grab and throw are harmless. The wall isn't.

## Controls

| Move | Keyboard and mouse | Touch |
| --- | --- | --- |
| Start or retry | Enter | Tap the green button |
| Move | WASD or arrows | Drag anywhere in the arena |
| Aim and fire | Hold left click on the target while moving | Drag to move and hold a second finger on the target |
| Charge a finisher | Hold J and aim, release when gold | Hold Switch, release when gold |
| Dive twice as fast | Hold Z, or scroll up for a 1.25 s burst | Hold Dive |
| Heal up to two hearts | R | Heal |
| Dash or parry | Space or Shift | Dash or parry |
| Nova | E or right click | Nova |
| Switch weapon | Q or 1–4 | Switch |
| Upgrade | 1–3 or click a card | Tap a card |
| Pause | Esc or P | Pause |
| Sound | M | Speaker or pause menu |
| Full screen | F | Expand when available |

## Weapons and loot

All four weapons auto-attack when you stop aiming. Hold fire to shoot in a direction independently of your movement. Close in with the Riftblade to sweep groups and swat incoming bolts, pierce a line with the Storm lance, or throw the returning Sun disc. The Starbow has the longest reach. Every third volley adds two arrows and a charged shot sends out a fan of seven. Nova clears nearby shots, knocks enemies away and slows time.

Collect green gems to level up and red hearts to heal. Elite bags improve one of your lowest-tier items. Get close or use Nova to pull a bag in within seven seconds. Boss bags fly to you and grant two tiers plus a potion. You start with one potion and can carry two. Pause to see your bonuses.

- **Ruby fang** adds 12% weapon damage per tier.
- **Frost guard** blocks a monster hit when ready. It cannot block walls.
- **Star ring** adds paired side shots to ranged volleys.

## Build and run

Python 3 bundles the game without dependencies. To serve it locally, run the following in the repository root and open [localhost:8000](http://localhost:8000).

```sh
python3 build.py --site
python3 -m http.server 8000 --directory dist
```

Vercel builds the same static site from the main branch using `vercel.json`. Only the generated `dist` directory is served. The game stores your best depth, loadout and sound setting on your device when storage is available.

For an offline copy, run `python3 build.py` and open `../output/Mandelbattle/Mandelbattle.html`. On macOS with Xcode command line tools, run `mac/build.sh` to package `Mandelbattle 1.5.app` in the same folder. It uses WebKit, requires macOS 14 or later and is signed locally. The app icon is included. To redraw it from the sprites, run `node mac/icon.cjs` after building the offline copy and installing Playwright.

## Verify

The simulation tests need only Node.js. The balance script compares three strategies across eight matched seeds. It measures automated play.

```sh
node --test tests/battle.cjs
node tests/balance.cjs
```

For browser tests, build the offline copy and install Playwright with Chromium and WebKit.

```sh
python3 build.py
npm install --no-save --package-lock=false playwright
npx playwright install chromium webkit
node tests/zoom.cjs
node tests/tentacles.cjs
node tests/impact.cjs
node tests/controls.cjs
node tests/touch.cjs
node tests/multitouch.cjs
node tests/audio.cjs
node tests/run.cjs
```

The browser checks measure wall movement in canvas pixels, exercise keyboard and touch controls, follow a tentacle throw through impact and render sound effects in an offline audio context. The run test uses keyboard and mouse input to beat a boss, continue past 1,100 m, retry and check the saved record. The pilot can lose. Set `BOSSES=3` to attempt all three bosses. Screenshots and run data go under `../build/mandelbattle`. Set `WK=1` to use WebKit where supported, `GAME` for a local HTML path, `SITE` for a deployed game URL, or `RECORD=1` for a video of the run.

## How it works

- `src/coast.js` evaluates the Mandelbrot orbit and exterior distance. Tiles and collisions use the same calculation, starting at 480 iterations and increasing with depth. Fixed-point coordinates track the selected branch through deep zooms.
- `src/field.js` blends tiles anchored in the complex plane. Up to three workers paint them. A fallback fills them in strips on the main thread.
- `src/battle.js` controls weapons, enemy tactics, wall impacts, upgrades and waves. `src/realms.js` defines the color transitions, equipment and boss attacks.
- `src/tentacles.js` tracks distance to the nearest edge and handles grabs and throws.
- `src/art.js` and `src/view.js` draw the original sprites and arena. `src/audio.js` synthesizes sustained music and combat cues. Routine shots and gem pickups are silent.
- `src/play.js` coordinates input, menus and the simulation.
