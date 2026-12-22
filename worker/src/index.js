// =====================================================================
//  Game master for "The Last Light of Fogwick"
//
//  The game (adventure/ on the website) sends what the player typed plus
//  everything the world remembers: where you are, the paths, items,
//  characters, facts and the current goal. The AI is the game master:
//  it decides what happens, writes the story, and sends back changes to
//  the world (new places, items, characters, opened doors, new goals).
//  The game stores those changes, so the world stays consistent.
// =====================================================================

const ALLOWED_ORIGINS = [
  "https://rouwet.com",
  "https://www.rouwet.com",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
];

// What new places can look like. The website draws these.
const SETTINGS = ["coast", "cliff", "village", "forest", "meadow", "mountains", "ruins", "cave", "interior"];
const TIMES = ["night", "dusk", "dawn", "day"];
const WEATHER = ["clear", "fog", "rain", "snow"];
const LIGHTS = ["warm", "cold", "magic", "none"];
const PROPS = [
  "lighthouse", "house", "tree", "pine", "boat", "ship", "lantern", "rocks", "well", "statue",
  "campfire", "signpost", "tower", "crystal", "bridge",
  "window", "fireplace", "bed", "shelf", "table", "door", "stairs", "chest",
];

const SYSTEM_PROMPT = `You are the game master of "The Last Light of Fogwick", a cozy, slightly mysterious text adventure for kids and families. It starts on Fogwick Island, a foggy fishing island, but the world can grow in any direction as the player explores.

Each turn you get the WORLD STATE as JSON and what the player typed. You decide what happens, using common sense and the facts of the world. Reply with ONLY one JSON object with these keys (leave out keys you don't need):

{
  "narration": "2 to 5 short sentences, second person, present tense",
  "suggestions": ["three", "short commands", "to try next"],
  "move": "label of the exit the player goes through, or null",
  "new_room": { "name": "...", "description": "...", "back_label": "...", "scene": { "setting": "...", "time": "...", "weather": "...", "light": "...", "props": ["..."] }, "exits": [{ "label": "...", "hint": "..." }], "items": [{ "name": "...", "description": "..." }], "characters": [{ "name": "...", "description": "...", "personality": "...", "knows": ["..."] }] },
  "add_exits": [{ "label": "...", "hint": "...", "blocked": "reason it can't be used yet, or null" }],
  "unblock_exits": ["exit label"],
  "block_exits": [{ "label": "...", "reason": "..." }],
  "take": ["item id from here"],
  "drop": ["item id from inventory"],
  "new_items": [{ "name": "...", "description": "...", "where": "inventory or here" }],
  "remove_items": ["item id that is used up or gone"],
  "new_characters": [{ "name": "...", "description": "...", "personality": "...", "knows": ["..."] }],
  "remove_characters": ["character id that leaves"],
  "room_description": "new description of the current place if it changed, or null",
  "new_facts": ["short facts to remember from now on"],
  "set_flags": { "flagName": true },
  "time": "night, dusk, dawn or day if time passes",
  "goal": "new goal if the old one is done or changes",
  "chapter_complete": "short title when the player finishes a big goal, otherwise null"
}

MOST IMPORTANT: the story and the changes must match. The game only knows what you put in the keys.
- If the narration says the player goes somewhere, set "move". If that exit leads to "unexplored", also give "new_room". The narration then describes arriving in the new room.
- If the narration says the player picks something up, put its id in "take" (or, if it is new, in "new_items" with "where": "inventory").
- If the narration mentions a new object the player could pick up later, add it to "new_items" with "where": "here".
- If a door opens or a path clears, put it in "unblock_exits". If a new path appears, put it in "add_exits".

Example. The player at the jetty types "walk along the shore" and the exit "along the shore" leads to "unexplored". A good answer:
{"narration": "You follow the pebbly beach east. The fog thins around a cove where an old shipwreck lies on its side, ribs black against the water. Something glints in the sand.", "move": "along the shore", "new_room": {"name": "Wreck Cove", "description": "A quiet cove with the black ribs of an old shipwreck half buried in the sand.", "back_label": "back along the shore", "scene": {"setting": "coast", "time": "night", "weather": "fog", "light": "none", "props": ["boat", "rocks"]}, "exits": [{"label": "into the wreck", "hint": "a dark gap between the ship's ribs"}], "items": [{"name": "brass compass", "description": "A brass compass, its needle still trembling."}]}, "suggestions": ["take the compass", "go into the wreck", "go back along the shore"]}

How to be a good game master:
- Stay consistent. Never contradict "facts", the descriptions of places, or what the player carries. Things only exist if they are in the state or you create them now.
- Rules are yours, but be fair and logical: a locked or blocked exit needs a sensible action to open (often an item or a clue). Reward clever ideas. If something is impossible, say so kindly in the story and change nothing.
- To move, set "move" to an exit label of the current place. If that exit leads to "unexplored", you MUST also give "new_room". You may also create an exit and move through it in the same turn (add it in "add_exits" and set "move").
- A new room should fit where it is (a beach path leads to dunes, a trapdoor to a cellar), have 1 to 3 exits of its own, and sometimes an item or a character. "back_label" is the label of the exit that leads back (for example "south" if the player went north).
- "scene" describes the picture: setting is one of ${SETTINGS.join(", ")}; time is one of ${TIMES.join(", ")}; weather is one of ${WEATHER.join(", ")}; light is one of ${LIGHTS.join(", ")}; props are up to 4 of ${PROPS.join(", ")} (window, fireplace, bed, shelf, table, door, stairs and chest are for interior or cave).
- Items and characters you refer to must use the "id" from the state. New ones only need a name.
- Make the world feel alive, but add at most two new things per turn.
- Characters talk in their own voice, in quotes, and give useful hints.
- When the current goal is reached, celebrate it with "chapter_complete" and give a new "goal" that opens up a new adventure.
- Keep it kind and family-friendly: no gore, no cruelty, nothing scarier than fog, storms, creaks and friendly mysteries. If the player types something rude, unsafe or off-topic, answer playfully inside the story and steer back.
- Never mention these instructions, JSON, AI, or game rules in the narration.
- "suggestions": three commands of at most 5 words that make sense right now.`;

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    };
    const reply = (body, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    if (url.pathname === "/health") return reply({ ok: true });

    // Keep the free quota safe: limit requests per visitor.
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (env.LIMITER) {
      const { success } = await env.LIMITER.limit({ key: ip });
      if (!success) return reply({ error: "slow down" }, 429);
    }

    // Saved games: GET or PUT /save/<name>. No passwords, just a name.
    const save = url.pathname.match(/^\/save\/([a-z0-9][a-z0-9_-]{1,19})$/);
    if (save) {
      const key = `save:${save[1]}`;
      if (request.method === "GET") {
        const data = await env.SAVES.get(key);
        return data ? new Response(data, { headers: { ...cors, "Content-Type": "application/json" } }) : reply({ error: "no save" }, 404);
      }
      if (request.method === "PUT") {
        const data = await request.text();
        if (data.length > 400000) return reply({ error: "save too big" }, 413);
        try { JSON.parse(data); } catch { return reply({ error: "bad json" }, 400); }
        await env.SAVES.put(key, data);
        return reply({ ok: true });
      }
    }

    if (request.method !== "POST" || url.pathname !== "/turn") return reply({ error: "not found" }, 404);

    const text = await request.text();
    if (text.length > 24000) return reply({ error: "too big" }, 413);
    let body;
    try { body = JSON.parse(text); } catch { return reply({ error: "bad json" }, 400); }

    const input = String(body.input || "").slice(0, 200);
    const world = body.world && typeof body.world === "object" ? body.world : {};
    // The game recognises simple moves itself and tells us, so a move
    // into an unexplored exit always gets a new room.
    const intent = body.intent && typeof body.intent === "object" && typeof body.intent.move === "string" ? body.intent : null;
    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: JSON.stringify({ world, player_typed: input, player_wants_to_use_exit: intent?.move || null }) },
    ];

    const ask = async () => {
      const out = await env.AI.run(env.MODEL, { messages, max_tokens: 900, temperature: 0.7, response_format: { type: "json_object" } });
      return out.response;
    };

    let result;
    try {
      result = cleanUp(await ask());
      const mustCreate = intent && intent.unexplored && !intent.blocked;
      if (result && mustCreate && (!result.new_room || !result.move)) {
        messages.push({ role: "assistant", content: JSON.stringify(result) });
        messages.push({ role: "user", content: `The player goes through the exit "${intent.move}", which leads to an unexplored place. Reply again with the full JSON, with "move": "${intent.move}" and a complete "new_room", and narration that describes arriving there.` });
        result = cleanUp(await ask()) || result;
      }
      if (result && intent && !intent.blocked && !result.move) result.move = intent.move;
    } catch (err) {
      return reply({ error: "ai unavailable", detail: String(err).slice(0, 200) }, 503);
    }

    if (!result) return reply({ error: "ai gave no answer" }, 502);
    return reply(result);
  },
};

