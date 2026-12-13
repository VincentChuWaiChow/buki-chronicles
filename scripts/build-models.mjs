// Generates every exhibit's schematic GLB (public/models/*.glb) from the parameters in
// src/data/artifacts.json, the single source of truth for measured vs. assumed values.
//
// These are SCHEMATIC reconstructions: parametric approximations of a form, not scans of any
// artifact. Each artifact's model.form picks a builder below.
// Run: npm run build:models            (all)
//      npm run build:models -- yari-edo (one or more ids)
import { readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// GLTFExporter's binary path uses the browser FileReader API; Node has Blob but not FileReader.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => { this.result = buf; this.onloadend?.(); });
  }
};

const root = new URL('../', import.meta.url);
const artifacts = JSON.parse(await readFile(new URL('src/data/artifacts.json', root), 'utf8'));
const sources = JSON.parse(await readFile(new URL('src/data/sources.json', root), 'utf8'));

/** Flattens measured and assumed parameters into one record, in glTF units (metres). */
function paramsOf(a) {
  const { measured, assumed } = a.model.parameters;
  const out = {};
  for (const [k, p] of Object.entries({ ...assumed, ...measured })) {
    out[k] = k.endsWith('Cm') ? p.value / 100 : k.endsWith('Mm') ? p.value / 1000 : p.value;
  }
  return out;
}

// ---------- shared geometry helpers ----------
const toVec3 = ({ o, n }, u, z) => new THREE.Vector3(o.x + n.x * u, o.y + n.y * u, z);

/** Lofts one polyline strip ([u, z] pairs in a station's frame) along stations; side = +1 or -1 mirrors z. */
function strip(stations, frameAt, polyAt, side) {
  const rows = stations.map((x) => polyAt(x).map(([u, z]) => toVec3(frameAt(x), u, side * z)));
  const cols = rows[0].length;
  const pos = rows.flat().flatMap((p) => [p.x, p.y, p.z]);
  const idx = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const A = i * cols + j, B = (i + 1) * cols + j, C = A + 1, D = B + 1;
      if (side > 0) idx.push(A, C, B, B, C, D); else idx.push(A, B, C, B, D, C);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals(); // smooth along the length, crisp between strips (ridges)
  return g;
}

/** Closes a planar ring with a triangle fan whose faces point along `outward`. */
function fanCap(ring, outward) {
  const c = ring.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / ring.length);
  const pos = [c, ...ring].flatMap((p) => [p.x, p.y, p.z]);
  const idx = [];
  for (let i = 1; i <= ring.length; i++) {
    const j = i === ring.length ? 1 : i + 1;
    const e1 = ring[i - 1].clone().sub(c), e2 = ring[j - 1].clone().sub(c);
    idx.push(...(e1.clone().cross(e2).dot(outward) > 0 ? [0, i, j] : [0, j, i]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Lofts closed rings (arrays of Vector3, one per x station, all with the same count) into a solid along +x,
 * capped at both ends. Winding is chosen so normals point away from each ring's centre.
 */
function loft(stations, ringAt, { caps = true } = {}) {
  const rings = stations.map(ringAt);
  const n = rings[0].length;
  const pos = [], idx = [];
  // Duplicate the seam column so normals stay smooth around the ring but not across the caps.
  for (const r of rings) for (let j = 0; j <= n; j++) { const p = r[j % n]; pos.push(p.x, p.y, p.z); }
  const c0 = rings[0].reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / n);
  const d = rings[1][0].clone().sub(rings[0][0]), e = rings[0][1].clone().sub(rings[0][0]);
  const outwardOk = e.clone().cross(d).dot(rings[0][0].clone().sub(c0)) > 0;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const A = i * (n + 1) + j, B = A + n + 1, C = A + 1, D = B + 1;
      if (outwardOk) idx.push(A, C, B, B, C, D); else idx.push(A, B, C, B, D, C);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (!caps) return [g];
  const ax = new THREE.Vector3(1, 0, 0);
  return [g, fanCap(rings[0], ax.clone().negate()), fanCap(rings.at(-1), ax)];
}

/** Library primitives carry uv; the merged meshes use position and normal only. */
const plain = (g) => { g.deleteAttribute('uv'); return g.index ? g : g; };
const box = (sx, sy, sz, x, y, z) => plain(new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z));
const tube = (pts, r) => plain(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 8, false));

