// =====================================================================
//  THE GAME ENGINE
//  The world's memory lives here: every place, path, item, character,
//  fact and goal. Each turn the AI game master gets that memory plus what
//  the player typed, decides what happens, and sends back changes. This
//  file applies the changes and saves the game under the player's name.
// =====================================================================

const API = "https://api.rouwet.com";
const DIRECTIONS = { n: "north", s: "south", e: "east", w: "west", north: "north", south: "south", east: "east", west: "west", up: "up", down: "down" };
const ARROWS = { north: "↑", south: "↓", east: "→", west: "←", up: "↑", down: "↓" };
const OPPOSITE = { north: "south", south: "north", east: "west", west: "east", up: "down", down: "up" };

// What the flags in the hand-drawn pictures mean, so the AI can set them.
const FLAG_HINTS = {
  doorOpen: "the lighthouse door is unlocked",
  lampOiled: "the great lamp has oil in it",
  lampLit: "the great lamp is lit and shining",
};

let state = null;
let player = null;
let busy = false;

const $ = (sel) => document.querySelector(sel);

// ---------------------------------------------------------------------
//  A new world, copied from world.js
// ---------------------------------------------------------------------

function newState(name) {
  const rooms = {};
  for (const [id, r] of Object.entries(WORLD.ROOMS)) {
    const exits = {};
    for (const [label, e] of Object.entries(r.exits)) exits[label] = { to: e.to ?? null, hint: e.hint || "", blocked: e.blocked || null };
    rooms[id] = { name: r.name, scene: r.scene, description: r.description, exits, items: [...(r.items || [])], characters: [...(r.characters || [])] };
  }
  return {
    version: 2,
    player: name,
    room: WORLD.start,
    time: WORLD.time,
    goal: WORLD.goal,
    facts: [...WORLD.facts],
    flags: {},
    rooms,
    items: JSON.parse(JSON.stringify(WORLD.ITEMS)),
    characters: JSON.parse(JSON.stringify(WORLD.CHARACTERS)),
    inventory: [],
    visited: [WORLD.start],
    chapters: [],
    log: [],
    turns: 0,
  };
}

const room = () => state.rooms[state.room];

// ---------------------------------------------------------------------
//  Saving: on the server under the player's name, plus a copy in this
//  browser in case the server can't be reached.
// ---------------------------------------------------------------------

const localKey = (name) => `fogwick-v2-${name}`;

function cleanName(raw) {
  return String(raw || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 20);
}

async function loadGame(name) {
  let server = null;
  try {
    const res = await fetch(`${API}/save/${name}`);
    if (res.ok) server = await res.json();
  } catch {}
  let local = null;
  try { local = JSON.parse(localStorage.getItem(localKey(name))); } catch {}
  const ok = (s) => s && s.version === 2 && s.rooms && s.rooms[s.room];
  if (ok(server) && ok(local)) return (local.turns || 0) > (server.turns || 0) ? local : server;
  return ok(server) ? server : ok(local) ? local : null;
}

