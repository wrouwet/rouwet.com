# Guide for AI assistants (and humans)

This file tells an AI coding assistant (Claude, Copilot, ChatGPT, Cursor, ...)
where things are in this project and how to change them. People are welcome to
read it too.

## What this is

**Star Catcher**, a small browser game made by Armin and Wim Rouwet.
A robot catches falling stars and dodges rocks. Levels get faster.

- Repo: https://github.com/wrouwet/rouwet.com
- Live game: https://wrouwet.github.io/rouwet.com/ (moving to https://rouwet.com later)
- This guide online: https://wrouwet.github.io/rouwet.com/AGENTS.html

## Where to edit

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
8. **Don't add a `CNAME` file** or change GitHub Pages settings. Wim handles the
   rouwet.com domain.
9. Small commits with clear messages, one idea at a time.

## Ideas list

- A heart that falls now and then and gives an extra life.
- Sound effects (Web Audio API, no files needed) and a mute key.
- The robot shoots lasers that break rocks.
- A boss every 5 levels.
- Power-ups: magnet, shield, slow motion.
