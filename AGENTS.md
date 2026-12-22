# Guide for AI assistants (and humans)

This file tells an AI coding assistant (Claude, Copilot, ChatGPT, Cursor, ...)
where things are in this project and how to change them. People are welcome to
read it too.

## What this is

Two browser games made by Armin and Wim Rouwet:

- **The Last Light of Fogwick** (the main page: `index.html` + `adventure/`):
  a text adventure on a foggy island. An AI writes the story; our code keeps
  the rules. See "The adventure" below.
- **Star Catcher** (`star-catcher/`): a robot catches falling stars and dodges
  rocks. Levels get faster.

- Repo: https://github.com/wrouwet/rouwet.com
- Live games: https://rouwet.com (adventure) and https://rouwet.com/star-catcher/
- This guide online: https://rouwet.com/AGENTS.html

## Where to edit Star Catcher

**Almost every change happens in `star-catcher/game.js`.** It is one file, in this order:

| Section in `game.js` | What it does | Edit it to... |
|---|---|---|
| `SETTINGS` (top) | Speeds, colors, lives, how often things fall | tune the game |
| Setup / `newGame()` | Creates the robot, resets score, lives, level | add new game state (e.g. a shield timer) |
| Input | Keyboard (arrows, A/D, space, P) and touch | add controls (e.g. shooting) |
| `update()` | Game logic, 60 times a second: move, spawn, collide | add new falling things or rules |
| `hitsPlayer()`, `burst()` | Collision check, spark effects | change hit boxes or effects |
| `draw()` and `drawStar`, `drawRock`, `drawRobot`, `drawScoreboard`, `drawTitle`, `drawMessage` | Everything you see, drawn on the canvas | change looks, add new drawings |
| `loadBest()` / `saveBest()` | Best score kept in the browser | |
| Main loop (bottom) | Runs `update()` and `draw()` 60 times a second | rarely needed |

Other files:

- `star-catcher/index.html`: the web page around the game (title, help text, credits).
- `star-catcher/style.css`: page colors and layout around the canvas.
- `README.md`, `CONTRIBUTING.md`: for people visiting the repo.

## The adventure (`index.html` + `adventure/`)

An AI game master runs this game: it decides what happens, writes the story,
and can create new places, items, characters and goals as the player
explores. The world never ends. The game (in the browser) keeps the world's
memory and saves it under the player's name.

| File | What it holds | Edit it to... |
|---|---|---|
| `adventure/world.js` | The STARTING world: rooms, items, characters, facts, first goal | change how the game begins, add more starting places |
| `adventure/scenes.js` | Hand-drawn SVG pictures for the starting rooms (1600 x 900) | change those pictures |
| `adventure/composer.js` | Draws pictures for places the AI invents, from a scene description (setting, time, weather, light, props) | add a new setting or prop |
| `adventure/adventure.js` | The engine: world memory, applying the AI's changes, saving, offline mode | game logic, new kinds of changes |
| `adventure/adventure.css`, `index.html` (in the top folder) | Layout and look | change the design |
| `worker/src/index.js` | Cloudflare Worker: the game master's instructions (system prompt), the list of settings/props, saving by name | how the AI behaves |

How a turn works: the browser sends what the player typed plus the world
memory (current place, its exits, items, characters, inventory, facts, flags,
goal, recent story) to `https://api.rouwet.com/turn`. The worker asks the AI
model and returns JSON with the story and changes such as `move`,
`new_room`, `take`, `new_items`, `add_exits`, `unblock_exits`,
`new_facts`, `goal`, `chapter_complete`. `adventure.js` applies them.
Saves go to `https://api.rouwet.com/save/<name>` (Cloudflare KV) and to the
browser's own storage.

Adding a prop or setting for AI-made places: add a drawing function to
`PROPS` or `SETTINGS` in `composer.js`, **and** add its name to the `PROPS`
or `SETTINGS` list at the top of `worker/src/index.js` (then Wim deploys the
worker), so the AI knows it may use it.

Rules for the adventure:
- **Never put an API key or password in the repo.** The repo is public.
  The worker uses Cloudflare's built-in AI, which needs no key.
- The world's memory is the truth. Changes the AI makes must be stored by
  `apply()` in `adventure.js`, otherwise the game forgets them.
- Keep the story kind and family-friendly (the worker's system prompt says so too).
- Keep the drawings in the same style: layered silhouettes, soft fog, warm or
  cold light. No emoji or clip art in the scenes.
- Only Wim deploys the worker (`cd worker && npx wrangler deploy`); pushing the
  repo does not change it.

## Rules for changes

1. **Plain HTML, CSS and JavaScript only.** No npm, no build step, no frameworks,
   no TypeScript. Opening the game's `index.html` in a browser must run it.
2. **Keep it easy to read for a beginner.** Short functions, simple names,
   a short comment on anything tricky. Keep tunable numbers in `SETTINGS`.
3. **Star Catcher's game area is 480 x 640** canvas pixels. CSS scales it to the screen.
   Keep touch controls working: it's played on phones too.
4. **Test before committing:** open the game's `index.html`, play a round, and check the
   browser console (F12) for errors.
5. **Pushing to `main` publishes the game** via GitHub Pages about a minute
   later. Don't push something that is broken.
6. **Pictures and sounds** must be made by us or free to use (say where they
   came from in the commit message). Put them in an `assets/` folder.
7. **Keep it our own game.** Don't copy characters, art, music or levels
   from existing games.
8. **Don't change or delete the `CNAME` file** or GitHub Pages settings. Wim handles the
   rouwet.com domain.
9. Small commits with clear messages, one idea at a time.

## Ideas list

- A heart that falls now and then and gives an extra life.
- Sound effects (Web Audio API, no files needed) and a mute key.
- The robot shoots lasers that break rocks.
- A boss every 5 levels.
- Power-ups: magnet, shield, slow motion.
