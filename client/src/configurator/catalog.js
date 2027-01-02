// Furniture and fitting catalogue.
//   w / d / h  default footprint and height in metres
//   z          height of the underside above the floor (wall-mounted pieces)
//   ceil       hangs from the ceiling instead of standing on the floor
//   tint       which part of a "look" colours it: wood, fabric or paint
//   small      drawn as a round symbol in the plan (electrical points, notes)
//   free       ignored by the overlap check (rugs, wall art, things at different heights)
export const GROUPS = [
  "Living",
  "Bedroom",
  "Dining and work",
  "Storage",
  "Kitchen and bath",
  "Decor",
  "Outdoor",
  "Electrical",
];

export const CATALOG = {
  sofa: { group: "Living", label: "Sofa", w: 2.1, d: 0.9, h: 0.85, color: "#6b7a8f", tint: "fabric" },
  armchair: { group: "Living", label: "Armchair", w: 0.85, d: 0.85, h: 0.85, color: "#a0705a", tint: "fabric" },
  ottoman: { group: "Living", label: "Ottoman", w: 0.55, d: 0.55, h: 0.42, color: "#a0705a", tint: "fabric" },
  coffeeTable: { group: "Living", label: "Coffee table", w: 1.0, d: 0.6, h: 0.4, color: "#7d5a3c", tint: "wood" },
  tvUnit: { group: "Living", label: "TV unit", w: 1.8, d: 0.4, h: 0.5, color: "#5a4636", tint: "wood" },
  sideboard: { group: "Living", label: "Sideboard", w: 1.5, d: 0.45, h: 0.85, color: "#8c6a48", tint: "wood" },

  bed: { group: "Bedroom", label: "Double bed", w: 1.6, d: 2.0, h: 1.0, color: "#c9b79c", tint: "fabric" },
  singleBed: { group: "Bedroom", label: "Single bed", w: 1.0, d: 2.0, h: 0.9, color: "#c9b79c", tint: "fabric" },
  bedside: { group: "Bedroom", label: "Bedside table", w: 0.45, d: 0.4, h: 0.5, color: "#8c6a48", tint: "wood" },
  dresser: { group: "Bedroom", label: "Dressing table", w: 1.0, d: 0.45, h: 1.45, color: "#d8cfc0", tint: "paint" },

  diningTable: {
    group: "Dining and work",
    label: "Dining table",
    w: 1.6,
    d: 0.9,
    h: 0.75,
    color: "#9a6b43",
    tint: "wood",
  },
  roundTable: {
    group: "Dining and work",
    label: "Round table",
    w: 1.0,
    d: 1.0,
    h: 0.75,
    color: "#9a6b43",
    tint: "wood",
  },
  desk: { group: "Dining and work", label: "Study desk", w: 1.2, d: 0.6, h: 0.75, color: "#b08a5f", tint: "wood" },

  wardrobe: { group: "Storage", label: "Wardrobe", w: 1.8, d: 0.6, h: 2.2, color: "#d8cfc0", tint: "paint" },
  bookshelf: { group: "Storage", label: "Bookshelf", w: 1.0, d: 0.35, h: 2.0, color: "#8c6a48", tint: "wood" },
  shoeRack: { group: "Storage", label: "Shoe rack", w: 0.9, d: 0.35, h: 1.1, color: "#8c6a48", tint: "wood" },
  poojaUnit: { group: "Storage", label: "Pooja unit", w: 0.9, d: 0.4, h: 1.8, color: "#9a6b43", tint: "wood" },

  kitchenCounter: {
    group: "Kitchen and bath",
    label: "Kitchen counter",
    w: 2.4,
    d: 0.6,
    h: 0.9,
    color: "#e4dfd5",
    tint: "paint",
  },
  fridge: { group: "Kitchen and bath", label: "Fridge", w: 0.7, d: 0.7, h: 1.8, color: "#d5d8da" },
  washer: { group: "Kitchen and bath", label: "Washing machine", w: 0.6, d: 0.6, h: 0.9, color: "#e6e8ea" },
  toilet: { group: "Kitchen and bath", label: "Toilet", w: 0.4, d: 0.7, h: 0.8, color: "#f4f4f2" },
  basin: { group: "Kitchen and bath", label: "Wash basin", w: 0.6, d: 0.45, h: 0.85, color: "#e9e6df" },
  shower: { group: "Kitchen and bath", label: "Shower screen", w: 0.9, d: 0.9, h: 2.0, color: "#cfe3e8" },

  rug: { group: "Decor", label: "Rug", w: 2.4, d: 1.7, h: 0.02, color: "#b9a58a", tint: "fabric", free: true },
  plant: { group: "Decor", label: "Plant", w: 0.45, d: 0.45, h: 1.1, color: "#4f7a4a" },
  floorLamp: { group: "Decor", label: "Floor lamp", w: 0.35, d: 0.35, h: 1.6, color: "#e9d9b8" },
  curtain: {
    group: "Decor",
    label: "Curtain",
    w: 1.8,
    d: 0.12,
    h: 2.4,
    z: 0.05,
    color: "#c8b9a6",
    tint: "fabric",
    free: true,
  },
  artFrame: { group: "Decor", label: "Wall art", w: 0.9, d: 0.04, h: 0.7, z: 1.3, color: "#c98f4a", free: true },
  mirror: { group: "Decor", label: "Mirror", w: 0.6, d: 0.04, h: 1.2, z: 0.8, color: "#cfd8dc", free: true },
  pendant: { group: "Decor", label: "Pendant light", w: 0.4, d: 0.4, h: 0.5, ceil: true, color: "#e0b25c", free: true },

  // Outdoor: trees, planting, pool and patio pieces, a car. "trunk" is the solid part used when walking.
  tree: { group: "Outdoor", label: "Tree", w: 3.0, d: 3.0, h: 4.5, color: "#4f7a45", free: true, trunk: 0.35 },
  palm: { group: "Outdoor", label: "Palm tree", w: 2.4, d: 2.4, h: 4.8, color: "#5d8a4a", free: true, trunk: 0.3 },
  shrub: { group: "Outdoor", label: "Shrub", w: 0.9, d: 0.9, h: 0.8, color: "#5b8a4e", free: true },
  flowerbed: { group: "Outdoor", label: "Flower bed", w: 2.0, d: 0.7, h: 0.35, color: "#d65a7a", free: true },
  hedge: { group: "Outdoor", label: "Hedge", w: 3.0, d: 0.6, h: 1.1, color: "#3f6b3a", free: true },
  planter: { group: "Outdoor", label: "Planter pot", w: 0.6, d: 0.6, h: 0.9, color: "#b0643f", free: true },
  lounger: { group: "Outdoor", label: "Sun lounger", w: 0.7, d: 2.0, h: 0.4, color: "#e8e2d4", tint: "fabric" },
  parasol: { group: "Outdoor", label: "Parasol", w: 2.4, d: 2.4, h: 2.5, color: "#d9a441", tint: "fabric", free: true },
  outdoorSofa: { group: "Outdoor", label: "Outdoor sofa", w: 2.0, d: 0.85, h: 0.8, color: "#c9b79c", tint: "fabric" },
  patioTable: { group: "Outdoor", label: "Patio table", w: 1.0, d: 1.0, h: 0.72, color: "#6b5a48", tint: "wood" },
  gardenBench: { group: "Outdoor", label: "Garden bench", w: 1.5, d: 0.5, h: 0.8, color: "#9a6b43", tint: "wood" },
  swing: { group: "Outdoor", label: "Swing", w: 1.4, d: 1.8, h: 2.0, color: "#9a6b43", tint: "wood" },
  fountain: { group: "Outdoor", label: "Fountain", w: 1.4, d: 1.4, h: 1.1, color: "#cfc8b8" },
  pergola: { group: "Outdoor", label: "Pergola", w: 3.0, d: 3.0, h: 2.6, color: "#8c6a48", tint: "wood", free: true },
  car: { group: "Outdoor", label: "Car", w: 1.85, d: 4.5, h: 1.45, color: "#8a929c" },
  lampPost: {
    group: "Outdoor",
    label: "Garden light",
    w: 0.25,
    d: 0.25,
    h: 3.0,
    color: "#2c2a27",
    free: true,
    lamp: true,
  },
  gate: { group: "Outdoor", label: "Gate", w: 3.0, d: 0.12, h: 1.6, color: "#2f3a3a", free: true },

  ceilingLight: {
    group: "Electrical",
    label: "Ceiling light",
    w: 0.3,
    d: 0.3,
    h: 0.05,
    ceil: true,
    small: "L",
    color: "#f2c94c",
    free: true,
  },
  spot: {
    group: "Electrical",
    label: "Spot light",
    w: 0.1,
    d: 0.1,
    h: 0.05,
    ceil: true,
    small: "•",
    color: "#f2c94c",
    free: true,
  },
  fan: {
    group: "Electrical",
    label: "Ceiling fan",
    w: 1.2,
    d: 1.2,
    h: 0.3,
    ceil: true,
    small: "F",
    color: "#d9d4c9",
    free: true,
  },
  ac: {
    group: "Electrical",
    label: "Air conditioner",
    w: 0.9,
    d: 0.25,
    h: 0.3,
    z: 2.2,
    small: "AC",
    color: "#f1f1ee",
    free: true,
  },
  socket: {
    group: "Electrical",
    label: "Power socket",
    w: 0.08,
    d: 0.08,
    h: 0.08,
    z: 0.3,
    small: "S",
    color: "#4a90a4",
    free: true,
  },
  switchBoard: {
    group: "Electrical",
    label: "Switch board",
    w: 0.14,
    d: 0.04,
    h: 0.14,
    z: 1.2,
    small: "SW",
    color: "#4a90a4",
    free: true,
  },
  dataPoint: {
    group: "Electrical",
    label: "TV / data point",
    w: 0.08,
    d: 0.08,
    h: 0.08,
    z: 0.3,
    small: "D",
    color: "#4a90a4",
    free: true,
  },

  note: {
    group: "Electrical",
    label: "Note",
    w: 0.3,
    d: 0.3,
    h: 0.02,
    small: "!",
    color: "#d6453b",
    free: true,
    hidden: true,
  },
};

