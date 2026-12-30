import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { floorTexture, floorRough } from "./textures.js";
import { buildItem } from "./furniture.js";
import { CATALOG } from "./catalog.js";
import { bounds, roomPoly, polyCentroid, pointInPoly, wallLen, openingsOf } from "./plan.js";

const EYE = 1.6;
const RADIUS = 0.22;

function buildWorld(plan) {
  const root = new THREE.Group();
  const ceil = new THREE.Group();
  const H = plan.wallH;
  const segs = [],
    boxes = [];
  const wallMats = new Map();
  const wallMat = (c) => {
    if (!wallMats.has(c)) wallMats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 }));
    return wallMats.get(c);
  };
  const trim = new THREE.MeshStandardMaterial({ color: "#f7f5f0", roughness: 0.6 });
  const wood = new THREE.MeshStandardMaterial({ color: "#a47a52", roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({
    color: "#9cc7de",
    roughness: 0.1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  plan.walls.forEach((w, idx) => {
    const A = plan.nodes[w.a],
      B = plan.nodes[w.b];
    if (!A || !B) return;
    const L = wallLen(plan, w);
    if (L < 0.02) return;
    const ang = Math.atan2(B.y - A.y, B.x - A.x),
      dx = (B.x - A.x) / L,
      dy = (B.y - A.y) / L;
    const t = w.t || plan.wallT,
      hh = H + idx * 0.0004;
    const place = (obj, s, y) => {
      obj.position.set(A.x + dx * s, y, A.y + dy * s);
      obj.rotation.y = -ang;
      return obj;
    };
    const solid = (s0, s1, y0, y1) => {
      const a = s0 <= 0.001 ? -t / 2 : s0,
        b = s1 >= L - 0.001 ? L + t / 2 : s1;
      if (b - a < 0.005 || y1 - y0 < 0.005) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, y1 - y0, t), wallMat(w.c || plan.wallColor));
      place(m, (a + b) / 2, (y0 + y1) / 2);
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
    };
    const ops = openingsOf(plan, w.id);
    let cur = 0;
    let colCur = 0;
    ops.forEach((o) => {
      const s0 = o.pos - o.w / 2,
        s1 = o.pos + o.w / 2;
      solid(cur, s0, 0, hh);
      if (o.sill > 0.01) solid(s0, s1, 0, o.sill);
      if (o.sill + o.h < hh - 0.01) solid(s0, s1, o.sill + o.h, hh);
      cur = s1;
      if (o.kind === "door") {
        if (s0 > colCur) segs.push([w, colCur, s0]);
        colCur = s1;
      }
      // frame + glass or door leaf
      const fr = 0.05;
      if (o.kind === "window") {
        const gl = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, 0.015), glass);
        place(gl, o.pos, o.sill + o.h / 2);
        root.add(gl);
        [
          [o.w, fr, o.sill + fr / 2],
          [o.w, fr, o.sill + o.h - fr / 2],
        ].forEach(([bw, bh, y]) =>
          root.add(place(new THREE.Mesh(new THREE.BoxGeometry(bw, bh, t + 0.02), trim), o.pos, y)),
        );
        [-1, 1].forEach((sd) =>
          root.add(
            place(
              new THREE.Mesh(new THREE.BoxGeometry(fr, o.h, t + 0.02), trim),
              o.pos + sd * (o.w / 2 - fr / 2),
              o.sill + o.h / 2,
            ),
          ),
        );
        root.add(place(new THREE.Mesh(new THREE.BoxGeometry(fr * 0.6, o.h, 0.02), trim), o.pos, o.sill + o.h / 2));
      } else {
        [-1, 1].forEach((sd) =>
          root.add(
            place(
              new THREE.Mesh(new THREE.BoxGeometry(fr, o.h, t + 0.02), trim),
              o.pos + sd * (o.w / 2 - fr / 2),
              o.h / 2,
            ),
          ),
        );
        root.add(place(new THREE.Mesh(new THREE.BoxGeometry(o.w, fr, t + 0.02), trim), o.pos, o.h - fr / 2));
        const pivot = new THREE.Group();
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(o.w - 0.06, o.h - 0.06, 0.04), wood);
        leaf.position.set((o.w - 0.06) / 2, (o.h - 0.06) / 2, 0);
        leaf.castShadow = true;
        pivot.add(leaf);
        place(pivot, o.pos - o.w / 2 + 0.03, 0.01);
        pivot.rotation.y = -ang - 1.2;
        root.add(pivot);
      }
    });
    solid(cur, L, 0, hh);
    if (colCur < L) segs.push([w, colCur, L]);
  });
  // collision segments in world coordinates
  const wallSegs = segs.map(([w, s0, s1]) => {
    const A = plan.nodes[w.a],
      B = plan.nodes[w.b],
      L = wallLen(plan, w),
      dx = (B.x - A.x) / L,
      dy = (B.y - A.y) / L;
    return { ax: A.x + dx * s0, ay: A.y + dy * s0, bx: A.x + dx * s1, by: A.y + dy * s1, r: (w.t || plan.wallT) / 2 };
  });

  const lights = [];
  const cove = new THREE.MeshStandardMaterial({ color: "#fff1d6", emissive: "#ffd9a0", emissiveIntensity: 1.6 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: "#faf8f3", roughness: 1, side: THREE.DoubleSide });
  plan.rooms.forEach((r) => {
    const pts = roomPoly(plan, r);
    if (pts.length < 3) return;
    const shape = new THREE.Shape(pts.map((q) => new THREE.Vector2(q.x, -q.y)));
    const geo = new THREE.ShapeGeometry(shape);
    const fm = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ map: floorTexture(r.floor), roughness: floorRough(r.floor) }),
    );
    fm.rotation.x = -Math.PI / 2;
    fm.position.y = 0.002;
    fm.receiveShadow = true;
    root.add(fm);
    const cm = new THREE.Mesh(geo, ceilMat);
    cm.rotation.x = -Math.PI / 2;
    cm.position.y = H;
    ceil.add(cm);
    const c = polyCentroid(pts);
    if (r.ceiling === "false" && pts.length <= 12) {
      // a lowered panel with a glowing gap around it
      const drop = 0.14,
        inset = 0.4;
      const ring = pts.map((q) => {
        const dx = q.x - c.x,
          dy = q.y - c.y,
          len = Math.hypot(dx, dy) || 1;
        return { x: q.x - (dx / len) * Math.min(inset, len * 0.4), y: q.y - (dy / len) * Math.min(inset, len * 0.4) };
      });
      const pm = new THREE.Mesh(
        new THREE.ShapeGeometry(new THREE.Shape(ring.map((q) => new THREE.Vector2(q.x, -q.y)))),
        ceilMat,
      );
      pm.rotation.x = -Math.PI / 2;
      pm.position.y = H - drop;
      ceil.add(pm);
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length],
          L = Math.hypot(b.x - a.x, b.y - a.y);
        if (L < 0.2) return;
        const ang = Math.atan2(b.y - a.y, b.x - a.x),
          mx = (a.x + b.x) / 2,
          my = (a.y + b.y) / 2;
        const out = {
          x: (pts[i].x + pts[(i + 1) % pts.length].x) / 2 - mx,
          y: (pts[i].y + pts[(i + 1) % pts.length].y) / 2 - my,
        };
        const ol = Math.hypot(out.x, out.y) || 1;
        const lip = new THREE.Mesh(new THREE.BoxGeometry(L, drop, 0.03), ceilMat);
        lip.position.set(mx, H - drop / 2, my);
        lip.rotation.y = -ang;
        ceil.add(lip);
        const glow = new THREE.Mesh(new THREE.BoxGeometry(L, 0.02, 0.1), cove);
        glow.position.set(mx + (out.x / ol) * 0.1, H - 0.012, my + (out.y / ol) * 0.1);
        glow.rotation.y = -ang;
        ceil.add(glow);
      });
    }
    if (lights.length < 10 && pointInPoly(c, pts)) {
      const light = new THREE.PointLight("#ffe2b8", 0, 9, 1.4);
      light.position.set(c.x, H - (r.ceiling === "false" ? 0.5 : 0.4), c.y);
      root.add(light);
      lights.push(light);
    }
  });
  plan.items.forEach((it) => {
    root.add(buildItem(it, H));
    if (!CATALOG[it.type]?.free && it.type !== "plant")
      boxes.push({ cx: it.x, cy: it.y, hw: it.w / 2, hd: it.d / 2, rot: (it.rot * Math.PI) / 180 });
  });
  return { root, ceil, segs: wallSegs, boxes, lights };
}

