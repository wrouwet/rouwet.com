// =====================================================================
//  THE GAME ENGINE
//  The rules live here: where you are, what you carry, which doors are
//  locked. The AI only writes the story; this code decides what really
//  happens. If the AI is unreachable, the game still works with the
//  simple text in world.js.
// =====================================================================

const API_URL = "https://api.rouwet.com/turn";
const SAVE_KEY = "fogwick-save-v1";
const DIRECTIONS = { n: "north", s: "south", e: "east", w: "west", north: "north", south: "south", east: "east", west: "west", up: "north", down: "south" };

let state = null;
let busy = false;
let aiOnline = true;

const $ = (sel) => document.querySelector(sel);

// ---------------------------------------------------------------------
//  Game state
// ---------------------------------------------------------------------

function newState() {
  const items = {};
  for (const [id, room] of Object.entries(WORLD.ROOMS)) items[id] = [...(room.items || [])];
  return { room: WORLD.start, inventory: [], items, flags: {}, unlocked: {}, log: [], visited: [WORLD.start], won: false, talks: {} };
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    return s && s.room && WORLD.ROOMS[s.room] && !s.won ? s : null;
  } catch { return null; }
}

const room = () => WORLD.ROOMS[state.room];
const isLocked = (roomId, dir) => !!WORLD.ROOMS[roomId].locked?.[dir] && !state.unlocked[`${roomId}.${dir}`];

function targetState(id) {
  if (id === "door") return state.flags.doorOpen ? "unlocked and open" : "locked; needs the iron key";
  if (id === "lamp") {
    if (state.flags.lampLit) return "burning bright";
    if (state.flags.lampOiled) return "full of oil but not lit; needs a flame";
    return "dry and dark; needs oil first, then a flame";
  }
  return "";
}

// What the AI is told about the current moment.
function sceneForAI() {
  const r = room();
  return {
    location: r.name,
    description: r.description,
    exits: Object.entries(r.exits).map(([direction, to]) => ({
      direction,
      leads_to: WORLD.ROOMS[to].name,
      leads_to_description: WORLD.ROOMS[to].description.split(". ")[0] + ".",
      locked: isLocked(state.room, direction),
    })),
    items_here: state.items[state.room].map((id) => ({ id, name: WORLD.ITEMS[id].name, description: WORLD.ITEMS[id].description })),
    characters_here: (r.characters || []).map((id) => {
      const c = WORLD.CHARACTERS[id];
      return { id, name: c.name, description: c.description, personality: c.personality, knows: c.knows };
    }),
    targets_here: (r.targets || []).map((id) => ({ id, name: WORLD.TARGETS[id].name, state: targetState(id) })),
    inventory: state.inventory.map((id) => ({ id, name: WORLD.ITEMS[id].name })),
  };
}

// ---------------------------------------------------------------------
//  Understanding simple commands without the AI
// ---------------------------------------------------------------------

function findIn(text, dict, ids) {
  let best = null;
  let bestLen = 0;
  for (const id of ids) {
    for (const w of [id, ...(dict[id].words || []), dict[id].name.toLowerCase()]) {
      if (text.includes(w) && w.length > bestLen) { best = id; bestLen = w.length; }
    }
  }
  return best;
}