// Styles of one piece. Choosing one sets the size (and height above the floor, if it has one) and remembers the id
// on the item as `variant`, which the 3D drawing reads. The entry marked `def` matches the plain catalogue size.
export const VARIANTS = {
  sofa: [
    { id: "three", label: "3-seater", w: 2.1, d: 0.9, def: true },
    { id: "two", label: "2-seater", w: 1.6, d: 0.9 },
    { id: "lshape", label: "L-shaped with chaise", w: 2.6, d: 1.6 },
  ],
  bed: [
    { id: "queen", label: "Queen (1.5 m)", w: 1.5, d: 2.0 },
    { id: "double", label: "Double (1.6 m)", w: 1.6, d: 2.0, def: true },
    { id: "king", label: "King (1.8 m)", w: 1.8, d: 2.0, h: 1.1 },
  ],
  wardrobe: [
    { id: "two", label: "2-door hinged", w: 1.2, d: 0.6, h: 2.2 },
    { id: "three", label: "3-door hinged", w: 1.8, d: 0.6, h: 2.2, def: true },
    { id: "sliding", label: "Sliding door", w: 2.4, d: 0.65, h: 2.4 },
  ],
  tvUnit: [
    { id: "floor", label: "Floor unit", w: 1.8, d: 0.4, h: 0.5, def: true },
    { id: "floating", label: "Floating wall unit", w: 2.0, d: 0.35, h: 0.4, z: 0.3 },
    { id: "wall", label: "Full TV wall", w: 2.8, d: 0.4, h: 2.3 },
  ],
  diningTable: [
    { id: "four", label: "4-seater", w: 1.2, d: 0.8, h: 0.75 },
    { id: "six", label: "6-seater", w: 1.6, d: 0.9, h: 0.75, def: true },
    { id: "eight", label: "8-seater", w: 2.2, d: 1.0, h: 0.75 },
  ],
  desk: [
    { id: "compact", label: "Compact", w: 1.0, d: 0.55, h: 0.75 },
    { id: "standard", label: "Standard", w: 1.2, d: 0.6, h: 0.75, def: true },
    { id: "lshape", label: "L-shaped", w: 1.6, d: 1.4, h: 0.75 },
  ],
  coffeeTable: [
    { id: "rect", label: "Rectangular", w: 1.0, d: 0.6, h: 0.4, def: true },
    { id: "round", label: "Round", w: 0.85, d: 0.85, h: 0.4 },
  ],
};