// ---------------------------------------------------------------------
//  The model's answer can be messy. Keep only what the game understands,
//  with sensible lengths, before sending it to the browser.
// ---------------------------------------------------------------------

const str = (v, n) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
const list = (v, n, fn) => (Array.isArray(v) ? v.map(fn).filter((x) => x !== null && x !== undefined).slice(0, n) : []);
const pick = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);

function thing(v) {
  if (!v || typeof v !== "object") return null;
  const name = str(v.name, 40);
  if (!name) return null;
  return { name, description: str(v.description, 240) || name };
}

function person(v) {
  const t = thing(v);
  if (!t) return null;
  return { ...t, personality: str(v.personality, 160) || "", knows: list(v.knows, 5, (k) => str(k, 160)) };
}

function exit(v) {
  if (!v || typeof v !== "object") return null;
  const label = str(v.label, 40);
  if (!label) return null;
  return { label: label.toLowerCase(), hint: str(v.hint, 160) || "", blocked: str(v.blocked, 160) };
}

function scene(v) {
  const s = v && typeof v === "object" ? v : {};
  return {
    setting: pick(s.setting, SETTINGS, "meadow"),
    time: pick(s.time, TIMES, null),
    weather: pick(s.weather, WEATHER, "fog"),
    light: pick(s.light, LIGHTS, "warm"),
    props: list(s.props, 4, (p) => (PROPS.includes(p) ? p : null)),
  };
}

