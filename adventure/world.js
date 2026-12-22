// =====================================================================
//  THE WORLD of "The Last Light of Fogwick"
//
//  This file holds every place, item, character and puzzle.
//  Want a new room? Copy one in ROOMS, give it a new id, and add an
//  exit to it from another room. The AI uses these descriptions as the
//  facts of the world, so write what is really there.
// =====================================================================

const WORLD = {
  title: "The Last Light of Fogwick",
  start: "jetty",

  intro:
    "Dusk is falling as your rowboat bumps against the old jetty of Fogwick Island. " +
    "Fog is rolling in from the sea. Somewhere out there, the fishing boat Marigold is trying " +
    "to find her way home, and the lighthouse on the cliff is dark.",

  ending:
    "The great lamp roars to life. A golden beam sweeps out across the fog, once, twice, " +
    "and far out on the water a foghorn answers. The Marigold is coming home.",

  ROOMS: {
    jetty: {
      name: "The Old Jetty",
      scene: "jetty",
      description:
        "Weathered planks creak under your feet. Your little rowboat bobs beside the jetty. " +
        "Up the hill, a few windows of the harbour glow orange, and high on the northern cliff " +
        "the lighthouse stands dark against the fog.",
      exits: { north: "square" },
      items: ["matches"],
    },

    square: {
      name: "Harbour Square",
      scene: "square",
      description:
        "Crooked stone cottages lean around a cobbled square. A single lantern hisses on its post. " +
        "Old Maren sits on an upturned crate under it, mending a fishing net.",
      exits: { south: "jetty", west: "cottage", east: "workshop", north: "cliff" },
      items: [],
      characters: ["maren"],
    },

    cottage: {
      name: "Keeper's Cottage",
      scene: "cottage",
      description:
        "A warm, low room smelling of woodsmoke. Old Tobin, the lighthouse keeper, lies in bed " +
        "under three quilts, coughing in his sleep. Embers glow in the fireplace.",
      exits: { east: "square" },
      items: ["key"],
      characters: ["tobin"],
    },

    workshop: {
      name: "Net Workshop",
      scene: "workshop",
      description:
        "Fishing nets hang from the rafters like grey curtains. Shelves are crammed with floats, " +
        "ropes and tins. A workbench is covered in tools.",
      exits: { west: "square" },
      items: ["oil"],
    },

    cliff: {
      name: "Cliff Path",
      scene: "cliff",
      description:
        "The wind tugs at your coat on the narrow cliff path. Far below, waves crash on the rocks. " +
        "The lighthouse towers above you, its heavy iron door shut tight.",
      exits: { south: "square", north: "lantern" },
      locked: { north: "The iron door of the lighthouse is locked. It needs a key." },
      targets: ["door"],
      items: [],
    },

    lantern: {
      name: "The Lantern Room",
      scene: "lantern",
      description:
        "At the top of a long spiral stair is the lantern room, walled with glass. " +
        "In the middle stands the great lamp inside its glittering glass lens, cold and dark.",
      exits: { south: "cliff" },
      targets: ["lamp"],
      items: [],
    },
  },

  ITEMS: {
    matches: {
      name: "tin of matches",
      words: ["matches", "match", "tin", "matchbox"],
      description: "A dented tin of storm matches, tucked under the seat of your rowboat.",
    },
    key: {
      name: "iron key",
      words: ["key", "iron key"],
      description: "A big iron key hanging on a hook by the cottage door.",
    },
    oil: {
      name: "can of lamp oil",
      words: ["oil", "can", "lamp oil", "oil can"],
      description: "A heavy can of lamp oil on the bottom shelf.",
    },
  },

  CHARACTERS: {
    maren: {
      name: "Maren",
      words: ["maren", "old maren", "woman", "net mender"],
      description: "An old net-mender with salt-white hair and quick, knotted fingers.",
      personality: "Gruff but kind, talks like an old sailor, loves the island.",
      knows: [
        "Tobin is sick, so tonight the lamp needs someone else.",
        "Tobin keeps the lighthouse key on a hook in his cottage, to the west.",
        "Lamp oil is kept in the net workshop, to the east.",
        "The lamp needs oil first, and then a flame.",
        "Her son sails on the Marigold, out in the fog tonight.",
      ],
    },
    tobin: {
      name: "Old Tobin",
      words: ["tobin", "keeper", "old tobin", "man"],
      description: "The old lighthouse keeper, feverish and half asleep.",
      personality: "Sleepy and feverish; mumbles short, kind, half-finished sentences.",
      knows: [
        "The key is on the hook by the door.",
        "Oil the lamp first, then light it.",
        "Matches! Always keep matches dry.",
      ],
    },
  },

  TARGETS: {
    door: {
      name: "lighthouse door",
      words: ["door", "iron door", "lighthouse door", "lock"],
    },
    lamp: {
      name: "great lamp",
      words: ["lamp", "great lamp", "light", "lens", "wick"],
    },
  },

  // What happens when you use an item on a target.
  // needs: flags that must be set first. sets: flag to set. unlock: "room.direction".
  PUZZLES: [
    {
      item: "key", target: "door", room: "cliff",
      unlock: "cliff.north", sets: "doorOpen", usedUp: false,
      done: "The key turns with a heavy clunk, and the iron door swings open onto a spiral stair.",
    },
    {
      item: "oil", target: "lamp", room: "lantern",
      sets: "lampOiled", usedUp: true,
      done: "You pour the oil into the lamp until the wick is soaked and shining.",
    },
    {
      item: "matches", target: "lamp", room: "lantern",
      needs: ["lampOiled"], sets: "lampLit", usedUp: true, wins: true,
      notYet: "You strike a match, but the wick is bone dry. The lamp needs oil first.",
      done: "You strike a match and touch it to the wick.",
    },
  ],
};