const MAT = {
  steel: () => new THREE.MeshStandardMaterial({ name: 'polished-steel', color: 0x9aa1a8, metalness: 1, roughness: 0.2 }),
  hardened: () => new THREE.MeshStandardMaterial({ name: 'hamon-hardened-steel', color: 0xe6e9ec, metalness: 0.9, roughness: 0.34 }),
  patina: () => new THREE.MeshStandardMaterial({ name: 'nakago-patina', color: 0x3b2a20, metalness: 0.55, roughness: 0.85 }),
  iron: () => new THREE.MeshStandardMaterial({ name: 'barrel-iron', color: 0x3c3f43, metalness: 0.85, roughness: 0.42 }),
  wood: () => new THREE.MeshStandardMaterial({ name: 'oak-stock', color: 0x6a3d22, metalness: 0, roughness: 0.62 }),
  brass: () => new THREE.MeshStandardMaterial({ name: 'brass-fittings', color: 0x9c7b3c, metalness: 1, roughness: 0.4 }),
  bore: () => new THREE.MeshStandardMaterial({ name: 'bore', color: 0x050505, metalness: 0, roughness: 1 }),
};

// ---------- curved blade: tachi, katana, naginata ----------
function curvedBlade(P) {
  const L = P.nagasaCm;
  const nakagoLen = P.totalLengthCm - L;
  const sori = P.soriCm, moto = P.motohabaCm, saki = P.sakihabaCm;
  const motoK = P.motoKasaneCm, sakiK = P.sakiKasaneCm, kLen = P.kissakiCm;
  const peak = P.soriPeak, sf = P.shinogiFraction, hf = P.hamonFraction;
  const xy = L - kLen; // yokote position along the chord

  // Mune (back) line: y = -sori * g(x/L), with g peaking (=1) at `peak`. g(t) = t(1-t)^a / norm.
  const a = 1 / peak - 1;
  const norm = peak * Math.pow(1 - peak, a);
  const muneY = (x) => { const t = x / L; return -sori * (t * Math.pow(1 - t, a)) / norm; };
  const muneSlope = (x) => {
    const h = 1e-5, c = Math.min(Math.max(x, h), L - h); // stay inside [0, L]: (1-t)^a is NaN for t > 1
    return (muneY(c + h) - muneY(c - h)) / (2 * h);
  };
  const width = (x) => {
    if (x <= xy) return moto + (saki - moto) * (x / xy);
    const d = (x - xy) / kLen;
    return Math.max(saki * Math.sqrt(Math.max(0, 1 - d * d)), 1e-4); // elliptical fukura
  };
  const thickness = (x) => {
    if (x <= xy) return motoK + (sakiK - motoK) * (x / xy);
    return Math.max(sakiK * Math.pow(width(x) / saki, 0.7), 3e-4);
  };
  // Schematic, gently undulating hardened-zone boundary (no reference blade documents its hamon).
  const hamonWidth = (x, w) => hf * w * (1 + 0.1 * Math.sin((x / 0.045) * 2 * Math.PI) + 0.05 * Math.sin((x / 0.017) * 2 * Math.PI));

  // Frame at station x: origin on the mune line, n points from back to edge (downwards).
  const frame = (x) => {
    const t = new THREE.Vector2(1, muneSlope(x)).normalize();
    return { o: new THREE.Vector2(x, muneY(x)), n: new THREE.Vector2(t.y, -t.x) };
  };
  // Cross-section (u from back to edge, v = half-thickness offset), shinogi-zukuri with niku.
  const section = (x) => {
    const w = width(x), t = thickness(x);
    const us = sf * w;
    const hira = (u) => 0.5 * t * Math.pow(Math.max(0, (w - u) / (w - us)), 0.85);
    const hb = w - hamonWidth(x, w);
    const mid1 = us + 0.5 * (hb - us), mid2 = hb + 0.5 * (w - hb);
    const shoulder = Math.min(0.25 * t, 0.1 * w);
    return {
      mune: [[0, 0], [shoulder, 0.36 * t]],
      shinogiJi: [[shoulder, 0.36 * t], [us, 0.5 * t]],
      ji: [[us, 0.5 * t], [mid1, hira(mid1)], [hb, hira(hb)]],
      hamon: [[hb, hira(hb)], [mid2, hira(mid2)], [w, 0]],
    };
  };

  // Stations along the blade, denser near the tip. 300 renders the same as 600 in a side-view still
  // (0.4% of pixels differ by more than 2%) at half the file size.
  const N = 300;
  const stations = Array.from({ length: N + 1 }, (_, i) => L * (1 - Math.pow(1 - i / N, 1.15))); // denser near tip
  const jigane = [], hamon = [];
  for (const side of [1, -1]) {
    for (const key of ['mune', 'shinogiJi', 'ji']) jigane.push(strip(stations, frame, (x) => section(x)[key], side));
    hamon.push(strip(stations, frame, (x) => section(x).hamon, side));
  }
  const s0 = section(0);
  const baseRing = [...['mune', 'shinogiJi', 'ji', 'hamon'].flatMap((k) => s0[k].slice(0, -1)), [moto, 0]];
  const fullRing = [...baseRing, ...baseRing.slice(1, -1).reverse().map(([u, z]) => [u, -z])];
  jigane.push(fanCap(fullRing.map(([u, z]) => toVec3(frame(0), u, z)), new THREE.Vector3(-1, 0, 0)));

  // Tang (nakago): straight continuation along the base tangent, kurijiri (rounded) end.
  const tw0 = P.nakagoBaseWidthCm, tw1 = P.nakagoEndWidthCm;
  const mo = 0.0015; // munemachi step
  const base = frame(0);
  const tangDir = new THREE.Vector2(1, muneSlope(0)).normalize();
  const tangFrame = (s) => ({ o: base.o.clone().addScaledVector(tangDir, s), n: base.n });
  const tangStations = Array.from({ length: 41 }, (_, i) => -nakagoLen * (i / 40));
  const tangSection = (s) => {
    const d = -s / nakagoLen;
    let w = tw0 + (tw1 - tw0) * d;
    const tt = motoK * (0.9 - 0.35 * d);
    const r = 0.012, fromEnd = nakagoLen + s;
    if (fromEnd < r) w *= Math.sqrt(Math.max(1 - Math.pow(1 - fromEnd / r, 2), 0.02));
    const c = mo + tw0 / 2, h = w / 2;
    return [[c - h, 0.45 * tt], [c - h + 0.35 * w, 0.5 * tt], [c + h, 0.22 * tt]];
  };
  const tang = [];
  for (const side of [1, -1]) {
    tang.push(strip(tangStations, tangFrame, (s) => tangSection(s).slice(0, 2), side));
    tang.push(strip(tangStations, tangFrame, (s) => tangSection(s).slice(1), side));
  }
  // Back face (ordered -z -> +z, faces up) and edge-side face (ordered +z -> -z, faces down).
  tang.push(strip(tangStations, tangFrame, (s) => { const [u, z] = tangSection(s)[0]; return [[u, -z], [u, z]]; }, 1));
  tang.push(strip(tangStations, tangFrame, (s) => { const [u, z] = tangSection(s)[2]; return [[u, z], [u, -z]]; }, 1));
  const endSec = tangSection(-nakagoLen);
  const endRing = [...endSec, ...endSec.slice().reverse().map(([u, z]) => [u, -z])];
  tang.push(fanCap(endRing.map(([u, z]) => toVec3(tangFrame(-nakagoLen), u, z)), new THREE.Vector3(-1, -muneSlope(0), 0).normalize()));

  const surf = (x, u) => {
    const w = width(x), t = thickness(x), us = sf * w;
    const hira = 0.5 * t * Math.pow(Math.max(0, (w - u) / (w - us)), 0.85);
    return toVec3(frame(x), u, u <= us ? 0.5 * t : hira);
  };
  return {
    meshes: [['blade-jigane', jigane, MAT.steel()], ['blade-hamon', hamon, MAT.hardened()], ['nakago', tang, MAT.patina()]],
    anchors: {
      anchor_kissaki: surf(L - 0.35 * kLen, 0.4 * width(L - 0.35 * kLen)),
      anchor_yokote: surf(xy, 0.5 * width(xy)),
      anchor_shinogi: surf(0.62 * L, sf * width(0.62 * L)),
      anchor_hamon: surf(0.48 * L, width(0.48 * L) * (1 - 0.5 * hf)),
      anchor_mune: toVec3(frame(0.78 * L), 0, 0),
      anchor_sori: toVec3(frame(peak * L), 0, 0),
      anchor_machi: surf(0.004, 0.5 * moto),
      anchor_nakago: toVec3(tangFrame(-0.5 * nakagoLen), mo + tw0 / 2, 0.45 * motoK),
    },
  };
}

