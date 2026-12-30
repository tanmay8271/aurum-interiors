// Source: the "Aurum Interiors Packages" price sheet. Edit the numbers here and the Pricing page updates.
// rate = price in rupees per square foot ("sft" on the sheet).
export const packages = [
  {
    id: "budget",
    name: "Budget",
    rate: 1150,
    color: "#bce0ff",
    blurb: "Solid, sensible basics for a first home or a rental.",
    specs: {
      "Core material": "Commercial grade MR (IS:303) plywood",
      Hardware: "Standard steel (non soft-close)",
      "Exterior finish": "Standard laminate (0.8 mm)",
      "Interior finish": "Paint / balancing laminate (0.7 mm)",
      "False ceiling": "Not included",
      Lighting: "Basic light provision",
      Warranty: "2-year service warranty",
    },
  },
  {
    id: "essential",
    name: "Essential",
    rate: 1350,
    color: "#bfebd6",
    blurb: "A step up in plywood and soft-close hardware for everyday use.",
    specs: {
      "Core material": "Grade Gurjan, IS:710 BWP plywood",
      Hardware: "Standard soft-close (Nimmi or equivalent)",
      "Exterior finish": "Laminate (1 mm)",
      "Interior finish": "White laminate / fabric (0.7 mm)",
      "False ceiling": "Not included",
      Lighting: "Basic LED profile (kitchen only)",
      Warranty: "5-year warranty",
    },
  },
  {
    id: "premium",
    name: "Premium",
    rate: 1550,
    color: "#ddd3ff",
    popular: true,
    blurb: "Branded materials and hardware, with a finished living-room ceiling.",
    specs: {
      "Core material": "100% BWP grade (IS:710), branded (Century Ply, Sainik)",
      Hardware: "Branded soft-close (Ebco)",
      "Exterior finish": "Hi-gloss / textured laminate (1 to 1.5 mm)",
      "Interior finish": "White laminate / fabric (0.8 mm)",
      "False ceiling": "Living room flat false ceiling included (single layer with basic lights)",
      Lighting: "Integrated LED profile (all units)",
      Warranty: "10-year warranty",
    },
  },
  {
    id: "signature",
    name: "Signature",
    rate: 1850,
    color: "#ffc9c0",
    blurb: "Our top specification: premium finishes, hardware and full-house ceilings.",
    specs: {
      "Core material": "100% calibrated branded (IS:710) (HDHMR, Century Ply Bond)",
      Hardware: "Premium soft-close (Hettich)",
      "Exterior finish": "Premium acrylic or veneer",
      "Interior finish": "High-quality white laminate",
      "False ceiling": "Full-house designer false ceiling included (with lights and profile lights design)",
      Lighting: "Advanced sensor and strip lighting",
      Warranty: "15-year warranty",
    },
  },
];

export const specRows = Object.keys(packages[0].specs);

export const inclusions = [
  ["Modular kitchen", "Base cabinets, wall cabinets and loft."],
  ["Bedrooms", "Wardrobes, lofts and dressing units."],
  ["Living area", "TV unit and storage."],
  ["Service", "Design, manufacturing, transportation and installation."],
];

export const exclusions = [
  "Painting and wall finishes (unless specified in the package)",
  "Civil work (plumbing, electrical, tiling)",
  "Countertops (granite, quartz)",
  "Kitchen appliances (chimney, hob) and sinks",
  "Loose furniture (sofas, beds, dining tables)",
  "False ceiling (unless included in the package)",
  "Glass profile doors",
];

export const AREA = { min: 300, max: 5000, step: 50, start: 1200 };