function dispose(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material)
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
        if (m.map && !m.map.__cached) {
          /* textures are shared */
        }
        m.dispose();
      });
  });
}

function collide(world, p) {
  for (let pass = 0; pass < 3; pass++) {
    for (const s of world.segs) {
      const vx = s.bx - s.ax,
        vy = s.by - s.ay,
        l2 = vx * vx + vy * vy || 1e-9;
      let t = ((p.x - s.ax) * vx + (p.y - s.ay) * vy) / l2;
      t = Math.max(0, Math.min(1, t));
      const cx = s.ax + vx * t,
        cy = s.ay + vy * t;
      const dx = p.x - cx,
        dy = p.y - cy,
        d = Math.hypot(dx, dy),
        min = RADIUS + s.r;
      if (d < min) {
        if (d > 1e-6) {
          p.x = cx + (dx / d) * min;
          p.y = cy + (dy / d) * min;
        } else {
          const L = Math.sqrt(l2);
          p.x += (-vy / L) * min;
          p.y += (vx / L) * min;
        }
      }
    }
    for (const b of world.boxes) {
      const c = Math.cos(b.rot),
        s = Math.sin(b.rot);
      // world -> local (rotation in plan: local +z maps to (-sin, cos))
      const rx = p.x - b.cx,
        ry = p.y - b.cy;
      const lx = rx * c + ry * s,
        lz = -rx * s + ry * c;
      const qx = Math.max(-b.hw, Math.min(b.hw, lx)),
        qz = Math.max(-b.hd, Math.min(b.hd, lz));
      let dx = lx - qx,
        dz = lz - qz,
        d = Math.hypot(dx, dz);
      if (d < RADIUS) {
        if (d < 1e-6) {
          // inside the box: push out along the shortest axis
          const px = b.hw - Math.abs(lx),
            pz = b.hd - Math.abs(lz);
          if (px < pz) {
            dx = Math.sign(lx || 1);
            dz = 0;
            d = 1;
            const nx = Math.sign(lx || 1) * (b.hw + RADIUS);
            setLocal(p, b, nx, lz, c, s);
          } else {
            const nz = Math.sign(lz || 1) * (b.hd + RADIUS);
            setLocal(p, b, lx, nz, c, s);
          }
        } else setLocal(p, b, qx + (dx / d) * RADIUS, qz + (dz / d) * RADIUS, c, s);
      }
    }
  }
}
function setLocal(p, b, lx, lz, c, s) {
  p.x = b.cx + lx * c - lz * s;
  p.y = b.cy + lx * s + lz * c;
}