// ---------- spear head: straight, double-edged blade with a three-edged (sankaku) section ----------
function spearHead(P) {
  const L = P.bladeLengthCm, T = P.tangLengthCm;
  const W = P.maxWidthCm, W0 = P.baseWidthCm, xw = P.widestAt * L, H = P.thicknessCm;
  // Half-width: rises from the base to the widest point, then tapers with a slightly convex line to the tip.
  const half = (x) => x <= xw
    ? 0.5 * (W0 + (W - W0) * Math.sin((x / xw) * Math.PI / 2))
    : Math.max(0.5 * W * Math.pow(1 - (x - xw) / (L - xw), 0.85), 1e-4);
  const ridge = (x) => H * (half(x) / (0.5 * W)) ** 0.9;
  const frame = (x) => ({ o: new THREE.Vector2(x, 0), n: new THREE.Vector2(0, -1) }); // u runs downwards
  const stations = Array.from({ length: 121 }, (_, i) => L * (i / 120));
  // Omote: two flat faces rising from the edges to the central ridge, built as separate strips so the
  // ridge stays a crisp edge instead of being smoothed over; ura: one flat face.
  const blade = [
    strip(stations, frame, (x) => [[-half(x), 0], [0, ridge(x)]], 1),
    strip(stations, frame, (x) => [[0, ridge(x)], [half(x), 0]], 1),
    strip(stations, frame, (x) => [[-half(x), 0], [half(x), 0]], -1),
    fanCap([[-half(0), 0], [0, ridge(0)], [half(0), 0]].map(([u, z]) => toVec3(frame(0), u, z)), new THREE.Vector3(-1, 0, 0)),
  ];
  // Tang: a tapering rectangular bar centred on the ridge line, ending in a blunt point.
  const tw0 = P.tangBaseWidthCm, tw1 = P.tangEndWidthCm, tk = P.tangThicknessCm;
  const tangRing = (s) => {
    const d = -s / T, w = 0.5 * (tw0 + (tw1 - tw0) * d), h = 0.5 * tk * (1 - 0.45 * d);
    return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([y, z]) => new THREE.Vector3(s, y, z + 0.3 * H));
  };
  const tangStations = Array.from({ length: 21 }, (_, i) => -T * (i / 20));
  const tang = loft(tangStations, tangRing);
  return {
    meshes: [['spear-blade', blade, MAT.steel()], ['nakago', tang, MAT.patina()]],
    anchors: {
      anchor_ridge: new THREE.Vector3(0.45 * L, 0, ridge(0.45 * L)),
      anchor_edge: new THREE.Vector3(0.35 * L, -half(0.35 * L), 0.02 * H),
      anchor_nakago: new THREE.Vector3(-0.5 * T, 0, 0.3 * H + 0.5 * tk * 0.8),
    },
  };
}

