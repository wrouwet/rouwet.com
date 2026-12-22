// =====================================================================
//  COMPOSER: draws pictures for places the AI invents.
//
//  The AI describes a place as { setting, time, weather, light, props }.
//  This file turns that into an SVG in the same style as the hand-drawn
//  scenes: layered silhouettes, soft fog, warm or cold light.
//  To add a new kind of prop: add a function to PROPS below, and add its
//  name to the PROPS list in worker/src/index.js so the AI can use it.
// =====================================================================

const Composer = (() => {
  const W = 1600;
  const H = 900;
  let counter = 0;

  function rng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  const f = (n) => n.toFixed(1);

  // Colours for each time of day.
  const PALETTES = {
    night: {
      sky: [[0, "#060c18"], [0.5, "#132039"], [0.85, "#2d4163"], [1, "#4b5f84"]],
      far: "#1d2a44", mid: "#141e33", near: "#0b1322",
      sea: ["#22355a", "#070d19"], ground: ["#151c2a", "#070b12"],
      stars: 110, moon: true, sun: null, fog: "#c9d4e8", rim: "#9fb3d8", window: "#ffc96b",
    },
    dusk: {
      sky: [[0, "#1a1430"], [0.45, "#4a3358"], [0.8, "#b06a5e"], [1, "#eaa06e"]],
      far: "#4a3550", mid: "#2e2138", near: "#170f1f",
      sea: ["#7a5262", "#160e1c"], ground: ["#22172a", "#0c0810"],
      stars: 25, moon: false, sun: { y: 560, r: 70, color: "#ffc07a" }, fog: "#e6c3c0", rim: "#f0a37a", window: "#ffc96b",
    },
    dawn: {
      sky: [[0, "#24335a"], [0.5, "#7d7ea3"], [0.85, "#e0b4a4"], [1, "#f6d2a8"]],
      far: "#6d6f90", mid: "#454a6e", near: "#23263f",
      sea: ["#8c90b2", "#262b45"], ground: ["#2b2e46", "#12141f"],
      stars: 8, moon: false, sun: { y: 590, r: 60, color: "#ffe3b0" }, fog: "#eee4ea", rim: "#ffd7b0", window: "#ffd58a",
    },
    day: {
      sky: [[0, "#4f86c0"], [0.6, "#9cc4e4"], [1, "#e2eef5"]],
      far: "#8ba6b8", mid: "#5f7f6e", near: "#2f4a3b",
      sea: ["#5c94bc", "#1e4a68"], ground: ["#4a6a48", "#1f3123"],
      stars: 0, moon: false, sun: { y: 150, r: 50, color: "#fff6d8" }, fog: "#ffffff", rim: "#fff1cf", window: "#f7e7b5",
    },
  };

  const GLOWS = {
    warm: ["#ffe6b0", "#ffb950", "#ff9a2e"],
    cold: ["#e2f0ff", "#9cc8ff", "#5d8fe0"],
    magic: ["#e9fff8", "#7ff0d6", "#9b7bff"],
    none: ["#ffe6b0", "#ffb950", "#ff9a2e"],
  };

  // -------------------------------------------------------------------
  //  Small helpers
  // -------------------------------------------------------------------

  function grad(id, stops, horizontal = false) {
    const dir = horizontal ? 'x1="0" y1="0" x2="1" y2="0"' : 'x1="0" y1="0" x2="0" y2="1"';
    return `<linearGradient id="${id}" ${dir}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;
  }

  function defs(u, P, light) {
    const g = GLOWS[light] || GLOWS.warm;
    const blur = (id, d) => `<filter id="${u}${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${d}"/></filter>`;
    return `<defs>
      ${blur("b3", 3)}${blur("b12", 12)}${blur("b30", 30)}
      ${grad(`${u}sky`, P.sky)}
      ${grad(`${u}sea`, [[0, P.sea[0]], [1, P.sea[1]]])}
      ${grad(`${u}ground`, [[0, P.ground[0]], [1, P.ground[1]]])}
      <radialGradient id="${u}glow"><stop offset="0" stop-color="${g[0]}" stop-opacity=".95"/><stop offset=".25" stop-color="${g[1]}" stop-opacity=".45"/><stop offset=".6" stop-color="${g[2]}" stop-opacity=".12"/><stop offset="1" stop-color="${g[2]}" stop-opacity="0"/></radialGradient>
      <radialGradient id="${u}fire"><stop offset="0" stop-color="#ffe6b0" stop-opacity=".95"/><stop offset=".25" stop-color="#ffb950" stop-opacity=".45"/><stop offset=".6" stop-color="#ff9a2e" stop-opacity=".12"/><stop offset="1" stop-color="#ff8a1e" stop-opacity="0"/></radialGradient>
      <radialGradient id="${u}magic"><stop offset="0" stop-color="#e9fff8" stop-opacity=".9"/><stop offset=".3" stop-color="#7ff0d6" stop-opacity=".4"/><stop offset="1" stop-color="#9b7bff" stop-opacity="0"/></radialGradient>
      <radialGradient id="${u}sun"><stop offset="0" stop-color="${P.sun?.color || "#fff"}" stop-opacity=".9"/><stop offset=".2" stop-color="${P.sun?.color || "#fff"}" stop-opacity=".35"/><stop offset="1" stop-color="${P.sun?.color || "#fff"}" stop-opacity="0"/></radialGradient>
      <radialGradient id="${u}moonglow"><stop offset="0" stop-color="#dfe8ff" stop-opacity=".5"/><stop offset=".4" stop-color="#b9c8ec" stop-opacity=".12"/><stop offset="1" stop-color="#b9c8ec" stop-opacity="0"/></radialGradient>
      <radialGradient id="${u}vignette" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
      ${grad(`${u}crystal`, [[0, "#c9fff1"], [0.5, "#5fd4c0"], [1, "#4a3fa0"]])}
    </defs>`;
  }

  const glow = (u, x, y, r, op = 1, cls = "", id = "glow") =>
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${u}${id})" opacity="${op}"${cls ? ` class="${cls}"` : ""}/>`;

  function stars(r, count, maxY) {
    let s = "";
    for (let i = 0; i < count; i++) {
      const y = r() * maxY;
      const op = (0.25 + r() * 0.6) * (1 - y / (maxY * 1.3));
      const tw = r() < 0.3 ? ` class="twinkle" style="animation-delay:${f(r() * 6)}s"` : "";
      s += `<circle cx="${f(r() * W)}" cy="${f(y)}" r="${f(r() < 0.08 ? 1.9 : 0.6 + r() * 1.1)}" fill="#eef2ff" opacity="${op.toFixed(2)}"${tw}/>`;
    }
    return s;
  }

  function fogBand(u, r, y, opacity, color, cls) {
    let e = "";
    for (let i = 0; i < 7; i++) {
      e += `<ellipse cx="${f(-200 + i * 320 + r() * 120)}" cy="${f(y + (r() - 0.5) * 60)}" rx="${f(260 + r() * 160)}" ry="${f(40 + r() * 40)}" fill="${color}"/>`;
    }
    return `<g class="fog ${cls}" opacity="${opacity}" filter="url(#${u}b30)">${e}</g>`;
  }

  function sparkle(x, y, s = 1) {
    return `<g class="sparkle" transform="translate(${f(x)} ${f(y)}) scale(${s})">
      <circle r="16" fill="#ffe8b0" opacity=".25" class="sparkle-halo"/>
      <path d="M0-14 C1.5-3 3-1.5 14 0 C3 1.5 1.5 3 0 14 C-1.5 3-3 1.5-14 0 C-3-1.5-1.5-3 0-14Z" fill="#fff6dc"/>
    </g>`;
  }

  // A rolling ridge line across the picture.
  function ridge(r, baseY, amp, steps, color, extra = "") {
    let d = `M0 ${H} L0 ${f(baseY)}`;
    let prev = baseY;
    for (let i = 1; i <= steps; i++) {
      const x = (W / steps) * i;
      const y = baseY + (r() - 0.5) * amp;
      const cx = x - W / steps / 2;
      d += ` Q${f(cx)} ${f((prev + y) / 2 - amp * 0.3 * r())} ${f(x)} ${f(y)}`;
      prev = y;
    }
    return `<path d="${d} L${W} ${H} Z" fill="${color}" ${extra}/>`;
  }

  // -------------------------------------------------------------------
  //  Props: things standing in the picture. (x, y) is where they touch
  //  the ground, s is their size.
  // -------------------------------------------------------------------

  function person(C, x, y, s) {
    const c = C.near;
    return `<g>
      <path d="M${f(x - 26 * s)} ${f(y)} C${f(x - 24 * s)} ${f(y - 60 * s)} ${f(x - 20 * s)} ${f(y - 100 * s)} ${f(x)} ${f(y - 112 * s)} C${f(x + 20 * s)} ${f(y - 100 * s)} ${f(x + 24 * s)} ${f(y - 60 * s)} ${f(x + 26 * s)} ${f(y)} Z" fill="${c}"/>
      <circle cx="${f(x)}" cy="${f(y - 126 * s)}" r="${f(16 * s)}" fill="${c}"/>
      <path d="M${f(x - 18 * s)} ${f(y - 120 * s)} Q${f(x)} ${f(y - 156 * s)} ${f(x + 18 * s)} ${f(y - 120 * s)}" fill="${c}"/>
      <path d="M${f(x - 20 * s)} ${f(y - 96 * s)} C${f(x - 24 * s)} ${f(y - 60 * s)} ${f(x - 25 * s)} ${f(y - 30 * s)} ${f(x - 26 * s)} ${f(y)}" stroke="${C.rim}" stroke-opacity=".35" stroke-width="2" fill="none"/>
    </g>`;
  }

  const PROPS = {
    house(u, C, x, y, s) {
      const w = 230 * s, h = 150 * s;
      const lit = C.light !== "none";
      const win = (wx, wy) => `${lit ? glow(u, wx, wy, 60 * s, 0.6) : ""}<rect x="${f(wx - 14 * s)}" y="${f(wy - 18 * s)}" width="${f(28 * s)}" height="${f(36 * s)}" rx="2" fill="${lit ? C.window : C.mid}"/><path d="M${f(wx)} ${f(wy - 18 * s)} V${f(wy + 18 * s)} M${f(wx - 14 * s)} ${f(wy)} H${f(wx + 14 * s)}" stroke="${C.near}" stroke-width="${f(3 * s)}"/>`;
      return `<g>
        <rect x="${f(x + w * 0.18)}" y="${f(y - h - 90 * s)}" width="${f(26 * s)}" height="${f(60 * s)}" fill="${C.near}"/>
        <path d="M${f(x - w / 2)} ${f(y)} V${f(y - h)} L${f(x)} ${f(y - h - 100 * s)} L${f(x + w / 2)} ${f(y - h)} V${f(y)} Z" fill="${C.near}"/>
        ${win(x - w * 0.24, y - h * 0.55)}${win(x + w * 0.24, y - h * 0.55)}
        <path d="M${f(x - 20 * s)} ${f(y)} V${f(y - 50 * s)} a${f(20 * s)} ${f(20 * s)} 0 0 1 ${f(40 * s)} 0 V${f(y)}Z" fill="#05080f"/>
      </g>`;
    },

    tree(u, C, x, y, s, r) {
      const c = C.near;
      let leaves = "";
      for (let i = 0; i < 6; i++) {
        leaves += `<circle cx="${f(x + (r() - 0.5) * 150 * s)}" cy="${f(y - 230 * s + (r() - 0.5) * 110 * s)}" r="${f((60 + r() * 40) * s)}" fill="${c}"/>`;
      }
      return `<g><path d="M${f(x - 12 * s)} ${f(y)} L${f(x - 7 * s)} ${f(y - 170 * s)} L${f(x + 7 * s)} ${f(y - 170 * s)} L${f(x + 14 * s)} ${f(y)} Z" fill="${c}"/>${leaves}</g>`;
    },

    pine(u, C, x, y, s) {
      return pineShape(x, y, 300 * s, C.near);
    },

    boat(u, C, x, y, s) {
      return `<g>
        <ellipse cx="${f(x)}" cy="${f(y + 6 * s)}" rx="${f(150 * s)}" ry="${f(12 * s)}" fill="#03060c" opacity=".4"/>
        <path d="M${f(x - 140 * s)} ${f(y - 30 * s)} Q${f(x)} ${f(y + 30 * s)} ${f(x + 140 * s)} ${f(y - 30 * s)} L${f(x + 120 * s)} ${f(y)} Q${f(x)} ${f(y + 40 * s)} ${f(x - 116 * s)} ${f(y)} Z" fill="${C.near}"/>
        <path d="M${f(x - 140 * s)} ${f(y - 30 * s)} Q${f(x)} ${f(y + 30 * s)} ${f(x + 140 * s)} ${f(y - 30 * s)}" stroke="${C.rim}" stroke-opacity=".4" stroke-width="2.5" fill="none"/>
      </g>`;
    },

    ship(u, C, x, y, s) {
      const c = C.near;
      const lit = C.light !== "none";
      return `<g>
        <ellipse cx="${f(x)}" cy="${f(y + 8 * s)}" rx="${f(260 * s)}" ry="${f(16 * s)}" fill="#03060c" opacity=".4"/>
        <path d="M${f(x - 250 * s)} ${f(y - 70 * s)} L${f(x + 260 * s)} ${f(y - 70 * s)} L${f(x + 200 * s)} ${f(y)} L${f(x - 210 * s)} ${f(y)} Z" fill="${c}"/>
        <path d="M${f(x - 40 * s)} ${f(y - 70 * s)} V${f(y - 400 * s)} M${f(x + 120 * s)} ${f(y - 70 * s)} V${f(y - 330 * s)}" stroke="${c}" stroke-width="${f(8 * s)}"/>
        <path d="M${f(x - 36 * s)} ${f(y - 380 * s)} Q${f(x + 60 * s)} ${f(y - 280 * s)} ${f(x - 36 * s)} ${f(y - 120 * s)} Z" fill="${C.mid}" opacity=".95"/>
        <path d="M${f(x - 44 * s)} ${f(y - 370 * s)} Q${f(x - 160 * s)} ${f(y - 270 * s)} ${f(x - 44 * s)} ${f(y - 130 * s)} Z" fill="${C.mid}" opacity=".8"/>
        <path d="M${f(x + 124 * s)} ${f(y - 310 * s)} Q${f(x + 210 * s)} ${f(y - 230 * s)} ${f(x + 124 * s)} ${f(y - 110 * s)} Z" fill="${C.mid}" opacity=".9"/>
        ${lit ? `${glow(u, x + 230 * s, y - 90 * s, 70 * s, 0.9, "flicker")}<circle cx="${f(x + 230 * s)}" cy="${f(y - 90 * s)}" r="${f(6 * s)}" fill="${C.window}"/>` : ""}
      </g>`;
    },

    lantern(u, C, x, y, s) {
      const lit = C.light !== "none";
      return `<g>
        ${lit ? glow(u, x, y - 330 * s, 280 * s, 0.85, "flicker-slow") : ""}
        <rect x="${f(x - 6 * s)}" y="${f(y - 300 * s)}" width="${f(12 * s)}" height="${f(300 * s)}" fill="${C.near}"/>
        <path d="M${f(x - 22 * s)} ${f(y - 360 * s)} H${f(x + 22 * s)} L${f(x + 16 * s)} ${f(y - 304 * s)} H${f(x - 16 * s)} Z" fill="${lit ? "#ffd98f" : C.mid}" stroke="${C.near}" stroke-width="${f(4 * s)}"/>
        <path d="M${f(x - 26 * s)} ${f(y - 360 * s)} H${f(x + 26 * s)} L${f(x)} ${f(y - 382 * s)} Z" fill="${C.near}"/>
      </g>`;
    },

    rocks(u, C, x, y, s) {
      return `<g fill="${C.near}">
        <path d="M${f(x - 150 * s)} ${f(y)} Q${f(x - 140 * s)} ${f(y - 90 * s)} ${f(x - 60 * s)} ${f(y - 100 * s)} Q${f(x)} ${f(y - 80 * s)} ${f(x + 10 * s)} ${f(y)} Z"/>
        <path d="M${f(x - 30 * s)} ${f(y)} Q${f(x - 10 * s)} ${f(y - 140 * s)} ${f(x + 70 * s)} ${f(y - 130 * s)} Q${f(x + 150 * s)} ${f(y - 100 * s)} ${f(x + 160 * s)} ${f(y)} Z"/>
        <path d="M${f(x - 60 * s)} ${f(y - 100 * s)} Q${f(x - 20 * s)} ${f(y - 110 * s)} ${f(x)} ${f(y - 80 * s)}" stroke="${C.rim}" stroke-opacity=".25" stroke-width="2" fill="none"/>
      </g>`;
    },

    well(u, C, x, y, s) {
      const c = C.near;
      return `<g>
        <path d="M${f(x - 80 * s)} ${f(y)} V${f(y - 80 * s)} Q${f(x)} ${f(y - 100 * s)} ${f(x + 80 * s)} ${f(y - 80 * s)} V${f(y)} Z" fill="${c}"/>
        <path d="M${f(x - 80 * s)} ${f(y - 50 * s)} Q${f(x)} ${f(y - 66 * s)} ${f(x + 80 * s)} ${f(y - 50 * s)}" stroke="${C.rim}" stroke-opacity=".2" stroke-width="2" fill="none"/>
        <path d="M${f(x - 70 * s)} ${f(y - 88 * s)} V${f(y - 220 * s)} M${f(x + 70 * s)} ${f(y - 88 * s)} V${f(y - 220 * s)}" stroke="${c}" stroke-width="${f(10 * s)}"/>
        <path d="M${f(x - 110 * s)} ${f(y - 210 * s)} L${f(x)} ${f(y - 280 * s)} L${f(x + 110 * s)} ${f(y - 210 * s)} Z" fill="${c}"/>
        <path d="M${f(x)} ${f(y - 220 * s)} V${f(y - 150 * s)}" stroke="${C.rim}" stroke-opacity=".35" stroke-width="2"/>
        <rect x="${f(x - 14 * s)}" y="${f(y - 150 * s)}" width="${f(28 * s)}" height="${f(24 * s)}" fill="${c}"/>
      </g>`;
    },

    statue(u, C, x, y, s) {
      return `<g>
        <rect x="${f(x - 60 * s)}" y="${f(y - 70 * s)}" width="${f(120 * s)}" height="${f(70 * s)}" fill="${C.near}"/>
        <rect x="${f(x - 72 * s)}" y="${f(y - 82 * s)}" width="${f(144 * s)}" height="${f(14 * s)}" fill="${C.near}"/>
        ${person(C, x, y - 82 * s, 1.5 * s)}
      </g>`;
    },

    campfire(u, C, x, y, s) {
      return `<g>
        ${glow(u, x, y - 40 * s, 340 * s, 0.9, "flicker-slow", "fire")}
        <ellipse cx="${f(x)}" cy="${f(y + 4 * s)}" rx="${f(220 * s)}" ry="${f(30 * s)}" fill="#ffb54d" opacity=".12" filter="url(#${u}b12)"/>
        <path d="M${f(x - 60 * s)} ${f(y)} L${f(x + 50 * s)} ${f(y - 24 * s)} M${f(x - 50 * s)} ${f(y - 24 * s)} L${f(x + 60 * s)} ${f(y)}" stroke="#2a1a10" stroke-width="${f(14 * s)}" stroke-linecap="round"/>
        <path d="M${f(x - 34 * s)} ${f(y - 14 * s)} Q${f(x - 30 * s)} ${f(y - 70 * s)} ${f(x)} ${f(y - 110 * s)} Q${f(x + 10 * s)} ${f(y - 60 * s)} ${f(x + 34 * s)} ${f(y - 14 * s)} Z" fill="#ff9a3c" class="flame-c"/>
        <path d="M${f(x - 16 * s)} ${f(y - 14 * s)} Q${f(x - 10 * s)} ${f(y - 50 * s)} ${f(x + 2 * s)} ${f(y - 70 * s)} Q${f(x + 8 * s)} ${f(y - 40 * s)} ${f(x + 16 * s)} ${f(y - 14 * s)} Z" fill="#ffe0a0" class="flame-c"/>
      </g>`;
    },

    signpost(u, C, x, y, s) {
      const c = C.near;
      return `<g>
        <rect x="${f(x - 6 * s)}" y="${f(y - 220 * s)}" width="${f(12 * s)}" height="${f(220 * s)}" fill="${c}"/>
        <path d="M${f(x - 8 * s)} ${f(y - 210 * s)} H${f(x + 100 * s)} L${f(x + 122 * s)} ${f(y - 190 * s)} L${f(x + 100 * s)} ${f(y - 170 * s)} H${f(x - 8 * s)} Z" fill="${c}"/>
        <path d="M${f(x + 8 * s)} ${f(y - 150 * s)} H${f(x - 90 * s)} L${f(x - 112 * s)} ${f(y - 130 * s)} L${f(x - 90 * s)} ${f(y - 110 * s)} H${f(x + 8 * s)} Z" fill="${c}"/>
      </g>`;
    },

    tower(u, C, x, y, s) {
      const c = C.near;
      const w = 70 * s, h = 380 * s;
      const lit = C.light !== "none";
      let crenel = "";
      for (let i = 0; i < 5; i++) crenel += `<rect x="${f(x - w - 6 * s + i * 32 * s)}" y="${f(y - h - 26 * s)}" width="${f(18 * s)}" height="${f(26 * s)}" fill="${c}"/>`;
      return `<g>
        <path d="M${f(x - w)} ${f(y)} V${f(y - h)} H${f(x + w)} V${f(y)} Z" fill="${c}"/>
        <rect x="${f(x - w - 6 * s)}" y="${f(y - h - 6 * s)}" width="${f(2 * w + 12 * s)}" height="${f(12 * s)}" fill="${c}"/>${crenel}
        ${lit ? glow(u, x, y - h * 0.7, 70 * s, 0.8) : ""}
        <path d="M${f(x - 10 * s)} ${f(y - h * 0.62)} V${f(y - h * 0.74)} a${f(10 * s)} ${f(10 * s)} 0 0 1 ${f(20 * s)} 0 V${f(y - h * 0.62)} Z" fill="${lit ? C.window : "#05080f"}"/>
        <path d="M${f(x - 22 * s)} ${f(y)} V${f(y - 60 * s)} a${f(22 * s)} ${f(22 * s)} 0 0 1 ${f(44 * s)} 0 V${f(y)} Z" fill="#05080f"/>
      </g>`;
    },

    crystal(u, C, x, y, s) {
      const shards = [[-50, 120, -14], [0, 200, 0], [46, 140, 12], [-22, 90, -24], [26, 80, 26]];
      return `<g>
        ${glow(u, x, y - 100 * s, 300 * s, 0.9, "pulse", "magic")}
        ${shards.map(([dx, h, tilt]) => `<path d="M${f(x + dx * s - 20 * s)} ${f(y)} L${f(x + dx * s + tilt * s)} ${f(y - h * s)} L${f(x + dx * s + 20 * s)} ${f(y)} Z" fill="url(#${u}crystal)" opacity=".92"/>`).join("")}
        <path d="M${f(x - 6 * s)} ${f(y - 30 * s)} L${f(x)} ${f(y - 190 * s)}" stroke="#ffffff" stroke-opacity=".6" stroke-width="${f(3 * s)}"/>
      </g>`;
    },

    bridge(u, C, x, y, s) {
      const c = C.near;
      const w = 320 * s;
      let posts = "";
      for (let i = 0; i <= 6; i++) {
        const px = x - w / 2 + (w / 6) * i;
        const arc = Math.sin((Math.PI * i) / 6) * 50 * s;
        posts += `<rect x="${f(px - 3 * s)}" y="${f(y - arc - 60 * s)}" width="${f(6 * s)}" height="${f(60 * s)}" fill="${c}"/>`;
      }
      return `<g>
        <path d="M${f(x - w / 2)} ${f(y)} Q${f(x)} ${f(y - 100 * s)} ${f(x + w / 2)} ${f(y)} L${f(x + w / 2)} ${f(y + 14 * s)} Q${f(x)} ${f(y - 86 * s)} ${f(x - w / 2)} ${f(y + 14 * s)} Z" fill="${c}"/>
        ${posts}
        <path d="M${f(x - w / 2)} ${f(y - 60 * s)} Q${f(x)} ${f(y - 160 * s)} ${f(x + w / 2)} ${f(y - 60 * s)}" stroke="${c}" stroke-width="${f(5 * s)}" fill="none"/>
      </g>`;
    },

    lighthouse(u, C, x, y, s, r, state) {
      return Scenes.lighthouse(u, x, y, 420 * s, !!state.flags.lampLit);
    },

    // ----- inside -----

    window(u, C, x, y, s) {
      const top = y - 470 * s, w = 220 * s, h = 230 * s;
      return `<g>
        <rect x="${f(x - w / 2)}" y="${f(top)}" width="${f(w)}" height="${f(h)}" fill="url(#${u}sky)"/>
        ${C.time === "night" ? `<circle cx="${f(x + w * 0.2)}" cy="${f(top + h * 0.3)}" r="${f(16 * s)}" fill="#e8eefb" opacity=".9"/>` : ""}
        <path d="M${f(x - w / 2)} ${f(top)} H${f(x + w / 2)} V${f(top + h)} H${f(x - w / 2)} Z M${f(x)} ${f(top)} V${f(top + h)} M${f(x - w / 2)} ${f(top + h / 2)} H${f(x + w / 2)}" stroke="${C.near}" stroke-width="${f(12 * s)}" fill="none"/>
        <rect x="${f(x - w / 2 - 14 * s)}" y="${f(top + h)}" width="${f(w + 28 * s)}" height="${f(14 * s)}" fill="${C.near}"/>
      </g>`;
    },

    fireplace(u, C, x, y, s) {
      return `<g>
        ${glow(u, x, y - 80 * s, 440 * s, 0.8, "flicker-slow", "fire")}
        <rect x="${f(x - 150 * s)}" y="${f(y - 320 * s)}" width="${f(300 * s)}" height="${f(320 * s)}" fill="${C.mid}"/>
        <rect x="${f(x - 170 * s)}" y="${f(y - 340 * s)}" width="${f(340 * s)}" height="${f(24 * s)}" fill="${C.near}"/>
        <path d="M${f(x - 90 * s)} ${f(y)} V${f(y - 130 * s)} a${f(90 * s)} ${f(90 * s)} 0 0 1 ${f(180 * s)} 0 V${f(y)} Z" fill="#080504"/>
        <ellipse cx="${f(x)}" cy="${f(y - 10 * s)}" rx="${f(70 * s)}" ry="${f(14 * s)}" fill="#ff7a1a" class="flicker"/>
        <path d="M${f(x - 30 * s)} ${f(y - 10 * s)} l${f(20 * s)} ${f(-50 * s)} l${f(14 * s)} ${f(30 * s)} l${f(12 * s)} ${f(-44 * s)} l${f(16 * s)} ${f(64 * s)} Z" fill="#ffb347" class="flame-c"/>
      </g>`;
    },

    bed(u, C, x, y, s) {
      return `<g>
        <rect x="${f(x - 200 * s)}" y="${f(y - 230 * s)}" width="${f(16 * s)}" height="${f(230 * s)}" fill="${C.near}"/>
        <rect x="${f(x - 200 * s)}" y="${f(y - 140 * s)}" width="${f(400 * s)}" height="${f(110 * s)}" fill="${C.mid}"/>
        <path d="M${f(x - 184 * s)} ${f(y - 120 * s)} Q${f(x)} ${f(y - 150 * s)} ${f(x + 200 * s)} ${f(y - 130 * s)} V${f(y - 30 * s)} H${f(x - 184 * s)} Z" fill="#5a3f3a" opacity=".9"/>
        <ellipse cx="${f(x - 130 * s)}" cy="${f(y - 140 * s)}" rx="${f(50 * s)}" ry="${f(20 * s)}" fill="#d9cfbf" opacity=".85"/>
        <rect x="${f(x + 184 * s)}" y="${f(y - 170 * s)}" width="${f(16 * s)}" height="${f(170 * s)}" fill="${C.near}"/>
      </g>`;
    },

    shelf(u, C, x, y, s, r) {
      let tins = "";
      for (const sy of [y - 330 * s, y - 200 * s]) {
        let tx = x - 150 * s;
        while (tx < x + 140 * s) {
          const w = (24 + r() * 30) * s, h = (26 + r() * 40) * s;
          tins += `<rect x="${f(tx)}" y="${f(sy - h)}" width="${f(w)}" height="${f(h)}" rx="3" fill="${["#3a4150", "#5b4636", "#2f4a46", "#4a3a44"][Math.floor(r() * 4)]}"/>`;
          tx += w + (8 + r() * 14) * s;
        }
      }
      return `<g>
        <rect x="${f(x - 170 * s)}" y="${f(y - 420 * s)}" width="${f(10 * s)}" height="${f(420 * s)}" fill="${C.near}"/>
        <rect x="${f(x + 160 * s)}" y="${f(y - 420 * s)}" width="${f(10 * s)}" height="${f(420 * s)}" fill="${C.near}"/>
        ${[330, 200, 70].map((dy) => `<rect x="${f(x - 170 * s)}" y="${f(y - dy * s)}" width="${f(340 * s)}" height="${f(12 * s)}" fill="#2a2018"/>`).join("")}
        ${tins}
      </g>`;
    },

    table(u, C, x, y, s) {
      const lit = C.light !== "none";
      return `<g>
        ${lit ? glow(u, x + 40 * s, y - 220 * s, 220 * s, 0.9, "flicker") : ""}
        <rect x="${f(x - 180 * s)}" y="${f(y - 150 * s)}" width="${f(360 * s)}" height="${f(20 * s)}" fill="#3a2b1e"/>
        <rect x="${f(x - 160 * s)}" y="${f(y - 130 * s)}" width="${f(16 * s)}" height="${f(130 * s)}" fill="#1f160f"/>
        <rect x="${f(x + 144 * s)}" y="${f(y - 130 * s)}" width="${f(16 * s)}" height="${f(130 * s)}" fill="#1f160f"/>
        <rect x="${f(x + 32 * s)}" y="${f(y - 200 * s)}" width="${f(16 * s)}" height="${f(50 * s)}" fill="#e8dcc0"/>
        ${lit ? `<path d="M${f(x + 40 * s)} ${f(y - 222 * s)} q${f(6 * s)} ${f(10 * s)} 0 ${f(20 * s)} q${f(-6 * s)} ${f(-10 * s)} 0 ${f(-20 * s)}" fill="#ffd27a" class="flame-c"/>` : ""}
      </g>`;
    },

    door(u, C, x, y, s) {
      return `<g>
        <rect x="${f(x - 75 * s)}" y="${f(y - 330 * s)}" width="${f(150 * s)}" height="${f(330 * s)}" fill="${C.near}"/>
        <rect x="${f(x - 62 * s)}" y="${f(y - 318 * s)}" width="${f(124 * s)}" height="${f(318 * s)}" fill="#1f1510"/>
        <path d="M${f(x - 62 * s)} ${f(y - 220 * s)} H${f(x + 62 * s)} M${f(x - 62 * s)} ${f(y - 100 * s)} H${f(x + 62 * s)}" stroke="${C.near}" stroke-width="${f(5 * s)}"/>
        <circle cx="${f(x + 44 * s)}" cy="${f(y - 160 * s)}" r="${f(6 * s)}" fill="#8a6a3a"/>
      </g>`;
    },

    stairs(u, C, x, y, s) {
      let steps = "";
      for (let i = 0; i < 8; i++) steps += `<rect x="${f(x - 160 * s + i * 34 * s)}" y="${f(y - (i + 1) * 40 * s)}" width="${f(320 * s - i * 34 * s)}" height="${f(40 * s)}" fill="${i % 2 ? C.mid : C.near}"/>`;
      return `<g>${steps}<path d="M${f(x - 160 * s)} ${f(y - 40 * s)} L${f(x + 112 * s)} ${f(y - 320 * s)}" stroke="${C.rim}" stroke-opacity=".25" stroke-width="3"/></g>`;
    },

    chest(u, C, x, y, s) {
      return `<g>
        <rect x="${f(x - 80 * s)}" y="${f(y - 90 * s)}" width="${f(160 * s)}" height="${f(90 * s)}" rx="${f(6 * s)}" fill="#4a3020"/>
        <path d="M${f(x - 80 * s)} ${f(y - 90 * s)} Q${f(x)} ${f(y - 140 * s)} ${f(x + 80 * s)} ${f(y - 90 * s)} Z" fill="#5a3a26"/>
        <path d="M${f(x - 50 * s)} ${f(y)} V${f(y - 112 * s)} M${f(x + 50 * s)} ${f(y)} V${f(y - 112 * s)}" stroke="#a88a54" stroke-width="${f(7 * s)}"/>
        <rect x="${f(x - 10 * s)}" y="${f(y - 96 * s)}" width="${f(20 * s)}" height="${f(24 * s)}" fill="#c9a86a"/>
      </g>`;
    },
  };

  function pineShape(x, y, h, color) {
    const w = h * 0.36;
    let d = `M${f(x - h * 0.03)} ${f(y)} V${f(y - h * 0.12)} H${f(x + h * 0.03)} V${f(y)} Z`;
    for (let i = 0; i < 4; i++) {
      const ty = y - h * 0.12 - i * h * 0.2;
      const ww = w * (1 - i * 0.2);
      d += ` M${f(x - ww)} ${f(ty)} L${f(x)} ${f(ty - h * 0.36)} L${f(x + ww)} ${f(ty)} Z`;
    }
    return `<path d="${d}" fill="${color}"/>`;
  }

  // -------------------------------------------------------------------
  //  Settings: the landscape. Each returns the background SVG and the
  //  spots where props can stand.
  // -------------------------------------------------------------------

  function skyLayer(u, P, r) {
    let s = `<rect width="${W}" height="${H}" fill="url(#${u}sky)"/>`;
    if (P.stars) s += stars(r, P.stars, 420);
    if (P.moon) s += `<circle cx="1180" cy="150" r="190" fill="url(#${u}moonglow)"/><circle cx="1180" cy="150" r="38" fill="#e8eefb" opacity=".92"/>`;
    if (P.sun) s += `<circle cx="1120" cy="${P.sun.y}" r="${P.sun.r * 6}" fill="url(#${u}sun)"/><circle cx="1120" cy="${P.sun.y}" r="${P.sun.r}" fill="${P.sun.color}" opacity=".95"/>`;
    return s;
  }

  const SETTINGS = {
    coast(u, P, r) {
      const bg = skyLayer(u, P, r) +
        `<path d="M0 560 L0 450 C120 420 240 432 340 470 C430 504 520 536 620 560 Z" fill="${P.far}"/>` +
        `<path d="M0 560 L0 500 C90 486 170 494 240 520 L300 560 Z" fill="${P.mid}"/>` +
        `<path d="M960 560 C1080 500 1210 452 1340 440 C1450 432 1530 420 1600 418 V560 Z" fill="${P.far}"/>` +
        `<path d="M1260 560 C1340 520 1450 500 1600 494 V560 Z" fill="${P.mid}"/>` +
        `<rect y="556" width="${W}" height="${H - 556}" fill="url(#${u}sea)"/>` +
        `<rect y="556" width="${W}" height="2" fill="${P.rim}" opacity=".25"/>` +
        `<path d="M0 680 C300 670 600 690 900 678 S1400 666 1600 680" stroke="${P.rim}" stroke-width="1.5" fill="none" opacity=".1" class="wave"/>` +
        `<path d="M0 790 C380 760 900 772 1600 748 L1600 ${H} L0 ${H} Z" fill="${P.near}"/>` +
        `<path d="M0 790 C380 760 900 772 1600 748" stroke="#dfe8ff" stroke-opacity=".18" stroke-width="3" fill="none" class="wave"/>`;
      return { bg, spots: [{ x: 300, y: 820, s: 1 }, { x: 820, y: 800, s: 0.9 }, { x: 1300, y: 790, s: 0.85 }], water: { x: 760, y: 650, s: 0.55 } };
    },

    cliff(u, P, r) {
      const bg = skyLayer(u, P, r) +
        `<rect y="590" width="${W}" height="${H - 590}" fill="url(#${u}sea)"/>` +
        `<rect y="590" width="${W}" height="2" fill="${P.rim}" opacity=".2"/>` +
        `<path d="M480 ${H} C500 820 530 760 580 720 C700 690 860 650 1000 612 L1600 560 L1600 ${H} Z" fill="${P.near}"/>` +
        `<path d="M480 ${H} C500 820 530 760 580 720 C700 690 860 650 1000 612 L1600 560" stroke="${P.rim}" stroke-width="2" fill="none" opacity=".3"/>`;
      return { bg, spots: [{ x: 880, y: 680, s: 0.85 }, { x: 1160, y: 610, s: 1 }, { x: 1440, y: 590, s: 0.8 }], water: { x: 280, y: 700, s: 0.5 } };
    },

    village(u, P, r) {
      let houses = "";
      let x = -40;
      while (x < W + 40) {
        const w = 140 + r() * 100, h = 120 + r() * 80;
        houses += `<path d="M${f(x)} 640 V${f(640 - h)} L${f(x + w / 2)} ${f(640 - h - 70)} L${f(x + w)} ${f(640 - h)} V640 Z" fill="${P.far}"/>`;
        if (r() < 0.6) houses += `<rect x="${f(x + w * 0.3)}" y="${f(640 - h * 0.6)}" width="18" height="24" rx="2" fill="${P.window}" opacity=".85"/>`;
        x += w + 10 + r() * 30;
      }
      const bg = skyLayer(u, P, r) + houses +
        `<rect y="640" width="${W}" height="${H - 640}" fill="url(#${u}ground)"/>`;
      return { bg, spots: [{ x: 360, y: 800, s: 1 }, { x: 800, y: 780, s: 0.95 }, { x: 1240, y: 800, s: 1 }] };
    },

    forest(u, P, r) {
      let far = "", mid = "", near = "";
      for (let i = 0; i < 40; i++) far += pineShape(r() * W, 600 + r() * 20, 140 + r() * 80, P.far);
      for (let i = 0; i < 18; i++) mid += pineShape(r() * W, 700 + r() * 30, 260 + r() * 120, P.mid);
      for (const x of [60, 200, 1420, 1560]) near += pineShape(x + (r() - 0.5) * 60, 920, 640 + r() * 200, P.near);
      const bg = skyLayer(u, P, r) + far + `<rect y="600" width="${W}" height="${H - 600}" fill="${P.far}"/>` + mid +
        `<path d="M0 760 C400 740 1200 750 1600 740 V${H} H0 Z" fill="url(#${u}ground)"/>` + near;
      return { bg, spots: [{ x: 480, y: 820, s: 0.95 }, { x: 820, y: 800, s: 0.9 }, { x: 1140, y: 820, s: 0.95 }] };
    },

    meadow(u, P, r) {
      const bg = skyLayer(u, P, r) +
        ridge(r, 560, 70, 4, P.far) + ridge(r, 650, 80, 3, P.mid) +
        `<path d="M0 770 C400 730 1100 760 1600 730 V${H} H0 Z" fill="url(#${u}ground)"/>`;
      return { bg, spots: [{ x: 330, y: 820, s: 1 }, { x: 800, y: 790, s: 0.9 }, { x: 1280, y: 800, s: 0.95 }] };
    },

    mountains(u, P, r) {
      let peaks = "";
      for (let i = 0; i < 5; i++) {
        const x = -100 + i * 420 + r() * 120;
        const h = 300 + r() * 180;
        const w = 300 + r() * 120;
        peaks += `<path d="M${f(x - w)} 640 L${f(x)} ${f(640 - h)} L${f(x + w)} 640 Z" fill="${P.far}"/>`;
        peaks += `<path d="M${f(x - w * 0.22)} ${f(640 - h * 0.78)} L${f(x)} ${f(640 - h)} L${f(x + w * 0.22)} ${f(640 - h * 0.78)} L${f(x + w * 0.08)} ${f(640 - h * 0.72)} L${f(x - w * 0.06)} ${f(640 - h * 0.8)} Z" fill="#e8eef8" opacity=".55"/>`;
      }
      const bg = skyLayer(u, P, r) + peaks + ridge(r, 690, 60, 3, P.mid) +
        `<path d="M0 790 C500 760 1100 780 1600 750 V${H} H0 Z" fill="url(#${u}ground)"/>`;
      return { bg, spots: [{ x: 360, y: 830, s: 0.95 }, { x: 800, y: 800, s: 0.9 }, { x: 1260, y: 810, s: 0.95 }] };
    },

    ruins(u, P, r) {
      const col = (x, h) => `<rect x="${f(x - 22)}" y="${f(700 - h)}" width="44" height="${f(h)}" fill="${P.mid}"/><rect x="${f(x - 30)}" y="${f(700 - h)}" width="60" height="14" fill="${P.mid}"/>`;
      const bg = skyLayer(u, P, r) + ridge(r, 600, 60, 4, P.far) +
        `<path d="M520 700 V460 Q700 330 880 460 V700 H830 V480 Q700 390 570 480 V700 Z" fill="${P.mid}"/>` +
        col(300, 260) + col(420, 150) + col(1080, 220) + col(1220, 90) +
        `<path d="M0 760 C400 730 1100 760 1600 730 V${H} H0 Z" fill="url(#${u}ground)"/>` +
        `<path d="M980 770 l40 -18 l30 14 l-20 10 Z M640 790 l50 -10 l20 16 Z" fill="${P.near}"/>`;
      return { bg, spots: [{ x: 300, y: 830, s: 0.9 }, { x: 700, y: 800, s: 0.85 }, { x: 1300, y: 810, s: 0.9 }] };
    },

    cave(u, P, r) {
      let drips = "";
      for (let i = 0; i < 16; i++) {
        const x = r() * W, h = 40 + r() * 110;
        drips += `<path d="M${f(x - 18)} 0 L${f(x)} ${f(h + 90 * r())} L${f(x + 18)} 0 Z" fill="#06080c"/>`;
      }
      const bg = `<rect width="${W}" height="${H}" fill="#0c1016"/>` +
        `<path d="M560 720 Q560 360 800 330 Q1040 360 1040 720 Z" fill="url(#${u}sky)"/>` +
        `<path d="M560 720 Q560 360 800 330 Q1040 360 1040 720" stroke="#1a2230" stroke-width="30" fill="none" opacity=".7"/>` +
        `<path d="M0 0 H${W} V${H} H0 Z M520 760 Q500 320 800 280 Q1100 320 1080 760 Z" fill="#11161e" fill-rule="evenodd"/>` +
        `<path d="M0 0 H${W} V${H} H0 Z M440 800 Q420 240 800 200 Q1180 240 1160 800 Z" fill="#0a0d13" fill-rule="evenodd"/>` +
        drips + `<path d="M0 760 C400 740 1200 750 1600 740 V${H} H0 Z" fill="#0d1118"/>`;
      return { bg, spots: [{ x: 300, y: 830, s: 0.9 }, { x: 800, y: 790, s: 0.8 }, { x: 1300, y: 830, s: 0.9 }], inside: true };
    },

    interior(u, P, r, light) {
      const walls = { warm: ["#2b1f1b", "#1b1411"], cold: ["#1d2229", "#12151a"], magic: ["#221a33", "#140f1f"], none: ["#1c1a1c", "#100f10"] }[light] || ["#2b1f1b", "#1b1411"];
      let planks = "";
      for (let i = 0; i < 18; i++) planks += `<line x1="${i * 92}" y1="0" x2="${i * 92}" y2="720" stroke="#000" stroke-opacity=".18" stroke-width="2"/>`;
      let boards = "";
      for (let i = 0; i < 12; i++) boards += `<line x1="${800 + (i - 6) * 70}" y1="720" x2="${800 + (i - 6) * 190}" y2="${H}" stroke="#000" stroke-opacity=".35" stroke-width="2"/>`;
      const bg = `<defs>${grad(`${u}wall`, [[0, walls[0]], [1, walls[1]]])}${grad(`${u}floor`, [[0, "#22180f"], [1, "#0d0907"]])}</defs>` +
        `<rect width="${W}" height="720" fill="url(#${u}wall)"/>` + planks +
        `<rect y="60" width="${W}" height="40" fill="#0d0b0a" opacity=".8"/>` +
        `<rect y="720" width="${W}" height="${H - 720}" fill="url(#${u}floor)"/>` + boards;
      return { bg, spots: [{ x: 300, y: 760, s: 1 }, { x: 800, y: 760, s: 1 }, { x: 1300, y: 760, s: 1 }], inside: true };
    },
  };

  // Dark shapes in the front corners give the picture depth.
  function framing(setting, P, r) {
    if (setting === "interior" || setting === "cave") return "";
    if (setting === "forest") return "";
    const rock = (x, y, w, h) => `<path d="M${f(x - w)} ${H} Q${f(x - w * 0.9)} ${f(y - h * 0.4)} ${f(x - w * 0.4)} ${f(y - h)} Q${f(x)} ${f(y - h * 1.1)} ${f(x + w * 0.5)} ${f(y - h * 0.7)} Q${f(x + w)} ${f(y - h * 0.3)} ${f(x + w * 1.1)} ${H} Z" fill="#05080e" opacity=".92"/>`;
    let tufts = "";
    for (let i = 0; i < 14; i++) {
      const x = r() < 0.5 ? r() * 260 : W - r() * 260;
      const y = H - 40 - r() * 60;
      const h = 30 + r() * 40;
      tufts += `<path d="M${f(x)} ${f(y + h)} q${f(4 + r() * 6)} ${f(-h * 0.6)} ${f(12 + r() * 8)} ${f(-h)} q${f(-6)} ${f(h * 0.6)} ${f(-4)} ${f(h)} Z" fill="#05080e" class="sway" style="animation-delay:${f(r() * 2)}s"/>`;
    }
    return rock(80, H - 40, 200, 120) + rock(1540, H - 30, 220, 140) + tufts;
  }

  const WATER_PROPS = ["boat", "ship"];
  const INSIDE_ONLY = ["window", "fireplace", "bed", "shelf", "table", "door", "stairs", "chest"];

  function weatherLayer(u, P, weather, r, inside) {
    if (inside) return "";
    if (weather === "rain") {
      let drops = "";
      for (let i = 0; i < 140; i++) {
        const x = r() * (W + 300), y = r() * H;
        drops += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x - 18)}" y2="${f(y + 44)}" stroke="#cfe0ff" stroke-opacity="${(0.12 + r() * 0.22).toFixed(2)}" stroke-width="1.4"/>`;
      }
      return `<g class="rain">${drops}</g><g class="rain rain-2">${drops}</g>`;
    }
    if (weather === "snow") {
      let flakes = "";
      for (let i = 0; i < 120; i++) flakes += `<circle cx="${f(r() * W)}" cy="${f(r() * H)}" r="${f(1.2 + r() * 2.4)}" fill="#fff" opacity="${(0.4 + r() * 0.5).toFixed(2)}"/>`;
      return `<g class="snow">${flakes}</g><g class="snow snow-2">${flakes}</g>`;
    }
    if (weather === "fog") return fogBand(u, r, 600, 0.35, P.fog, "fog-a") + fogBand(u, r, 820, 0.2, P.fog, "fog-b");
    return fogBand(u, r, 640, 0.12, P.fog, "fog-b");
  }

  // -------------------------------------------------------------------
  //  Put it all together
  // -------------------------------------------------------------------

  function render(spec, room, roomId, state) {
    const u = `x${counter++}`;
    const r = rng(hash(roomId || room.name || "room"));
    const time = spec.time || state.time || "night";
    const P = PALETTES[time] || PALETTES.night;
    const light = spec.light || "warm";
    const setting = SETTINGS[spec.setting] ? spec.setting : "meadow";
    const C = { ...P, light, time };
    const land = SETTINGS[setting](u, P, r, light);

    let props = (spec.props || []).filter((p) => PROPS[p]);
    if (!land.inside) props = props.filter((p) => !INSIDE_ONLY.includes(p));
    let water = "";
    if (land.water) {
      const w = props.find((p) => WATER_PROPS.includes(p));
      if (w) water = PROPS[w](u, C, land.water.x, land.water.y, land.water.s * 1.4, r, state);
    }
    props = props.filter((p) => !WATER_PROPS.includes(p));
    if (props.includes("lighthouse")) props = [...props.filter((p) => p !== "lighthouse"), "lighthouse"];

    const spots = [...land.spots];
    const order = props.length === 1 ? [1] : props.length === 2 ? [0, 2] : [0, 1, 2];
    let fore = "";
    const used = new Set();
    const grow = land.inside ? 1 : 1.3;
    props.slice(0, 3).forEach((p, i) => {
      const spot = spots[order[i]];
      used.add(order[i]);
      fore += PROPS[p](u, C, spot.x, spot.y, spot.s * grow, r, state);
    });

    // Characters stand at a free spot (or in front).
    const chars = room.characters || [];
    chars.slice(0, 2).forEach((id, i) => {
      const free = [1, 0, 2].find((k) => !used.has(k));
      const spot = free !== undefined ? spots[free] : spots[1];
      if (free !== undefined) used.add(free);
      const px = spot.x + (free === undefined ? 120 + i * 80 : (i - 0.5) * 60);
      fore += person(C, px, spot.y + 10, 1.25 * spot.s);
    });

    // A soft sparkle for each item still lying here.
    const items = room.items || [];
    items.slice(0, 3).forEach((id, i) => {
      const spot = spots[(i + 1) % 3];
      fore += sparkle(spot.x + 90 * (i % 2 ? -1 : 1), spot.y - 14, 0.9);
    });

    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img">
      ${defs(u, P, light)}
      ${land.bg}
      ${water}
      ${fore}
      ${weatherLayer(u, P, spec.weather || "fog", r, land.inside)}
      ${framing(setting, P, r)}
      <rect width="${W}" height="${H}" fill="url(#${u}vignette)"/>
    </svg>`;
  }

  return { render };
})();