function localParse(raw) {
  const text = raw.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\b(the|a|an|to|at)\b/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const words = text.split(" ");
  const allItems = Object.keys(WORLD.ITEMS);
  const allTargets = Object.keys(WORLD.TARGETS);

  if (words.length <= 2 && DIRECTIONS[words[words.length - 1]] && (words.length === 1 || ["go", "walk", "run", "head"].includes(words[0])))
    return { type: "move", direction: DIRECTIONS[words[words.length - 1]] };
  if (["l", "look"].includes(text)) return { type: "look" };
  if (["i", "inv", "inventory"].includes(text)) return { type: "inventory" };

  if (/^(take|get|grab|pick up|pick)\b/.test(text)) {
    const item = findIn(text, WORLD.ITEMS, allItems);
    if (item) return { type: "take", item };
  }
  if (/^(talk|speak|ask|chat)\b/.test(text)) {
    const target = findIn(text, WORLD.CHARACTERS, Object.keys(WORLD.CHARACTERS));
    if (target) return { type: "talk", target };
  }
  if (/^unlock\b|^open door\b/.test(text) && state.inventory.includes("key")) return { type: "use", item: "key", target: "door" };
  if (/^light\b|^strike\b/.test(text) && state.inventory.includes("matches")) return { type: "use", item: "matches", target: "lamp" };
  if (/^(fill|pour|oil)\b/.test(text) && state.inventory.includes("oil")) return { type: "use", item: "oil", target: "lamp" };
  if (/^use\b/.test(text)) {
    const [itemPart, targetPart = ""] = text.split(/ (?:on|with|in|into) /);
    const item = findIn(itemPart, WORLD.ITEMS, allItems);
    const target = findIn(targetPart || text, WORLD.TARGETS, allTargets);
    if (item && target) return { type: "use", item, target };
  }
  return null;
}

// The AI may name things slightly differently ("iron key" for "key").
function normalizeId(value, dict) {
  if (!value) return null;
  if (dict[value]) return value;
  return findIn(value.toLowerCase(), dict, Object.keys(dict));
}

// ---------------------------------------------------------------------
//  The rules: does this action work, and what changes?
// ---------------------------------------------------------------------

function resolve(action) {
  const r = room();
  switch (action.type) {
    case "move": {
      const dir = DIRECTIONS[action.direction] || action.direction;
      const to = r.exits[dir];
      if (!to) return { ok: false, text: "You can't go that way." };
      if (isLocked(state.room, dir)) return { ok: false, text: r.locked[dir] };
      state.room = to;
      if (!state.visited.includes(to)) state.visited.push(to);
      return { ok: true, moved: true };
    }
    case "take": {
      const id = normalizeId(action.item, WORLD.ITEMS);
      if (id && state.inventory.includes(id)) return { ok: false, text: `You already have the ${WORLD.ITEMS[id].name}.` };
      if (!id || !state.items[state.room].includes(id)) return { ok: false, text: "You don't see that here." };
      state.items[state.room] = state.items[state.room].filter((x) => x !== id);
      state.inventory.push(id);
      return { ok: true, took: id, text: `You take the ${WORLD.ITEMS[id].name}.` };
    }
    case "use": {
      const item = normalizeId(action.item, WORLD.ITEMS);
      const target = normalizeId(action.target, WORLD.TARGETS);
      if (!item || !state.inventory.includes(item)) return { ok: false, text: "You aren't carrying that." };
      if (!target || !(r.targets || []).includes(target)) return { ok: false, text: "There's nothing here to use that on." };
      const p = WORLD.PUZZLES.find((x) => x.item === item && x.target === target && x.room === state.room);
      if (!p) return { ok: false, text: "That doesn't seem to do anything." };
      if (state.flags[p.sets]) return { ok: false, text: "You've already done that." };
      if ((p.needs || []).some((f) => !state.flags[f])) return { ok: false, text: p.notYet || "Not yet." };
      state.flags[p.sets] = true;
      if (p.unlock) state.unlocked[p.unlock] = true;
      if (p.usedUp) state.inventory = state.inventory.filter((x) => x !== item);
      if (p.wins) state.won = true;
      return { ok: true, text: p.done, won: !!p.wins };
    }
    case "talk": {
      const id = normalizeId(action.target, WORLD.CHARACTERS);
      if (!id || !(r.characters || []).includes(id)) return { ok: false, text: "There's nobody like that here." };
      const c = WORLD.CHARACTERS[id];
      const n = state.talks[id] || 0;
      state.talks[id] = n + 1;
      return { ok: true, text: `${c.name} says: "${c.knows[n % c.knows.length]}"` };
    }
    case "inventory":
      return { ok: true, text: state.inventory.length ? `You are carrying: ${state.inventory.map((i) => WORLD.ITEMS[i].name).join(", ")}.` : "Your pockets are empty." };
    case "look":
      return { ok: true, text: describeRoom() };
    default:
      return { ok: true, text: "The fog swirls around you. Try something else." };
  }
}