// ---------- matchlock gun: barrel, stock, lock and sights (schematic) ----------
function matchlock(P) {
  const total = P.totalLengthCm, BL = P.barrelLengthCm;
  const xb = total - BL; // breech position; the butt end is x = 0, the muzzle x = total
  const cm = 0.01;
  // Octagonal barrel: flats at top, bottom and sides; a swell over the last 4 cm (Kunitomo museum).
  const swell = 4 * cm;
  const flats = (x) => {
    const t = (x - xb) / (BL - swell);
    if (t <= 1) return P.breechFlatsCm + (P.muzzleFlatsCm - P.breechFlatsCm) * Math.pow(t, 0.8);
    const s = (x - (total - swell)) / swell;
    return P.muzzleFlatsCm + (P.muzzleSwellCm - P.muzzleFlatsCm) * Math.sin(s * Math.PI / 2);
  };
  const octagon = (x) => {
    const R = flats(x) / 2 / Math.cos(Math.PI / 8);
    return Array.from({ length: 8 }, (_, k) => {
      const ang = Math.PI / 8 + (k * Math.PI) / 4;
      return new THREE.Vector3(x, R * Math.cos(ang), R * Math.sin(ang));
    });
  };
  const barrelStations = Array.from({ length: 61 }, (_, i) => xb + (BL - swell) * (i / 60))
    .concat(Array.from({ length: 8 }, (_, i) => total - swell + swell * ((i + 1) / 8)));
  const barrel = loft(barrelStations, octagon);
  const bore = [plain(new THREE.CircleGeometry(P.calibreMm / 2, 24).rotateY(Math.PI / 2).translate(total + 0.0005, 0, 0))];

  // Stock: rounded section lofted from the butt to just short of the muzzle. The barrel sits in a channel with
  // about three quarters of its height showing; the top line stays straight to the butt (held to the cheek).
  const end = total - P.stockGapCm;
  const lockFrom = xb - 8 * cm, lockTo = xb + 14 * cm;
  const ramp = (e0, e1, x) => Math.min(Math.max((x - e0) / (e1 - e0), 0), 1);
  const smooth = (e0, e1, x) => { const t = ramp(e0, e1, x); return t * t * (3 - 2 * t); };
  const depth = (x) => P.foreEndDepthCm
    + (1.8 * cm) * smooth(lockTo + 12 * cm, lockTo, x) // deeper around the lock
    + (P.buttDepthCm - P.foreEndDepthCm - 1.8 * cm) * ramp(xb - 4 * cm, 0, x) ** 1.15; // the butt deepens almost linearly
  const top = (x) => -0.25 * flats(Math.max(x, xb));
  const halfW = (x) => 0.5 * P.stockWidthCm * (1 + 0.12 * smooth(lockTo + 20 * cm, lockTo, x) + 0.08 * smooth(xb - 10 * cm, 0, x))
    * (1 - 0.35 * smooth(end - 30 * cm, end, x));
  const SUPER = 4; // superellipse exponent: a rounded rectangle
  const stockRing = (x) => {
    const yc = (top(x) - depth(x)) / 2, hy = (top(x) + depth(x)) / 2, hz = halfW(x);
    return Array.from({ length: 20 }, (_, k) => {
      const t = (k / 20) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
      return new THREE.Vector3(x, yc + hy * Math.sign(c) * Math.abs(c) ** (2 / SUPER), hz * Math.sign(s) * Math.abs(s) ** (2 / SUPER));
    });
  };
  const stockStations = Array.from({ length: 121 }, (_, i) => end * (i / 120));
  const stock = loft(stockStations, stockRing);
  // Ramrod (karuka): stored in a hole in the fore-end; only its tip shows ahead of the stock.
  const ramrod = [plain(new THREE.CylinderGeometry(0.45 * cm, 0.45 * cm, 30 * cm, 12).rotateZ(Math.PI / 2).translate(end - 13 * cm, -0.6 * P.foreEndDepthCm, 0))];

  // Lock (karakuri) on the right-hand side (+z): plate, pan, cover, match holder, trigger.
  const side = (x) => halfW(x) + 0.08 * cm;
  const plateX = (lockFrom + lockTo) / 2;
  const plate = box(13 * cm, 2.2 * cm, 0.18 * cm, plateX, -2.1 * cm, side(plateX));
  const panX = xb + 2.5 * cm;
  const pan = box(1.6 * cm, 0.5 * cm, 1.4 * cm, panX, 0.25 * cm, flats(panX) / 2 + 0.6 * cm);
  const cover = box(1.9 * cm, 0.12 * cm, 1.6 * cm, panX, 0.56 * cm, flats(panX) / 2 + 0.6 * cm);
  const pivot = new THREE.Vector3(panX + 6.5 * cm, -1.4 * cm, side(plateX) + 0.35 * cm);
  const holderPts = [pivot, pivot.clone().add(new THREE.Vector3(0.8 * cm, 1.8 * cm, 0)), pivot.clone().add(new THREE.Vector3(0.2 * cm, 3.8 * cm, 0)), pivot.clone().add(new THREE.Vector3(-1.6 * cm, 4.6 * cm, 0))];
  const holder = tube(holderPts, 0.28 * cm);
  const jaws = box(1.1 * cm, 0.7 * cm, 0.7 * cm, holderPts[3].x - 0.4 * cm, holderPts[3].y, holderPts[3].z);
  const trigX = xb - 3 * cm;
  const trigTop = new THREE.Vector3(trigX, -depth(trigX) + 0.3 * cm, 0);
  const trigger = tube([trigTop, trigTop.clone().add(new THREE.Vector3(-0.3 * cm, -1.2 * cm, 0)), trigTop.clone().add(new THREE.Vector3(-1.1 * cm, -2.2 * cm, 0))], 0.22 * cm);

  // Sights (meate): a rear block near the breech and a small blade near the muzzle.
  const rearX = xb + 9 * cm, frontX = total - 3 * cm;
  const rear = box(2 * cm, 0.6 * cm, 0.7 * cm, rearX, flats(rearX) / 2 + 0.28 * cm, 0);
  const front = box(0.9 * cm, 0.55 * cm, 0.25 * cm, frontX, flats(frontX) / 2 + 0.26 * cm, 0);

  return {
    meshes: [
      ['barrel', [...barrel, rear, front, pan], MAT.iron()],
      ['bore', bore, MAT.bore()],
      ['stock', [...stock, ...ramrod], MAT.wood()],
      ['lock-fittings', [plate, cover, holder, jaws, trigger], MAT.brass()],
    ],
    anchors: {
      anchor_jushin: new THREE.Vector3(xb + 0.62 * BL, flats(xb + 0.62 * BL) / 2, 0),
      anchor_hizara: new THREE.Vector3(panX, 0.6 * cm, flats(panX) / 2 + 0.6 * cm),
      anchor_hinawabasami: holderPts[3].clone(),
      anchor_karakuri: new THREE.Vector3(plateX - 2 * cm, -2.4 * cm, side(plateX) + 0.1 * cm),
      anchor_hikigane: trigTop.clone().add(new THREE.Vector3(-1.1 * cm, -2.2 * cm, 0)),
      anchor_meate: new THREE.Vector3(rearX, flats(rearX) / 2 + 0.58 * cm, 0),
      anchor_jusho: new THREE.Vector3(0.12 * total, (top(0.12 * total) - depth(0.12 * total)) / 2, halfW(0.12 * total)),
    },
  };
}

