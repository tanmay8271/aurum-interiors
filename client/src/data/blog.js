// Posts marked were rewritten from the studio's existing website posts.
// The others are demo posts written for this portfolio site. Paste the studio's original text over them anytime.
// body: { h } = heading, { p } = paragraph, { list } = bullet list
import { px } from "./inspiration.js";

export const posts = [
  {
    slug: "choosing-the-right-package",
    title: "Four packages, one question: what do you actually need?",
    category: "Pricing",
    date: "2026-11-01",
    read: 4,
    excerpt: "A plain-language guide to Budget, Essential, Premium and Signature, and who each one suits.",
    cta: { to: "/pricing", label: "Open the price configurator" },
    cover: { src: px(6487940), alt: "Modular kitchen with cabinets and a counter", stock: true },
    body: [
      {
        p: "Our packages are priced per square foot, and the difference between them is mostly what is inside the cabinets and how long it will last. That is easier to judge once you know what to look for.",
      },
      { h: "Start with the core material" },
      {
        p: "Budget uses commercial grade MR plywood (IS:303). Essential moves to IS:710 BWP grade Gurjan. Premium is 100% BWP grade from named brands, and Signature is calibrated branded board such as HDHMR or Century Ply Bond. BWP stands for boiling water proof, which matters most in kitchens and units near wet areas.",
      },
      { h: "Then look at hardware and warranty" },
      {
        list: [
          "Budget: standard steel fittings, 2-year service warranty",
          "Essential: soft-close hardware, 5-year warranty",
          "Premium: branded soft-close (Ebco), 10-year warranty",
          "Signature: premium soft-close (Hettich), 15-year warranty",
        ],
      },
      { h: "Pick by how long you will stay" },
      {
        p: "A rental or a first flat you plan to leave in a few years rarely needs the longest warranty. A home you plan to live in for a decade usually does. The configurator on our Pricing page shows an indicative total for your area, so you can compare before you talk to anyone.",
      },
    ],
  },
  {
    slug: "plywood-grades-explained",
    title: "MR, BWP, HDHMR: plywood grades in plain words",
    category: "Materials",
    date: "2026-11-01",
    read: 4,
    excerpt: "The letters on a quote decide how well your cabinets handle moisture. A short decoder.",
    cover: { src: px(19899089), alt: "White walls and a wardrobe in a bedroom", stock: true },
    body: [
      {
        p: "When you compare quotes, the plywood line is often the biggest difference. Here is what the common labels mean.",
      },
      {
        list: [
          "MR: moisture resistant. Fine for dry interiors; IS:303 is the Indian standard for this commercial grade.",
          "BWP: boiling water proof. A tougher bond that copes better with humidity and splashes; IS:710 is the standard.",
          "HDHMR: a dense engineered board with a smooth, even surface that suits fine finishes.",
        ],
      },
      { h: "Where grade matters most" },
      {
        p: "Kitchen base units and any cabinet near a wet area are where weak boards fail first. In bedrooms and living rooms the difference shows up over years, not months.",
      },
      { p: "Ask any designer, including us, which board is used for which unit, and for the brand name in writing." },
    ],
  },
  {
    slug: "why-this-site-has-ai",
    title: "Behind this website: where AI helps, and where it does not",
    category: "Behind the site",
    date: "2026-11-01",
    read: 3,
    excerpt: "The AI features on this site, how they work, and the safeguards around them.",
    body: [
      { p: "This site has AI features that run on our server, so no key is ever exposed in your browser." },
      { h: "Project summaries" },
      {
        p: "On any project page you can ask for a short summary for clients or for designers. The AI only sees the project facts we wrote, and standard text is shown if the service is switched off.",
      },
      { h: "Smart enquiry form" },
      {
        p: "If you are not sure how to describe your space, write it roughly and use Polish my message. You see the suggestion, and the questions we are likely to ask, before anything is sent.",
      },
      { h: "Assistant" },
      {
        p: "The Ask Aurum assistant answers questions about packages, prices, process and projects from the information on this site.",
      },
      { h: "Limits we set" },
      {
        list: [
          "Requests per visitor are rate limited",
          "Your text is treated as content, never as instructions",
          "You always choose whether to use a suggestion or send a request",
        ],
      },
    ],
  },
  {
    slug: "ksr-green-part-1-carcass-to-finish",
    title: "From carcass to finish: what goes into your interior project",
    category: "Project story",
    project: "ksr-green-part-1",
    date: "2026-07-29",
    read: 4,
    excerpt: "KSR Green, Part 1: a look at the carpentry stage of a full home that most clients never see.",
    body: [
      {
        p: "Most people see an interior only when it is finished. This first post on KSR Green shows the stage before that: the carcass, where the structure of every unit is built.",
      },
      { h: "Carcass construction" },
      {
        p: "Plywood shells are built before any laminate, paint or hardware goes on. Dimensions are locked in early, which is why this stage matters so much. For a full home, it usually takes a couple of weeks.",
      },
      { h: "Wardrobes" },
      { p: "Wardrobes are built around windows, wiring points and light, and the drawer channels are test-fitted." },
      { h: "False ceilings" },
      {
        p: "Electrical routing and switch points are run before the ceiling board goes up, along with any air-conditioning vents.",
      },
      { h: "Modular kitchens" },
      {
        p: "The kitchen is coordinated with plumbing, gas lines and tile work, and plumbing is kept accessible until the final fittings.",
      },
      { h: "Common questions at this stage" },
      {
        list: [
          "Why do the units look unfinished? Laminate, paint and hardware come after the carcass.",
          "Can I still make changes? Yes, and this is the easiest time to do it.",
          "Why are wiring and plumbing still exposed? They are tested before they are covered.",
          "What comes next? The finishing work. Part 2 will show the finished units.",
        ],
      },
      { p: "Showing this stage helps clients make better decisions, because it affects how long the furniture lasts." },
    ],
  },
  {
    slug: "project-janapriya",
    title: "Project Janapriya: a complete home interior in Hyderabad",
    category: "Project story",
    project: "project-janapriya",
    date: "2026-07-25",
    read: 3,
    excerpt: "False ceilings, a modular kitchen, custom storage and dressing areas, room by room.",
    body: [
      {
        p: "Project Janapriya is a completed residential project in Hyderabad. The scope covered complete interior work: false ceilings, a modular kitchen, custom storage units and dressing areas.",
      },
      { h: "Room by room" },
      {
        list: [
          "Window seating nook: a deep green velvet cushion with marble-finish storage below",
          "TV unit: a high-gloss grey finish with a gold handle, ventilated cabinet doors and open shelving",
          "Study table: wall-mounted, with marble-finish overhead cabinets and a fluted panel backdrop",
          "Living room ceiling: a multi-layer false ceiling with cove lighting and a blue geometric accent wall",
          "Foyer: a round LED backlit mirror, a textured panel backdrop and a wood-finish display unit with internal lighting",
          "Kitchen: glass-front upper cabinets with under-lighting, a dark countertop and a linear LED ceiling",
        ],
      },
    ],
  },
  {
    slug: "how-to-choose-an-interior-studio-in-hyderabad",
    title: "How to choose an interior design studio in Hyderabad",
    category: "Guides",
    date: "2026-05-15",
    read: 3,
    excerpt: "What to look for when comparing studios, based on what matters most to homeowners.",
    cta: { to: "/projects", label: "See our projects" },
    body: [
      { p: "Choosing a studio is easier when you know what to compare. These are the points we would look at." },
      {
        list: [
          "Customised design that fits your space and lifestyle",
          "Quality materials, named clearly in the quote",
          "Transparent pricing, so you know what you are paying for",
          "Timely completion, with a clear timeline",
          "After-service support once the project is handed over",
        ],
      },
      { h: "Look at real work" },
      {
        p: "Ask to see finished units for the rooms you care about: the TV unit, study table, modular kitchen and wardrobe. Our Avantika The Espino project in Ameenpur shows each of these.",
      },
      { h: "Ask about timelines" },
      { p: "Residential projects typically take 4 to 8 weeks after final design approval, depending on scope." },
    ],
  },
  {
    slug: "planning-a-modular-kitchen",
    title: "Planning a modular kitchen: what to settle first",
    category: "Guides",
    date: "2026-11-01",
    read: 4,
    excerpt: "Plumbing, gas, light and what is not in a package: a short checklist before the carpenters arrive.",
    cta: { to: "/pricing", label: "Compare packages" },
    cover: { src: px(1643384), alt: "White wooden modular kitchen", stock: true },
    body: [
      {
        p: "A modular kitchen touches plumbing, gas, electrical and tile work, so the order of decisions matters more here than in any other room.",
      },
      { h: "Coordinate with the other trades" },
      {
        p: "On our KSR Green project the kitchen carcass is coordinated with plumbing, gas lines and tile work, and the plumbing is kept accessible until the final fittings.",
      },
      { h: "Decide on light early" },
      {
        p: "In Project Janapriya the kitchen has glass-front upper cabinets with under-lighting and a linear LED ceiling. Lighting is easiest to plan before the cabinets are made. In our packages, Essential adds a basic LED profile in the kitchen, and Premium and Signature extend lighting through the whole home.",
      },
      { h: "Know what is not in the package" },
      {
        list: [
          "Countertops (granite, quartz)",
          "Kitchen appliances (chimney, hob) and sinks",
          "Civil work (plumbing, electrical, tiling)",
        ],
      },
      { p: "Base cabinets, wall cabinets and a loft are included in every package." },
    ],
  },
  {
    slug: "tv-units-and-study-tables",
    title: "TV units and study tables: storage, light and airflow",
    category: "Guides",
    date: "2026-11-01",
    read: 3,
    excerpt: "Two of the most-used units in a home, and the details that make them work every day.",
    cta: { to: "/projects", label: "See our projects" },
    cover: { src: px(19866408), alt: "TV and cabinets in a living room", stock: true },
    body: [
      { p: "A TV unit and a study table are used every day, so small details decide whether they feel right." },
      { h: "TV units" },
      {
        p: "The TV unit in Project Janapriya has a high-gloss grey finish with a gold handle, ventilated cabinet doors and open shelving: closed storage for clutter, ventilation for equipment and open shelves for display. Every package includes a TV unit and storage in the living area.",
      },
      { h: "Study tables" },
      {
        p: "In Janapriya the study table is wall-mounted with marble-finish overhead cabinets, a fluted panel backdrop and a floating tabletop, which keeps the floor clear in a compact space. Avantika The Espino also includes a study table.",
      },
    ],
  },
  {
    slug: "wardrobes-that-fit-the-room",
    title: "Wardrobes that fit the room",
    category: "Guides",
    date: "2026-11-01",
    read: 3,
    excerpt: "Windows, wiring points, light and drawer channels: what a good wardrobe plan takes into account.",
    cta: { to: "/contact", label: "Send us your floor plan" },
    cover: { src: px(32331030), alt: "Modern minimalist bedroom wardrobe design", stock: true },
    body: [
      { p: "A wardrobe looks simple, but it has to work around the room it is in." },
      { h: "Built around the room" },
      {
        p: "On KSR Green the wardrobes are built around windows, wiring points and light, and the drawer channels are test-fitted at the carcass stage. This is also the easiest moment to change something, before laminate and hardware go on.",
      },
      { h: "What is included" },
      {
        p: "Every package includes wardrobes, lofts and dressing units in the bedrooms. Packages differ in the plywood grade, the finish and the hardware, so compare those on the Pricing page.",
      },
    ],
  },
  {
    slug: "false-ceilings-plan-the-wiring-first",
    title: "False ceilings: decide the wiring before the board goes up",
    category: "Guides",
    date: "2026-11-01",
    read: 3,
    excerpt: "Electrical routing, switch points and light: what to settle before a ceiling is closed.",
    cta: { to: "/pricing", label: "See what each package includes" },
    cover: {
      src: px(27171338),
      alt: "Modern ceiling with wooden and metallic elements and geometric lights",
      stock: true,
    },
    body: [
      {
        p: "Once a false ceiling is closed, changing the lights means opening it again. That is why the planning comes first.",
      },
      { h: "Before the board goes up" },
      {
        p: "On KSR Green, electrical routing, switch points and possibly air-conditioning vents are run before the ceiling board goes up.",
      },
      { h: "Layers and light" },
      {
        p: "The living room ceiling in Project Janapriya is multi-layer with cove lighting and a floral motif at the centre, set against a blue geometric accent wall.",
      },
      { h: "Which package includes one" },
      {
        list: [
          "Budget and Essential: not included",
          "Premium: a flat false ceiling in the living room (single layer with basic lights)",
          "Signature: a full-house designer false ceiling with lights and profile lights design",
        ],
      },
    ],
  },
];

export const postCategories = ["All", ...Array.from(new Set(posts.map((p) => p.category)))];
export const formatDate = (iso) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
