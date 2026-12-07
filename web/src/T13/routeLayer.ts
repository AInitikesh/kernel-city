// three.js for the trace route. Reuses T10: Router turns roads into roof-to-roof
// arcs (or same-file loops) and RoadLayer draws them in two draw calls, solid
// and dashed. Adds a marker that moves along the call being made and a beacon
// over the building whose function is running. Never touches building colours.
import { refInt } from "../design/scene";
import { theme } from "../design/theme";
import * as THREE from "three";
import type { LayoutDoc } from "../shared/contracts";
import { RoadLayer } from "../T10/roadLayer";
import type { Road } from "../T10/roads";
import { Router, type AnchorFn, type RoutedRoad } from "../T10/routing";

export const BEACON_COLOR = 0xfff27a; // legacy; the layer uses the T26 token ramps.trace.beacon

/** On-screen radius (CSS px) of the marker; the beacon is a little wider. */
export const MARKER_PX = 7;

/**
 * World units per CSS pixel at `dist` from a camera, for a viewport `heightPx` tall.
 * Perspective: the view's height at that distance over its pixel height.
 */
export function worldPerPixel(camera: THREE.Camera, dist: number, heightPx: number): number {
  const h = Math.max(1, heightPx);
  if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
    const c = camera as THREE.PerspectiveCamera;
    return (2 * dist * Math.tan(THREE.MathUtils.degToRad(c.fov) / 2)) / (c.zoom * h);
  }
  if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
    const c = camera as THREE.OrthographicCamera;
    return (c.top - c.bottom) / (c.zoom * h);
  }
  return 1;
}

/**
 * The marker's world scale: MARKER_PX on screen, but never more than `maxScale` (its
 * overview size, a fraction of the city). Close to a building the old fixed world size
 * filled the view (it is drawn over everything); far away the cap keeps it as before.
 */
export function markerScale(perPx: number, maxScale: number, px = MARKER_PX): number {
  return Math.max(1e-4, Math.min(maxScale, px * perPx));
}

export class RouteLayer {
  readonly group = new THREE.Group();
  readonly roads = new RoadLayer();
  readonly marker: THREE.Mesh;
  readonly beacon: THREE.Mesh;
  /** Polyline of the call being made (flat xyz), or null. */
  current: Float32Array | null = null;
  routed: RoutedRoad[] = [];
  missing = 0;
  private router: Router | null = null;

  constructor() {
    this.group.name = "T13.trace";
    this.group.add(this.roads.group);
    const mmat = new THREE.MeshBasicMaterial({ color: refInt(theme().ramps.trace.beacon), depthTest: false, transparent: true });
    this.marker = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mmat);
    this.marker.name = "T13.marker";
    this.marker.renderOrder = 7;
    const bmat = new THREE.MeshBasicMaterial({ color: refInt(theme().ramps.trace.beacon), transparent: true, opacity: 0.45, depthWrite: false });
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true), bmat);
    this.beacon.name = "T13.beacon";
    this.beacon.renderOrder = 6;
    this.marker.visible = this.beacon.visible = false;
    this.group.add(this.marker, this.beacon);
    // Keep both a steady size on screen: rescale just before each draw from the camera
    // distance (the city renders on demand, so this runs only when a frame is drawn).
    const size = new THREE.Vector2();
    const pos = new THREE.Vector3();
    const perPx = (renderer: THREE.WebGLRenderer, camera: THREE.Camera, o: THREE.Object3D) => {
      renderer.getSize(size);
      o.getWorldPosition(pos);
      return worldPerPixel(camera, camera.position.distanceTo(pos), size.y);
    };
    this.marker.onBeforeRender = (renderer, _scene, camera) => {
      this.marker.scale.setScalar(markerScale(perPx(renderer, camera, this.marker), this.markerMax));
      this.marker.updateMatrixWorld();
    };
    this.beacon.onBeforeRender = (renderer, _scene, camera) => {
      // Measured at the roof (the beacon's base), where the camera is usually looking.
      const r = markerScale(perPx(renderer, camera, this.beacon), this.beaconRadius, MARKER_PX * 1.2);
      this.beacon.scale.x = this.beacon.scale.z = r;
      this.beacon.updateMatrixWorld();
    };
  }

  /** The marker's largest world radius (its overview size). */
  private markerMax = 1;

  /** New layout or anchors: routes are recomputed on the next set(). */
  setLayout(layout: LayoutDoc, anchors: AnchorFn): void {
    this.router = new Router(layout, anchors);
    const b = layout.bounds;
    const diag = Math.max(1, Math.hypot(b.max_x - b.min_x, b.max_z - b.min_z));
    this.roads.setDashSize(Math.max(0.05, diag * 0.004));
    const s = Math.max(0.05, diag * 0.006);
    this.markerMax = s;
    this.marker.scale.setScalar(s);
    this.beaconRadius = s * 1.2;
  }
  private beaconRadius = 1;

  /** Draw the roads; the one with dir "in" is the call being made. */
  set(roads: readonly Road[]): void {
    if (!this.router) return;
    const r = this.router.route(roads);
    this.routed = r.routed;
    this.missing = r.missing;
    this.roads.set(r.routed);
    this.current = r.routed.find((x) => x.road.dir === "in")?.points ?? null;
    this.setProgress(this.current ? 0 : 1);
  }

  /** Put the marker at fraction f (0..1) along the current call. */
  setProgress(f: number): void {
    const p = this.current;
    if (!p) { this.marker.visible = false; return; }
    this.marker.visible = true;
    const n = p.length / 3;
    const x = Math.max(0, Math.min(1, f)) * (n - 1);
    const i = Math.min(n - 2, Math.floor(x));
    const t = x - i;
    this.marker.position.set(
      p[i * 3]! + (p[i * 3 + 3]! - p[i * 3]!) * t,
      p[i * 3 + 1]! + (p[i * 3 + 4]! - p[i * 3 + 1]!) * t,
      p[i * 3 + 2]! + (p[i * 3 + 5]! - p[i * 3 + 2]!) * t,
    );
  }

  /** Beacon over a roof (x, y, z), or hide it with null. */
  setBeacon(roof: { x: number; y: number; z: number } | null, height: number): void {
    if (!roof) { this.beacon.visible = false; return; }
    this.beacon.visible = true;
    const h = Math.max(height, this.beaconRadius * 4);
    this.beacon.scale.set(this.beaconRadius, h, this.beaconRadius);
    this.beacon.position.set(roof.x, roof.y + h / 2, roof.z);
  }

  clear(): void {
    this.roads.clear();
    this.routed = [];
    this.current = null;
    this.marker.visible = this.beacon.visible = false;
  }

  dispose(): void {
    this.roads.dispose();
    this.marker.geometry.dispose();
    (this.marker.material as THREE.Material).dispose();
    this.beacon.geometry.dispose();
    (this.beacon.material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