const BUILDERS = { 'curved-blade': curvedBlade, 'spear-head': spearHead, matchlock };

// ---------- build and export ----------
const only = process.argv.slice(2);
for (const a of artifacts) {
  if (only.length && !only.includes(a.id)) continue;
  const build = BUILDERS[a.model.form];
  if (!build) throw new Error(`${a.id}: unknown model.form ${a.model.form}`);
  const { meshes, anchors } = build(paramsOf(a));

  const scene = new THREE.Scene();
  scene.name = `${a.id}-schematic`;
  for (const [name, geoms, mat] of meshes) {
    const mesh = new THREE.Mesh(mergeGeometries(geoms), mat);
    mesh.name = name;
    scene.add(mesh);
  }
  // Named annotation anchors, consumed by the viewer. Only those the exhibit uses are written.
  for (const n of a.annotations) {
    const p = anchors[n.anchor];
    if (!p) throw new Error(`${a.id}: builder ${a.model.form} has no ${n.anchor}`);
    if (scene.getObjectByName(n.anchor)) continue;
    const o = new THREE.Object3D();
    o.name = n.anchor;
    o.position.copy(p);
    scene.add(o);
  }
  const measuredFrom = [...new Set(Object.values(a.model.parameters.measured).map((m) => m.source))].map((id) => `${sources[id].title} (${sources[id].url})`);
  scene.userData = {
    provenance: 'Schematic reconstruction generated by scripts/build-models.mjs. Not a scan or photograph of any artifact.',
    measuredFrom,
    parameters: a.model.parameters,
  };

  const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
  const out = new URL(`public/${a.model.src}`, root);
  await writeFile(out, Buffer.from(glb));
  const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
  const tris = scene.children.filter((c) => c.isMesh).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  console.log(`${a.id}: ${(glb.byteLength / 1024).toFixed(1)} KiB, ${tris} triangles, bbox ${size.toArray().map((n) => (n * 100).toFixed(1) + 'cm').join(' x ')}`);
}
