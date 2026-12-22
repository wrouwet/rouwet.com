# rouwet.com games

- **[The Last Light of Fogwick](https://rouwet.com)**: a text adventure whose
  story is written live by an AI (code in `index.html`, `adventure/` and `worker/`).
- **[Star Catcher](https://rouwet.com/star-catcher/)**: catch the falling stars,
  dodge the rocks (code in `star-catcher/`).

Made by Armin and Wim Rouwet. It's plain HTML and JavaScript: no installs, no build step.

## Run it on your own computer

1. Download the code (green **Code** button → *Download ZIP*, or `git clone`).
2. Open `star-catcher/index.html` in a web browser.
3. Change something in `star-catcher/game.js`, save, and refresh the browser.

The adventure needs a small local web server (`python3 -m http.server 8000`,
then open http://localhost:8000) because it talks to the AI server.

## Ideas to try in Star Catcher

- Change the numbers in `SETTINGS` at the top of `star-catcher/game.js` (speed, lives, colors).
- Add a new falling thing, such as a heart that gives an extra life.
- Add sound effects or music.
- Make the robot shoot lasers at the rocks.
- Add a boss every 5 levels.

## Files

| File | What's in it |
|------|--------------|
| `index.html` | The adventure's web page (the home page) |
| `adventure/` | The adventure game (world, pictures, engine) |
| `star-catcher/` | Star Catcher: page, style and `game.js` |
| `worker/` | Cloudflare Worker that asks the AI to write the adventure's story |
| `AGENTS.md` | Guide for AI assistants: where to edit, rules |
| `CNAME` | Tells GitHub Pages to serve this site at rouwet.com |

Every change pushed to `main` is live on rouwet.com about a minute later.
See [CONTRIBUTING.md](CONTRIBUTING.md) to help out.
Using an AI assistant? Point it at [AGENTS.md](AGENTS.md): it explains where to edit what.

## License

MIT, see [LICENSE](LICENSE).
