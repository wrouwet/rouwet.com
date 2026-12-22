// =====================================================================
//  THE STARTING WORLD of "The Last Light of Fogwick"
//
//  This is only the beginning. While you play, the AI game master adds
//  new places, items, characters and facts, and the game remembers them.
//
//  Exits: "to" is the id of the room it leads to, or null when nobody has
//  been there yet (the AI invents that place the first time you go).
//  "blocked" is a reason the exit can't be used yet, or null.
//  Rooms with a hand-drawn picture use scene: "<name>" (see scenes.js);
//  new rooms get a scene description that scenes.js draws from parts.
// =====================================================================

const WORLD = {
  title: "The Last Light of Fogwick",
  start: "jetty",
  time: "night",

  intro:
    "Dusk is falling as your rowboat bumps against the old jetty of Fogwick Island. " +
    "Fog is rolling in from the sea. Somewhere out there, the fishing boat Marigold is trying " +
    "to find her way home, and the lighthouse on the cliff is dark.",

  goal: "Relight the lighthouse lamp so the Marigold can find her way home.",

  facts: [
    "You are a young apprentice lighthouse keeper who just arrived on Fogwick Island.",
    "Old Tobin, the lighthouse keeper, is sick in bed in his cottage.",
    "The fishing boat Marigold, with Maren's son aboard, is somewhere in the fog tonight.",
    "The iron key from Tobin's cottage opens the lighthouse door.",
    "The great lamp needs oil first, and then a flame.",
  ],

  ROOMS: {
    jetty: {
      name: "The Old Jetty",
      scene: "jetty",
      description:
        "Weathered planks creak under your feet. Your little rowboat bobs beside the jetty. " +
        "Up the hill, a few windows of the harbour glow orange, and high on the northern cliff " +
        "the lighthouse stands dark against the fog.",
      exits: {
        north: { to: "square", hint: "a path up to the harbour" },
        "along the shore": { to: null, hint: "a pebbly beach curving away east into the fog" },
      },
      items: ["matches"],
    },

    square: {
      name: "Harbour Square",
      scene: "square",
      description:
        "Crooked stone cottages lean around a cobbled square. A single lantern hisses on its post. " +
        "Old Maren sits on an upturned crate under it, mending a fishing net.",
      exits: {
        south: { to: "jetty", hint: "down to the jetty" },
        west: { to: "cottage", hint: "the keeper's cottage" },
        east: { to: "workshop", hint: "the net workshop" },
        north: { to: "cliff", hint: "the cliff path up to the lighthouse" },
        "down the lane": { to: null, hint: "a narrow lane between two cottages, leading inland" },
      },
      items: [],
      characters: ["maren"],
    },

    cottage: {
      name: "Keeper's Cottage",
      scene: "cottage",
      description:
        "A warm, low room smelling of woodsmoke. Old Tobin, the lighthouse keeper, lies in bed " +
        "under three quilts, coughing in his sleep. Embers glow in the fireplace.",
      exits: { east: { to: "square", hint: "back to the square" } },
      items: ["key"],
      characters: ["tobin"],
    },

    workshop: {
      name: "Net Workshop",
      scene: "workshop",
      description:
        "Fishing nets hang from the rafters like grey curtains. Shelves are crammed with floats, " +
        "ropes and tins. A workbench is covered in tools.",
      exits: {
        west: { to: "square", hint: "back to the square" },
        "back door": { to: null, hint: "a creaky back door, with sand drifting under it" },
      },
      items: ["oil"],
    },

    cliff: {
      name: "Cliff Path",
      scene: "cliff",
      description:
        "The wind tugs at your coat on the narrow cliff path. Far below, waves crash on the rocks. " +
        "The lighthouse towers above you, its heavy iron door shut tight.",
      exits: {
        south: { to: "square", hint: "down to the square" },
        north: { to: "lantern", hint: "the iron door of the lighthouse", blocked: "The iron door of the lighthouse is locked." },
        "goat track": { to: null, hint: "a steep goat track winding down the cliff face" },
      },
      items: [],
    },

    lantern: {
      name: "The Lantern Room",
      scene: "lantern",
      description:
        "At the top of a long spiral stair is the lantern room, walled with glass. " +
        "In the middle stands the great lamp inside its glittering glass lens, cold and dark.",
      exits: { south: { to: "cliff", hint: "down the spiral stair" } },
      items: [],
    },
  },

  ITEMS: {
    matches: { name: "tin of matches", description: "A dented tin of storm matches, tucked under the seat of your rowboat." },
    key: { name: "iron key", description: "A big iron key hanging on a hook by the cottage door." },
    oil: { name: "can of lamp oil", description: "A heavy can of lamp oil on the bottom shelf." },
  },

  CHARACTERS: {
    maren: {
      name: "Maren",
      description: "An old net-mender with salt-white hair and quick, knotted fingers.",
      personality: "Gruff but kind, talks like an old sailor, loves the island.",
      knows: [
        "Tobin keeps the lighthouse key on a hook in his cottage, to the west.",
        "Lamp oil is kept in the net workshop, to the east.",
        "The lamp needs oil first, and then a flame.",
        "Her son sails on the Marigold, out in the fog tonight.",
        "Old stories say there is more to Fogwick than the harbour: caves, a drowned chapel, and lights in the hills.",
      ],
    },
    tobin: {
      name: "Old Tobin",
      description: "The old lighthouse keeper, feverish and half asleep.",
      personality: "Sleepy and feverish; mumbles short, kind, half-finished sentences.",
      knows: ["The key is on the hook by the door.", "Oil the lamp first, then light it.", "Always keep matches dry."],
    },
  },
};