function describeRoom() {
  const r = room();
  const here = state.items[state.room].map((i) => WORLD.ITEMS[i].description);
  return [r.description, ...here].join(" ");
}

function fallbackSuggestions() {
  const r = room();
  const s = [];
  for (const id of state.items[state.room]) s.push(`take the ${WORLD.ITEMS[id].words[0]}`);
  for (const id of r.characters || []) s.push(`talk to ${WORLD.CHARACTERS[id].name.split(" ").pop()}`);
  for (const t of r.targets || []) {
    const p = WORLD.PUZZLES.find((x) => x.target === t && x.room === state.room && state.inventory.includes(x.item) && !state.flags[x.sets]);
    if (p) s.push(`use ${WORLD.ITEMS[p.item].words[0]} on ${t}`);
  }
  for (const dir of Object.keys(r.exits)) s.push(`go ${dir}`);
  return s.slice(0, 3);
}

// ---------------------------------------------------------------------
//  Talking to the story writer (the Cloudflare Worker)
// ---------------------------------------------------------------------

async function askAI(input, forced) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input, scene: sceneForAI(), history: state.log.slice(-6).map((l) => l.text), forced_action: forced }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    if (!data || !data.action) throw new Error("empty");
    setOnline(true);
    return data;
  } catch (err) {
    setOnline(false);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------
//  One turn
// ---------------------------------------------------------------------

async function turn(input) {
  input = input.trim().slice(0, 200);
  if (!input || busy || state.won) return;
  busy = true;
  addLine("you", input);
  setThinking(true);

  const forced = localParse(input);
  const ai = await askAI(input, forced);
  const action = forced || ai?.action || { type: "none" };
  const before = state.room;
  const result = resolve(action);

  let text;
  if (!result.ok) text = result.text;
  else if (ai?.narration) text = ai.narration;
  else if (result.moved) text = describeRoom();
  else text = result.text;

  setThinking(false);
  if (state.room !== before) {
    addLine("place", room().name);
    showScene();
  } else if (result.ok && ["take", "use"].includes(action.type)) {
    showScene();
  }
  addLine("story", text);
  setSuggestions(result.ok && ai?.suggestions?.length ? ai.suggestions : fallbackSuggestions());
  renderPanels();
  save();
  busy = false;

  if (state.won) setTimeout(showEnding, 1800);
  else $("#command").focus({ preventScroll: true });
}

// ---------------------------------------------------------------------
//  Screen
// ---------------------------------------------------------------------

function addLine(kind, text, { store = true } = {}) {
  if (store) state.log.push({ kind, text });
  const el = document.createElement("p");
  el.className = `line line-${kind}`;
  el.textContent = text;
  $("#log").appendChild(el);
  requestAnimationFrame(() => el.classList.add("in"));
  scrollToEnd(el);
}

// On a big screen the story box scrolls; on a phone the whole page does.
function scrollToEnd(el) {
  const story = $("#story");
  if (story.scrollHeight > story.clientHeight + 2 && getComputedStyle(story).overflowY === "auto") {
    story.scrollTo({ top: story.scrollHeight, behavior: "smooth" });
  } else if (el && state.log.length > 3) {
    el.scrollIntoView({ behavior: "smooth", block: "end" });
  }
}

function setThinking(on) {
  $("#thinking").hidden = !on;
  $("#command").disabled = on;
  $("#send").disabled = on;
  if (on) scrollToEnd($("#thinking"));
}

function setOnline(on) {
  aiOnline = on;
  $("#status").hidden = on;
}

function showScene() {
  const stage = $("#scene");
  const next = document.createElement("div");
  next.className = "scene-layer";
  next.innerHTML = Scenes.render(room().scene, state);
  stage.insertBefore(next, stage.querySelector(".scene-caption"));
  requestAnimationFrame(() => requestAnimationFrame(() => next.classList.add("in")));
  const old = [...stage.querySelectorAll(".scene-layer")].slice(0, -1);
  setTimeout(() => old.forEach((o) => o.remove()), 900);
  $("#place-name").textContent = room().name;
}

const ICONS = {
  matches: `<svg viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7 9V5.5M7 5.5a1.6 1.6 0 1 1 0 .01" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M6 13h12" stroke="currentColor" stroke-width="1.2" opacity=".6"/></svg>`,
  key: `<svg viewBox="0 0 24 24"><circle cx="7" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M11 12h10M17 12v3M20 12v2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  oil: `<svg viewBox="0 0 24 24"><path d="M5 9h11v11H5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 9V6h5v3M16 12l4-3" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M8 14c0 1.5 1 2.5 2.5 2.5S13 15.5 13 14l-2.5-3z" fill="currentColor" opacity=".7"/></svg>`,
};
const ARROWS = { north: "↑", south: "↓", east: "→", west: "←" };

function renderPanels() {
  const r = room();
  const exits = $("#exits");
  exits.innerHTML = "";
  for (const [dir, to] of Object.entries(r.exits)) {
    const b = document.createElement("button");
    b.className = "chip exit";
    const locked = isLocked(state.room, dir);
    const known = state.visited.includes(to);
    b.innerHTML = `<span class="arrow">${ARROWS[dir]}</span><span>${known ? WORLD.ROOMS[to].name : dir[0].toUpperCase() + dir.slice(1)}</span>${locked ? '<span class="lock" aria-label="locked">🔒</span>' : ""}`;
    b.onclick = () => turn(`go ${dir}`);
    exits.appendChild(b);
  }

  const inv = $("#inventory");
  inv.innerHTML = "";
  if (!state.inventory.length) inv.innerHTML = `<span class="empty">Nothing yet</span>`;
  for (const id of state.inventory) {
    const b = document.createElement("button");
    b.className = "chip item";
    b.title = WORLD.ITEMS[id].description;
    b.innerHTML = `${ICONS[id] || ""}<span>${WORLD.ITEMS[id].name}</span>`;
    b.onclick = () => {
      const t = (r.targets || [])[0];
      const cmd = $("#command");
      cmd.value = t ? `use ${WORLD.ITEMS[id].words[0]} on ${t}` : `look at ${WORLD.ITEMS[id].words[0]}`;
      cmd.focus();
    };
    inv.appendChild(b);
  }
}

function setSuggestions(list) {
  const box = $("#suggestions");
  box.innerHTML = "";
  for (const s of list) {
    const b = document.createElement("button");
    b.className = "suggestion";
    b.textContent = s;
    b.onclick = () => turn(s);
    box.appendChild(b);
  }
}

function showEnding() {
  $("#ending-scene").innerHTML = Scenes.render("cliff", state);
  $("#ending-text").textContent = WORLD.ending;
  $("#ending").hidden = false;
  requestAnimationFrame(() => $("#ending").classList.add("in"));
}

function startGame(fresh) {
  state = (!fresh && load()) || newState();
  $("#log").innerHTML = "";
  $("#title").classList.remove("in");
  setTimeout(() => ($("#title").hidden = true), 600);
  $("#ending").hidden = true;
  $("#ending").classList.remove("in");
  showScene();
  if (state.log.length) {
    for (const l of state.log) addLine(l.kind, l.text, { store: false });
  } else {
    addLine("story", WORLD.intro);
    addLine("place", room().name);
    addLine("story", describeRoom());
  }
  renderPanels();
  setSuggestions(fallbackSuggestions());
  save();
  $("#command").focus({ preventScroll: true });
}

function init() {
  state = newState();
  showScene();
  $("#begin").onclick = () => startGame(false);
  $("#again").onclick = () => startGame(true);
  $("#restart").onclick = () => { if (confirmRestart()) startGame(true); };
  $("#form").onsubmit = (e) => {
    e.preventDefault();
    const v = $("#command").value;
    $("#command").value = "";
    turn(v);
  };
  const saved = load();
  if (saved && saved.log.length && !saved.won) $("#begin").textContent = "Continue";
}

function confirmRestart() {
  const b = $("#restart");
  if (b.dataset.armed) return true;
  b.dataset.armed = "1";
  b.textContent = "Sure? Click again";
  setTimeout(() => { delete b.dataset.armed; b.textContent = "Restart"; }, 2500);
  return false;
}

init();
