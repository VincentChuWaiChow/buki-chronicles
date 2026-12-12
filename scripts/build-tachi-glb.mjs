// Generates public/models/tachi-kamakura-schematic.glb from the parameters in
// src/data/artifacts.json (single source of truth for measured vs. assumed values).
//
// This is a SCHEMATIC reconstruction: a parametric approximation of a blade form,
// not a scan of any artifact. Run: npm run build:model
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

const ARTIFACT_ID = 'tachi-kamakura';
const root = new URL('../', import.meta.url);
const artifacts = JSON.parse(await readFile(new URL('src/data/artifacts.json', root), 'utf8'));
const artifact = artifacts.find((a) => a.id === ARTIFACT_ID);
const { measured, assumed } = artifact.model.parameters;
const v = (o) => o.value / 100; // cm -> m (glTF units are metres)

const L = v(measured.nagasaCm);
const nakagoLen = v(measured.totalLengthCm) - L;
const sori = v(measured.soriCm);
const moto = v(assumed.motohabaCm);
const saki = v(assumed.sakihabaCm);
const motoK = v(assumed.motoKasaneCm);
const sakiK = v(assumed.sakiKasaneCm);
const kLen = v(assumed.kissakiCm);
const peak = assumed.soriPeak.value;
const sf = assumed.shinogiFraction.value;
const hf = assumed.hamonFraction.value;
const xy = L - kLen; // yokote position along the chord

// Mune (back) line: y = -sori * g(x/L), with g peaking (=1) at `peak` -> koshi-zori.
// g(t) = t(1-t)^a / norm, maximum at t = 1/(1+a).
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
// Schematic, gently undulating hardened-zone boundary (the reference blade's hamon is undocumented).
const hamonWidth = (x, w) => hf * w * (1 + 0.1 * Math.sin((x / 0.045) * 2 * Math.PI) + 0.05 * Math.sin((x / 0.017) * 2 * Math.PI));

// Frame at station x: origin on the mune line, n points from back to edge (downwards).
function frame(x) {
  const t = new THREE.Vector2(1, muneSlope(x)).normalize();
  return { o: new THREE.Vector2(x, muneY(x)), n: new THREE.Vector2(t.y, -t.x) };
}
const toVec3 = ({ o, n }, u, z) => new THREE.Vector3(o.x + n.x * u, o.y + n.y * u, z);

// Cross-section (u from back to edge, v = half-thickness offset), shinogi-zukuri with niku.
function section(x) {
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
}

// Loft one polyline strip along stations; side = +1 (omote) or -1 (ura).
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
  g.computeVertexNormals(); // smooth along the length, crisp between strips (shinogi, mune ridges)
  return g;
}

function fanCap(ring, outward) {
  const c = ring.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / ring.length);
  const pos = [c, ...ring].flatMap((p) => [p.x, p.y, p.z]);
  const idx = [];
  for (let i = 1; i <= ring.length; i++) {
    const j = i === ring.length ? 1 : i + 1;
    const e1 = ring[i - 1].clone().sub(c), e2 = ring[j - 1].clone().sub(c);
    const facing = e1.clone().cross(e2).dot(outward) > 0;
    idx.push(...(facing ? [0, i, j] : [0, j, i]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---- Blade ----
const N = 600;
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

// ---- Tang (nakago): straight continuation along the base tangent, kurijiri (rounded) end ----
const tw0 = v(assumed.nakagoBaseWidthCm), tw1 = v(assumed.nakagoEndWidthCm);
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

// ---- Materials (PBR, schematic) ----
const steel = new THREE.MeshStandardMaterial({ name: 'jigane-steel', color: 0x9aa1a8, metalness: 1, roughness: 0.2 });
const hardened = new THREE.MeshStandardMaterial({ name: 'hamon-hardened-steel', color: 0xe6e9ec, metalness: 0.9, roughness: 0.34 });
const patina = new THREE.MeshStandardMaterial({ name: 'nakago-patina', color: 0x3b2a20, metalness: 0.55, roughness: 0.85 });

const scene = new THREE.Scene();
scene.name = 'tachi-kamakura-schematic';
for (const [name, geoms, mat] of [['blade-jigane', jigane, steel], ['blade-hamon', hamon, hardened], ['nakago', tang, patina]]) {
  const mesh = new THREE.Mesh(mergeGeometries(geoms), mat);
  mesh.name = name;
  scene.add(mesh);
}

// ---- Named annotation anchors (consumed by the viewer; any future scanned model must supply the same names) ----
const surf = (x, u) => {
  const sec = section(x), w = width(x), t = thickness(x);
  const us = sf * w, hira = 0.5 * t * Math.pow(Math.max(0, (w - u) / (w - us)), 0.85);
  return toVec3(frame(x), u, u <= us ? 0.5 * t : hira);
};
const anchors = {
  anchor_kissaki: surf(L - 0.35 * kLen, 0.4 * width(L - 0.35 * kLen)),
  anchor_yokote: surf(xy, 0.5 * width(xy)),
  anchor_shinogi: surf(0.62 * L, sf * width(0.62 * L)),
  anchor_hamon: surf(0.48 * L, width(0.48 * L) * (1 - 0.5 * hf)),
  anchor_mune: toVec3(frame(0.78 * L), 0, 0),
  anchor_sori: toVec3(frame(peak * L), 0, 0),
  anchor_machi: surf(0.004, 0.5 * moto),
  anchor_nakago: toVec3(tangFrame(-0.5 * nakagoLen), mo + tw0 / 2, 0.45 * motoK),
};
for (const [name, p] of Object.entries(anchors)) {
  const o = new THREE.Object3D();
  o.name = name;
  o.position.copy(p);
  scene.add(o);
}

scene.userData = {
  provenance: 'Schematic reconstruction generated by scripts/build-tachi-glb.mjs. Not a scan or photograph of any artifact.',
  measuredFrom: 'The Metropolitan Museum of Art, accession 36.25.1679a–c (object 24355)',
  parameters: artifact.model.parameters,
};

const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
const out = new URL(`public/${artifact.model.src}`, root);
await writeFile(out, Buffer.from(glb));
const box = new THREE.Box3().setFromObject(scene);
const size = box.getSize(new THREE.Vector3());
const tris = scene.children.filter((c) => c.isMesh).reduce((n, m) => n + m.geometry.index.count / 3, 0);
console.log(`wrote ${out.pathname}: ${(glb.byteLength / 1024).toFixed(1)} KiB, ${tris} triangles, bbox ${size.toArray().map((n) => (n * 100).toFixed(1) + 'cm').join(' x ')}`);
