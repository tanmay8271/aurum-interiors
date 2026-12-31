import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { CATALOG, OUTDOOR_FILL, isOutdoor } from "./catalog.js";
import {
  clone,
  dist,
  addNode,
  addWall,
  addRect,
  normalize,
  detectRooms,
  wallLen,
  roomPoly,
  polyCentroid,
  roomArea,
  pointInPoly,
  nearestWall,
  addOpening,
  bounds,
  fmt,
  fmtArea,
  clampOpening,
  removeWall,
  removeRoom,
  cleanNodes,
  snapItemToWall,
} from "./plan.js";

const INK = "#2b2824",
  GOLD = "#c8963e",
  RED = "#d6453b";
const snapV = (v, g) => Math.round(v / g) * g;

const Editor2D = forwardRef(function Editor2D(
  {
    plan,
    under,
    setUnder,
    tool,
    setTool,
    sel,
    setSel,
    unit,
    showDims,
    snapStep,
    clashes,
    player,
    walking,
    onLive,
    onCommit,
    onEdit,
    onCalibrate,
    onStand,
  },
  ref,
) {
  const box = useRef(null),
    svg = useRef(null);
  const [size, setSize] = useState({ w: 600, h: 500 });
  const [view, setView] = useState({ cx: 4, cy: 3, k: 70 }); // k = pixels per metre
  const [hover, setHover] = useState(null); // preview point / ghost
  const [draw, setDraw] = useState(null); // wall chain start {x,y}
  const [typed, setTyped] = useState("");
  const [rectDrag, setRectDrag] = useState(null);
  const [calPts, setCalPts] = useState([]);
  const [ruler, setRuler] = useState([]);
  const drag = useRef(null);
  const pointers = useRef(new Map());
  const planRef = useRef(plan);
  planRef.current = plan; // eslint-disable-line react-hooks/refs
  const px = 1 / view.k;

  useEffect(() => {
    const ro = new ResizeObserver(() => {
      const r = box.current.getBoundingClientRect();
      setSize({ w: r.width || 600, h: r.height || 500 });
    });
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const fit = () => {
    const b = bounds(plan);
    let minX = b.minX,
      maxX = b.maxX,
      minY = b.minY,
      maxY = b.maxY;
    if (under && !Object.keys(plan.nodes).length) {
      minX = under.x;
      minY = under.y;
      maxX = under.x + under.wpx * under.mpp;
      maxY = under.y + under.hpx * under.mpp;
    }
    const w = Math.max(maxX - minX, 2) + 2,
      h = Math.max(maxY - minY, 2) + 2;
    setView({ cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, k: Math.max(8, Math.min(size.w / w, size.h / h, 160)) });
  };
  useImperativeHandle(ref, () => ({
    fit,
    exportSvg() {
      const b = bounds(planRef.current),
        pad = 1.2;
      const node = svg.current.cloneNode(true);
      const w = b.maxX - b.minX + pad * 2,
        h = b.maxY - b.minY + pad * 2;
      node.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      node.setAttribute("viewBox", `${b.minX - pad} ${b.minY - pad} ${w} ${h}`);
      node.setAttribute("width", String(Math.round(w * 80)));
      node.setAttribute("height", String(Math.round(h * 80)));
      node.removeAttribute("style");
      node.removeAttribute("role");
      node.querySelectorAll("[pointer-events]").forEach((el) => {
        if (el.tagName === "circle") el.remove();
      });
      return new XMLSerializer().serializeToString(node);
    },
  }));
  const touched = useRef(false); // stop auto-fitting once the visitor pans or zooms
  useEffect(() => {
    if (!touched.current && size.w > 50) fit();
  }, [size.w, size.h]); // eslint-disable-line react-hooks/exhaustive-deps

  const toPlan = (e) => {
    const r = svg.current.getBoundingClientRect();
    return {
      x: (e.clientX - r.left - r.width / 2) * px + view.cx,
      y: (e.clientY - r.top - r.height / 2) * px + view.cy,
    };
  };
  const tol = Math.max(0.1, 11 * px);
  const grid = snapStep === undefined ? (view.k > 140 ? 0.05 : 0.1) : snapStep || 0.001;
  const itemStep = Math.min(grid, 0.05);

  function snap(pt, e, from) {
    const alt = e && e.altKey;
    let best = null;
    for (const [id, n] of Object.entries(planRef.current.nodes)) {
      const d = Math.hypot(n.x - pt.x, n.y - pt.y);
      if (d < tol * 1.3 && (!best || d < best.d)) best = { id, x: n.x, y: n.y, d };
    }
    if (best) return { x: best.x, y: best.y, node: best.id };
    let { x, y } = pt;
    if (from && !alt) {
      // keep walls square unless the angle is clearly intended
      const dx = x - from.x,
        dy = y - from.y,
        a = Math.atan2(dy, dx),
        l = Math.hypot(dx, dy);
      const q = Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
      if (Math.abs(a - q) < 0.09 && l > 0.05) {
        x = from.x + Math.cos(q) * l;
        y = from.y + Math.sin(q) * l;
      }
    }
    if (!alt) {
      x = snapV(x, grid);
      y = snapV(y, grid);
    }
    return { x, y };
  }

  function hit(pt, skipNodes = false) {
    const p = planRef.current;
    for (let i = p.items.length - 1; i >= 0; i--) {
      const it = p.items[i];
      if (it.type === "rug") continue;
      const a = (it.rot * Math.PI) / 180,
        c = Math.cos(a),
        s = Math.sin(a),
        rx = pt.x - it.x,
        ry = pt.y - it.y;
      const lx = rx * c + ry * s,
        ly = -rx * s + ry * c;
      const min = CATALOG[it.type]?.small ? Math.max(Math.min(Math.max(it.w, it.d) / 2, 14 * px), 10 * px) : 0;
      const hw = min || it.w / 2,
        hd = min || it.d / 2;
      if (Math.abs(lx) <= hw + tol * 0.3 && Math.abs(ly) <= hd + tol * 0.3) return { kind: "item", id: it.id };
    }
    for (const o of p.openings) {
      const w = p.walls.find((x) => x.id === o.wall);
      if (!w) continue;
      const A = p.nodes[w.a],
        B = p.nodes[w.b],
        L = wallLen(p, w),
        dx = (B.x - A.x) / L,
        dy = (B.y - A.y) / L;
      const cx = A.x + dx * o.pos,
        cy = A.y + dy * o.pos;
      const along = (pt.x - cx) * dx + (pt.y - cy) * dy,
        perp = -(pt.x - cx) * dy + (pt.y - cy) * dx;
      if (Math.abs(along) <= o.w / 2 && Math.abs(perp) <= Math.max(w.t / 2, tol * 0.8))
        return { kind: "opening", id: o.id };
    }
    let bn = null;
    for (const [id, n] of skipNodes ? [] : Object.entries(p.nodes)) {
      const d = Math.hypot(n.x - pt.x, n.y - pt.y);
      if (d < tol && (!bn || d < bn.d)) bn = { kind: "node", id, d };
    }
    if (bn) return bn;
    const nw = nearestWall(p, pt.x, pt.y, Math.max(tol, 0.1));
    if (nw && nw.d <= Math.max(nw.wall.t / 2, tol * 0.8)) return { kind: "wall", id: nw.wall.id };
    for (const r of [...p.rooms].sort((a, b) => isOutdoor(a.type) - isOutdoor(b.type)))
      if (pointInPoly(pt, roomPoly(p, r))) return { kind: "room", id: r.id };
    for (let i = p.items.length - 1; i >= 0; i--) {
      const it = p.items[i];
      if (it.type !== "rug") continue;
      if (Math.abs(pt.x - it.x) < it.w / 2 && Math.abs(pt.y - it.y) < it.d / 2) return { kind: "item", id: it.id };
    }
    return null;
  }

  function eraseAt(pt) {
    const h = hit(pt, true);
    if (!h) return false;
    const p = clone(planRef.current);
    if (h.kind === "item") {
      if (p.items.find((i) => i.id === h.id)?.lock) return false;
      p.items = p.items.filter((i) => i.id !== h.id);
    } else if (h.kind === "opening") p.openings = p.openings.filter((o) => o.id !== h.id);
    else if (h.kind === "wall") removeWall(p, h.id);
    else if (h.kind === "room") removeRoom(p, h.id);
    cleanNodes(p);
    onLive(p);
    return true;
  }

  function finishChain() {
    setDraw(null);
    setTyped("");
    setHover(null);
  }

  function commitWall(a, b, closeToStart) {
    onEdit((p) => {
      const na = addNode(p, a.x, a.y),
        nb = addNode(p, b.x, b.y);
      addWall(p, na, nb);
      normalize(p);
      if (closeToStart) detectRooms(p);
    });
  }

  function onDown(e) {
    touched.current = true;
    if (e.button === 2) {
      if (draw) finishChain();
      return;
    }
    svg.current.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      drag.current = { kind: "pinch", d0: null, view };
      return;
    }
    const pt = toPlan(e);
    if (e.button === 1 || (e.shiftKey && tool === "select" && !hit(pt))) {
      drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, view };
      return;
    }

    if (walking && tool === "stand") {
      onStand(pt.x, pt.y);
      drag.current = { kind: "none" };
      return;
    }
    if (tool === "wall") {
      const s = snap(pt, e, draw);
      if (!draw) {
        setDraw({ x: s.x, y: s.y, first: { x: s.x, y: s.y } });
      } else {
        if (Math.hypot(s.x - draw.x, s.y - draw.y) < 0.05) {
          drag.current = { kind: "none" };
          return;
        }
        const closes =
          draw.first &&
          Math.hypot(s.x - draw.first.x, s.y - draw.first.y) < 0.02 &&
          !(draw.first.x === draw.x && draw.first.y === draw.y);
        commitWall(draw, s, closes);
        if (closes) finishChain();
        else {
          setDraw({ ...draw, x: s.x, y: s.y });
          setTyped("");
        }
      }
      drag.current = { kind: "none" };
      return;
    }
    if (tool === "room") {
      const s = snap(pt, e);
      setRectDrag({ a: s, b: s });
      drag.current = { kind: "rect" };
      return;
    }
    if (tool === "door" || tool === "window") {
      const nw = nearestWall(planRef.current, pt.x, pt.y, 0.6);
      if (nw) {
        let newId = null;
        onEdit((p) => {
          const o = addOpening(p, nw.wall.id, tool, nw.t);
          if (o) newId = o.id;
        });
        if (newId) {
          setSel({ kind: "opening", id: newId });
          setTool("select");
        }
      }
      drag.current = { kind: "none" };
      return;
    }
    if (tool === "calibrate") {
      const next = [...calPts, pt].slice(0, 2);
      setCalPts(next);
      if (next.length === 2) {
        onCalibrate(next[0], next[1]);
        setCalPts([]);
      }
      drag.current = { kind: "none" };
      return;
    }
    if (tool === "erase") {
      const before = planRef.current;
      drag.current = { kind: "erase", before, moved: eraseAt(pt) };
      return;
    }
    if (tool === "ruler") {
      setRuler((r) => (r.length === 1 ? [r[0], snap(pt, e)] : [snap(pt, e)]));
      drag.current = { kind: "none" };
      return;
    }
    if (tool === "image" && under) {
      drag.current = { kind: "image", start: pt, orig: { x: under.x, y: under.y } };
      return;
    }

    // select tool
    const h = hit(pt);
    setSel(h);
    const before = planRef.current;
    if (!h) {
      drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, view };
      return;
    }
    if (h.kind === "node") drag.current = { kind: "node", id: h.id, before };
    else if (h.kind === "wall") {
      const w = before.walls.find((x) => x.id === h.id);
      drag.current = {
        kind: "wall",
        id: h.id,
        before,
        start: pt,
        a: { ...before.nodes[w.a] },
        b: { ...before.nodes[w.b] },
        wa: w.a,
        wb: w.b,
      };
    } else if (h.kind === "room") {
      const r = before.rooms.find((x) => x.id === h.id);
      drag.current = {
        kind: "room",
        id: h.id,
        before,
        start: pt,
        orig: Object.fromEntries(r.nodes.map((n) => [n, { ...before.nodes[n] }])),
      };
    } else if (h.kind === "item") {
      const it = before.items.find((x) => x.id === h.id);
      if (it.lock) return;
      drag.current = { kind: "item", id: h.id, before, start: pt, ox: it.x, oy: it.y };
    } else if (h.kind === "opening") drag.current = { kind: "opening", id: h.id, before };
  }

  function onMove(e) {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = drag.current;
    if (d && d.kind === "pinch" && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()],
        dd = Math.hypot(a.x - b.x, a.y - b.y);
      if (!d.d0) {
        d.d0 = dd;
        d.k0 = view.k;
      } else setView((v) => ({ ...v, k: Math.max(5, Math.min(400, d.k0 * (dd / d.d0))) }));
      return;
    }
    const pt = toPlan(e);
    if (!d) {
      if (tool === "wall") setHover(snap(pt, e, draw));
      else if (tool === "door" || tool === "window") setHover(nearestWall(planRef.current, pt.x, pt.y, 0.6));
      else if (tool === "calibrate") setHover(pt);
      else if (tool === "erase") setHover(hit(pt, true));
      else if (tool === "ruler") setHover(snap(pt, e));
      return;
    }
    if (d.kind === "erase") {
      setHover(hit(pt, true));
      if (eraseAt(pt)) d.moved = true;
      return;
    }
    if (d.kind === "pan") {
      setView({
        ...d.view,
        cx: d.view.cx - ((e.clientX - d.sx) * 1) / d.view.k,
        cy: d.view.cy - ((e.clientY - d.sy) * 1) / d.view.k,
      });
      return;
    }
    if (d.kind === "image") {
      setUnder({ ...under, x: d.orig.x + pt.x - d.start.x, y: d.orig.y + pt.y - d.start.y });
      return;
    }
    if (d.kind === "rect") {
      setRectDrag((r) => ({ a: r.a, b: snap(pt, e) }));
      return;
    }
    const p = clone(d.before);
    const g = e.altKey ? 0.001 : grid;
    if (d.kind === "node") {
      const s = snap(pt, e);
      const n = p.nodes[d.id];
      const tgt = s.node && s.node !== d.id ? p.nodes[s.node] : s;
      n.x = tgt.x;
      n.y = tgt.y;
    } else if (d.kind === "wall") {
      const dx = snapV(pt.x - d.start.x, g),
        dy = snapV(pt.y - d.start.y, g);
      p.nodes[d.wa].x = d.a.x + dx;
      p.nodes[d.wa].y = d.a.y + dy;
      p.nodes[d.wb].x = d.b.x + dx;
      p.nodes[d.wb].y = d.b.y + dy;
    } else if (d.kind === "room") {
      const dx = snapV(pt.x - d.start.x, g),
        dy = snapV(pt.y - d.start.y, g);
      Object.entries(d.orig).forEach(([id, o]) => {
        p.nodes[id].x = o.x + dx;
        p.nodes[id].y = o.y + dy;
      });
    } else if (d.kind === "item") {
      const it = p.items.find((x) => x.id === d.id),
        step = e.altKey ? 0.001 : itemStep;
      it.x = Math.round((d.ox + pt.x - d.start.x) / step) * step;
      it.y = Math.round((d.oy + pt.y - d.start.y) / step) * step;
      if (!e.altKey) snapItemToWall(p, it);
    } else if (d.kind === "opening") {
      const o = p.openings.find((x) => x.id === d.id),
        w = p.walls.find((x) => x.id === o.wall);
      const A = p.nodes[w.a],
        B = p.nodes[w.b],
        L = wallLen(p, w);
      o.pos = ((pt.x - A.x) * (B.x - A.x) + (pt.y - A.y) * (B.y - A.y)) / L;
      clampOpening(p, o);
    }
    d.after = p;
    d.moved = true;
    onLive(p);
  }

  function onUp(e) {
    pointers.current.delete(e.pointerId);
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.kind === "rect") {
      const r = rectDrag;
      setRectDrag(null);
      if (r) {
        const x0 = Math.min(r.a.x, r.b.x),
          y0 = Math.min(r.a.y, r.b.y),
          w = Math.abs(r.a.x - r.b.x),
          h = Math.abs(r.a.y - r.b.y);
        if (w >= 0.8 && h >= 0.8) {
          let rid;
          onEdit((p) => {
            const room = addRect(p, x0, y0, w, h, `Room ${p.rooms.length + 1}`, "oak");
            rid = room.id;
            normalize(p);
          });
          setSel({ kind: "room", id: rid });
          setTool("select");
        }
      }
      return;
    }
    if (d.kind === "erase") {
      if (d.moved) {
        const a = clone(planRef.current);
        normalize(a);
        cleanNodes(a);
        onCommit(d.before, a);
      }
      return;
    }
    if (d.moved && d.after) {
      const a = clone(d.after);
      normalize(a);
      onCommit(d.before, a);
    }
  }

  function onWheel(e) {
    e.preventDefault();
    touched.current = true;
    const pt = toPlan(e),
      f = Math.exp(-e.deltaY * 0.0015);
    const k = Math.max(5, Math.min(400, view.k * f));
    const r = svg.current.getBoundingClientRect();
    setView({
      k,
      cx: pt.x - (e.clientX - r.left - r.width / 2) / k,
      cy: pt.y - (e.clientY - r.top - r.height / 2) / k,
    });
  }
  useEffect(() => {
    const el = svg.current;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  // keyboard inside the editor: finish/cancel wall chain, typed lengths
  useEffect(() => {
    const kd = (e) => {
      const t = e.target.tagName;
      if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA") return;
      if (tool === "wall" && draw) {
        if (e.key === "Escape") {
          finishChain();
          return;
        }
        if (/^[0-9.]$/.test(e.key)) {
          setTyped((s) => (s + e.key).slice(0, 7));
          e.preventDefault();
          return;
        }
        if (e.key === "Backspace" && typed) {
          setTyped((s) => s.slice(0, -1));
          e.preventDefault();
          return;
        }
        if (e.key === "Enter") {
          if (typed && hover) {
            const len = parseFloat(typed) / (unit === "ft" ? 3.28084 : 1);
            const dx = hover.x - draw.x,
              dy = hover.y - draw.y,
              l = Math.hypot(dx, dy) || 1;
            if (len > 0.05) {
              const end = {
                x: Math.round((draw.x + (dx / l) * len) * 1000) / 1000,
                y: Math.round((draw.y + (dy / l) * len) * 1000) / 1000,
              };
              commitWall(draw, end, false);
              setDraw({ ...draw, x: end.x, y: end.y });
              setTyped("");
            }
          } else finishChain();
        }
      } else if (e.key === "Escape") {
        setCalPts([]);
        setRectDrag(null);
        setHover(null);
      }
    };
    window.addEventListener("keydown", kd);
    return () => window.removeEventListener("keydown", kd);
  });
  useEffect(() => {
    if (tool !== "wall") finishChain(); // eslint-disable-line react-hooks/set-state-in-effect
    if (tool !== "calibrate") setCalPts([]);
    if (tool !== "ruler") setRuler([]);
    if (tool !== "erase") setHover(null);
  }, [tool]);

  const vb = `${view.cx - (size.w / 2) * px} ${view.cy - (size.h / 2) * px} ${size.w * px} ${size.h * px}`;
  const ERASER =
    "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28'><circle cx='14' cy='14' r='10' fill='rgba(214,69,59,.18)' stroke='%23d6453b' stroke-width='2'/></svg>\") 14 14, crosshair";
  const cursor = tool === "select" ? "default" : tool === "image" ? "move" : tool === "erase" ? ERASER : "crosshair";
  const del = tool === "erase" && hover && hover.kind ? hover : null;
  const fs = 12 * px;

  const wallLabels = useMemo(() => {
    if (!showDims) return [];
    return plan.walls
      .map((w) => {
        const A = plan.nodes[w.a],
          B = plan.nodes[w.b];
        if (!A || !B) return null;
        const L = dist(A, B);
        if (L * view.k < 46) return null;
        let ang = (Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI;
        if (ang > 90 || ang < -90) ang += 180;
        return { id: w.id, x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, ang, txt: fmt(L, unit), off: w.t / 2 + 14 * px };
      })
      .filter(Boolean);
  }, [plan, unit, showDims, view.k, px]);

  const selRoom = sel?.kind === "room" ? plan.rooms.find((r) => r.id === sel.id) : null;
  const ghost = hover && (tool === "door" || tool === "window") && hover.wall ? hover : null;

  return (
    <div ref={box} className="ed2d" style={{ cursor }}>
      <svg
        ref={svg}
        viewBox={vb}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
        onDoubleClick={() => draw && finishChain()}
        role="application"
        aria-label="Floor plan editor. Use the toolbar to draw walls and rooms."
        style={{ touchAction: "none" }}
      >
        <defs>
          <pattern id="g1" width="1" height="1" patternUnits="userSpaceOnUse">
            <path d="M1 0H0V1" fill="none" stroke="rgba(29,27,24,.12)" strokeWidth={px} />
          </pattern>
          <pattern id="g2" width="0.25" height="0.25" patternUnits="userSpaceOnUse">
            <path d="M.25 0H0V.25" fill="none" stroke="rgba(29,27,24,.06)" strokeWidth={px} />
          </pattern>
        </defs>
        <rect
          x={view.cx - size.w * px}
          y={view.cy - size.h * px}
          width={size.w * px * 2}
          height={size.h * px * 2}
          fill="#faf7f1"
        />
        {view.k > 60 && (
          <rect
            x={view.cx - size.w * px}
            y={view.cy - size.h * px}
            width={size.w * px * 2}
            height={size.h * px * 2}
            fill="url(#g2)"
          />
        )}
        <rect
          x={view.cx - size.w * px}
          y={view.cy - size.h * px}
          width={size.w * px * 2}
          height={size.h * px * 2}
          fill="url(#g1)"
        />
        {under && under.visible !== false && (
          <image
            href={under.src}
            x={under.x}
            y={under.y}
            width={under.wpx * under.mpp}
            height={under.hpx * under.mpp}
            opacity={under.opacity}
            preserveAspectRatio="none"
          />
        )}

        {[...plan.rooms]
          .sort((a, b) => isOutdoor(b.type) - isOutdoor(a.type))
          .map((r) => {
            const pts = roomPoly(plan, r);
            if (pts.length < 3) return null;
            return (
              <g key={r.id}>
                <polygon
                  points={pts.map((q) => `${q.x},${q.y}`).join(" ")}
                  fill={
                    del?.id === r.id
                      ? "rgba(214,69,59,.25)"
                      : sel?.id === r.id
                        ? "rgba(200,150,62,.28)"
                        : isOutdoor(r.type)
                          ? OUTDOOR_FILL[r.floor] || "rgba(112,160,84,.3)"
                          : "rgba(200,150,62,.12)"
                  }
                />
              </g>
            );
          })}
        {plan.items.map((it) =>
          CATALOG[it.type]?.small ? (
            <SmallMark
              key={it.id}
              it={it}
              px={px}
              fs={fs}
              state={del?.id === it.id ? RED : sel?.id === it.id ? GOLD : INK}
            />
          ) : (
            <g
              key={it.id}
              transform={`translate(${it.x} ${it.y}) rotate(${it.rot})`}
              opacity={it.type === "rug" ? 0.7 : 1}
            >
              <rect
                x={-it.w / 2}
                y={-it.d / 2}
                width={it.w}
                height={it.d}
                fill={it.color}
                fillOpacity={it.type === "rug" ? 0.55 : 0.85}
                stroke={del?.id === it.id ? RED : sel?.id === it.id ? GOLD : clashes?.has(it.id) ? RED : INK}
                strokeWidth={(sel?.id === it.id || del?.id === it.id || clashes?.has(it.id) ? 3 : 1) * px}
              />
              <line
                x1={-it.w * 0.25}
                x2={it.w * 0.25}
                y1={it.d / 2 - 4 * px}
                y2={it.d / 2 - 4 * px}
                stroke={INK}
                strokeWidth={2 * px}
              />
              {it.w * view.k > 50 && (
                <text
                  transform={`rotate(${-it.rot})`}
                  fontSize={fs * 0.9}
                  textAnchor="middle"
                  y={fs * 0.3}
                  fill={INK}
                  pointerEvents="none"
                >
                  {labelOf(it.type)}
                </text>
              )}
            </g>
          ),
        )}
        {plan.rooms.map((r) => {
          const pts = roomPoly(plan, r);
          if (pts.length < 3) return null;
          // a garden usually wraps the house, so its label sits in the top-left corner instead of the middle
          const c =
              r.type === "garden"
                ? { x: Math.min(...pts.map((q) => q.x)) + 2.4, y: Math.min(...pts.map((q) => q.y)) + 0.9 }
                : polyCentroid(pts),
            halo = { paintOrder: "stroke", stroke: "#faf7f1", strokeWidth: 3.5 * px };
          const rw = Math.max(...pts.map((q) => q.x)) - Math.min(...pts.map((q) => q.x)),
            rh = Math.max(...pts.map((q) => q.y)) - Math.min(...pts.map((q) => q.y)),
            small = Math.min(rw, rh) / px < 78, // room is drawn smaller than ~78 px: keep the label short
            tiny = Math.min(rw, rh) / px < 44;
          return (
            <g key={"l" + r.id} pointerEvents="none">
              <text
                x={c.x}
                y={c.y - (small ? 0 : fs * 0.2)}
                fontSize={fs * (tiny ? 0.8 : small ? 1 : 1.15)}
                textAnchor="middle"
                fill={INK}
                fontWeight="700"
                style={halo}
              >
                {r.name}
              </text>
              {!small && (
                <text x={c.x} y={c.y + fs * 1.3} fontSize={fs} textAnchor="middle" fill="#5f5a52" style={halo}>
                  {fmtArea(roomArea(plan, r), unit)}
                </text>
              )}
            </g>
          );
        })}
        {plan.walls.map((w) => {
          const A = plan.nodes[w.a],
            B = plan.nodes[w.b];
          if (!A || !B) return null;
          const on = sel?.kind === "wall" && sel.id === w.id;
          return (
            <line
              key={w.id}
              x1={A.x}
              y1={A.y}
              x2={B.x}
              y2={B.y}
              stroke={del?.id === w.id ? RED : on ? GOLD : INK}
              strokeWidth={Math.max(w.t, 3 * px)}
              strokeLinecap="square"
            />
          );
        })}
        {plan.openings.map((o) => {
          const w = plan.walls.find((x) => x.id === o.wall);
          if (!w) return null;
          const A = plan.nodes[w.a],
            B = plan.nodes[w.b],
            L = wallLen(plan, w);
          if (L < 0.01) return null;
          const ang = (Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI,
            dx = (B.x - A.x) / L,
            dy = (B.y - A.y) / L;
          const on = sel?.kind === "opening" && sel.id === o.id,
            t = w.t;
          return (
            <g key={o.id} transform={`translate(${A.x + dx * o.pos} ${A.y + dy * o.pos}) rotate(${ang})`}>
              <rect x={-o.w / 2} y={-t / 2 - 0.004} width={o.w} height={t + 0.008} fill="#faf7f1" />
              {o.kind === "window" ? (
                <>
                  <line
                    x1={-o.w / 2}
                    x2={o.w / 2}
                    y1={-t / 4}
                    y2={-t / 4}
                    stroke={on ? GOLD : INK}
                    strokeWidth={1.5 * px}
                  />
                  <line
                    x1={-o.w / 2}
                    x2={o.w / 2}
                    y1={t / 4}
                    y2={t / 4}
                    stroke={on ? GOLD : INK}
                    strokeWidth={1.5 * px}
                  />
                  <line x1={-o.w / 2} x2={o.w / 2} y1={0} y2={0} stroke="#4f9bc4" strokeWidth={2.5 * px} />
                </>
              ) : (
                <>
                  <line x1={-o.w / 2} x2={-o.w / 2} y1={0} y2={-o.w} stroke={on ? GOLD : INK} strokeWidth={2 * px} />
                  <path
                    d={`M ${-o.w / 2} ${-o.w} A ${o.w} ${o.w} 0 0 1 ${o.w / 2} 0`}
                    fill="none"
                    stroke={on ? GOLD : INK}
                    strokeWidth={1.2 * px}
                    strokeDasharray={`${4 * px} ${3 * px}`}
                  />
                </>
              )}
              {(on || del?.id === o.id) && (
                <rect
                  x={-o.w / 2}
                  y={-t / 2}
                  width={o.w}
                  height={t}
                  fill={del?.id === o.id ? "rgba(214,69,59,.35)" : "none"}
                  stroke={del?.id === o.id ? RED : GOLD}
                  strokeWidth={2.5 * px}
                />
              )}
            </g>
          );
        })}
        {showDims &&
          wallLabels.map((l) => (
            <text
              key={l.id}
              transform={`translate(${l.x} ${l.y}) rotate(${l.ang}) translate(0 ${-l.off})`}
              fontSize={fs}
              textAnchor="middle"
              fill={sel?.id === l.id ? "#8a5f12" : "#3b3731"}
              fontWeight={sel?.id === l.id ? 700 : 500}
              pointerEvents="none"
              style={{ paintOrder: "stroke", stroke: "#faf7f1", strokeWidth: 3 * px }}
            >
              {l.txt}
            </text>
          ))}
        {Object.entries(plan.nodes).map(([id, n]) => (
          <circle
            key={id}
            cx={n.x}
            cy={n.y}
            r={(sel?.id === id ? 6 : tool === "select" ? 3.5 : 2.5) * px}
            fill={sel?.id === id ? GOLD : "#faf7f1"}
            stroke={INK}
            strokeWidth={1.5 * px}
            pointerEvents="none"
          />
        ))}
        {selRoom &&
          roomPoly(plan, selRoom).map((q, i) => (
            <circle key={i} cx={q.x} cy={q.y} r={5 * px} fill={GOLD} pointerEvents="none" />
          ))}

        {tool === "wall" && hover && (
          <>
            {draw && (
              <line
                x1={draw.x}
                y1={draw.y}
                x2={hover.x}
                y2={hover.y}
                stroke={GOLD}
                strokeWidth={plan.wallT}
                strokeLinecap="square"
                opacity=".7"
              />
            )}
            <circle
              cx={hover.x}
              cy={hover.y}
              r={5 * px}
              fill={hover.node ? GOLD : "none"}
              stroke={GOLD}
              strokeWidth={2 * px}
            />
            {draw && (
              <text
                x={(draw.x + hover.x) / 2}
                y={(draw.y + hover.y) / 2 - 14 * px}
                fontSize={fs * 1.1}
                textAnchor="middle"
                fill="#8a5f12"
                fontWeight="700"
                style={{ paintOrder: "stroke", stroke: "#faf7f1", strokeWidth: 3 * px }}
              >
                {typed ? `${typed} ${unit}` : fmt(Math.hypot(hover.x - draw.x, hover.y - draw.y), unit)}
              </text>
            )}
          </>
        )}
        {rectDrag && (
          <g>
            <rect
              x={Math.min(rectDrag.a.x, rectDrag.b.x)}
              y={Math.min(rectDrag.a.y, rectDrag.b.y)}
              width={Math.abs(rectDrag.a.x - rectDrag.b.x)}
              height={Math.abs(rectDrag.a.y - rectDrag.b.y)}
              fill="rgba(200,150,62,.2)"
              stroke={GOLD}
              strokeWidth={2 * px}
            />
            <text
              x={(rectDrag.a.x + rectDrag.b.x) / 2}
              y={(rectDrag.a.y + rectDrag.b.y) / 2}
              fontSize={fs * 1.15}
              textAnchor="middle"
              fill="#8a5f12"
              fontWeight="700"
            >
              {fmt(Math.abs(rectDrag.a.x - rectDrag.b.x), unit)} × {fmt(Math.abs(rectDrag.a.y - rectDrag.b.y), unit)}
            </text>
          </g>
        )}
        {ghost && (
          <g transform={`translate(${ghost.x} ${ghost.y})`}>
            <circle r={9 * px} fill={GOLD} opacity=".55" />
            <text y={-14 * px} fontSize={fs} textAnchor="middle" fill="#8a5f12" fontWeight="700">
              {tool === "door" ? "Door" : "Window"}
            </text>
          </g>
        )}
        {calPts.map((q, i) => (
          <circle key={i} cx={q.x} cy={q.y} r={6 * px} fill="#d6453b" />
        ))}
        {calPts.length === 1 && hover && (
          <line
            x1={calPts[0].x}
            y1={calPts[0].y}
            x2={hover.x}
            y2={hover.y}
            stroke="#d6453b"
            strokeWidth={2 * px}
            strokeDasharray={`${6 * px} ${4 * px}`}
          />
        )}
        {tool === "ruler" &&
          ruler.length > 0 &&
          (() => {
            const a = ruler[0],
              b = ruler[1] || hover;
            if (!b || b.x === undefined) return null;
            const d = Math.hypot(b.x - a.x, b.y - a.y),
              ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
            return (
              <g pointerEvents="none">
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#0f6e6a" strokeWidth={2 * px} />
                <circle cx={a.x} cy={a.y} r={4 * px} fill="#0f6e6a" />
                <circle cx={b.x} cy={b.y} r={4 * px} fill="#0f6e6a" />
                <text
                  x={(a.x + b.x) / 2}
                  y={(a.y + b.y) / 2 - 10 * px}
                  fontSize={fs * 1.15}
                  textAnchor="middle"
                  fill="#0f6e6a"
                  fontWeight="700"
                  style={{ paintOrder: "stroke", stroke: "#faf7f1", strokeWidth: 3.5 * px }}
                >
                  {fmt(d, unit)} ({Math.abs(Math.round(ang))}°)
                </text>
              </g>
            );
          })()}
        {player && (
          <g transform={`translate(${player.x} ${player.y})`}>
            <path
              d={`M0 0 L ${Math.sin(player.yaw + 0.6) * -1.6} ${Math.cos(player.yaw + 0.6) * -1.6} L ${Math.sin(player.yaw - 0.6) * -1.6} ${Math.cos(player.yaw - 0.6) * -1.6} Z`}
              fill="rgba(214,69,59,.25)"
            />
            <circle r={0.16} fill="#d6453b" stroke="#fff" strokeWidth={2 * px} />
          </g>
        )}
      </svg>
      {tool === "wall" && (
        <p className="ed-hint">
          {draw
            ? "Click to place the next corner. Type a length and press Enter. Double-click or Esc to stop."
            : "Click where the wall starts."}
        </p>
      )}
      {tool === "room" && (
        <p className="ed-hint">Drag to draw a rectangular room. You can type exact sizes afterwards.</p>
      )}
      {(tool === "door" || tool === "window") && <p className="ed-hint">Click on a wall to place the {tool}.</p>}
      {tool === "erase" && (
        <p className="ed-hint">
          Click or drag over walls, doors, windows, furniture or a floor to remove them. Undo brings them back.
        </p>
      )}
      {tool === "ruler" && (
        <p className="ed-hint">Click two points to measure the distance. Click again to start a new measurement.</p>
      )}
      {tool === "calibrate" && (
        <p className="ed-hint">
          Click two points on the plan whose real distance you know, for example the two ends of a dimension line.
        </p>
      )}
      {tool === "image" && <p className="ed-hint">Drag to move the plan image into place.</p>}
      {tool === "stand" && walking && <p className="ed-hint">Click anywhere in the plan to stand there.</p>}
      <div className="ed-zoom">
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => setView((v) => ({ ...v, k: Math.min(400, v.k * 1.25) }))}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => setView((v) => ({ ...v, k: Math.max(5, v.k / 1.25) }))}
        >
          −
        </button>
        <button type="button" aria-label="Fit plan to view" onClick={fit}>
          Fit
        </button>
      </div>
    </div>
  );
});

