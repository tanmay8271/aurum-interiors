import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Editor2D from "../configurator/Editor2D.jsx";
import Viewer3D from "../configurator/Viewer3D.jsx";
import { autoTrace, autoTraceScaled } from "../configurator/autotrace.js";
import { api } from "../api.js";
import { readPlanLabels } from "../configurator/ocr.js";
import { setHandoff } from "../configurator/handoff.js";
import { CATALOG, TINT_SWATCHES, VARIANTS, applyVariant, variantOf } from "../configurator/catalog.js";
import { packages } from "../data/packages.js";
import {
  guessType,
  pointInPoly,
  FLOORS,
  WALLPAPERS,
  CEILINGS,
  UNITS,
  clashingItems,
  sanitizePlan,
  clone,
  emptyPlan,
  preset,
  normalize,
  cleanNodes,
  removeWall,
  removeRoom,
  closeGaps,
  detectRooms,
  addNode,
  addWall,
  openAt,
  wallLen,
  setWallLength,
  roomArea,
  rectOf,
  resizeRect,
  clampAllOpenings,
  clampOpening,
  summary,
  bounds,
  polyCentroid,
  roomPoly,
  mk,
  fmt,
  fmtArea,
  resolveExterior,
} from "../configurator/plan.js";
import { usePageTitle } from "../components/PageHead.jsx";
import { packPlan, unpackPlan } from "../configurator/share.js";
import Welcome from "../configurator/Welcome.jsx";
import FurniturePanel from "../configurator/FurniturePanel.jsx";
import StylePanel from "../configurator/StylePanel.jsx";
import FloorBar from "../configurator/FloorBar.jsx";
import ReviewPanel from "../configurator/ReviewPanel.jsx";
import PrintSheet from "../configurator/PrintSheet.jsx";
import Elevation from "../configurator/Elevation.jsx";
import { applyLook, furnishRoom } from "../configurator/studio.js";
import { applyCommands, catalogForServer, parseLocal } from "../configurator/chatEdit.js";
import { toCsv } from "../configurator/boq.js";
import { ROOM_TYPES } from "../configurator/catalog.js";
import "../styles/configurator.css";

const KEY = "aurum-configurator-v1";
const OPTIONS_KEY = "aurum-configurator-options";
const RATES_KEY = "aurum-configurator-rates";
const MODE_KEY = "aurum-configurator-studio";
const SHORTCUTS = { v: "select", w: "wall", e: "erase", m: "ruler" };
const STEPS = [
  ["layout", "1 Layout"],
  ["furnish", "2 Furnish"],
  ["style", "3 Style"],
  ["review", "4 Review"],
];
const readJson = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
};
const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage can be blocked */
  }
};
const readOptions = () => {
  const raw = readJson(OPTIONS_KEY, []);
  return (Array.isArray(raw) ? raw : [])
    .slice(0, 5)
    .map((o) => ({
      id: String(o?.id || "").slice(0, 12),
      name: String(o?.name || "Option").slice(0, 24),
      plan: sanitizePlan(o?.plan),
    }))
    .filter((o) => o.id && o.plan);
};
const hasSaved = () => {
  try {
    return !!localStorage.getItem(KEY);
  } catch {
    return false;
  }
};
const load = () => {
  try {
    const s = localStorage.getItem(KEY);
    const p = s && sanitizePlan(JSON.parse(s));
    if (p) return p;
  } catch {
    /* storage can be blocked; start from the sample */
  }
  return preset("2bhk");
};

function Num({ label, value, onSet, unit, step, min, suffix, scale = true, dp }) {
  const f = scale ? UNITS[unit].factor : 1,
    d = dp ?? (scale ? UNITS[unit].dp : 0);
  const shown = (value * f).toFixed(d);
  const [edit, setEdit] = useState(null);
  const txt = edit ?? shown;
  const commit = () => {
    const n = parseFloat(txt);
    setEdit(null);
    if (Number.isFinite(n)) onSet(n / f);
  };
  return (
    <label className="num">
      <span>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        value={txt}
        step={step ?? UNITS[unit].step}
        min={min}
        onChange={(e) => setEdit(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            commit();
            e.currentTarget.blur();
          }
        }}
      />
      <em>{suffix ?? (scale ? UNITS[unit].label : "")}</em>
    </label>
  );
}

const total0 = (p) => p.rooms.reduce((s, r) => s + roomArea(p, r), 0);