const LOOKS = {
  day: { hemi: [1.7, "#ffffff", "#cfc8ba"], sun: [2.3, "#fff6e8"], bg: "#efebe3", ground: "#dad4c7", lamps: 0 },
  evening: { hemi: [0.75, "#ffcf9e", "#6d5444"], sun: [1.0, "#ff9d5c"], bg: "#e9b88f", ground: "#a89684", lamps: 3 },
  night: { hemi: [0.2, "#7c92c4", "#1f2430"], sun: [0.1, "#8ea3d6"], bg: "#141a2b", ground: "#1c2132", lamps: 4 },
};

const Viewer3D = forwardRef(function Viewer3D({ plan, mode, lighting = "day", onPlayer, onFail }, ref) {
  const host = useRef(null);
  const S = useRef({}); // three objects and live state
  const planRef = useRef(plan);
  planRef.current = plan;

  useImperativeHandle(ref, () => ({
    capture() {
      const s = S.current;
      if (!s.renderer) return null;
      s.renderer.render(s.scene, s.camera);
      return s.renderer.domElement.toDataURL("image/png");
    },
    resetView() {
      fitCamera(true);
    },
    teleport(x, y, yaw) {
      const s = S.current;
      if (!s.player) return;
      s.player.x = x;
      s.player.y = y;
      if (typeof yaw === "number") s.player.yaw = yaw;
      collide(s.world, s.player);
    },
    spawn() {
      return spawnPoint();
    },
  }));

  function spawnPoint() {
    const p = planRef.current;
    const r = p.rooms[0];
    if (r) {
      const c = polyCentroid(roomPoly(p, r));
      return { x: c.x, y: c.y };
    }
    const b = bounds(p);
    return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
  }
  function fitCamera(top) {
    const s = S.current;
    const b = bounds(planRef.current);
    const cx = (b.minX + b.maxX) / 2,
      cz = (b.minY + b.maxY) / 2;
    const sx = Math.max(b.maxX - b.minX, 3),
      sz = Math.max(b.maxY - b.minY, 3),
      span = Math.max(sx, sz);
    const aspect = s.camera.aspect || 1,
      th = Math.tan((s.camera.fov * Math.PI) / 360);
    s.controls.target.set(cx, 0, cz);
    if (top) {
      const d = Math.max(sz / (2 * th), sx / (2 * th * aspect)) * 1.12 + 1;
      s.camera.position.set(cx, d, cz + 0.001);
    } else {
      // fit the plan's footprint (as seen from a 3/4 angle) in the frame
      const fitW = Math.max(sx, sz) * 1.15,
        d = Math.max(fitW / (2 * th * Math.min(aspect, 1.6)), Math.hypot(sx, sz) / 2 / th) * 1.1 + 2;
      const dir = new THREE.Vector3(0.62, 0.78, 0.8).normalize();
      s.camera.position.set(cx + dir.x * d, dir.y * d, cz + dir.z * d);
    }
    s.camera.near = 0.05;
    s.camera.far = 400;
    s.camera.updateProjectionMatrix();
    s.controls.update();
    s.sun.position.set(cx + span * 0.6, span * 1.2, cz + span * 0.4);
    s.sun.target.position.set(cx, 0, cz);
    s.sun.target.updateMatrixWorld();
    const sc = s.sun.shadow.camera;
    const e = span * 0.85;
    sc.left = -e;
    sc.right = e;
    sc.top = e;
    sc.bottom = -e;
    sc.updateProjectionMatrix();
  }

  // one-time setup
  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
    } catch {
      onFail && onFail();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "none";
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#efebe3");
    const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 300);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minDistance = 1.5;
    controls.maxDistance = 120;
    scene.add(new THREE.HemisphereLight("#ffffff", "#cfc8ba", 1.7));
    const sun = new THREE.DirectionalLight("#fff6e8", 2.3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshStandardMaterial({ color: "#dad4c7", roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    ground.receiveShadow = true;
    scene.add(ground);
    const s = S.current;
    s.hemi = scene.children.find((o) => o.isHemisphereLight);
    Object.assign(s, {
      renderer,
      scene,
      camera,
      controls,
      sun,
      ground,
      keys: new Set(),
      pad: new Set(),
      player: { x: 0, y: 0, yaw: 0, pitch: 0 },
      mode: "orbit",
      lastReport: 0,
    });

    const resize = () => {
      const w = el.clientWidth || 300,
        h = el.clientHeight || 300;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // look around by dragging (walk mode)
    let drag = null;
    const down = (e) => {
      if (s.mode === "walk") {
        drag = { x: e.clientX, y: e.clientY };
        renderer.domElement.setPointerCapture(e.pointerId);
      }
    };
    const move = (e) => {
      if (!drag || s.mode !== "walk") return;
      s.player.yaw -= (e.clientX - drag.x) * 0.005;
      s.player.pitch = Math.max(-1.1, Math.min(1.1, s.player.pitch - (e.clientY - drag.y) * 0.004));
      drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => {
      drag = null;
    };
    renderer.domElement.addEventListener("pointerdown", down);
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerup", up);
    renderer.domElement.addEventListener("pointercancel", up);
    const KEYS = {
      KeyW: "f",
      ArrowUp: "f",
      KeyS: "b",
      ArrowDown: "b",
      KeyA: "l",
      KeyD: "r",
      ArrowLeft: "tl",
      ArrowRight: "tr",
      ShiftLeft: "run",
      ShiftRight: "run",
    };
    const kd = (e) => {
      if (s.mode !== "walk") return;
      const t = e.target.tagName;
      if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA") return;
      if (KEYS[e.code]) {
        s.keys.add(KEYS[e.code]);
        e.preventDefault();
      }
    };
    const ku = (e) => {
      if (KEYS[e.code]) s.keys.delete(KEYS[e.code]);
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", () => s.keys.clear());

    let last = performance.now();
    renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (s.mode === "walk") {
        const k = new Set([...s.keys, ...s.pad]),
          p = s.player;
        if (k.has("tl")) p.yaw += 1.8 * dt;
        if (k.has("tr")) p.yaw -= 1.8 * dt;
        const sp = (k.has("run") ? 3.4 : 1.7) * dt;
        let fx = 0,
          fz = 0;
        if (k.has("f")) fz -= 1;
        if (k.has("b")) fz += 1;
        if (k.has("l")) fx -= 1;
        if (k.has("r")) fx += 1;
        if (fx || fz) {
          const n = Math.hypot(fx, fz),
            c = Math.cos(p.yaw),
            sn = Math.sin(p.yaw);
          p.x += ((fx / n) * c + (fz / n) * sn) * sp;
          p.y += ((-fx / n) * sn + (fz / n) * c) * sp;
          collide(s.world, p);
        }
        camera.position.set(p.x, EYE, p.y);
        camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
        if (now - s.lastReport > 120) {
          s.lastReport = now;
          s.onPlayer && s.onPlayer({ x: p.x, y: p.y, yaw: p.yaw });
        }
      } else controls.update();
      renderer.render(scene, camera);
    });
    s.fit = fitCamera;
    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      if (s.world) {
        scene.remove(s.world.root, s.world.ceil);
        dispose(s.world.root);
        dispose(s.world.ceil);
      }
      controls.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      S.current = {};
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  S.current.onPlayer = onPlayer;

  function applyLighting() {
    const s = S.current,
      look = LOOKS[lighting] || LOOKS.day;
    if (!s.scene) return;
    s.hemi.intensity = look.hemi[0];
    s.hemi.color.set(look.hemi[1]);
    s.hemi.groundColor.set(look.hemi[2]);
    s.sun.intensity = look.sun[0];
    s.sun.color.set(look.sun[1]);
    s.scene.background.set(look.bg);
    s.ground.material.color.set(look.ground);
    s.world?.lights.forEach((l) => {
      l.intensity = look.lamps;
    });
  }

  // rebuild the world when the plan changes
  useEffect(() => {
    const s = S.current;
    if (!s.scene) return;
    const first = !s.world;
    if (s.world) {
      s.scene.remove(s.world.root, s.world.ceil);
      dispose(s.world.root);
      dispose(s.world.ceil);
    }
    s.world = buildWorld(plan);
    s.world.ceil.visible = s.mode === "walk";
    s.scene.add(s.world.root, s.world.ceil);
    applyLighting();
    const b = bounds(plan),
      has = Object.keys(plan.nodes).length > 0;
    const span = Math.max(b.maxX - b.minX, b.maxY - b.minY),
      cx = (b.minX + b.maxX) / 2,
      cy = (b.minY + b.maxY) / 2,
      f = s.fitted;
    // re-frame the camera when the plan first appears or changes size a lot (not while walking)
    if (
      first ||
      (has &&
        (!f || !f.has || span > f.span * 1.5 || span < f.span * 0.6 || Math.hypot(cx - f.cx, cy - f.cy) > f.span * 0.6))
    ) {
      if (s.mode !== "walk") fitCamera(s.mode === "top");
      s.fitted = { has, span, cx, cy };
    }
    if (first) {
      const sp = spawnPoint();
      s.player.x = sp.x;
      s.player.y = sp.y;
    } else collide(s.world, s.player);
    // eslint-disable-next-line
  }, [plan]);

  useEffect(applyLighting, [lighting]);

  // switch camera mode
  useEffect(() => {
    const s = S.current;
    if (!s.scene) return;
    s.mode = mode;
    s.keys.clear();
    s.pad.clear();
    if (s.world) s.world.ceil.visible = mode === "walk";
    s.controls.enabled = mode !== "walk";
    if (mode === "walk") {
      s.camera.fov = 72;
      s.camera.near = 0.05;
      s.camera.updateProjectionMatrix();
    } else {
      s.camera.fov = 55;
      s.camera.updateProjectionMatrix();
      s.camera.rotation.set(0, 0, 0);
      fitCamera(mode === "top");
    }
  }, [mode]);

  const hold = (code) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      S.current.pad?.add(code);
    },
    onPointerUp: () => S.current.pad?.delete(code),
    onPointerLeave: () => S.current.pad?.delete(code),
    onPointerCancel: () => S.current.pad?.delete(code),
  });
  return (
    <div className="v3d">
      <div ref={host} className="v3d-canvas" />
      {mode === "walk" && (
        <>
          <p className="v3d-hint">Drag to look. W A S D or the arrow keys to move, Shift to run.</p>
          <div className="v3d-pad" aria-label="Walk controls">
            <button type="button" aria-label="Turn left" {...hold("tl")}>
              ↶
            </button>
            <button type="button" aria-label="Walk forward" {...hold("f")}>
              ▲
            </button>
            <button type="button" aria-label="Turn right" {...hold("tr")}>
              ↷
            </button>
            <button type="button" aria-label="Step left" {...hold("l")}>
              ◀
            </button>
            <button type="button" aria-label="Walk back" {...hold("b")}>
              ▼
            </button>
            <button type="button" aria-label="Step right" {...hold("r")}>
              ▶
            </button>
          </div>
        </>
      )}
    </div>
  );
});
export default Viewer3D;
