import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MARKER_PX, markerScale, worldPerPixel } from "./routeLayer";

describe("trace marker keeps a steady on-screen size", () => {
  const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e6);

  it("worldPerPixel grows with distance (perspective)", () => {
    const near = worldPerPixel(cam, 10, 800), far = worldPerPixel(cam, 1000, 800);
    expect(far / near).toBeCloseTo(100, 6);
    // 60° vertical fov: the view is 2 * d * tan(30°) tall
    expect(worldPerPixel(cam, 100, 800) * 800).toBeCloseTo(2 * 100 * Math.tan(Math.PI / 6), 6);
  });

  it("worldPerPixel for an orthographic camera ignores distance", () => {
    const o = new THREE.OrthographicCamera(-50, 50, 40, -40);
    expect(worldPerPixel(o, 1, 800)).toBeCloseTo(80 / 800);
    expect(worldPerPixel(o, 1000, 800)).toBeCloseTo(80 / 800);
  });

  it("close up the marker is MARKER_PX wide, not the city-sized radius", () => {
    const max = 12; // overview radius: 0.6% of a 2000-unit city
    const perPx = worldPerPixel(cam, 20, 800); // camera 20 units from a building
    const s = markerScale(perPx, max);
    expect(s).toBeCloseTo(MARKER_PX * perPx);
    expect(s / perPx).toBeLessThanOrEqual(MARKER_PX + 1e-9); // radius on screen in px
    expect(s).toBeLessThan(max / 10);
  });

  it("far away it is capped at the overview size, as before", () => {
    expect(markerScale(worldPerPixel(cam, 1e5, 800), 12)).toBe(12);
  });
});