let saveTimer = null;
function saveGame() {
  const data = JSON.stringify(state);
  try { localStorage.setItem(localKey(player), data); } catch {}
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fetch(`${API}/save/${player}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: data }).catch(() => {});
  }, 400);
}

// ---------------------------------------------------------------------
//  What the game master gets to see
// ---------------------------------------------------------------------

function worldForAI() {
  const r = room();
  const itemInfo = (id) => ({ id, name: state.items[id]?.name || id, description: state.items[id]?.description || "" });
  return {
    goal: state.goal,
    time: state.time,
    facts: state.facts.slice(-40),
    flags: state.flags,
    flag_meanings: FLAG_HINTS,
    chapters_done: state.chapters,
    here: {
      id: state.room,
      name: r.name,
      description: r.description,
      exits: Object.entries(r.exits).map(([label, e]) => ({
        label,
        leads_to: e.to ? state.rooms[e.to]?.name || "unexplored" : "unexplored",
        hint: e.hint,
        blocked: e.blocked || null,
      })),
      items: r.items.map(itemInfo),
      characters: r.characters.map((id) => ({ id, ...state.characters[id] })),
    },
    inventory: state.inventory.map(itemInfo),
    known_places: state.visited.slice(-25).map((id) => ({ id, name: state.rooms[id].name, summary: state.rooms[id].description.split(". ")[0] })),
    recent_story: state.log.slice(-10).map((l) => (l.kind === "you" ? `> ${l.text}` : l.text).slice(0, 300)),
  };
}

// Does the player want to walk along one of the exits? ("follow the shore"
// -> "along the shore"). Then the game master is told, so it never forgets
// to create the place behind an unexplored exit.
const MOVE_WORDS = /^(go|walk|follow|head|run|climb|enter|explore|wander|swim|sail|cross|continue|take|step|move|sneak|hike)\b/;
const SMALL_WORDS = new Set(["the", "a", "an", "to", "along", "into", "in", "through", "down", "up", "back", "of", "on", "path", "way"]);

function moveIntent(input) {
  const text = input.toLowerCase().replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim();
  const words = text.split(" ");
  const exits = room().exits;
  if (words.length <= 2 && DIRECTIONS[words[words.length - 1]] && exits[DIRECTIONS[words[words.length - 1]]]) return DIRECTIONS[words[words.length - 1]];
  if (exits[text]) return text;
  if (!MOVE_WORDS.test(text)) return null;
  for (const label of Object.keys(exits)) {
    if (new RegExp(`\\b${label}\\b`).test(text)) return label;
    const key = label.split(" ").filter((w) => !SMALL_WORDS.has(w));
    if (key.length && key.every((w) => words.includes(w))) return label;
  }
  return null;
}

async function askAI(input) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(`${API}/turn`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input, world: worldForAI(), intent: intentFor(input) }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    if (!data || typeof data.narration !== "string") throw new Error("empty");
    setOnline(true);
    return data;
  } catch {
    setOnline(false);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function intentFor(input) {
  const label = moveIntent(input);
  if (!label) return null;
  const e = room().exits[label];
  return { move: label, unexplored: !e.to, blocked: !!e.blocked };
}

// ---------------------------------------------------------------------
//  Applying the game master's changes to the world
// ---------------------------------------------------------------------

function slug(text, taken) {
  const base = String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "thing";
  let id = base;
  let n = 2;
  while (taken[id]) id = `${base}-${n++}`;
  return id;
}

// The AI may give an id or a name; find the matching id in a list.
function findId(ref, ids, dict) {
  if (!ref) return null;
  const want = String(ref).toLowerCase();
  if (ids.includes(want)) return want;
  return ids.find((id) => dict[id]?.name?.toLowerCase() === want) ||
    ids.find((id) => dict[id]?.name?.toLowerCase().includes(want) || want.includes(dict[id]?.name?.toLowerCase())) || null;
}

function findExit(label, exits) {
  if (!label) return null;
  const want = DIRECTIONS[label] || label.replace(/^(go|walk|head|take the|take)\s+/, "");
  if (exits[want]) return want;
  return Object.keys(exits).find((l) => l.includes(want) || want.includes(l)) || null;
}

function addItem(t) {
  const id = slug(t.name, state.items);
  state.items[id] = { name: t.name, description: t.description || t.name };
  return id;
}

function addCharacter(c) {
  const id = slug(c.name, state.characters);
  state.characters[id] = { name: c.name, description: c.description || c.name, personality: c.personality || "", knows: c.knows || [] };
  return id;
}

function makeRoom(spec, fromId, viaLabel) {
  const id = slug(spec.name, state.rooms);
  const back = (spec.back_label || OPPOSITE[viaLabel] || "back").toLowerCase();
  const exits = { [back]: { to: fromId, hint: `back to ${state.rooms[fromId].name}`, blocked: null } };
  for (const e of spec.exits || []) {
    if (e.label && !exits[e.label]) exits[e.label] = { to: null, hint: e.hint || "", blocked: e.blocked || null };
  }
  state.rooms[id] = {
    name: spec.name,
    description: spec.description || spec.name,
    scene: { ...(spec.scene || {}), time: spec.scene?.time || state.time },
    exits,
    items: (spec.items || []).map(addItem),
    characters: (spec.characters || []).map(addCharacter),
  };
  return id;
}

function apply(res) {
  const r = room();
  const here = state.room;
  const change = { moved: false, picture: false };

  if (res.room_description) r.description = res.room_description;

  for (const label of res.unblock_exits || []) {
    const l = findExit(label, r.exits);
    if (l && r.exits[l].blocked) { r.exits[l].blocked = null; change.picture = true; }
  }
  for (const b of res.block_exits || []) {
    const l = findExit(b.label, r.exits);
    if (l) r.exits[l].blocked = b.reason;
  }
  for (const e of res.add_exits || []) {
    if (Object.keys(r.exits).length < 9 && !r.exits[e.label]) r.exits[e.label] = { to: null, hint: e.hint || "", blocked: e.blocked || null };
  }

  for (const ref of res.take || []) {
    const id = findId(ref, r.items, state.items);
    if (id) { r.items = r.items.filter((x) => x !== id); state.inventory.push(id); change.picture = true; }
  }
  for (const ref of res.drop || []) {
    const id = findId(ref, state.inventory, state.items);
    if (id) { state.inventory = state.inventory.filter((x) => x !== id); r.items.push(id); change.picture = true; }
  }
  for (const ref of res.remove_items || []) {
    const inv = findId(ref, state.inventory, state.items);
    if (inv) state.inventory = state.inventory.filter((x) => x !== inv);
    else {
      const id = findId(ref, r.items, state.items);
      if (id) { r.items = r.items.filter((x) => x !== id); change.picture = true; }
    }
  }
  for (const t of res.new_items || []) {
    const id = addItem(t);
    if (t.where === "here") { r.items.push(id); change.picture = true; } else state.inventory.push(id);
  }

  for (const c of res.new_characters || []) { r.characters.push(addCharacter(c)); change.picture = true; }
  for (const ref of res.remove_characters || []) {
    const id = findId(ref, r.characters, state.characters);
    if (id) { r.characters = r.characters.filter((x) => x !== id); change.picture = true; }
  }

  for (const fact of res.new_facts || []) if (!state.facts.includes(fact)) state.facts.push(fact);
  if (state.facts.length > 80) state.facts = state.facts.slice(-80);
  for (const [k, v] of Object.entries(res.set_flags || {})) { state.flags[k] = v; change.picture = true; }
  if (res.time && res.time !== state.time) { state.time = res.time; change.picture = true; }
  if (res.goal) state.goal = res.goal;

  // The lighthouse door picture follows its exit.
  if (state.rooms.cliff && !state.rooms.cliff.exits.north?.blocked) state.flags.doorOpen = true;

  if (res.move) {
    let label = findExit(res.move, r.exits);
    if (!label && res.new_room) {
      label = res.move;
      r.exits[label] = { to: null, hint: res.new_room.name, blocked: null };
    }
    if (label) {
      const exit = r.exits[label];
      exit.blocked = null;
      if (!exit.to) {
        const spec = res.new_room || { name: label.replace(/^\w/, (c) => c.toUpperCase()), description: exit.hint || "A quiet, foggy place.", scene: { setting: "meadow", weather: "fog" } };
        exit.to = makeRoom(spec, here, label);
      }
      state.room = exit.to;
      if (!state.visited.includes(exit.to)) state.visited.push(exit.to);
      else state.visited = [...state.visited.filter((v) => v !== exit.to), exit.to];
      change.moved = true;
    }
  }
  return change;
}

// ---------------------------------------------------------------------
//  When the AI can't be reached: simple moves and pick-ups only
// ---------------------------------------------------------------------

function offlineTurn(input) {
  const text = input.toLowerCase().trim().replace(/^(go|walk|head|run)\s+/, "");
  const r = room();
  const label = findExit(text, r.exits);
  if (label) {
    const e = r.exits[label];
    if (e.blocked) return { narration: e.blocked };
    if (!e.to) return { narration: "The fog is too thick to find your way there right now. Try again in a little while." };
    return { narration: state.rooms[e.to].description, move: label };
  }
  const take = text.match(/^(take|get|grab|pick up)\s+(.+)/);
  if (take) {
    const id = findId(take[2].replace(/^the\s+/, ""), r.items, state.items);
    if (id) return { narration: `You take the ${state.items[id].name}.`, take: [id] };
    return { narration: "You don't see that here." };
  }
  if (["i", "inventory"].includes(text)) {
    return { narration: state.inventory.length ? `You are carrying: ${state.inventory.map((i) => state.items[i].name).join(", ")}.` : "Your pockets are empty." };
  }
  if (["l", "look", "look around"].includes(text)) return { narration: describeRoom() };
  return { narration: "The storyteller is resting for a moment, so only simple things work: walking along known paths and picking things up." };
}

function describeRoom() {
  const r = room();
  const here = r.items.map((i) => state.items[i].description);
  return [r.description, ...here].join(" ");
}

function fallbackSuggestions() {
  const r = room();
  const s = [];
  for (const id of r.items) s.push(`take the ${state.items[id].name.split(" ").pop()}`);
  for (const id of r.characters) s.push(`talk to ${state.characters[id].name.split(" ").pop()}`);
  for (const label of Object.keys(r.exits)) s.push(`go ${label}`);
  return s.slice(0, 3);
}

// ---------------------------------------------------------------------
//  One turn
// ---------------------------------------------------------------------

async function turn(input) {
  input = input.trim().slice(0, 200);
  if (!input || busy) return;
  busy = true;
  addLine("you", input);
  setThinking(true);

  const res = (await askAI(input)) || offlineTurn(input);
  const before = state.room;
  const change = apply(res);
  state.turns++;

  setThinking(false);
  if (state.room !== before) addLine("place", room().name);
  if (change.moved || change.picture) showScene();
  addLine("story", res.narration || describeRoom());
  setSuggestions(res.suggestions?.length ? res.suggestions : fallbackSuggestions());
  renderPanels();
  saveGame();
  busy = false;

  if (res.chapter_complete && !state.chapters.includes(res.chapter_complete)) {
    state.chapters.push(res.chapter_complete);
    saveGame();
    setTimeout(() => showChapter(res.chapter_complete, res.narration), 1600);
  } else {
    $("#command").focus({ preventScroll: true });
  }
}

// ---------------------------------------------------------------------
//  Screen
// ---------------------------------------------------------------------

function addLine(kind, text, { store = true } = {}) {
  if (store) state.log.push({ kind, text });
  if (state.log.length > 400) state.log = state.log.slice(-400);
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
  $("#status").hidden = on;
}

function showScene() {
  const stage = $("#scene");
  const next = document.createElement("div");
  next.className = "scene-layer";
  next.innerHTML = Scenes.render(room(), state.room, state);
  stage.insertBefore(next, stage.querySelector(".scene-caption"));
  requestAnimationFrame(() => requestAnimationFrame(() => next.classList.add("in")));
  const old = [...stage.querySelectorAll(".scene-layer")].slice(0, -1);
  setTimeout(() => old.forEach((o) => o.remove()), 900);
  $("#place-name").textContent = room().name;
}

const ICONS = {
  matches: `<svg viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7 9V5.5M7 5.5a1.6 1.6 0 1 1 0 .01" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`,
  key: `<svg viewBox="0 0 24 24"><circle cx="7" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M11 12h10M17 12v3M20 12v2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  oil: `<svg viewBox="0 0 24 24"><path d="M5 9h11v11H5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 9V6h5v3M16 12l4-3" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`,
  any: `<svg viewBox="0 0 24 24"><path d="M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
};

function renderPanels() {
  const r = room();
  $("#goal").textContent = state.goal;

  const exits = $("#exits");
  exits.innerHTML = "";
  for (const [label, e] of Object.entries(r.exits)) {
    const b = document.createElement("button");
    b.className = "chip exit";
    const known = e.to && state.visited.includes(e.to);
    const name = known ? state.rooms[e.to].name : label.replace(/^\w/, (c) => c.toUpperCase());
    b.title = e.blocked || e.hint || "";
    b.innerHTML = `<span class="arrow">${ARROWS[label] || "•"}</span><span>${escapeHtml(name)}</span>${e.blocked ? '<span class="lock" aria-label="blocked">🔒</span>' : !e.to ? '<span class="unknown" aria-label="unexplored">?</span>' : ""}`;
    b.onclick = () => turn(`go ${label}`);
    exits.appendChild(b);
  }

  const inv = $("#inventory");
  inv.innerHTML = "";
  if (!state.inventory.length) inv.innerHTML = `<span class="empty">Nothing yet</span>`;
  for (const id of state.inventory) {
    const it = state.items[id];
    const b = document.createElement("button");
    b.className = "chip item";
    b.title = it.description;
    b.innerHTML = `${ICONS[id] || ICONS.any}<span>${escapeHtml(it.name)}</span>`;
    b.onclick = () => {
      const cmd = $("#command");
      cmd.value = `use the ${it.name} `;
      cmd.focus();
    };
    inv.appendChild(b);
  }
  $("#player-name").textContent = player;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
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

function showChapter(title, text) {
  const picRoom = state.flags.lampLit && state.rooms.cliff ? state.rooms.cliff : room();
  const picId = state.flags.lampLit && state.rooms.cliff ? "cliff" : state.room;
  $("#chapter-scene").innerHTML = Scenes.render(picRoom, picId, state);
  $("#chapter-title").textContent = title;
  $("#chapter-text").textContent = text || "";
  $("#chapter-goal").textContent = state.goal;
  $("#chapter").hidden = false;
  requestAnimationFrame(() => $("#chapter").classList.add("in"));
}

function hideOverlay(el) {
  el.classList.remove("in");
  setTimeout(() => (el.hidden = true), 600);
}

// ---------------------------------------------------------------------
//  Starting, continuing, switching players
// ---------------------------------------------------------------------

function play(s) {
  state = s;
  $("#log").innerHTML = "";
  hideOverlay($("#title"));
  showScene();
  if (state.log.length) {
    for (const l of state.log.slice(-60)) addLine(l.kind, l.text, { store: false });
  } else {
    addLine("story", WORLD.intro);
    addLine("place", room().name);
    addLine("story", describeRoom());
  }
  renderPanels();
  setSuggestions(fallbackSuggestions());
  saveGame();
  $("#command").focus({ preventScroll: true });
}

async function signIn(e) {
  e.preventDefault();
  const name = cleanName($("#name").value);
  if (name.length < 2) {
    $("#name-help").textContent = "Pick a name of at least 2 letters (a to z, numbers).";
    return;
  }
  player = name;
  try { localStorage.setItem("fogwick-player", name); } catch {}
  $("#signin-go").disabled = true;
  $("#name-help").textContent = "Looking for your story…";
  const saved = await loadGame(name);
  $("#signin-go").disabled = false;
  if (saved) {
    $("#signin").hidden = true;
    $("#resume").hidden = false;
    $("#resume-who").textContent = name;
    $("#resume-where").textContent = `${saved.rooms[saved.room].name} · ${Object.keys(saved.rooms).length} places discovered`;
    $("#resume-go").onclick = () => play(saved);
    $("#resume-new").onclick = () => play(newState(name));
  } else {
    play(newState(name));
  }
}

function init() {
  // A picture behind the title screen.
  state = newState("guest");
  showScene();
  let last = "";
  try { last = localStorage.getItem("fogwick-player") || ""; } catch {}
  $("#name").value = last;
  $("#signin").onsubmit = signIn;
  $("#resume-back").onclick = () => { $("#resume").hidden = true; $("#signin").hidden = false; $("#name-help").textContent = ""; };
  $("#keep-going").onclick = () => { hideOverlay($("#chapter")); $("#command").focus(); };
  $("#switch").onclick = () => location.reload();
  $("#restart").onclick = () => { if (confirmRestart()) play(newState(player)); };
  $("#form").onsubmit = (e) => {
    e.preventDefault();
    const v = $("#command").value;
    $("#command").value = "";
    turn(v);
  };
}

function confirmRestart() {
  const b = $("#restart");
  if (b.dataset.armed) return true;
  b.dataset.armed = "1";
  b.textContent = "Erase this world? Click again";
  setTimeout(() => { delete b.dataset.armed; b.textContent = "New story"; }, 2500);
  return false;
}

init();
