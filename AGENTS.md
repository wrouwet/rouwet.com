# Guide for AI assistants (and humans)

This file tells an AI coding assistant (Claude, Copilot, ChatGPT, Cursor, ...)
where things are in this project and how to change them. People are welcome to
read it too.

## What this is

Two browser games made by Armin and Wim Rouwet:

- **Star Catcher** (the main page, `index.html` + `game.js`): a robot catches
  falling stars and dodges rocks. Levels get faster.
- **The Last Light of Fogwick** (`adventure/`): a text adventure on a foggy
  island. An AI writes the story; our code keeps the rules. See
  "The adventure" below.

- Repo: https://github.com/wrouwet/rouwet.com
- Live games: https://rouwet.com and https://rouwet.com/adventure/
- This guide online: https://rouwet.com/AGENTS.html

## Where to edit Star Catcher

**Almost every change happens in `game.js`.** It is one file, in this order:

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

- `index.html`: the web page around the game (title, help text, credits).
- `style.css`: page colors and layout around the canvas.
- `README.md`, `CONTRIBUTING.md`: for people visiting the repo.

## The adventure (`adventure/`)

| File | What it holds | Edit it to... |
|---|---|---|
| `adventure/world.js` | Every room, item, character and puzzle, as plain data | add rooms, items, characters, puzzles, change texts |
| `adventure/scenes.js` | One SVG drawing function per room (1600 x 900 canvas) | draw a picture for a new room, change the art |
| `adventure/adventure.js` | The engine: rules, the simple command parser, talking to the AI | new kinds of actions, game logic |
| `adventure/adventure.css`, `index.html` | Layout and look | change the design |
| `worker/` | The Cloudflare Worker that asks the AI to write the story | the AI's instructions (system prompt), model choice |

How it works: each turn the game sends the current scene (from `world.js`)
and what the player typed to `https://api.rouwet.com/turn`. The worker asks
the AI for one action (move/take/use/talk/look) plus a few sentences of story.
`adventure.js` then checks the action against the rules (locked doors, what
you carry) and only shows the AI's story if the action is allowed. If the AI
is unreachable, the game still works with the texts in `world.js`.

Adding a room: add it to `WORLD.ROOMS` with `scene`, `description`, `exits`
and `items`, add an exit back from a neighbouring room, and add a drawing
function with the same name to `SCENES` in `scenes.js`.

Rules for the adventure:
- **Never put an API key or password in the repo.** The repo is public.
  The worker uses Cloudflare's built-in AI, which needs no key.
- Keep game rules in `adventure.js` / `world.js`, not in the AI prompt: the AI
  only writes text and suggests an action.
- Keep the story kind and family-friendly (the worker's system prompt says so too).
- Keep the drawings in the same style: layered silhouettes, the night-blue
  palette, warm amber light. No emoji or clip art in the scenes.
- Only Wim deploys the worker (`cd worker && npx wrangler deploy`); pushing the
  repo does not change it.

## Rules for changes

1. **Plain HTML, CSS and JavaScript only.** No npm, no build step, no frameworks,
   no TypeScript. Opening `index.html` in a browser must run the game.
2. **Keep it easy to read for a beginner.** Short functions, simple names,
   a short comment on anything tricky. Keep tunable numbers in `SETTINGS`.
3. **The game area is 480 x 640** canvas pixels. CSS scales it to the screen.
   Keep touch controls working: it's played on phones too.
4. **Test before committing:** open `index.html`, play a round, and check the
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