export const variantsOf = (type) => VARIANTS[type] || null;
export const variantOf = (item) => {
  const list = VARIANTS[item.type];
  return list ? list.find((v) => v.id === item.variant) || list.find((v) => v.def) || list[0] : null;
};
// Applies a variant to an item in place (size, height above the floor, and the id itself).
export function applyVariant(item, id) {
  const v = VARIANTS[item.type]?.find((x) => x.id === id);
  if (!v) return false;
  item.variant = v.id;
  item.w = v.w;
  item.d = v.d;
  item.h = v.h ?? CATALOG[item.type].h;
  if (v.z !== undefined) item.z = v.z;
  else delete item.z;
  return true;
}

// Pieces that normally stand against a wall: they snap to the nearest wall and turn to face the room.
export const AGAINST_WALL = new Set([
  "bed",
  "singleBed",
  "sofa",
  "tvUnit",
  "sideboard",
  "wardrobe",
  "kitchenCounter",
  "desk",
  "bookshelf",
  "shoeRack",
  "poojaUnit",
  "dresser",
  "bedside",
  "fridge",
  "washer",
  "toilet",
  "basin",
  "curtain",
  "artFrame",
  "mirror",
  "ac",
  "socket",
  "switchBoard",
  "dataPoint",
]);

// Rooms a client can pick, with the usual floor for each.
export const ROOM_TYPES = {
  living: { label: "Living room", floor: "oak" },
  bedroom: { label: "Bedroom", floor: "oak" },
  master: { label: "Master bedroom", floor: "walnut" },
  kids: { label: "Kids room", floor: "oak" },
  kitchen: { label: "Kitchen", floor: "tile" },
  dining: { label: "Dining", floor: "marble" },
  bath: { label: "Bathroom", floor: "tile" },
  study: { label: "Study", floor: "oak" },
  pooja: { label: "Pooja room", floor: "marble" },
  utility: { label: "Utility", floor: "tile" },
  balcony: { label: "Balcony", floor: "concrete" },
  garden: { label: "Garden / lawn", floor: "grass", outdoor: true },
  patio: { label: "Patio / terrace", floor: "paving", outdoor: true },
  deck: { label: "Wooden deck", floor: "deck", outdoor: true },
  pool: { label: "Swimming pool", floor: "water", outdoor: true },
  driveway: { label: "Driveway / parking", floor: "gravel", outdoor: true },
  other: { label: "Other", floor: "oak" },
};