export default function Configurator() {
  usePageTitle("3D configurator");
  const nav = useNavigate();
  const [plan, setPlan] = useState(load);
  const planRef = useRef(plan);
  const past = useRef([]),
    future = useRef([]);
  const [, bump] = useState(0);
  const [under, setUnder] = useState(null);
  const [tool, setTool] = useState("select");
  const [sel, setSel] = useState(null);
  const [unit, setUnit] = useState("m");
  const [showDims, setShowDims] = useState(true);
  const [mode, setMode] = useState("orbit");
  const [layout, setLayout] = useState("split"); // split | plan | 3d  (on phones this picks the visible pane)
  const [full, setFull] = useState(false);
  const [player, setPlayer] = useState(null);
  const [cal, setCal] = useState(null);
  const [calTxt, setCalTxt] = useState("");
  const [widthTxt, setWidthTxt] = useState("");
  const [shell, setShell] = useState(true);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [noGL, setNoGL] = useState(false);
  const [lighting, setLighting] = useState("day");
  const [snap, setSnap] = useState("auto");
  const [pkgId, setPkgId] = useState("premium");
  const [sure, setSure] = useState(false);
  const [tab, setTab] = useState("layout");
  const [studio, setStudio] = useState(() => readJson(MODE_KEY, false) === true);
  const [welcome, setWelcome] = useState(() => !hasSaved() && !location.hash.startsWith("#layout="));
  const [rates, setRates] = useState(() => readJson(RATES_KEY, {}));
  const [opts, setOpts] = useState(readOptions);
  const [sheet, setSheet] = useState(null);
  const ed = useRef(null),
    v3 = useRef(null);

  // ---------- history ----------
  const push = (before) => {
    past.current.push(before);
    if (past.current.length > 80) past.current.shift();
    future.current = [];
    bump((n) => n + 1);
  };
  const live = useCallback((next) => {
    planRef.current = next;
    setPlan(next);
  }, []);
  const edit = useCallback(
    (fn) => {
      const before = planRef.current,
        next = clone(before);
      fn(next);
      normalize(next);
      cleanNodes(next);
      push(before);
      live(next);
    },
    [live],
  );
  const commit = useCallback(
    (before, after) => {
      push(before);
      live(after);
    },
    [live],
  );
  const undo = () => {
    const b = past.current.pop();
    if (!b) return;
    future.current.push(planRef.current);
    live(b);
    bump((n) => n + 1);
  };
  const redo = () => {
    const b = future.current.pop();
    if (!b) return;
    past.current.push(planRef.current);
    live(b);
    bump((n) => n + 1);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(plan));
      } catch {
        /* ignore */
      }
    }, 600);
    return () => clearTimeout(t);
  }, [plan]);

  useEffect(() => writeJson(MODE_KEY, studio), [studio]);
  useEffect(() => {
    const t = setTimeout(() => writeJson(RATES_KEY, rates), 500);
    return () => clearTimeout(t);
  }, [rates]);
  useEffect(() => writeJson(OPTIONS_KEY, opts), [opts]);
  useEffect(() => {
    if (!sheet) return;
    document.body.classList.add("printing-sheet");
    const t = setTimeout(() => window.print(), 400);
    const done = () => setSheet(null);
    window.addEventListener("afterprint", done, { once: true });
    return () => {
      document.body.classList.remove("printing-sheet");
      clearTimeout(t);
      window.removeEventListener("afterprint", done);
    };
  }, [sheet]);

  // drop selection that no longer exists
  const exists = useMemo(() => {
    if (!sel) return false;
    if (sel.kind === "wall") return plan.walls.some((w) => w.id === sel.id);
    if (sel.kind === "node") return !!plan.nodes[sel.id];
    if (sel.kind === "room") return plan.rooms.some((r) => r.id === sel.id);
    if (sel.kind === "item") return plan.items.some((r) => r.id === sel.id);
    if (sel.kind === "opening") return plan.openings.some((r) => r.id === sel.id);
    return false;
  }, [sel, plan]);
  const cur = exists ? sel : null;

  const removeSel = () => {
    if (!cur) return;
    edit((p) => {
      if (cur.kind === "wall") removeWall(p, cur.id);
      else if (cur.kind === "room") removeRoom(p, cur.id);
      else if (cur.kind === "item") p.items = p.items.filter((i) => i.id !== cur.id);
      else if (cur.kind === "opening") p.openings = p.openings.filter((o) => o.id !== cur.id);
      else if (cur.kind === "node") {
        p.walls.filter((w) => w.a === cur.id || w.b === cur.id).forEach((w) => removeWall(p, w.id));
      }
    });
    setSel(null);
  };

  useEffect(() => {
    const kd = (e) => {
      const t = e.target.tagName;
      if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && mode !== "walk") {
        e.preventDefault();
        removeSel();
      } else if (e.key === "Escape") {
        setTool("select");
        setSure(false);
      } else if (mode !== "walk" && !e.ctrlKey && !e.metaKey && SHORTCUTS[e.key.toLowerCase()])
        setTool(SHORTCUTS[e.key.toLowerCase()]);
      else if (mode !== "walk" && cur?.kind === "item" && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 0.25 : 0.05,
          dx = { ArrowLeft: -step, ArrowRight: step }[e.key] || 0,
          dy = { ArrowUp: -step, ArrowDown: step }[e.key] || 0;
        edit((p) => {
          const it = p.items.find((i) => i.id === cur.id);
          if (it.lock) return;
          it.x = Math.round((it.x + dx) * 100) / 100;
          it.y = Math.round((it.y + dy) * 100) / 100;
        });
      } else if (e.key.toLowerCase() === "r" && cur?.kind === "item")
        edit((p) => {
          const it = p.items.find((i) => i.id === cur.id);
          it.rot = (it.rot + 90) % 360;
        });
    };
    window.addEventListener("keydown", kd);
    return () => window.removeEventListener("keydown", kd);
  });

  // ---------- helpers ----------
  const centre = () => {
    const p = planRef.current;
    if (p.rooms[0]) {
      const c = polyCentroid(roomPoly(p, p.rooms[0]));
      return c;
    }
    const b = bounds(p);
    return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
  };
  const addItem = (type) => {
    const c = centre();
    const it = mk(type, Math.round(c.x * 20) / 20, Math.round(c.y * 20) / 20, 0);
    edit((p) => {
      p.items.push(it);
    });
    setSel({ kind: "item", id: it.id });
    setTool("select");
    setNote(`${CATALOG[type].label} added in the middle of the first room. Drag it into place.`);
  };
  const addNote = () => {
    const c = centre();
    const it = mk("note", Math.round(c.x * 20) / 20, Math.round(c.y * 20) / 20, 0, { text: "" });
    edit((p) => {
      p.items.push(it);
    });
    setSel({ kind: "item", id: it.id });
    setTool("select");
    setNote("Note added. Drag the pin where you want it, then type your note below.");
  };
  // which arrangements each room has already shown, so "Refresh layout" keeps giving new ones
  const layoutsRef = useRef({});
  const furnish = (roomId, o) => {
    const st = o.refresh ? layoutsRef.current[roomId] || { seed: 1, sigs: [] } : { seed: 1, sigs: [] };
    if (o.refresh) st.seed += 1;
    const {
      plan: next,
      added,
      sig,
      repeat,
    } = furnishRoom(planRef.current, roomId, { ...o, seed: st.seed, avoid: st.sigs });
    st.sigs = [...st.sigs, sig].slice(-8);
    layoutsRef.current[roomId] = st;
    push(planRef.current);
    live(next);
    setNote(
      !added
        ? "Nothing to place in this room."
        : o.refresh && repeat
          ? "This room only suits one arrangement, so the furniture stays put."
          : o.refresh
            ? "Arranged the furniture a different way. Undo brings the last one back."
            : `Placed ${added} items. Move or delete anything you do not want.`,
    );
  };
  // "Ask for a change": plain sentences are understood here; vaguer ones go to the server's model when it is on.
  const askEdit = async (text) => {
    const p0 = planRef.current;
    let cmds = parseLocal(text, p0, sel?.kind === "room" ? sel.id : null);
    let say = "";
    if (!cmds) {
      try {
        const h = await api.health();
        if (h?.planAi === "on") {
          const cat = catalogForServer();
          const r = await api.planEdit({ message: text, rooms: p0.rooms.map((x) => x.name), ...cat });
          cmds = r.commands;
          say = r.say || "";
        }
      } catch {
        /* the model is optional */
      }
    }
    if (!cmds || !cmds.length)
      return {
        ok: false,
        lines: [say || "I could not follow that. Try: add a TV unit in the hall, or make the bedroom wardrobe white."],
      };
    const res = applyCommands(p0, cmds);
    if (res.changed) {
      push(p0);
      live(res.plan);
    }
    return { ok: res.changed, lines: [...res.done, ...res.skipped] };
  };
  const doLook = (look) => {
    edit((p) => applyLook(p, look));
    setNote(`${look.name} applied. Change any colour or floor you like.`);
  };
  const optionRows = opts.map((o) => ({
    id: o.id,
    name: o.name,
    rooms: o.plan.rooms.length,
    items: o.plan.items.length,
  }));
  const addOption = (name) =>
    setOpts((l) =>
      [...l, { id: Math.random().toString(36).slice(2, 10), name, plan: clone(planRef.current) }].slice(0, 5),
    );
  const updateOption = (id) => setOpts((l) => l.map((o) => (o.id === id ? { ...o, plan: clone(planRef.current) } : o)));
  const removeOption = (id) => setOpts((l) => l.filter((o) => o.id !== id));
  const openOption = (id) => {
    const o = opts.find((x) => x.id === id);
    if (!o) return;
    push(planRef.current);
    const next = clone(o.plan);
    next.meta = { ...planRef.current.meta };
    live(next);
    setSel(null);
    setTimeout(() => ed.current?.fit(), 0);
    setNote(`Opened ${o.name}. Your previous view is one Undo away.`);
  };
  const downloadCsv = (rows) =>
    download("aurum-quantities.csv", toCsv(rows, planRef.current.meta?.project), "text/csv");
  function doPrint() {
    const svg = ed.current?.exportSvg();
    setSheet({
      svgUrl: svg ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) : null,
      picUrl: v3.current?.capture() || null,
    });
  }
  const loadPreset = (id) => {
    setWelcome(false);
    const next = id === "blank" ? emptyPlan() : preset(id);
    push(planRef.current);
    live(next);
    setSel(null);
    // a new design starts clean: drop any floor plan picture left from an earlier upload
    setUnder(null);
    if (tool === "image" || tool === "calibrate") setTool("select");
    setTimeout(() => {
      ed.current?.fit();
      v3.current?.resetView();
    }, 80);
    // once more after the panes have settled, so the 3D camera is framed on the final size
    setTimeout(() => v3.current?.resetView(), 450);
    setNote(
      id === "blank"
        ? "Blank plan. Choose Wall or Room and start drawing."
        : "Sample layout loaded. Change anything you like.",
    );
  };

  // ---------- image upload ----------
  async function onImage(e) {
    setWelcome(false);
    setTab("layout");
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      setNote(
        file.type === "application/pdf"
          ? "PDF plans can't be read here yet. Save the page as a PNG or JPG (a screenshot works) and upload that."
          : "Please choose a PNG, JPG or WebP picture of the plan.",
      );
      return;
    }
    if (file.size > 12 * 1048576) {
      setNote("That file is over 12 MB. Please use a smaller image.");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const src = c.toDataURL("image/jpeg", 0.88);
      URL.revokeObjectURL(url);
      setUnder({
        src,
        wpx: c.width,
        hpx: c.height,
        mpp: 12 / c.width,
        x: 0,
        y: 0,
        opacity: 0.65,
        visible: true,
        calibrated: false,
      });
      if (planRef.current.walls.length) {
        push(planRef.current);
        live(emptyPlan());
      }
      setSel(null);
      setLayout((l) => (l === "3d" ? "split" : l));
      setTimeout(() => ed.current?.fit(), 50);
      // build the model straight away; the person only corrects the size afterwards
      traceWith(
        {
          src,
          wpx: c.width,
          hpx: c.height,
          mpp: 12 / c.width,
          x: 0,
          y: 0,
          opacity: 0.65,
          visible: true,
          calibrated: false,
        },
        true,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setNote("That image could not be opened.");
    };
    img.src = url;
  }
  function onCalibrate(c1, c2) {
    const d0 = Math.hypot(c1.x - c2.x, c1.y - c2.y);
    if (d0 < 0.05) {
      setNote("Those two points are too close together. Try again, further apart.");
      return;
    }
    setCal({ c1, c2, d0 });
    setCalTxt("");
  }
  function applyCal() {
    const real = parseFloat(calTxt) / UNITS[unit].factor;
    if (!(real > 0.2 && real < 500)) {
      setNote("Enter the real distance as a number, for example 3.6.");
      return;
    }
    const k = real / cal.d0;
    setUnder((u) => ({
      ...u,
      mpp: u.mpp * k,
      x: cal.c1.x + (u.x - cal.c1.x) * k,
      y: cal.c1.y + (u.y - cal.c1.y) * k,
      calibrated: true,
    }));
    setCal(null);
    setTool("select");
    setTimeout(() => ed.current?.fit(), 30);
    setNote("Scale set. Step 2: press Auto-detect walls, or trace the walls yourself with the Wall tool.");
  }
  const runTrace = () => traceWith(under, false);
  // The traced size is a guess; this stretches the whole plan (and the picture behind it) so the house is the real width.
  function rescalePlan(k) {
    edit((p) => {
      Object.values(p.nodes).forEach((n) => {
        n.x = Math.round(n.x * k * 1000) / 1000;
        n.y = Math.round(n.y * k * 1000) / 1000;
      });
      p.openings.forEach((o) => {
        o.pos *= k;
      });
      p.items.forEach((i) => {
        i.x *= k;
        i.y *= k;
      });
    });
    setUnder((u) => (u ? { ...u, mpp: u.mpp * k, x: u.x * k, y: u.y * k, calibrated: true, estimated: false } : u));
  }
  function applyWidth() {
    const nodes = Object.values(planRef.current.nodes);
    if (!nodes.length) return;
    const cur = Math.max(...nodes.map((n) => n.x)) - Math.min(...nodes.map((n) => n.x));
    const real = parseFloat(widthTxt) / UNITS[unit].factor;
    if (!(cur > 0.5) || !(real > 2 && real < 200)) {
      setNote(`Enter the real width of the house as a number, for example ${unit === "ft" ? "40" : "12"}.`);
      return;
    }
    rescalePlan(real / cur);
    setWidthTxt("");
    setTimeout(() => {
      ed.current?.fit();
      v3.current?.resetView();
    }, 80);
    setNote("Size updated. Walls, doors and windows now match the real width.");
  }
  // Uses the sizes and names printed on the plan: sets the real scale and labels the rooms.
  async function readMeasurements(u, imgEl) {
    setNote("Reading the measurements and room names printed on your plan... this takes a few seconds.");
    try {
      const wallPx = u.wallT && u.mpp ? u.wallT / u.mpp : 0;
      // a vision model (when the server has one switched on) reads names and sizes; otherwise the built-in reader does
      let given = null;
      try {
        const h = await api.health();
        if (h?.planAi === "on") {
          const r = await api.readPlan(imgEl);
          given = (r.rooms || []).filter((x) => x.w && x.d);
        }
      } catch {
        /* fall back to the built-in reader */
      }
      const { labels, mpp: realMpp, votes } = await readPlanLabels(imgEl, wallPx, given && given.length ? given : null);
      if (!labels.length) {
        setNote(
          "No printed room sizes were found, so the size is still a guess. Type the real width of the house to fix it.",
        );
        return;
      }
      let msg = `Read ${labels.length} room size${labels.length === 1 ? "" : "s"} from the plan.`;
      let namedCount = 0;
      const spot = (l) => ({ x: u.x + l.cx * u.mpp, y: u.y + l.cy * u.mpp });
      edit((p) => {
        const covered = (q) => labels.filter((l) => q.rooms.some((r) => pointInPoly(spot(l), roomPoly(q, r)))).length;
        // a printed size with no room around it means a wall gap stayed open: try closing larger gaps
        if (covered(p) < labels.length) {
          const t = JSON.parse(JSON.stringify(p));
          closeGaps(t, 2.6);
          detectRooms(t);
          if (covered(t) > covered(p)) {
            p.nodes = t.nodes;
            p.walls = t.walls;
            p.rooms = t.rooms;
            p.openings = t.openings;
          }
        }
        labels.forEach((lab) => {
          if (!lab.name) return;
          const room = p.rooms.find((r) => pointInPoly(spot(lab), roomPoly(p, r)));
          if (!room) return;
          const nm = lab.name
            .replace(/[^A-Za-z ]/g, " ")
            .trim()
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase());
          if (!nm) return;
          room.name = nm.slice(0, 30);
          room.type = guessType(nm);
          const tp = ROOM_TYPES[room.type];
          if (tp && room.type !== "other") room.floor = tp.floor;
          namedCount++;
        });
      });
      if (namedCount) msg += ` Named ${namedCount} room${namedCount === 1 ? "" : "s"}.`;
      if (realMpp && votes) {
        // the plan was traced at u.mpp metres per pixel; the printed sizes say it is really realMpp
        const k = realMpp / u.mpp;
        if (k > 0.2 && k < 5) rescalePlan(k);
        msg += ` Scale set from ${votes} measured room${votes === 1 ? "" : "s"}.`;
      } else msg += " They could not be matched to the drawing, so the size is still a guess.";
      setTimeout(() => {
        ed.current?.fit();
        v3.current?.resetView();
      }, 100);
      setNote(msg + " Check the result and adjust anything that is off.");
    } catch (err) {
      console.error("ocr failed", err);
      setNote(
        `Could not read the printed sizes (${String(err?.message || err).slice(0, 90)}). Type the real width of the house to set the size.`,
      );
    }
  }
  // Finds walls, doors and windows in the picture and builds the plan. With auto = true the scale is guessed too.
  async function traceWith(u, auto) {
    if (!u) return;
    setBusy(true);
    setNote(auto ? "Reading your floor plan and building the model..." : "Looking for walls...");
    await new Promise((r) => setTimeout(r, 30));
    try {
      const img = new Image();
      img.src = u.src;
      await img.decode();
      const res = auto ? autoTraceScaled(img, u.mpp) : autoTrace(img, u.mpp);
      const { walls, openings } = res;
      const under = { ...u, mpp: res.mpp ?? u.mpp };
      if (!walls.length) {
        setNote(
          "No clear walls found. This works best on clean plans with solid dark walls. You can still trace over the image with the Wall tool.",
        );
        setBusy(false);
        return;
      }
      const guess = !!auto || !u.calibrated; // no real distance was given, so the size is only a guess
      let rooms = 0;
      edit((p) => {
        walls.forEach((w) => {
          const a = addNode(p, under.x + w.a.x, under.y + w.a.y, 0.03),
            b = addNode(p, under.x + w.b.x, under.y + w.b.y, 0.03);
          const id = addWall(p, a, b);
          const ww = p.walls.find((x) => x.id === id);
          if (ww) ww.t = Math.max(0.09, Math.min(0.25, Math.round(w.t * 100) / 100));
        });
        normalize(p);
        closeGaps(p, 1.5);
        rooms = detectRooms(p);
        openings.forEach((o) => openAt(p, under.x + o.x, under.y + o.y, o.kind, o.w));
      });
      setUnder((cur) => ({ ...(cur || under), mpp: under.mpp, opacity: 0.35, calibrated: !guess, estimated: guess }));
      setLayout((l) => (l === "plan" ? "split" : l));
      setTool("select");
      setNote(
        `Found ${rooms} room${rooms === 1 ? "" : "s"}, ${openings.filter((o) => o.kind === "door").length} doors and ${openings.filter((o) => o.kind === "window").length} windows.` +
          (guess
            ? " The size is a guess from the wall thickness: type the real width of the house under Floor plan image to correct it. "
            : " ") +
          "Check the result against the image and fix anything that is off.",
      );
      setTimeout(() => {
        ed.current?.fit();
        v3.current?.resetView();
      }, 120);
      if (auto) readMeasurements({ ...under, wallT: res.wallT }, img);
    } catch {
      setNote("Could not read that image. Try a PNG or JPG.");
    }
    setBusy(false);
  }

  // ---------- files ----------
  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function openFile(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const n = sanitizePlan(JSON.parse(r.result));
        if (!n || !n.walls.length) throw new Error("shape");
        push(planRef.current);
        live(n);
        setSel(null);
        setTimeout(() => ed.current?.fit(), 0);
        setNote("Layout opened.");
      } catch {
        setNote("That file is not a layout saved from this page.");
      }
    };
    r.readAsText(f);
  }
  function snap3d() {
    const url = v3.current?.capture();
    if (!url) {
      setNote("The 3D view is not ready yet.");
      return;
    }
    const a = document.createElement("a");
    a.href = url;
    a.download = "aurum-3d-view.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  async function sendToAurum() {
    const s = summary(plan);
    const files = [];
    try {
      const url = v3.current?.capture();
      if (url) {
        const blob = await (await fetch(url)).blob();
        if (blob.size < 4.5 * 1048576) files.push(new File([blob], "aurum-3d-layout.png", { type: "image/png" }));
      }
    } catch {
      /* the message is still sent without the picture */
    }
    setHandoff({
      message:
        s.text.slice(0, 1700) +
        `\nIndicative ${pkg.name} package estimate: ₹${estimate.toLocaleString("en-IN")}.\n\nPlease share an estimate for this layout.`,
      areaSqft: s.totalSqft >= 50 ? String(s.totalSqft) : "",
      files,
    });
    nav("/contact");
  }

  async function copyLink() {
    try {
      const token = await packPlan(planRef.current);
      const url = `${location.origin}${import.meta.env.BASE_URL}configurator#layout=${token}`;
      if (url.length > 12000) {
        setNote("This layout is too big for a link. Use Save layout file instead.");
        return;
      }
      await navigator.clipboard.writeText(url);
      setNote("Link copied. Anyone who opens it sees this layout. Their copy is separate from yours.");
    } catch {
      setNote("Could not copy the link here. Use Save layout file instead.");
    }
  }
  useEffect(() => {
    const m = location.hash.match(/^#layout=([\w-]+)$/);
    if (!m) return;
    unpackPlan(m[1]).then((p) => {
      if (p && p.walls.length) {
        push(planRef.current);
        live(p);
        setTimeout(() => {
          ed.current?.fit();
          v3.current?.resetView();
        }, 50);
        setNote("Opened the layout from the link.");
      } else setNote("That link could not be opened.");
      history.replaceState(null, "", location.pathname + location.search);
    });
    // eslint-disable-next-line
  }, []);

  // ---------- 3D mode ----------
  const setView = (m) => {
    setMode(m);
    if (m === "walk") {
      setTool("stand");
      const sp = v3.current?.spawn();
      if (sp) {
        v3.current.teleport(sp.x, sp.y, 0);
        setPlayer({ x: sp.x, y: sp.y, yaw: 0 });
      }
    } else {
      setPlayer(null);
      if (tool === "stand") setTool("select");
    }
  };
  const stand = (x, y) => {
    v3.current?.teleport(x, y);
    setPlayer((p) => ({ ...(p || { yaw: 0 }), x, y }));
  };

  const clashes = useMemo(() => clashingItems(plan), [plan]);
  const pkg = packages.find((p) => p.id === pkgId) || packages[0];
  const estimate = Math.round(total0(plan) * 10.7639) * pkg.rate;
  const total = useMemo(() => plan.rooms.reduce((s, r) => s + roomArea(plan, r), 0), [plan]);
  const item = cur?.kind === "item" ? plan.items.find((i) => i.id === cur.id) : null;
  const wall = cur?.kind === "wall" ? plan.walls.find((w) => w.id === cur.id) : null;
  const room = cur?.kind === "room" ? plan.rooms.find((r) => r.id === cur.id) : null;
  const opening = cur?.kind === "opening" ? plan.openings.find((o) => o.id === cur.id) : null;
  const rc = room ? rectOf(plan, room) : null;

  const setWallLen = (L) => {
    if (L >= 0.2 && L <= 80) edit((p) => setWallLength(p, wall.id, L));
  };
  const upd = (kind, id, fn) =>
    edit((p) => {
      const o = p[kind].find((x) => x.id === id);
      if (o) fn(o, p);
    });

  const tools = [
    ["select", "Select", "Pick, move and edit (V)"],
    ["wall", "Wall", "Draw walls (W)"],
    ["room", "Room", "Draw a rectangular room"],
    ["door", "Door", "Add a door"],
    ["window", "Window", "Add a window"],
    ["erase", "Erase", "Remove things by clicking or dragging (E)"],
    ["ruler", "Measure", "Measure a distance (M)"],
  ].filter(([k]) => studio || k !== "ruler");

  return (
    <div className={"cfg" + (full ? " cfg--full" : "")} data-layout={layout}>
      <header className="cfg-bar">
        <div>
          <h1 className="cfg-title">Design studio</h1>
          <p className="cfg-sub">
            Lay out your rooms, furnish them, try a colour look, walk through in 3D, then send it to us.
          </p>
        </div>
        <div className="cfg-actions">
          <button type="button" onClick={() => setWelcome(true)}>
            New design
          </button>
          <span className="seg" role="group" aria-label="Tools level">
            <button
              type="button"
              aria-pressed={!studio}
              onClick={() => {
                setStudio(false);
                if (tool === "ruler") setTool("select");
              }}
            >
              Simple
            </button>
            <button type="button" aria-pressed={studio} onClick={() => setStudio(true)}>
              Studio tools
            </button>
          </span>
          <button type="button" onClick={undo}>
            Undo
          </button>
          <button type="button" onClick={redo}>
            Redo
          </button>
          <span className="seg" role="group" aria-label="Units">
            {Object.keys(UNITS).map((u) => (
              <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)}>
                {UNITS[u].label}
              </button>
            ))}
          </span>
          {studio && (
            <label className="chk">
              Snap
              <select value={snap} onChange={(e) => setSnap(e.target.value)} aria-label="Snap size">
                <option value="auto">Auto</option>
                <option value="0.05">5 cm</option>
                <option value="0.1">10 cm</option>
                <option value="0.25">25 cm</option>
                <option value="0">Off</option>
              </select>
            </label>
          )}
          <label className="chk">
            <input type="checkbox" checked={showDims} onChange={(e) => setShowDims(e.target.checked)} /> Measurements
          </label>
        </div>
      </header>

      <div className="cfg-tabs" role="tablist" aria-label="Show">
        {[
          ["plan", "Plan"],
          ["split", "Both"],
          ["3d", "3D"],
        ].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={layout === k} onClick={() => setLayout(k)}>
            {l}
          </button>
        ))}
      </div>

      <div className="cfg-body">
        <aside className="cfg-side" aria-label="Controls">
          <nav className="steps" aria-label="Design steps">
            {STEPS.map(([k, l]) => (
              <button key={k} type="button" aria-current={tab === k ? "step" : undefined} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </nav>
          <div className="tools" role="toolbar" aria-label="Drawing tools">
            {tools.map(([k, l, t]) => (
              <button
                key={k}
                type="button"
                title={t}
                aria-pressed={tool === k}
                onClick={() => {
                  setTool(k);
                  if (mode === "walk") setMode("orbit");
                }}
              >
                {l}
              </button>
            ))}
          </div>
          {note && (
            <p className="cfg-note" role="status">
              {note}
            </p>
          )}

          <details open className="card" id="sel-card">
            <summary>
              {cur
                ? {
                    wall: "Wall",
                    room: "Room",
                    item: "Furniture",
                    opening: opening?.kind === "door" ? "Door" : "Window",
                    node: "Corner",
                  }[cur.kind]
                : "Selected"}
            </summary>
            {!cur && (
              <p className="muted">
                Click a wall, room, door, window or piece of furniture in the plan to edit its measurements. Press
                Delete to remove it.
              </p>
            )}
            {wall && (
              <div className="fields">
                <Num label="Length" value={wallLen(plan, wall)} unit={unit} onSet={setWallLen} />
                <Num
                  label="Thickness"
                  value={wall.t * 100}
                  unit={unit}
                  scale={false}
                  suffix="cm"
                  step={1}
                  dp={0}
                  onSet={(v) =>
                    v >= 5 &&
                    v <= 60 &&
                    upd("walls", wall.id, (w) => {
                      w.t = v / 100;
                    })
                  }
                />
                <label className="num">
                  <span>Height</span>
                  <select
                    value={wall.h ? String(wall.h) : ""}
                    onChange={(e) =>
                      upd("walls", wall.id, (w) => {
                        if (e.target.value) w.h = Number(e.target.value);
                        else delete w.h;
                      })
                    }
                  >
                    <option value="">Full height ({plan.wallH} m)</option>
                    {wall.h && ![0.05, 0.08, 0.12, 0.45, 0.9, 1.2, 1.5, 1.8, 2.4].includes(wall.h) && (
                      <option value={String(wall.h)}>{wall.h} m</option>
                    )}
                    <option value="0.05">Kerb edge (5 cm)</option>
                    <option value="0.08">Step edge (8 cm)</option>
                    <option value="0.12">Pool coping (12 cm)</option>
                    <option value="0.45">Seating wall (45 cm)</option>
                    <option value="0.9">Railing / parapet (90 cm)</option>
                    <option value="1.2">Garden wall (1.2 m)</option>
                    <option value="1.5">Boundary wall (1.5 m)</option>
                    <option value="1.8">Compound wall (1.8 m)</option>
                    <option value="2.4">High compound wall (2.4 m)</option>
                  </select>
                </label>
                <label className="num">
                  <span>Colour</span>
                  <input
                    type="color"
                    value={wall.c || plan.wallColor}
                    onChange={(e) =>
                      upd("walls", wall.id, (w) => {
                        w.c = e.target.value;
                      })
                    }
                  />
                  {wall.c && (
                    <button
                      type="button"
                      className="mini"
                      onClick={() =>
                        upd("walls", wall.id, (w) => {
                          delete w.c;
                        })
                      }
                    >
                      Reset
                    </button>
                  )}
                </label>
                <label className="num">
                  <span>Wallpaper</span>
                  <select
                    value={wall.p || ""}
                    onChange={(e) =>
                      upd("walls", wall.id, (w) => {
                        if (e.target.value) w.p = e.target.value;
                        else delete w.p;
                      })
                    }
                  >
                    <option value="">Same as the rest of the house</option>
                    <option value="none">Plain paint only</option>
                    {Object.entries(WALLPAPERS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="muted">
                  Give this wall its own colour and wallpaper for an accent wall. Changing the length moves the far end
                  and the walls that meet it, so rooms stay square.
                </p>
                {studio && (
                  <>
                    <p className="grp">Wall elevation</p>
                    <Elevation plan={plan} wallId={wall.id} unit={unit} />
                  </>
                )}
                <button type="button" className="danger" onClick={removeSel}>
                  Delete wall
                </button>
              </div>
            )}
            {room && (
              <div className="fields">
                <label className="num">
                  <span>Name</span>
                  <input
                    type="text"
                    value={room.name}
                    maxLength={30}
                    onChange={(e) =>
                      upd("rooms", room.id, (r) => {
                        r.name = e.target.value;
                      })
                    }
                  />
                </label>
                <label className="num">
                  <span>Type</span>
                  <select
                    value={room.type}
                    onChange={(e) =>
                      upd("rooms", room.id, (r) => {
                        r.type = e.target.value;
                      })
                    }
                  >
                    {Object.entries(ROOM_TYPES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="num">
                  <span>Floor</span>
                  <select
                    value={room.floor}
                    onChange={(e) =>
                      upd("rooms", room.id, (r) => {
                        r.floor = e.target.value;
                      })
                    }
                  >
                    {Object.entries(FLOORS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="num">
                  <span>Ceiling</span>
                  <select
                    value={room.ceiling || "flat"}
                    onChange={(e) =>
                      upd("rooms", room.id, (r) => {
                        r.ceiling = e.target.value;
                      })
                    }
                  >
                    {Object.entries(CEILINGS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="stat">
                  Area <strong>{fmtArea(roomArea(plan, room), unit)}</strong>
                </p>
                {rc ? (
                  <>
                    <Num
                      label="Width"
                      value={rc.x1 - rc.x0}
                      unit={unit}
                      onSet={(v) =>
                        v >= 0.8 &&
                        edit((p) =>
                          resizeRect(
                            p,
                            p.rooms.find((r) => r.id === room.id),
                            v,
                            0,
                          ),
                        )
                      }
                    />
                    <Num
                      label="Depth"
                      value={rc.y1 - rc.y0}
                      unit={unit}
                      onSet={(v) =>
                        v >= 0.8 &&
                        edit((p) =>
                          resizeRect(
                            p,
                            p.rooms.find((r) => r.id === room.id),
                            0,
                            v,
                          ),
                        )
                      }
                    />
                  </>
                ) : (
                  <p className="muted">
                    This room is not a plain rectangle. Click one of its walls to change that wall's length.
                  </p>
                )}
                <button type="button" className="danger" onClick={removeSel}>
                  Delete floor
                </button>
                <p className="muted">Deleting the floor keeps the walls.</p>
              </div>
            )}
            {opening && (
              <div className="fields">
                <label className="num">
                  <span>Type</span>
                  <select
                    value={opening.kind}
                    onChange={(e) =>
                      upd("openings", opening.id, (o, p) => {
                        o.kind = e.target.value;
                        o.sill = e.target.value === "door" ? 0 : 0.9;
                        o.h = e.target.value === "door" ? 2.1 : 1.2;
                        clampOpening(p, o);
                      })
                    }
                  >
                    <option value="door">Door</option>
                    <option value="window">Window</option>
                  </select>
                </label>
                <Num
                  label="Width"
                  value={opening.w}
                  unit={unit}
                  onSet={(v) =>
                    upd("openings", opening.id, (o, p) => {
                      o.w = v;
                      clampOpening(p, o);
                    })
                  }
                />
                <Num
                  label="Height"
                  value={opening.h}
                  unit={unit}
                  onSet={(v) =>
                    upd("openings", opening.id, (o, p) => {
                      o.h = v;
                      clampOpening(p, o);
                    })
                  }
                />
                {opening.kind === "window" && (
                  <Num
                    label="Sill height"
                    value={opening.sill}
                    unit={unit}
                    onSet={(v) =>
                      upd("openings", opening.id, (o, p) => {
                        o.sill = v;
                        clampOpening(p, o);
                      })
                    }
                  />
                )}
                <Num
                  label="From wall start"
                  value={opening.pos}
                  unit={unit}
                  onSet={(v) =>
                    upd("openings", opening.id, (o, p) => {
                      o.pos = v;
                      clampOpening(p, o);
                    })
                  }
                />
                <button type="button" className="danger" onClick={removeSel}>
                  Delete {opening.kind}
                </button>
              </div>
            )}
            {item && (
              <div className="fields">
                <p className="stat">
                  <strong>{CATALOG[item.type].label}</strong>
                </p>
                {item.type === "note" && (
                  <label className="num">
                    <span>Note</span>
                    <input
                      type="text"
                      maxLength={140}
                      value={item.text || ""}
                      placeholder="What should happen here?"
                      onChange={(e) =>
                        upd("items", item.id, (i) => {
                          i.text = e.target.value.replace(/[<>]/g, "");
                        })
                      }
                    />
                  </label>
                )}
                {VARIANTS[item.type] && (
                  <label className="num">
                    <span>Style</span>
                    <select
                      value={variantOf(item).id}
                      onChange={(e) =>
                        upd("items", item.id, (i) => {
                          applyVariant(i, e.target.value);
                        })
                      }
                    >
                      {VARIANTS[item.type].map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <Num
                  label="Width"
                  value={item.w}
                  unit={unit}
                  onSet={(v) =>
                    v >= 0.1 &&
                    upd("items", item.id, (i) => {
                      i.w = v;
                    })
                  }
                />
                <Num
                  label="Depth"
                  value={item.d}
                  unit={unit}
                  onSet={(v) =>
                    v >= 0.1 &&
                    upd("items", item.id, (i) => {
                      i.d = v;
                    })
                  }
                />
                <Num
                  label="Height"
                  value={item.h}
                  unit={unit}
                  onSet={(v) =>
                    v >= 0.02 &&
                    upd("items", item.id, (i) => {
                      i.h = v;
                    })
                  }
                />
                {studio && (CATALOG[item.type].z !== undefined || item.z !== undefined) && (
                  <Num
                    label="Height above floor"
                    value={item.z ?? CATALOG[item.type].z ?? 0}
                    unit={unit}
                    onSet={(v) =>
                      v >= 0 &&
                      v <= 4 &&
                      upd("items", item.id, (i) => {
                        i.z = v;
                      })
                    }
                  />
                )}
                <Num
                  label="Position X"
                  value={item.x}
                  unit={unit}
                  onSet={(v) =>
                    upd("items", item.id, (i) => {
                      i.x = v;
                    })
                  }
                />
                <Num
                  label="Position Y"
                  value={item.y}
                  unit={unit}
                  onSet={(v) =>
                    upd("items", item.id, (i) => {
                      i.y = v;
                    })
                  }
                />
                <Num
                  label="Rotation"
                  value={item.rot}
                  unit={unit}
                  scale={false}
                  suffix="°"
                  step={15}
                  dp={0}
                  onSet={(v) =>
                    upd("items", item.id, (i) => {
                      i.rot = ((Math.round(v) % 360) + 360) % 360;
                    })
                  }
                />
                <label className="num">
                  <span>Colour</span>
                  <span className="swatches swatches-lg">
                    {(TINT_SWATCHES[CATALOG[item.type]?.tint] || TINT_SWATCHES.any).map(([c, n]) => (
                      <button
                        key={c}
                        type="button"
                        className="sw"
                        title={n}
                        aria-label={n}
                        aria-pressed={item.color?.toLowerCase() === c}
                        style={{ background: c }}
                        onClick={() =>
                          upd("items", item.id, (i) => {
                            i.color = c;
                          })
                        }
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="Custom colour"
                      value={item.color}
                      onChange={(e) =>
                        upd("items", item.id, (i) => {
                          i.color = e.target.value;
                        })
                      }
                    />
                  </span>
                </label>
                <div className="row">
                  <button
                    type="button"
                    onClick={() =>
                      upd("items", item.id, (i) => {
                        i.rot = (i.rot + 90) % 360;
                      })
                    }
                  >
                    Rotate 90°
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const c = {
                        ...item,
                        id: Math.random().toString(36).slice(2, 8),
                        x: item.x + 0.4,
                        y: item.y + 0.4,
                      };
                      edit((p) => {
                        p.items.push(c);
                      });
                      setSel({ kind: "item", id: c.id });
                    }}
                  >
                    Duplicate
                  </button>
                  <button type="button" className="danger" onClick={removeSel}>
                    Delete
                  </button>
                </div>
                <label className="chk">
                  <input
                    type="checkbox"
                    checked={!!item.lock}
                    onChange={(e) =>
                      upd("items", item.id, (i) => {
                        if (e.target.checked) i.lock = true;
                        else delete i.lock;
                      })
                    }
                  />{" "}
                  Lock in place (cannot be dragged or erased)
                </label>
              </div>
            )}
            {cur?.kind === "node" && (
              <div className="fields">
                <p className="muted">Drag this corner to reshape the room. Walls attached to it move with it.</p>
                <button type="button" className="danger" onClick={removeSel}>
                  Delete corner and its walls
                </button>
              </div>
            )}
          </details>

          {tab === "layout" && (
            <>
              <details open className="card">
                <summary>Layout and finishes</summary>
                <div className="fields">
                  <label className="num">
                    <span>Start from</span>
                    <select value="" onChange={(e) => e.target.value && loadPreset(e.target.value)}>
                      <option value="">Choose a layout...</option>
                      <option value="studio">Studio</option>
                      <option value="2bhk">2 BHK</option>
                      <option value="3bhk">3 BHK</option>
                      <option value="blank">Blank plan</option>
                    </select>
                  </label>
                  <Num
                    label="Ceiling height"
                    value={plan.wallH}
                    unit={unit}
                    onSet={(v) =>
                      v >= 2.2 &&
                      v <= 5 &&
                      edit((p) => {
                        p.wallH = v;
                        clampAllOpenings(p);
                      })
                    }
                  />
                  <Num
                    label="New wall thickness"
                    value={plan.wallT * 100}
                    unit={unit}
                    scale={false}
                    suffix="cm"
                    step={1}
                    dp={0}
                    onSet={(v) =>
                      v >= 5 &&
                      v <= 40 &&
                      edit((p) => {
                        p.wallT = v / 100;
                      })
                    }
                  />
                  <button
                    type="button"
                    onClick={() => {
                      let n = 0;
                      edit((p) => {
                        n = detectRooms(p);
                      });
                      setNote(
                        n
                          ? `Added ${n} floor${n > 1 ? "s" : ""} from closed walls.`
                          : "No new closed rooms found. A room needs walls on all sides.",
                      );
                    }}
                  >
                    Make floors from walls
                  </button>
                  <p className="stat">
                    {plan.rooms.length} room{plan.rooms.length === 1 ? "" : "s"}, total{" "}
                    <strong>{fmtArea(total, unit)}</strong>
                    {unit === "m" && total > 0 && <> ({Math.round(total * 10.7639)} sq ft)</>}
                  </p>
                  {clashes.size > 0 && (
                    <p className="warn">{clashes.size} pieces of furniture overlap (shown in red in the plan).</p>
                  )}
                  {sure ? (
                    <div className="row">
                      <button
                        type="button"
                        className="danger"
                        onClick={() => {
                          edit((p) => {
                            Object.assign(p, { nodes: {}, walls: [], openings: [], rooms: [], items: [] });
                          });
                          setSel(null);
                          setSure(false);
                          setNote("Everything was cleared. Press Undo to bring it back.");
                        }}
                      >
                        Yes, clear everything
                      </button>
                      <button type="button" onClick={() => setSure(false)}>
                        Keep it
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="danger"
                      onClick={() => setSure(true)}
                      disabled={!plan.walls.length && !plan.items.length}
                    >
                      Clear everything
                    </button>
                  )}
                </div>
              </details>

              <details className="card" open={!!under}>
                <summary>Floor plan image</summary>
                <div className="fields">
                  {!under && (
                    <p className="muted">
                      Have a floor plan? Upload a PNG or JPG. It appears behind the grid so you can trace it, or let the
                      page find the walls for you.
                    </p>
                  )}
                  <label className="filebtn">
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onImage} />{" "}
                    {under ? "Replace image" : "Upload floor plan image"}
                  </label>
                  {under && (
                    <>
                      {(under.estimated || under.calibrated) && plan.walls.length > 0 && (
                        <div className="calbox">
                          <p>
                            {under.estimated
                              ? "Size is a guess. Type the real width of the house (left to right) to correct it:"
                              : "Need to change the size? Type the real width of the house:"}
                          </p>
                          <div className="row">
                            <input
                              type="number"
                              min="2"
                              step="0.1"
                              value={widthTxt}
                              onChange={(e) => setWidthTxt(e.target.value)}
                              onKeyDown={(e) => e.key === "Enter" && applyWidth()}
                              aria-label={`Real width of the house in ${UNITS[unit].label}`}
                            />
                            <span>{UNITS[unit].label}</span>
                            <button type="button" onClick={applyWidth}>
                              Apply
                            </button>
                          </div>
                        </div>
                      )}
                      <ol className="steps">
                        <li className={under.calibrated ? "done" : "now"}>
                          Set the scale if you know a real distance (click two points). Optional: you can fix the size
                          afterwards
                        </li>
                        <li className={plan.walls.length ? "done" : under.calibrated ? "now" : ""}>
                          Find or trace the walls (Auto-detect, or the Wall tool)
                        </li>
                        <li className={plan.rooms.length ? "done" : plan.walls.length ? "now" : ""}>
                          Press "Make floors from walls", then add doors and windows
                        </li>
                      </ol>
                      <div className="row">
                        <button
                          type="button"
                          aria-pressed={tool === "calibrate"}
                          onClick={() => {
                            setTool("calibrate");
                            setNote("Click two points whose real distance you know.");
                          }}
                        >
                          1. Set scale
                        </button>
                        <button type="button" onClick={runTrace} disabled={busy}>
                          2. Auto-detect walls (beta)
                        </button>
                      </div>
                      {cal && (
                        <div className="calbox">
                          <p>The two points are {fmt(cal.d0, unit)} apart on screen. What is the real distance?</p>
                          <div className="row">
                            <input
                              type="number"
                              min="0.2"
                              step="0.01"
                              autoFocus
                              value={calTxt}
                              onChange={(e) => setCalTxt(e.target.value)}
                              onKeyDown={(e) => e.key === "Enter" && applyCal()}
                              aria-label={`Real distance in ${UNITS[unit].label}`}
                            />
                            <span>{UNITS[unit].label}</span>
                            <button type="button" onClick={applyCal}>
                              Apply
                            </button>
                            <button type="button" onClick={() => setCal(null)}>
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                      <label className="num">
                        <span>Image opacity</span>
                        <input
                          type="range"
                          min="0.1"
                          max="1"
                          step="0.05"
                          value={under.opacity}
                          onChange={(e) => setUnder({ ...under, opacity: +e.target.value })}
                        />
                      </label>
                      <div className="row">
                        <button type="button" aria-pressed={tool === "image"} onClick={() => setTool("image")}>
                          Move image
                        </button>
                        <button type="button" onClick={() => setUnder({ ...under, visible: under.visible === false })}>
                          {under.visible === false ? "Show" : "Hide"}
                        </button>
                        <button
                          type="button"
                          className="danger"
                          onClick={() => {
                            setUnder(null);
                            if (tool === "image" || tool === "calibrate") setTool("select");
                          }}
                        >
                          Remove
                        </button>
                      </div>
                      <p className="muted">
                        Auto-detect works best on clean plans with thick dark walls. It will not catch everything, so
                        check the result and fix it with the tools above.
                      </p>
                    </>
                  )}
                </div>
              </details>
            </>
          )}
          {tab === "furnish" && (
            <FurniturePanel
              plan={plan}
              studio={studio}
              addItem={addItem}
              addNote={addNote}
              furnish={furnish}
              askEdit={askEdit}
            />
          )}
          {tab === "style" && <StylePanel plan={plan} edit={edit} applyLook={doLook} />}
          {tab === "review" && (
            <ReviewPanel
              plan={plan}
              studio={studio}
              unit={unit}
              total={total}
              packages={packages}
              pkgId={pkgId}
              setPkgId={setPkgId}
              estimate={estimate}
              rates={rates}
              setRates={setRates}
              edit={edit}
              options={{
                list: optionRows,
                add: addOption,
                open: openOption,
                update: updateOption,
                remove: removeOption,
              }}
              actions={{
                send: sendToAurum,
                print: doPrint,
                link: copyLink,
                picture: snap3d,
                svg: () => download("aurum-plan.svg", ed.current.exportSvg(), "image/svg+xml"),
                save: () => download("aurum-layout.json", JSON.stringify(plan, null, 1), "application/json"),
                open: openFile,
                csv: downloadCsv,
              }}
            />
          )}
        </aside>

        <section className="cfg-pane cfg-plan" aria-label="Plan view">
          <div className="pane-h">
            <strong>Plan</strong>
            <span>Scroll to zoom, drag empty space to pan. Alt turns snapping off.</span>
          </div>
          <FloorBar plan={plan} edit={edit} onChange={() => setSel(null)} />
          <Editor2D
            ref={ed}
            plan={plan}
            under={under}
            setUnder={setUnder}
            tool={tool}
            setTool={setTool}
            sel={cur}
            setSel={setSel}
            unit={unit}
            showDims={showDims}
            snapStep={snap === "auto" ? undefined : Number(snap)}
            clashes={clashes}
            player={mode === "walk" ? player : null}
            walking={mode === "walk"}
            onLive={live}
            onCommit={commit}
            onEdit={edit}
            onCalibrate={onCalibrate}
            onStand={stand}
          />
        </section>

        <section className="cfg-pane cfg-3d" aria-label="3D view">
          <div className="pane-h">
            <strong>3D</strong>
            <span className="seg" role="group" aria-label="Camera">
              {[
                ["orbit", "Orbit"],
                ["top", "Top"],
                ["walk", "Walk"],
              ].map(([k, l]) => (
                <button key={k} type="button" aria-pressed={mode === k} onClick={() => setView(k)}>
                  {l}
                </button>
              ))}
            </span>
            <span className="seg" role="group" aria-label="Lighting">
              {[
                ["day", "Day"],
                ["evening", "Evening"],
                ["night", "Night"],
              ].map(([k, l]) => (
                <button key={k} type="button" aria-pressed={lighting === k} onClick={() => setLighting(k)}>
                  {l}
                </button>
              ))}
            </span>
            <span className="pane-tools">
              <button type="button" onClick={() => v3.current?.resetView()} hidden={mode === "walk"}>
                Reset view
              </button>
              {["front", "side"].map((k) => (
                <button key={k} type="button" hidden={mode !== "orbit"} onClick={() => v3.current?.elevation(k)}>
                  {k === "front" ? "Front" : "Side"}
                </button>
              ))}
              {(resolveExterior(plan).storeys > 1 || resolveExterior(plan).roof !== "none") && (
                <button
                  type="button"
                  onClick={() => setShell((v) => !v)}
                  aria-pressed={shell}
                  title="Hide the roof and upper floors to look inside"
                >
                  Roof &amp; upper floor
                </button>
              )}
              <button type="button" onClick={snap3d}>
                Picture
              </button>
              <button type="button" onClick={() => setFull((f) => !f)} aria-pressed={full}>
                {full ? "Exit full screen" : "Full screen"}
              </button>
            </span>
          </div>
          {noGL ? (
            <p className="cfg-note">3D could not start on this device. Your browser may have WebGL turned off.</p>
          ) : (
            <Viewer3D
              ref={v3}
              plan={plan}
              mode={mode}
              lighting={lighting}
              onPlayer={setPlayer}
              onFail={() => setNoGL(true)}
              shell={shell}
              emptyHint={
                plan.walls.length === 0
                  ? under
                    ? "Set the scale, then trace the walls over your image (or use Auto-detect). The 3D model appears as soon as there are walls."
                    : "Draw walls or a room in the plan, or pick a sample layout with New design."
                  : ""
              }
            />
          )}
        </section>
      </div>
      {sheet && (
        <PrintSheet
          plan={plan}
          svgUrl={sheet.svgUrl}
          picUrl={sheet.picUrl}
          estimate={estimate}
          pkgName={pkg.name}
          rates={rates}
          studio={studio}
        />
      )}
      {welcome && (
        <Welcome
          onStart={loadPreset}
          onUpload={onImage}
          onContinue={hasSaved() ? () => setWelcome(false) : null}
          onClose={() => setWelcome(false)}
        />
      )}
    </div>
  );
}