const LABELS = {
  bed: "Bed",
  sofa: "Sofa",
  diningTable: "Dining",
  coffeeTable: "Coffee",
  tvUnit: "TV",
  wardrobe: "Wardrobe",
  kitchenCounter: "Kitchen",
  desk: "Desk",
  rug: "Rug",
};
const labelOf = (t) => LABELS[t] || CATALOG[t]?.label || t;
export default Editor2D;

// Round symbol for electrical points and notes: stays readable at any zoom.
function SmallMark({ it, px, fs, state }) {
  const r = Math.max(Math.min(Math.max(it.w, it.d) / 2, 14 * px), 9 * px),
    note = it.type === "note";
  return (
    <g transform={`translate(${it.x} ${it.y})`}>
      <circle
        cx="0"
        cy="0"
        r={r}
        fill={note ? "#d6453b" : "#fffdf8"}
        stroke={state}
        strokeWidth={(state === INK ? 1.2 : 3) * px}
      />
      <text
        y={fs * 0.3}
        fontSize={fs * (CATALOG[it.type].small.length > 1 ? 0.62 : 0.85)}
        textAnchor="middle"
        fontWeight="700"
        fill={note ? "#fff" : INK}
        pointerEvents="none"
      >
        {CATALOG[it.type].small}
      </text>
      {note && it.text && (
        <text
          x={r + 4 * px}
          y={fs * 0.3}
          fontSize={fs * 0.9}
          fill={INK}
          pointerEvents="none"
          style={{ paintOrder: "stroke", stroke: "#faf7f1", strokeWidth: 3 * px }}
        >
          {it.text.slice(0, 40)}
        </text>
      )}
    </g>
  );
}
