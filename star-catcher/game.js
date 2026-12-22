// =====================================================================
//  STAR CATCHER
//  Catch the falling stars, dodge the rocks!
//
//  Want to change the game? Start with SETTINGS below: try other
//  numbers and colors, save the file, and refresh the browser.
// =====================================================================

const SETTINGS = {
  playerSpeed: 6,          // how fast the robot moves
  playerColor: "#4fc3f7",
  starColor: "#ffd54a",
  rockColor: "#8d6e63",
  startFallSpeed: 2.5,     // how fast things fall at the start
  speedUpPerLevel: 0.6,    // how much faster each level gets
  starsPerLevel: 10,       // stars to catch before the next level
  rockChance: 0.3,         // 0 = no rocks, 1 = only rocks
  spawnEvery: 45,          // frames between new falling things (60 frames = 1 second)
  lives: 3,
};

// ---------------------------------------------------------------------
//  Setup
// ---------------------------------------------------------------------

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const keys = {};           // which keys are held down right now
let touchDir = 0;          // -1 = touching left side, 1 = right side

let state = "title";       // "title", "playing", "paused" or "gameover"
let player, things, particles, score, lives, level, caught, frame, best;

best = loadBest();

// Background stars that twinkle (just decoration).
const sky = [];
for (let i = 0; i < 80; i++) {
  sky.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.5 + 0.3, t: Math.random() * 6 });
}

function newGame() {
  player = { x: W / 2, y: H - 60, w: 44, h: 44 };
  things = [];
  particles = [];
  score = 0;
  lives = SETTINGS.lives;
  level = 1;
  caught = 0;
  frame = 0;
  state = "playing";
}

// ---------------------------------------------------------------------
//  Input: keyboard and touch
// ---------------------------------------------------------------------

addEventListener("keydown", (e) => {
  keys[e.key] = true;
  if (e.key === " " || e.key === "Enter") {
    if (state === "title" || state === "gameover") newGame();
  }
  if (e.key === "p" || e.key === "P") {
    if (state === "playing") state = "paused";
    else if (state === "paused") state = "playing";
  }
  if (e.key.startsWith("Arrow") || e.key === " ") e.preventDefault();
});
addEventListener("keyup", (e) => { keys[e.key] = false; });

function handleTouch(e) {
  e.preventDefault();
  if (state === "title" || state === "gameover") { newGame(); return; }
  const t = e.touches[0];
  if (!t) { touchDir = 0; return; }
  const rect = canvas.getBoundingClientRect();
  touchDir = t.clientX - rect.left < rect.width / 2 ? -1 : 1;
}
canvas.addEventListener("touchstart", handleTouch);
canvas.addEventListener("touchmove", handleTouch);
canvas.addEventListener("touchend", handleTouch);
canvas.addEventListener("mousedown", () => {
  if (state === "title" || state === "gameover") newGame();
});

// ---------------------------------------------------------------------
//  Game logic (runs 60 times per second)
// ---------------------------------------------------------------------

function update() {
  sky.forEach((s) => (s.t += 0.05));
  updateParticles();
  if (state !== "playing") return;
  frame++;

  // Move the robot.
  let dir = touchDir;
  if (keys.ArrowLeft || keys.a || keys.A) dir = -1;
  if (keys.ArrowRight || keys.d || keys.D) dir = 1;
  player.x += dir * SETTINGS.playerSpeed;
  player.x = Math.max(player.w / 2, Math.min(W - player.w / 2, player.x));

  // Drop a new star or rock now and then. Higher levels drop more often.
  const every = Math.max(15, SETTINGS.spawnEvery - level * 3);
  if (frame % every === 0) {
    const isRock = Math.random() < SETTINGS.rockChance;
    things.push({
      kind: isRock ? "rock" : "star",
      x: 20 + Math.random() * (W - 40),
      y: -20,
      size: isRock ? 18 + Math.random() * 10 : 14,
      speed: SETTINGS.startFallSpeed + (level - 1) * SETTINGS.speedUpPerLevel + Math.random(),
      spin: Math.random() * Math.PI,
    });
  }

  // Move everything down and check if it hits the robot.
  for (const t of things) {
    t.y += t.speed;
    t.spin += 0.05;
    if (hitsPlayer(t)) {
      t.gone = true;
      if (t.kind === "star") {
        score += 10 * level;
        caught++;
        burst(t.x, t.y, SETTINGS.starColor);
        if (caught % SETTINGS.starsPerLevel === 0) level++;
      } else {
        lives--;
        burst(t.x, t.y, SETTINGS.rockColor);
        if (lives <= 0) gameOver();
      }
    }
    if (t.y > H + 30) t.gone = true;
  }
  things = things.filter((t) => !t.gone);
}

