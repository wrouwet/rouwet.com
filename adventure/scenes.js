// =====================================================================
//  SCENES: the pictures for each place, drawn as SVG.
//  Each scene is a function that gets the game state and returns SVG
//  text, so pictures can change (a sparkle where an item lies, the
//  lighthouse lit at the end).
//  Coordinates are on a 1600 x 900 canvas.
// =====================================================================

const Scenes = (() => {
  const W = 1600;
  const H = 900;
  let counter = 0;

  // Repeatable random numbers, so stars stay in the same place.
  function rng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // -------------------------------------------------------------------
  //  Shared building blocks
  // -------------------------------------------------------------------

  function defs(u, extra = "") {
    const blur = (id, d) =>
      `<filter id="${u}${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${d}"/></filter>`;
    return `<defs>
      ${blur("b3", 3)}${blur("b10", 10)}${blur("b30", 30)}${blur("b60", 60)}
      <radialGradient id="${u}warm">
        <stop offset="0" stop-color="#ffe6b0" stop-opacity=".95"/>
        <stop offset=".22" stop-color="#ffb950" stop-opacity=".45"/>
        <stop offset=".6" stop-color="#ff9a2e" stop-opacity=".12"/>
        <stop offset="1" stop-color="#ff8a1e" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${u}moonglow">
        <stop offset="0" stop-color="#dfe8ff" stop-opacity=".5"/>
        <stop offset=".4" stop-color="#b9c8ec" stop-opacity=".12"/>
        <stop offset="1" stop-color="#b9c8ec" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${u}beamR" x1="0" x2="1">
        <stop offset="0" stop-color="#fff4cf" stop-opacity=".8"/>
        <stop offset=".5" stop-color="#ffe7a8" stop-opacity=".22"/>
        <stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="${u}beamL" x1="1" x2="0">
        <stop offset="0" stop-color="#fff4cf" stop-opacity=".8"/>
        <stop offset=".5" stop-color="#ffe7a8" stop-opacity=".22"/>
        <stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="${u}vignette" cx=".5" cy=".45" r=".75">
        <stop offset=".55" stop-color="#000" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".6"/>
      </radialGradient>
      ${extra}
    </defs>`;
  }

  function vgrad(id, stops) {
    return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops
      .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
      .join("")}</linearGradient>`;
  }

  function hgrad(id, stops) {
    return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">${stops
      .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
      .join("")}</linearGradient>`;
  }

  function stars(seed, count, maxY) {
    const r = rng(seed);
    let s = "";
    for (let i = 0; i < count; i++) {
      const x = r() * W;
      const y = r() * maxY;
      const size = r() < 0.08 ? 1.9 : 0.6 + r() * 1.1;
      const op = (0.25 + r() * 0.6) * (1 - y / (maxY * 1.3));
      const tw = r() < 0.3 ? ` class="twinkle" style="animation-delay:${(r() * 6).toFixed(2)}s"` : "";
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${size.toFixed(2)}" fill="#eef2ff" opacity="${op.toFixed(2)}"${tw}/>`;
    }
    return s;
  }

  function moon(u, x, y, r) {
    return `<circle cx="${x}" cy="${y}" r="${r * 5}" fill="url(#${u}moonglow)"/>
      <circle cx="${x}" cy="${y}" r="${r}" fill="#e8eefb" opacity=".92"/>
      <circle cx="${x - r * 0.3}" cy="${y - r * 0.2}" r="${r * 0.22}" fill="#b8c3dc" opacity=".35"/>
      <circle cx="${x + r * 0.35}" cy="${y + r * 0.3}" r="${r * 0.15}" fill="#b8c3dc" opacity=".3"/>
      <circle cx="${x + r * 0.1}" cy="${y - r * 0.45}" r="${r * 0.1}" fill="#b8c3dc" opacity=".3"/>`;
  }

  function fog(u, y, opacity, cls, seed = 3) {
    const r = rng(seed);
    let e = "";
    for (let i = 0; i < 7; i++) {
      const cx = -200 + i * 320 + r() * 120;
      e += `<ellipse cx="${cx.toFixed(0)}" cy="${(y + (r() - 0.5) * 60).toFixed(0)}" rx="${(260 + r() * 160).toFixed(0)}" ry="${(40 + r() * 40).toFixed(0)}" fill="#c9d4e8"/>`;
    }
    return `<g class="fog ${cls}" opacity="${opacity}" filter="url(#${u}b30)">${e}</g>`;
  }

  function glow(u, x, y, r, op = 1, cls = "") {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${u}warm)" opacity="${op}"${cls ? ` class="${cls}"` : ""}/>`;
  }

  function sparkle(x, y, s = 1) {
    return `<g class="sparkle" transform="translate(${x} ${y}) scale(${s})">
      <circle r="16" fill="#ffe8b0" opacity=".25" class="sparkle-halo"/>
      <path d="M0-14 C1.5-3 3-1.5 14 0 C3 1.5 1.5 3 0 14 C-1.5 3-3 1.5-14 0 C-3-1.5-1.5-3 0-14Z" fill="#fff6dc"/>
    </g>`;
  }

  function vignette(u) {
    return `<rect width="${W}" height="${H}" fill="url(#${u}vignette)" pointer-events="none"/>`;
  }

  // A lighthouse with its base at (x, base) and height h.
  function lighthouse(u, x, base, h, lit, opts = {}) {
    const b = h * 0.11;                 // half width at the bottom
    const t = h * 0.07;                 // half width at the top
    const top = base - h * 0.78;        // top of the tower
    const lh = h * 0.12;                // lantern house height
    const lw = t * 0.9;                 // lantern half width
    const ly = top - h * 0.03 - lh;     // top of lantern glass
    const cy = ly + lh / 2;             // centre of the light
    const id = `${u}lh${counter++}`;
    const tower = `M${x - b} ${base} L${x - t} ${top} L${x + t} ${top} L${x + b} ${base} Z`;
    const bands = [0.28, 0.55]
      .map((f) => `<rect x="${x - b * 1.2}" y="${base - h * 0.78 * f - h * 0.06}" width="${b * 2.4}" height="${h * 0.09}" fill="#000" opacity=".22"/>`)
      .join("");
    const door = opts.doorOpen
      ? `<path d="M${x - b * 0.28} ${base} V${base - h * 0.07} a${b * 0.28} ${b * 0.28} 0 0 1 ${b * 0.56} 0 V${base}Z" fill="#ffcf7a" opacity=".85"/>${glow(u, x, base - h * 0.05, h * 0.12, 0.8)}`
      : `<path d="M${x - b * 0.28} ${base} V${base - h * 0.07} a${b * 0.28} ${b * 0.28} 0 0 1 ${b * 0.56} 0 V${base}Z" fill="#070b14"/>`;
    const beams = lit
      ? `<g class="beam beam-r"><path d="M${x} ${cy} L${x + 2600} ${cy - h * 0.55} L${x + 2600} ${cy + h * 0.35} Z" fill="url(#${u}beamR)"/></g>
         <g class="beam beam-l"><path d="M${x} ${cy} L${x - 2600} ${cy - h * 0.55} L${x - 2600} ${cy + h * 0.35} Z" fill="url(#${u}beamL)"/></g>
         ${glow(u, x, cy, h * 0.55, 1, "pulse")}`
      : "";
    return `<g>
      <defs>${hgrad(`${id}g`, [[0, opts.light || "#46557a"], [0.55, opts.mid || "#222e48"], [1, opts.dark || "#121a2c"]])}
        <clipPath id="${id}c"><path d="${tower}"/></clipPath></defs>
      ${beams}
      <path d="${tower}" fill="url(#${id}g)"/>
      <g clip-path="url(#${id}c)">${bands}</g>
      <rect x="${x - t * 0.18}" y="${top + h * 0.12}" width="${t * 0.36}" height="${h * 0.05}" rx="${t * 0.1}" fill="${lit ? "#ffcf7a" : "#0a0f1c"}" opacity=".9"/>
      <rect x="${x - t * 0.18}" y="${top + h * 0.38}" width="${t * 0.36}" height="${h * 0.05}" rx="${t * 0.1}" fill="${lit ? "#ffcf7a" : "#0a0f1c"}" opacity=".9"/>
      ${door}
      <rect x="${x - t * 1.45}" y="${top - h * 0.03}" width="${t * 2.9}" height="${h * 0.03}" fill="#141c2e"/>
      <path d="M${x - t * 1.45} ${top - h * 0.03} V${top - h * 0.075} M${x + t * 1.45} ${top - h * 0.03} V${top - h * 0.075} M${x - t * 1.45} ${top - h * 0.075} H${x + t * 1.45}" stroke="#141c2e" stroke-width="${Math.max(1.5, h * 0.006)}" fill="none"/>
      <rect x="${x - lw}" y="${ly}" width="${lw * 2}" height="${lh}" fill="${lit ? "#fff3cf" : "#26324c"}"/>
      <path d="M${x - lw * 0.33} ${ly} V${ly + lh} M${x + lw * 0.33} ${ly} V${ly + lh}" stroke="#141c2e" stroke-width="${Math.max(1, h * 0.005)}"/>
      <path d="M${x - lw * 1.1} ${ly} Q${x} ${ly - h * 0.08} ${x + lw * 1.1} ${ly} Z" fill="#141c2e"/>
      <path d="M${x} ${ly - h * 0.04} V${ly - h * 0.075}" stroke="#141c2e" stroke-width="${Math.max(1.5, h * 0.006)}"/>
    </g>`;
  }

  // Is this item still lying in this room?
  function here(state, roomId, item) {
    return !!state.rooms?.[roomId]?.items?.includes(item);
  }

  function svg(u, extraDefs, body) {
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img">${defs(u, extraDefs)}${body}${vignette(u)}</svg>`;
  }

  // -------------------------------------------------------------------
  //  The places
  // -------------------------------------------------------------------

  function jetty(state) {
    const u = `j${counter++}`;
    const lit = !!state.flags.lampLit;
    const r = rng(7);
    let shimmer = "";
    for (let i = 0; i < 16; i++) {
      const y = 572 + i * 15 + i * i * 0.6;
      const w = 30 + i * 9 + r() * 30;
      shimmer += `<rect x="${(1150 - w / 2 + (r() - 0.5) * 30).toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="2.2" rx="1" fill="#dfe8ff" opacity="${(0.42 - i * 0.022).toFixed(2)}" class="shimmer" style="animation-delay:${(r() * 3).toFixed(2)}s"/>`;
    }
    let planks = "";
    for (let i = 0; i <= 14; i++) {
      const f = Math.pow(i / 14, 1.8);
      const y = 640 + f * 260;
      const xl = 860 + (180 - 860) * f;
      const xr = 930 + (720 - 930) * f;
      planks += `<line x1="${xl.toFixed(0)}" y1="${y.toFixed(0)}" x2="${xr.toFixed(0)}" y2="${y.toFixed(0)}" stroke="#0b0b10" stroke-width="${(1 + f * 3).toFixed(1)}" opacity=".7"/>`;
    }
    let posts = "";
    for (let i = 0; i <= 5; i++) {
      const f = Math.pow(i / 5, 1.8);
      const y = 640 + f * 260;
      const w = 6 + f * 26;
      const xl = 860 + (180 - 860) * f;
      const xr = 930 + (720 - 930) * f;
      posts += `<rect x="${(xl - w * 0.6).toFixed(0)}" y="${(y - w * 1.2).toFixed(0)}" width="${w.toFixed(0)}" height="${(w * 1.2 + 40 * f + 14).toFixed(0)}" fill="#14131a"/>`;
      posts += `<rect x="${(xr - w * 0.4).toFixed(0)}" y="${(y - w * 1.2).toFixed(0)}" width="${w.toFixed(0)}" height="${(w * 1.2 + 40 * f + 14).toFixed(0)}" fill="#14131a"/>`;
    }
    const village = [[70, 488], [118, 478], [176, 466], [232, 474], [290, 486], [150, 500], [345, 498]]
      .map(([x, y], i) =>
        `<path d="M${x - 14} ${y + 22} V${y - 2} L${x + 4} ${y - 16} L${x + 22} ${y - 2} V${y + 22} Z" fill="#111b2e"/>` +
        `${glow(u, x + 4, y + 5, 26, 0.6)}<rect x="${x}" y="${y}" width="8" height="10" rx="1" fill="#ffcf7a" class="${i % 3 ? "" : "flicker"}"/>`)
      .join("");
    const extra =
      vgrad(`${u}sky`, [[0, "#060c18"], [0.45, "#122039"], [0.8, "#2d4163"], [1, "#4d6286"]]) +
      vgrad(`${u}sea`, [[0, "#22355a"], [0.25, "#16253f"], [1, "#070d19"]]) +
      vgrad(`${u}deck`, [[0, "#3b3842"], [1, "#1c1b22"]]);
    return svg(u, extra, `
      <rect width="${W}" height="580" fill="url(#${u}sky)"/>
      ${stars(11, 110, 420)}
      ${moon(u, 1150, 150, 40)}
      ${fog(u, 470, 0.25, "fog-a", 5)}
      <path d="M0 570 L0 480 C110 452 210 458 300 478 C390 498 470 520 560 548 L620 570 Z" fill="#1a2740"/>
      ${village}
      <path d="M860 570 C960 520 1050 470 1160 458 L1250 432 C1300 420 1350 415 1420 420 L1600 414 L1600 570 Z" fill="#1c2943"/>
      ${lighthouse(u, 1340, 424, 210, lit)}
      <rect y="566" width="${W}" height="${H - 566}" fill="url(#${u}sea)"/>
      <rect y="566" width="${W}" height="2" fill="#9fb3d8" opacity=".25"/>
      ${shimmer}
      <path d="M0 690 C300 680 600 700 900 688 S1400 676 1600 690" stroke="#9fb3d8" stroke-width="1.5" fill="none" opacity=".08" class="wave"/>
      <path d="M0 780 C300 770 600 792 900 778 S1400 766 1600 782" stroke="#9fb3d8" stroke-width="2" fill="none" opacity=".07" class="wave wave-2"/>
      ${fog(u, 600, 0.35, "fog-b", 9)}
      ${posts}
      <path d="M860 640 L930 640 L720 ${H} L180 ${H} Z" fill="url(#${u}deck)"/>
      ${planks}
      <path d="M860 640 L930 640 L720 ${H} L180 ${H} Z" fill="none" stroke="#56505e" stroke-width="2" opacity=".35"/>
      <ellipse cx="1010" cy="808" rx="150" ry="14" fill="#03060c" opacity=".45"/>
      <path d="M865 735 Q1010 800 1160 735 L1138 772 Q1010 818 890 772 Z" fill="#2c2326"/>
      <path d="M865 735 Q1010 800 1160 735" stroke="#7a6658" stroke-width="3" fill="none" opacity=".55"/>
      <path d="M940 760 L1080 760" stroke="#191316" stroke-width="7"/>
      <path d="M868 738 C820 700 760 690 724 712" stroke="#6b5a4c" stroke-width="2.5" fill="none" opacity=".6"/>
      ${here(state, "jetty", "matches") ? sparkle(1012, 748) : ""}
      ${fog(u, 840, 0.18, "fog-a", 13)}
    `);
  }

  function square(state) {
    const u = `q${counter++}`;
    const lit = !!state.flags.lampLit;
    const r = rng(21);
    let cobbles = "";
    for (let i = 0; i < 140; i++) {
      const y = 700 + Math.pow(r(), 1.4) * 200;
      const s = 0.5 + (y - 700) / 200;
      cobbles += `<ellipse cx="${(r() * W).toFixed(0)}" cy="${y.toFixed(0)}" rx="${(14 * s + r() * 8).toFixed(0)}" ry="${(5 * s + r() * 3).toFixed(0)}" fill="none" stroke="#c7cddb" stroke-opacity=".05" stroke-width="1.5"/>`;
    }
    const win = (x, y, w = 34, h = 44, cls = "") =>
      `${glow(u, x + w / 2, y + h / 2, w * 2.4, 0.55)}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#ffc96b" class="${cls}"/><path d="M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}" stroke="#4a2a10" stroke-width="3"/>`;
    const extra =
      vgrad(`${u}sky`, [[0, "#050a15"], [0.6, "#142038"], [1, "#2a3b5a"]]) +
      vgrad(`${u}ground`, [[0, "#1c2333"], [1, "#0a0e17"]]) +
      vgrad(`${u}crate`, [[0, "#3a2a1c"], [1, "#1c140d"]]) +
      `<pattern id="${u}mesh" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
         <path d="M0 0 H14 M0 0 V14" stroke="#cdb894" stroke-width="1.1" stroke-opacity=".45"/></pattern>`;
    return svg(u, extra, `
      <rect width="${W}" height="${H}" fill="url(#${u}sky)"/>
      ${stars(23, 70, 300)}
      ${fog(u, 360, 0.18, "fog-b", 2)}
      <path d="M600 560 L690 400 L760 350 L860 338 L950 380 L1020 560 Z" fill="#1b2741"/>
      ${lighthouse(u, 810, 350, 160, lit)}
      <path d="M0 560 V420 L70 360 L140 420 V400 L230 330 L320 400 V560 Z M320 560 V430 L400 370 L470 430 V410 L560 350 L640 410 V560 Z" fill="#131d31"/>
      <path d="M960 560 V420 L1050 350 L1140 420 V400 L1220 340 L1300 400 V560 Z M1300 560 V410 L1380 350 L1460 410 V420 L1530 370 L1600 410 V560 Z" fill="#131d31"/>
      <rect x="190" y="300" width="20" height="50" fill="#131d31"/><rect x="1180" y="300" width="18" height="60" fill="#131d31"/>
      ${win(96, 450, 22, 28)}${win(420, 440, 22, 28, "flicker")}${win(1090, 440, 22, 28)}${win(1400, 450, 22, 28)}
      <path d="M0 720 V430 L120 330 L240 430 V400 L330 310 L440 400 V720 Z" fill="#0c1424"/>
      <path d="M1160 720 V400 L1260 310 L1360 400 V430 L1480 330 L1600 420 V720 Z" fill="#0c1424"/>
      <rect x="290" y="250" width="26" height="70" fill="#0c1424"/>
      ${win(60, 480)}${win(300, 470, 34, 44, "flicker")}${win(1220, 470)}${win(1460, 480)}
      <path d="M150 720 V610 a34 34 0 0 1 68 0 V720Z" fill="#05080f"/>
      <path d="M1380 720 V610 a34 34 0 0 1 68 0 V720Z" fill="#05080f"/>
      <rect y="700" width="${W}" height="200" fill="url(#${u}ground)"/>
      ${cobbles}
      <ellipse cx="560" cy="820" rx="420" ry="70" fill="#ffb54d" opacity=".13" filter="url(#${u}b30)"/>
      ${glow(u, 560, 425, 380, 0.85, "flicker-slow")}
      <rect x="553" y="430" width="14" height="400" fill="#080c15"/>
      <rect x="540" y="822" width="40" height="14" rx="3" fill="#080c15"/>
      <path d="M535 395 H585 L575 452 H545 Z" fill="#ffd98f"/>
      <path d="M530 395 H590 L560 372 Z" fill="#080c15"/>
      <rect x="543" y="452" width="34" height="8" fill="#080c15"/>
      <path d="M535 395 H585 L575 452 H545 Z" fill="none" stroke="#080c15" stroke-width="4"/>
      <rect x="655" y="740" width="120" height="70" rx="4" fill="url(#${u}crate)"/>
      <path d="M655 763 H775 M655 787 H775" stroke="#140d08" stroke-width="3"/>
      <path d="M672 745 C664 700 672 664 702 650 C730 640 752 660 756 700 L762 745 Z" fill="#0a0d15"/>
      <circle cx="712" cy="628" r="23" fill="#0a0d15"/>
      <circle cx="726" cy="612" r="10" fill="#0a0d15"/>
      <path d="M672 745 C664 700 672 664 702 650 C712 646 720 646 728 648" stroke="#ffb54d" stroke-width="2.5" fill="none" opacity=".45"/>
      <path d="M690 628 a23 23 0 0 1 14 -22" stroke="#ffb54d" stroke-width="2.5" fill="none" opacity=".45"/>
      <path d="M735 700 C770 712 800 740 812 790 C830 812 870 826 900 834 C840 846 760 842 720 826 C730 790 728 740 735 700 Z" fill="url(#${u}mesh)"/>
      <path d="M735 700 C770 712 800 740 812 790 C830 812 870 826 900 834" stroke="#c9b48e" stroke-opacity=".4" stroke-width="2" fill="none"/>
      <path d="M720 826 C760 842 840 846 900 834" stroke="#c9b48e" stroke-opacity=".3" stroke-width="2" fill="none"/>
      ${[[770, 836], [826, 840], [880, 836]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#d8c08a" opacity=".55"/>`).join("")}
      ${fog(u, 690, 0.16, "fog-a", 17)}
    `);
  }

  function cottage(state) {
    const u = `c${counter++}`;
    const r = rng(31);
    let boards = "";
    for (let i = 0; i < 12; i++) {
      const x = 800 + (i - 6) * 190;
      boards += `<line x1="${800 + (i - 6) * 70}" y1="700" x2="${x}" y2="${H}" stroke="#000" stroke-opacity=".35" stroke-width="2"/>`;
    }
    let planks = "";
    for (let i = 0; i < 18; i++) planks += `<line x1="${i * 92 + (r() * 10).toFixed(0)}" y1="0" x2="${i * 92}" y2="700" stroke="#000" stroke-opacity=".18" stroke-width="2"/>`;
    const quilt = [];
    const colors = ["#6b3f37", "#3e4c62", "#7a6340", "#4f5a3f", "#5d3a4f"];
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 7; col++)
        quilt.push(`<rect x="${640 + col * 62}" y="${600 + row * 34}" width="62" height="34" fill="${colors[(row * 3 + col) % colors.length]}" opacity=".85"/>`);
    const extra =
      vgrad(`${u}wall`, [[0, "#2b1f1b"], [1, "#1b1411"]]) +
      vgrad(`${u}floor`, [[0, "#22180f"], [1, "#0d0907"]]) +
      vgrad(`${u}night`, [[0, "#0b1830"], [1, "#2a4166"]]) +
      `<clipPath id="${u}quilt"><path d="M640 604 Q790 570 1074 598 L1074 702 L640 702 Z"/></clipPath>` +
      `<clipPath id="${u}win"><rect x="110" y="190" width="320" height="280"/></clipPath>` +
      hgrad(`${u}firelight`, [[0, "#ff9a3c", 0], [1, "#ff9a3c", 0.22]]);
    const hasKey = here(state, "cottage", "key");
    return svg(u, extra, `
      <rect width="${W}" height="700" fill="url(#${u}wall)"/>
      ${planks}
      <rect y="700" width="${W}" height="200" fill="url(#${u}floor)"/>
      ${boards}
      <rect x="110" y="190" width="320" height="280" fill="url(#${u}night)"/>
      ${moon(u, 330, 260, 22)}
      <rect x="110" y="390" width="320" height="80" fill="#0c172c"/>
      <rect x="110" y="388" width="320" height="2" fill="#9fb3d8" opacity=".3"/>
      <g clip-path="url(#${u}win)">${fog(u, 400, 0.35, "fog-a", 4)}</g>
      <path d="M110 190 H430 V470 H110 Z M270 190 V470 M110 330 H430" stroke="#120c0a" stroke-width="14" fill="none"/>
      <rect x="92" y="470" width="356" height="18" fill="#120c0a"/>
      <path d="M110 488 L430 488 L520 900 L-60 900 Z" fill="#9fb3d8" opacity=".045"/>
      <rect x="470" y="300" width="130" height="400" fill="#140e0b"/>
      <rect x="480" y="310" width="110" height="390" fill="#1f1510" stroke="#0e0907" stroke-width="4"/>
      <circle cx="575" cy="510" r="6" fill="#8a6a3a"/>
      <path d="M452 372 v14" stroke="#8a6a3a" stroke-width="4" stroke-linecap="round"/>
      ${hasKey ? `<g><circle cx="452" cy="398" r="10" fill="none" stroke="#a88a54" stroke-width="5"/><rect x="449" y="406" width="6" height="40" fill="#a88a54"/><rect x="455" y="430" width="10" height="5" fill="#a88a54"/><rect x="455" y="440" width="7" height="5" fill="#a88a54"/></g>${sparkle(452, 420, 0.9)}` : ""}
      ${glow(u, 1330, 620, 520, 0.75, "flicker-slow")}
      <rect x="1180" y="360" width="310" height="340" fill="#2a201c"/>
      <path d="M1180 360 H1490 M1180 430 H1490 M1180 500 H1490 M1180 570 H1490 M1180 640 H1490 M1260 360 V430 M1400 360 V430 M1220 430 V500 M1340 430 V500 M1450 430 V500" stroke="#120c0a" stroke-width="3" opacity=".7"/>
      <rect x="1160" y="340" width="350" height="26" fill="#1a120e"/>
      <path d="M1240 700 V560 a90 90 0 0 1 180 0 V700 Z" fill="#080504"/>
      <ellipse cx="1330" cy="690" rx="70" ry="16" fill="#ff7a1a" opacity=".9" class="flicker"/>
      <ellipse cx="1310" cy="684" rx="30" ry="9" fill="#ffd27a" class="flicker-slow"/>
      <path d="M1290 690 l20 -46 l14 30 l12 -40 l16 56 Z" fill="#ffb347" opacity=".9" class="flame"/>
      <path d="M650 520 Q650 440 730 440 H780 Q860 440 860 520 Z" fill="#241812"/>
      <path d="M672 520 Q672 462 730 462 H780 Q838 462 838 520" fill="none" stroke="#3a281c" stroke-width="6"/>
      <rect x="636" y="440" width="18" height="270" rx="4" fill="#1a110c"/>
      <circle cx="645" cy="436" r="12" fill="#2a1c14"/>
      <rect x="1066" y="530" width="18" height="180" rx="4" fill="#1a110c"/>
      <circle cx="1075" cy="526" r="11" fill="#2a1c14"/>
      <rect x="650" y="560" width="420" height="140" fill="#2a201a"/>
      <g clip-path="url(#${u}quilt)">${quilt.join("")}</g>
      <path d="M640 604 Q790 570 1074 598" stroke="#000" stroke-opacity=".3" stroke-width="3" fill="none"/>
      <ellipse cx="730" cy="565" rx="70" ry="28" fill="#d9cfbf"/>
      <circle cx="752" cy="552" r="26" fill="#c99a7c"/>
      <path d="M722 548 Q740 510 780 530 Q770 548 752 540 Z" fill="#7d2e2e"/>
      <circle cx="785" cy="528" r="7" fill="#e8dccb"/>
      <rect x="640" y="430" width="460" height="290" fill="url(#${u}firelight)" class="flicker-slow"/>
      <ellipse cx="860" cy="790" rx="360" ry="50" fill="#5a2f22" opacity=".55"/>
      <ellipse cx="860" cy="790" rx="320" ry="40" fill="none" stroke="#a46a3a" stroke-opacity=".3" stroke-width="3"/>
    `);
  }

  function workshop(state) {
    const u = `w${counter++}`;
    const net = (x1, x2, depth, op) =>
      `<path d="M${x1} 100 Q${(x1 + x2) / 2} ${depth} ${x2} 100 Z" fill="url(#${u}mesh)" opacity="${op}"/>
       <path d="M${x1} 100 Q${(x1 + x2) / 2} ${depth} ${x2} 100" stroke="#a59a86" stroke-opacity=".35" stroke-width="2" fill="none"/>`;
    const float = (x, y, rr, c) =>
      `<line x1="${x}" y1="100" x2="${x}" y2="${y - rr}" stroke="#6b604f" stroke-width="2"/>
       <circle cx="${x}" cy="${y}" r="${rr}" fill="${c}" opacity=".7"/>
       <circle cx="${x - rr * 0.35}" cy="${y - rr * 0.35}" r="${rr * 0.25}" fill="#fff" opacity=".35"/>`;
    const tins = (y) => {
      let s = "";
      const r = rng(y);
      let x = 1120;
      while (x < 1470) {
        const w = 28 + r() * 40;
        const h = 30 + r() * 50;
        const c = ["#3a4150", "#5b4636", "#2f4a46", "#4a3a44"][Math.floor(r() * 4)];
        s += `<rect x="${x.toFixed(0)}" y="${(y - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" rx="3" fill="${c}"/>`;
        x += w + 8 + r() * 20;
      }
      return s;
    };
    const extra =
      vgrad(`${u}wall`, [[0, "#1d2229"], [1, "#12151a"]]) +
      vgrad(`${u}floor`, [[0, "#1a1714"], [1, "#0a0908"]]) +
      `<pattern id="${u}mesh" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
         <path d="M0 0 H22 M0 0 V22" stroke="#b7ab95" stroke-width="1.3" stroke-opacity=".55"/></pattern>`;
    const hasOil = here(state, "workshop", "oil");
    return svg(u, extra, `
      <rect width="${W}" height="720" fill="url(#${u}wall)"/>
      <rect y="720" width="${W}" height="180" fill="url(#${u}floor)"/>
      <path d="M0 720 H${W}" stroke="#000" stroke-opacity=".5" stroke-width="3"/>
      <rect y="60" width="${W}" height="44" fill="#0d0f13"/>
      <rect x="200" y="0" width="40" height="104" fill="#0d0f13"/><rect x="800" y="0" width="40" height="104" fill="#0d0f13"/><rect x="1380" y="0" width="40" height="104" fill="#0d0f13"/>
      ${glow(u, 520, 600, 560, 0.85, "flicker-slow")}
      ${net(120, 560, 460, 0.7)}${net(480, 860, 380, 0.55)}${net(900, 1160, 300, 0.45)}
      ${float(300, 380, 22, "#3f7f7a")}${float(660, 330, 18, "#4a6fa0")}${float(1030, 270, 16, "#6aa07a")}
      <rect x="1100" y="360" width="400" height="12" fill="#2a2018"/><rect x="1100" y="500" width="400" height="12" fill="#2a2018"/><rect x="1100" y="640" width="400" height="12" fill="#2a2018"/>
      <rect x="1100" y="300" width="10" height="420" fill="#1c150f"/><rect x="1490" y="300" width="10" height="420" fill="#1c150f"/>
      ${tins(360)}${tins(500)}
      <ellipse cx="1180" cy="620" rx="44" ry="14" fill="none" stroke="#8b7a5c" stroke-width="7"/>
      <ellipse cx="1180" cy="608" rx="44" ry="14" fill="none" stroke="#8b7a5c" stroke-width="7"/>
      ${hasOil ? `<g><rect x="1300" y="570" width="66" height="70" rx="6" fill="#7a2b22"/><rect x="1300" y="586" width="66" height="10" fill="#5a1f19"/>
        <path d="M1312 570 Q1333 540 1354 570" stroke="#3a1410" stroke-width="6" fill="none"/>
        <path d="M1366 582 L1392 566 L1396 572 L1370 590 Z" fill="#5a1f19"/>
        <rect x="1306" y="604" width="20" height="26" fill="#d9b679" opacity=".6"/></g>${sparkle(1336, 560)}` : ""}
      <rect x="240" y="630" width="640" height="22" fill="#3a2b1e"/>
      <rect x="240" y="652" width="640" height="10" fill="#1f160f"/>
      <rect x="270" y="662" width="20" height="160" fill="#1f160f"/><rect x="830" y="662" width="20" height="160" fill="#1f160f"/>
      <rect x="380" y="602" width="90" height="12" rx="3" fill="#4a4f59"/><rect x="460" y="594" width="22" height="28" rx="3" fill="#2a2d33"/>
      <path d="M600 630 L700 604 L712 616 L612 630 Z" fill="#6b6f78"/>
      ${glow(u, 780, 570, 160, 1, "flicker")}
      <rect x="760" y="572" width="40" height="58" rx="6" fill="#ffd38a" opacity=".9"/>
      <path d="M756 572 H804 L796 556 H764 Z M770 630 H790" fill="#15110d" stroke="#15110d" stroke-width="4"/>
      <ellipse cx="560" cy="860" rx="480" ry="40" fill="#ffb54d" opacity=".07" filter="url(#${u}b30)"/>
    `);
  }

  function cliff(state) {
    const u = `k${counter++}`;
    const lit = !!state.flags.lampLit;
    const r = rng(41);
    let grass = "";
    // Tufts of grass along the cliff edge: little fans of filled blades.
    const tuft = (x, y, s) => {
      let blades = "";
      for (let k = -2; k <= 2; k++) {
        const lean = k * 5 + 6;
        const h = (18 + r() * 16) * s;
        blades += `<path d="M${(x + k * 3 * s).toFixed(1)} ${y} q${(lean * 0.4 * s).toFixed(1)} ${(-h * 0.6).toFixed(1)} ${(lean * s).toFixed(1)} ${(-h).toFixed(1)} q${(-lean * 0.35 * s).toFixed(1)} ${(h * 0.55).toFixed(1)} ${(-lean * 0.55 * s + 3 * s).toFixed(1)} ${h.toFixed(1)} Z"/>`;
      }
      return `<g class="sway" fill="#0c141b" style="animation-delay:${(r() * 2).toFixed(2)}s">${blades}</g>`;
    };
    const edgeY = (x) => (x < 1000 ? 720 - ((x - 590) / 410) * 108 : 612 - ((x - 1000) / 600) * 52);
    for (let i = 0; i < 26; i++) {
      const x = 600 + r() * 980;
      grass += tuft(x, (edgeY(x) + 6).toFixed(0), 0.9 + r() * 0.5);
    }
    for (let i = 0; i < 12; i++) {
      const x = 700 + r() * 900;
      grass += tuft(x, (780 + r() * 110).toFixed(0), 1.4 + r() * 0.6);
    }
    let foam = "";
    for (let i = 0; i < 10; i++) {
      foam += `<path d="M${(r() * 520).toFixed(0)} ${(700 + r() * 190).toFixed(0)} q20 -8 40 0 t40 0" stroke="#dfe8ff" stroke-width="2" fill="none" opacity="${(0.12 + r() * 0.2).toFixed(2)}" class="wave"/>`;
    }
    const extra =
      vgrad(`${u}sky`, [[0, "#070c18"], [0.5, "#17243e"], [1, "#33466a"]]) +
      vgrad(`${u}sea`, [[0, "#1c2c4a"], [1, "#060b15"]]) +
      vgrad(`${u}land`, [[0, "#152029"], [1, "#070b10"]]);
    return svg(u, extra, `
      <rect width="${W}" height="${H}" fill="url(#${u}sky)"/>
      ${stars(47, 60, 260)}
      ${moon(u, 380, 170, 34)}
      <g filter="url(#${u}b30)" class="fog fog-b" opacity=".55">
        <ellipse cx="300" cy="200" rx="260" ry="30" fill="#2a3a58"/><ellipse cx="520" cy="150" rx="200" ry="22" fill="#2a3a58"/></g>
      <rect y="590" width="${W}" height="310" fill="url(#${u}sea)"/>
      <rect y="590" width="${W}" height="2" fill="#9fb3d8" opacity=".2"/>
      ${foam}
      <path d="M60 900 L90 820 L150 800 L190 840 L230 900 Z M300 900 L330 860 L380 850 L420 900 Z" fill="#05080e"/>
      ${fog(u, 640, 0.3, "fog-a", 6)}
      <path d="M500 900 C520 820 540 760 590 720 C700 690 860 650 1000 612 L1600 560 L1600 900 Z" fill="url(#${u}land)"/>
      <path d="M500 900 C520 820 540 760 590 720 C700 690 860 650 1000 612 L1600 560" stroke="#3a4c5c" stroke-width="2" fill="none" opacity=".5"/>
      <path d="M820 900 C860 820 960 760 1080 720 C1150 696 1200 676 1236 648 L1284 648 C1260 690 1190 730 1120 770 C1020 820 980 860 980 900 Z" fill="#2a2e36" opacity=".8"/>
      ${lighthouse(u, 1260, 650, 620, lit, { doorOpen: !!state.flags.doorOpen, light: "#55648a", mid: "#27324d", dark: "#0f1626" })}
      ${grass}
      ${fog(u, 520, 0.22, "fog-b", 12)}
      ${fog(u, 820, 0.2, "fog-a", 15)}
    `);
  }

  function lantern(state) {
    const u = `l${counter++}`;
    const lit = !!state.flags.lampLit;
    const oiled = !!state.flags.lampOiled;
    let rings = "";
    for (let i = 0; i <= 10; i++) {
      const y = 250 + i * 38;
      const rx = 120 + 46 * Math.sin((Math.PI * i) / 10);
      rings += `<ellipse cx="800" cy="${y}" rx="${rx.toFixed(0)}" ry="11" fill="none" stroke="${lit ? "#fff0c2" : "#93a8c8"}" stroke-opacity="${lit ? 0.85 : 0.4}" stroke-width="${lit ? 3 : 2}"/>`;
    }
    const extra =
      vgrad(`${u}out`, [[0, "#070d1a"], [0.6, "#17253f"], [1, "#2b3f62"]]) +
      hgrad(`${u}glass`, [[0, lit ? "#ffcf7a" : "#1a2740", lit ? 0.5 : 0.75], [0.35, lit ? "#fff3cf" : "#3a5378", lit ? 0.85 : 0.55], [1, lit ? "#ffb54d" : "#121d30", lit ? 0.55 : 0.8]]) +
      vgrad(`${u}brass`, [[0, "#9a7a48"], [1, "#3d2e1a"]]) +
      vgrad(`${u}floor`, [[0, "#1a1f29"], [1, "#07090d"]]);
    const panes = [[0, 230], [230, 560], [1040, 1370], [1370, 1600]];
    return svg(u, extra, `
      <rect width="${W}" height="${H}" fill="url(#${u}out)"/>
      ${stars(53, 50, 300)}
      ${fog(u, 520, 0.35, "fog-a", 8)}
      ${lit ? `<g class="beam beam-l"><path d="M800 440 L-200 180 L-200 760 Z" fill="url(#${u}beamL)"/></g><g class="beam beam-r"><path d="M800 440 L1800 180 L1800 760 Z" fill="url(#${u}beamR)"/></g>` : ""}
      <rect y="0" width="${W}" height="70" fill="#0b0f17"/>
      <path d="M230 70 L200 760 M560 70 L548 760 M1040 70 L1052 760 M1370 70 L1400 760" stroke="#0b0f17" stroke-width="22"/>
      <path d="M0 600 H${W}" stroke="#0b0f17" stroke-width="10"/>
      <path d="M0 640 H${W}" stroke="#0b0f17" stroke-width="5"/>
      ${panes.map(([a, b]) => { const m = (a + b) / 2; return `<path d="M${m + 10} 80 L${m + 70} 80 L${m - 40} 590 L${m - 100} 590 Z" fill="#cfe0ff" opacity=".035"/><path d="M${m + 90} 80 L${m + 104} 80 L${m - 6} 590 L${m - 20} 590 Z" fill="#cfe0ff" opacity=".04"/>`; }).join("")}
      ${lit ? glow(u, 800, 440, 900, 1, "pulse") : ""}
      <rect y="760" width="${W}" height="140" fill="url(#${u}floor)"/>
      <path d="M0 790 H${W} M0 830 H${W} M0 870 H${W} M200 760 L120 900 M500 760 L460 900 M800 760 V900 M1100 760 L1140 900 M1400 760 L1480 900" stroke="#000" stroke-opacity=".5" stroke-width="2"/>
      ${lit ? `<ellipse cx="800" cy="800" rx="520" ry="60" fill="#ffcf7a" opacity=".25" filter="url(#${u}b30)"/>` : ""}
      <path d="M690 660 H910 L950 770 H650 Z" fill="url(#${u}brass)"/>
      <rect x="640" y="760" width="320" height="18" rx="4" fill="#2e2214"/>
      ${[690, 760, 840, 910].map((x) => `<circle cx="${x}" cy="700" r="5" fill="#c9a86a" opacity=".7"/>`).join("")}
      <path d="M680 250 Q800 200 920 250 L966 440 L920 630 Q800 680 680 630 L634 440 Z" fill="url(#${u}glass)"/>
      ${rings}
      <path d="M700 260 Q690 440 708 620" stroke="#fff" stroke-opacity="${lit ? 0.6 : 0.18}" stroke-width="8" fill="none"/>
      <path d="M680 250 Q800 170 920 250 Z" fill="url(#${u}brass)"/>
      <rect x="788" y="170" width="24" height="40" rx="4" fill="#3d2e1a"/>
      <rect x="680" y="630" width="240" height="34" rx="6" fill="url(#${u}brass)"/>
      ${lit ? `<ellipse cx="800" cy="440" rx="60" ry="80" fill="#fffbe8"/>${glow(u, 800, 440, 260, 1, "flicker")}` : oiled ? `<ellipse cx="800" cy="452" rx="22" ry="10" fill="#d9b679" opacity=".55"/><path d="M800 420 V448" stroke="#2a1d10" stroke-width="5"/>` : `<path d="M800 420 V452" stroke="#1a140d" stroke-width="5"/><ellipse cx="800" cy="456" rx="22" ry="8" fill="#2e2418"/>`}
      <path d="M120 900 L180 800 H330 L300 900 Z" fill="#05070b"/>
      <path d="M180 800 H330" stroke="#3a4356" stroke-width="3"/>
    `);
  }

  const SCENES = { jetty, square, cottage, workshop, cliff, lantern };

  return {
    // Hand-drawn rooms have a scene name; rooms the AI invents have a
    // scene description, drawn by composer.js.
    render(room, roomId, state) {
      if (typeof room.scene === "string" && SCENES[room.scene]) return SCENES[room.scene](state);
      return Composer.render(room.scene || {}, room, roomId, state);
    },
    lighthouse(u, x, base, h, lit) {
      const id = `p${counter++}`;
      return defs(id) + lighthouse(id, x, base, h, lit);
    },
  };
})();
