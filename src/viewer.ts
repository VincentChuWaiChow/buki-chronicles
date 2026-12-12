// The single reusable artifact viewer: loads one GLB, frames it, renders on demand,
// exposes annotation focusing, and releases every GPU resource on dispose().
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface CameraPose { position: THREE.Vector3; target: THREE.Vector3 }
export interface ViewerAnnotation { id: string; anchor: string; label: string }
export interface ViewerOptions {
  src: string;
  annotations: ViewerAnnotation[];
  reducedMotion: boolean;
  onProgress?: (fraction: number) => void;
  onSelect?: (annotationId: string) => void;
}

const MAX_PIXEL_RATIO = 2;
const SLOW_FRAME_MS = 25; // sustained frame time above this lowers the pixel ratio

export function webglSupported(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch {
    return false;
  }
}

export class ArtifactViewer {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.005, 20);
  private controls: OrbitControls;
  private pmrem: THREE.PMREMGenerator;
  private resizeObserver: ResizeObserver;
  private markers = new Map<string, { el: HTMLButtonElement; pos: THREE.Vector3 }>();
  private overlay = document.createElement('div');
  private home: CameraPose = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  private tween: null | { from: CameraPose; to: CameraPose; t0: number; ms: number } = null;
  private rafId = 0;
  private lastTime = 0;
  private slowFrames = 0;
  private disposed = false;
  pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);

  constructor(private container: HTMLElement, private opts: ViewerOptions) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.domElement.setAttribute('aria-hidden', 'true'); // described by the container's accessible name
    container.append(this.renderer.domElement);

    this.overlay.className = 'viewer-markers';
    container.append(this.overlay);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    const key = new THREE.DirectionalLight(0xfff0dc, 2.2);
    key.position.set(-1.2, 2, 1.6);
    const rim = new THREE.DirectionalLight(0xdfe6ff, 1.2);
    rim.position.set(1.5, 0.6, -2);
    this.scene.add(key, rim);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.autoRotate = !opts.reducedMotion;
    this.controls.autoRotateSpeed = 0.8;
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false; this.tween = null; this.wake(); });
    this.controls.addEventListener('change', () => this.wake());

    container.addEventListener('keydown', this.onKey);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
  }

  async load(): Promise<void> {
    const gltf = await new GLTFLoader().loadAsync(this.opts.src, (e) => {
      if (e.total) this.opts.onProgress?.(e.loaded / e.total);
    });
    if (this.disposed) { disposeObject(gltf.scene); return; }
    const model = gltf.scene;
    // Centre the model at the origin so orbiting feels natural for any asset.
    const box = new THREE.Box3().setFromObject(model);
    model.position.sub(box.getCenter(new THREE.Vector3()));
    this.scene.add(model);
    model.updateMatrixWorld(true);

    for (const a of this.opts.annotations) {
      const node = model.getObjectByName(a.anchor);
      if (!node) { console.warn(`Annotation anchor missing in model: ${a.anchor}`); continue; }
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'marker';
      el.textContent = String(this.markers.size + 1);
      el.setAttribute('aria-label', `Show ${a.label} on the model`);
      el.addEventListener('click', () => { this.focus(a.id); this.opts.onSelect?.(a.id); });
      this.overlay.append(el);
      this.markers.set(a.id, { el, pos: node.getWorldPosition(new THREE.Vector3()) });
    }

    this.resize(); // aspect must be current before framing
    this.frame(box.getSize(new THREE.Vector3()));
  }

  /** Fit the whole object in view from a slightly elevated front three-quarter angle. */
  private frame(size: THREE.Vector3) {
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(this.camera.aspect, 0.5));
    const radius = size.length() / 2;
    const dist = Math.max(radius / Math.sin(Math.min(vFov, hFov) / 2), 0.2) * 0.92;
    this.home.target.set(0, 0, 0);
    this.home.position.set(0.18, 0.22, 1).normalize().multiplyScalar(dist);
    this.camera.position.copy(this.home.position);
    this.controls.target.copy(this.home.target);
    this.controls.minDistance = 0.06;
    this.controls.maxDistance = dist * 2.5;
    this.controls.update();
  }

  focus(annotationId: string) {
    const m = this.markers.get(annotationId);
    if (!m) return;
    this.controls.autoRotate = false;
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    if (dir.z < 0.3) dir.set(dir.x * 0.5, 0.3, 1).normalize(); // keep the annotated face visible
    this.animateTo({ target: m.pos.clone(), position: m.pos.clone().addScaledVector(dir, 0.22) });
    for (const [id, other] of this.markers) other.el.classList.toggle('active', id === annotationId);
  }

  reset() {
    for (const other of this.markers.values()) other.el.classList.remove('active');
    this.animateTo({ target: this.home.target.clone(), position: this.home.position.clone() });
  }

  setAutoRotate(on: boolean) { this.controls.autoRotate = on; this.wake(); }
  get autoRotate() { return this.controls.autoRotate; }

  private animateTo(to: CameraPose) {
    const from = { position: this.camera.position.clone(), target: this.controls.target.clone() };
    if (this.opts.reducedMotion) {
      this.camera.position.copy(to.position);
      this.controls.target.copy(to.target);
      this.tween = null;
    } else {
      this.tween = { from, to, t0: performance.now(), ms: 900 };
    }
    this.wake();
  }

  private onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.35 : 0.12;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const sph = new THREE.Spherical().setFromVector3(offset);
    switch (e.key) {
      case 'ArrowLeft': sph.theta -= step; break;
      case 'ArrowRight': sph.theta += step; break;
      case 'ArrowUp': sph.phi = Math.max(0.05, sph.phi - step); break;
      case 'ArrowDown': sph.phi = Math.min(Math.PI - 0.05, sph.phi + step); break;
      case '+': case '=': sph.radius = Math.max(this.controls.minDistance, sph.radius * 0.85); break;
      case '-': case '_': sph.radius = Math.min(this.controls.maxDistance, sph.radius / 0.85); break;
      default: return;
    }
    e.preventDefault();
    this.controls.autoRotate = false;
    this.tween = null;
    this.camera.position.copy(this.controls.target).add(offset.setFromSpherical(sph));
    this.wake();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.container.dataset.state = 'context-lost';
  };

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.wake();
  }

  /** Render-on-demand: run the loop only while something is moving. */
  private wake() {
    if (!this.rafId && !this.disposed) {
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number) => {
    this.rafId = 0;
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;
    this.adaptQuality(dt * 1000);

    if (this.tween) {
      const k = Math.min((now - this.tween.t0) / this.tween.ms, 1);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.camera.position.lerpVectors(this.tween.from.position, this.tween.to.position, e);
      this.controls.target.lerpVectors(this.tween.from.target, this.tween.to.target, e);
      if (k === 1) this.tween = null;
    }
    const moved = this.controls.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.placeMarkers();
    if (moved || this.tween || this.controls.autoRotate) this.wake();
  };

  /** Lower the pixel ratio in steps if frames are consistently slow (never below 1). */
  private adaptQuality(frameMs: number) {
    this.slowFrames = frameMs > SLOW_FRAME_MS ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 45 && this.pixelRatio > 1) {
      this.pixelRatio = Math.max(1, this.pixelRatio - 0.25);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.slowFrames = 0;
      this.container.dataset.pixelRatio = String(this.pixelRatio);
    }
  }

  private placeMarkers() {
    const { clientWidth: w, clientHeight: h } = this.container;
    const p = new THREE.Vector3();
    for (const { el, pos } of this.markers.values()) {
      p.copy(pos).project(this.camera);
      const visible = p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05;
      el.hidden = !visible;
      if (visible) el.style.transform = `translate(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h}px)`;
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.container.removeEventListener('keydown', this.onKey);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.controls.dispose();
    disposeObject(this.scene);
    this.scene.environment?.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.overlay.remove();
  }
}

function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of mats) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
  });
}