function hitsPlayer(t) {
  const dx = Math.abs(t.x - player.x);
  const dy = Math.abs(t.y - player.y);
  return dx < player.w / 2 + t.size * 0.7 && dy < player.h / 2 + t.size * 0.7;
}

function gameOver() {
  state = "gameover";
  if (score > best) {
    best = score;
    saveBest(best);
  }
}

// Little sparks when something is caught or hits you.
function burst(x, y, color) {
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 1 + Math.random() * 3;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 30, color });
  }
}

function updateParticles() {
  if (!particles) return;
  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
  }
  particles = particles.filter((p) => p.life > 0);
}

// ---------------------------------------------------------------------
//  Drawing
// ---------------------------------------------------------------------

function draw() {
  // Sky
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0b1026");
  g.addColorStop(1, "#24193f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const s of sky) {
    ctx.globalAlpha = 0.5 + Math.sin(s.t) * 0.4;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (state === "title") {
    drawTitle();
    return;
  }

  for (const t of things) {
    if (t.kind === "star") drawStar(t.x, t.y, t.size, t.spin);
    else drawRock(t.x, t.y, t.size, t.spin);
  }
  drawRobot(player.x, player.y);

  for (const p of particles) {
    ctx.globalAlpha = p.life / 30;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;

  drawScoreboard();
  if (state === "paused") drawMessage("Paused", "Press P to continue");
  if (state === "gameover") drawMessage("Game over", "Score " + score + " · Best " + best, "Press space or tap to play again");
}

function drawStar(x, y, r, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = SETTINGS.starColor;
  ctx.shadowColor = SETTINGS.starColor;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRock(x, y, r, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = SETTINGS.rockColor;
  ctx.beginPath();
  const bumps = [1, 0.8, 1.1, 0.9, 1, 0.75, 1.05, 0.85];
  bumps.forEach((b, i) => {
    const a = (i / bumps.length) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r * b, Math.sin(a) * r * b);
  });
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.arc(r * 0.3, -r * 0.2, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRobot(x, y) {
  const c = SETTINGS.playerColor;
  ctx.save();
  ctx.translate(x, y);
  // antenna
  ctx.strokeStyle = c;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(0, -32);
  ctx.stroke();
  ctx.fillStyle = "#ff5c8a";
  ctx.beginPath();
  ctx.arc(0, -34, 4, 0, Math.PI * 2);
  ctx.fill();
  // head
  ctx.fillStyle = c;
  roundRect(-22, -22, 44, 30, 8);
  // eyes
  ctx.fillStyle = "#0b1026";
  ctx.fillRect(-12, -13, 7, 9);
  ctx.fillRect(5, -13, 7, 9);
  // basket for catching stars
  ctx.fillStyle = "#e0e0e0";
  roundRect(-24, 10, 48, 12, 4);
  ctx.restore();
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function drawScoreboard() {
  ctx.fillStyle = "#fff";
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Score " + score, 14, 30);
  ctx.textAlign = "center";
  ctx.fillText("Level " + level, W / 2, 30);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ff5c8a";
  ctx.fillText("♥".repeat(Math.max(0, lives)), W - 14, 30);
}

function drawTitle() {
  drawStar(W / 2, 170, 40, frameCount * 0.02);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 48px system-ui, sans-serif";
  ctx.fillText("Star Catcher", W / 2, 280);
  ctx.font = "18px system-ui, sans-serif";
  ctx.fillStyle = "#cfd6ff";
  ctx.fillText("Catch the stars ⭐  Dodge the rocks 🪨", W / 2, 330);
  ctx.fillText("Press space or tap to start", W / 2, 400);
  if (best > 0) ctx.fillText("Best score: " + best, W / 2, 440);
  drawRobot(W / 2, H - 60);
}

function drawMessage(title, ...lines) {
  ctx.fillStyle = "rgba(11,16,38,0.7)";
  ctx.fillRect(0, H / 2 - 90, W, 180);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 40px system-ui, sans-serif";
  ctx.fillText(title, W / 2, H / 2 - 30);
  ctx.font = "18px system-ui, sans-serif";
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 + 10 + i * 30));
}

// ---------------------------------------------------------------------
//  Best score is remembered in the browser
// ---------------------------------------------------------------------

function loadBest() {
  try { return Number(localStorage.getItem("starcatcher-best")) || 0; } catch { return 0; }
}
function saveBest(n) {
  try { localStorage.setItem("starcatcher-best", String(n)); } catch {}
}

// ---------------------------------------------------------------------
//  Main loop: update, draw, repeat
// ---------------------------------------------------------------------

let frameCount = 0;
let last = 0;
function loop(now) {
  // Keep the game at 60 updates per second, even on fast screens.
  if (now - last >= 1000 / 61) {
    last = now;
    frameCount++;
    update();
    draw();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