// Quick colour choices for the selected piece, by what it is made of. Any colour can still be picked.
export const TINT_SWATCHES = {
  wood: [
    ["#d9b98c", "Pale oak"],
    ["#b08a5f", "Oak"],
    ["#9a6b43", "Teak"],
    ["#6b4429", "Walnut"],
    ["#4a3224", "Dark walnut"],
    ["#2c2a27", "Black"],
  ],
  fabric: [
    ["#e6dccb", "Cream"],
    ["#b9a58a", "Sand"],
    ["#8f9a8b", "Sage"],
    ["#5f8fa8", "Blue"],
    ["#7a3f33", "Brick"],
    ["#4b5560", "Slate"],
    ["#2c2a27", "Charcoal"],
  ],
  paint: [
    ["#f2f0ea", "White"],
    ["#e8e0d2", "Ivory"],
    ["#d9cdb8", "Sand"],
    ["#c9d2c4", "Sage"],
    ["#b9c7d3", "Mist blue"],
    ["#4b5560", "Slate"],
  ],
  any: [
    ["#f2f0ea", "White"],
    ["#b9a58a", "Sand"],
    ["#9a6b43", "Teak"],
    ["#4f7a4a", "Green"],
    ["#4b5560", "Slate"],
    ["#2c2a27", "Black"],
  ],
};

export const isOutdoor = (type) => !!ROOM_TYPES[type]?.outdoor;
// Tints used for outdoor areas in the 2D plan.
export const OUTDOOR_FILL = {
  grass: "rgba(112,160,84,.32)",
  paving: "rgba(170,160,145,.38)",
  gravel: "rgba(190,176,150,.4)",
  deck: "rgba(160,115,72,.34)",
  water: "rgba(80,160,205,.42)",
};