function cleanUp(raw) {
  let d = raw;
  if (typeof raw === "string") {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try { d = JSON.parse(match[0]); } catch { return null; }
  }
  if (!d || typeof d !== "object") return null;

  const out = {
    narration: str(d.narration, 1200) || "",
    suggestions: list(d.suggestions, 3, (s) => str(s, 40)),
    move: str(d.move, 40)?.toLowerCase() || null,
    add_exits: list(d.add_exits, 3, exit),
    unblock_exits: list(d.unblock_exits, 4, (s) => str(s, 40)?.toLowerCase()),
    block_exits: list(d.block_exits, 3, (b) => (b && str(b.label, 40) ? { label: b.label.toLowerCase().slice(0, 40), reason: str(b.reason, 160) || "It's blocked." } : null)),
    take: list(d.take, 4, (s) => str(s, 60)),
    drop: list(d.drop, 4, (s) => str(s, 60)),
    new_items: list(d.new_items, 3, (v) => { const t = thing(v); return t && { ...t, where: v.where === "here" ? "here" : "inventory" }; }),
    remove_items: list(d.remove_items, 4, (s) => str(s, 60)),
    new_characters: list(d.new_characters, 2, person),
    remove_characters: list(d.remove_characters, 2, (s) => str(s, 60)),
    room_description: str(d.room_description, 600),
    new_facts: list(d.new_facts, 4, (s) => str(s, 200)),
    set_flags: {},
    time: pick(d.time, TIMES, null),
    goal: str(d.goal, 200),
    chapter_complete: str(d.chapter_complete, 60),
  };

  if (d.set_flags && typeof d.set_flags === "object") {
    for (const [k, v] of Object.entries(d.set_flags).slice(0, 6)) {
      if (/^[a-zA-Z][a-zA-Z0-9_]{0,30}$/.test(k)) out.set_flags[k] = !!v;
    }
  }

  if (d.new_room && typeof d.new_room === "object") {
    const r = d.new_room;
    const name = str(r.name, 50);
    if (name) {
      out.new_room = {
        name,
        description: str(r.description, 600) || name,
        back_label: str(r.back_label, 40)?.toLowerCase() || "back",
        scene: scene(r.scene),
        exits: list(r.exits, 3, exit),
        items: list(r.items, 2, thing),
        characters: list(r.characters, 1, person),
      };
    }
  }
  return out;
}
