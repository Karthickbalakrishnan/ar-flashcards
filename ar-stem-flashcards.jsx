/**
 * HotspotViewer — interactive 3D molecule with tappable HTML hotspot badges.
 *
 * Status: reference component for the chemistry cards (React + Three.js + Tailwind classes).
 * It is NOT loaded by index.html (the GitHub Pages app is plain HTML + A-Frame); drop it into a
 * Vite/CRA project that has `react`, `react-dom`, `three` and Tailwind to use it.
 *
 * Props
 *   molecule = {
 *     formula: "H₂O",                       // used to look up built-in hotspots
 *     atoms:   [{ el: "O", pos: [x,y,z] }], // element symbol + position
 *     bonds?:  [[0, 1], [0, 2]],            // optional atom-index pairs, drawn as cylinders
 *     hotspots?: [{ id, pos, label, detail }] // optional; overrides HOTSPOTS_DATA
 *   }
 *   spin = boolean  // slow auto-rotate while the user is not dragging (live: may change any time)
 */
import React, { useRef, useEffect, useState, useMemo } from "react";
import * as THREE from "three";

export const HOTSPOTS_DATA = {
  "H₂O": [
    { id: "h1", pos: [0, 0.1, 0.5], label: "Oxygen Lone Pair", detail: "Exerts repulsive force bending H-O-H angle to 104.5°" },
    { id: "h2", pos: [0.76, 0.59, 0.2], label: "O–H Bond", detail: "Polar covalent bond with strong dipole moment" }
  ],
  "CH₄": [
    { id: "h1", pos: [0, 0, 0], label: "sp³ Carbon", detail: "Symmetrical tetrahedral electron geometry" }
  ]
};

// Display radius + colour per element (CPK-style). Unknown elements fall back to grey.
const ELEMENTS = {
  H: { r: 0.34, color: 0xf2f4f3 },
  C: { r: 0.5, color: 0x2b2f33 },
  N: { r: 0.5, color: 0x3b5bdb },
  O: { r: 0.5, color: 0xd1594a },
  S: { r: 0.55, color: 0xe6c229 }
};
const FALLBACK = { r: 0.5, color: 0x8b95a1 };

const SCREEN_MARGIN = 5; // % — badges nearer the edge than this are hidden

function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
}

export function HotspotViewer({ molecule, spin = false }) {
  const mountRef = useRef(null);
  const badgeRefs = useRef({});          // id → <button> element, positioned imperatively (no re-render per frame)
  const stateRef = useRef({ spin });     // mutable view of props/scene for the render loop
  const [activeId, setActiveId] = useState(null);

  const hotspots = useMemo(
    () => molecule.hotspots || HOTSPOTS_DATA[molecule.formula] || [],
    [molecule]
  );
  const activeHotspot = hotspots.find((h) => h.id === activeId) || null;

  // Keep the render loop in sync with the `spin` prop (it used to be captured once and go stale).
  useEffect(() => { stateRef.current.spin = spin; }, [spin]);

  // ---- One-time Three.js setup ------------------------------------------------------------
  useEffect(() => {
    const mount = mountRef.current;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0, 6.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const key = new THREE.DirectionalLight(0xfff3e6, 1.15);
    key.position.set(3, 4, 5);
    scene.add(key, new THREE.AmbientLight(0x404850, 0.9));

    const group = new THREE.Group();
    scene.add(group);

    const rot = { x: -0.3, y: 0.5, dragging: false, lastX: 0, lastY: 0 };
    const s = stateRef.current;
    Object.assign(s, { scene, camera, renderer, group, anchors: [], atomMeshes: [] });

    const resize = () => {
      const w = mount.clientWidth || 1, h = mount.clientHeight || 1;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // Pointer events cover mouse, touch and pen; capture keeps the drag alive outside the canvas.
    const dom = renderer.domElement;
    const onDown = (e) => { rot.dragging = true; rot.lastX = e.clientX; rot.lastY = e.clientY; dom.setPointerCapture(e.pointerId); };
    const onMove = (e) => {
      if (!rot.dragging) return;
      rot.y += (e.clientX - rot.lastX) * 0.008;
      rot.x += (e.clientY - rot.lastY) * 0.008;
      rot.lastX = e.clientX; rot.lastY = e.clientY;
    };
    const onUp = (e) => { rot.dragging = false; if (dom.hasPointerCapture(e.pointerId)) dom.releasePointerCapture(e.pointerId); };
    dom.addEventListener("pointerdown", onDown);
    dom.addEventListener("pointermove", onMove);
    dom.addEventListener("pointerup", onUp);
    dom.addEventListener("pointercancel", onUp);

    const ray = new THREE.Raycaster();
    const world = new THREE.Vector3();
    const toAnchor = new THREE.Vector3();
    let raf;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (!rot.dragging && s.spin) rot.y += 0.004;
      group.rotation.set(rot.x, rot.y, 0);
      group.updateMatrixWorld(true);
      renderer.render(scene, camera);

      // Project each 3D anchor to screen % and move its badge directly in the DOM.
      s.anchors.forEach(({ obj, data }) => {
        const el = badgeRefs.current[data.id];
        if (!el) return;
        obj.getWorldPosition(world);
        const dist = world.distanceTo(camera.position);
        toAnchor.copy(world).sub(camera.position).normalize();
        ray.set(camera.position, toAnchor);
        // Occluded if an atom surface is hit before the anchor (ignoring the atom the anchor sits inside).
        const occluded = ray.intersectObjects(s.atomMeshes, false).some((hit) => {
          const centre = hit.object.getWorldPosition(new THREE.Vector3());
          const inside = centre.distanceTo(world) < hit.object.geometry.parameters.radius * 1.01;
          return !inside && hit.distance < dist - 0.02;
        });
        world.project(camera);
        const x = (world.x * 0.5 + 0.5) * 100;
        const y = (-world.y * 0.5 + 0.5) * 100;
        const onScreen = world.z < 1 && x >= SCREEN_MARGIN && x <= 100 - SCREEN_MARGIN && y >= SCREEN_MARGIN && y <= 100 - SCREEN_MARGIN;
        el.style.left = x + "%";
        el.style.top = y + "%";
        el.style.display = onScreen && !occluded ? "" : "none";
      });
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener("pointerdown", onDown);
      dom.removeEventListener("pointermove", onMove);
      dom.removeEventListener("pointerup", onUp);
      dom.removeEventListener("pointercancel", onUp);
      disposeObject(group);
      renderer.dispose();
      if (mount.contains(dom)) mount.removeChild(dom);
    };
  }, []);

  // ---- Rebuild atoms, bonds and hotspot anchors whenever the molecule changes --------------
  useEffect(() => {
    const s = stateRef.current;
    if (!s.group) return;

    while (s.group.children.length) {
      const child = s.group.children[0];
      s.group.remove(child);
      disposeObject(child);             // previously leaked GPU memory on every molecule switch
    }
    s.anchors = [];
    s.atomMeshes = [];
    setActiveId(null);

    const atoms = molecule.atoms || [];
    atoms.forEach(({ el, pos }) => {
      const { r, color } = ELEMENTS[el] || FALLBACK;
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(r, 24, 24),
        new THREE.MeshStandardMaterial({ color, roughness: 0.35 })
      );
      mesh.position.set(...pos);
      s.group.add(mesh);
      s.atomMeshes.push(mesh);
    });

    (molecule.bonds || []).forEach(([i, j]) => {
      if (!atoms[i] || !atoms[j]) return;
      const a = new THREE.Vector3(...atoms[i].pos), b = new THREE.Vector3(...atoms[j].pos);
      const len = a.distanceTo(b);
      const bond = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, len, 12),
        new THREE.MeshStandardMaterial({ color: 0xbfc5cc, roughness: 0.5 })
      );
      bond.position.copy(a).add(b).multiplyScalar(0.5);
      bond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      s.group.add(bond);
    });

    hotspots.forEach((data) => {
      const obj = new THREE.Object3D();
      obj.position.set(...data.pos);
      s.group.add(obj);
      s.anchors.push({ obj, data });
    });
  }, [molecule, hotspots]);

  // Escape closes the detail panel.
  useEffect(() => {
    if (!activeId) return undefined;
    const onKey = (e) => e.key === "Escape" && setActiveId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeId]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* WebGL canvas mount */}
      <div ref={mountRef} className="w-full h-full touch-none cursor-grab active:cursor-grabbing" />

      {/* Hotspot badges — positions are written by the render loop, so no inline style props here. */}
      {hotspots.map((spot) => (
        <div
          key={spot.id}
          ref={(node) => { if (node) badgeRefs.current[spot.id] = node; else delete badgeRefs.current[spot.id]; }}
          className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
          style={{ display: "none" }}
        >
          <button
            type="button"
            aria-label={`${spot.label}: show details`}
            aria-pressed={spot.id === activeId}
            onClick={() => setActiveId(spot.id === activeId ? null : spot.id)}
            className="flex items-center gap-1.5 px-3 min-h-[44px] rounded-full bg-white/90 border border-slate-200 shadow-md text-xs font-semibold text-slate-800 hover:bg-sky-50 hover:border-sky-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
          >
            <span className="w-2 h-2 rounded-full bg-sky-600 motion-safe:animate-pulse" />
            <span>{spot.label}</span>
          </button>
        </div>
      ))}

      {/* Detail panel */}
      {activeHotspot && (
        <div
          role="status"
          className="absolute bottom-3 left-3 right-3 p-3 bg-white/95 border border-slate-200 rounded-xl shadow-lg z-20 flex justify-between items-start text-xs"
        >
          <div>
            <div className="font-bold text-sky-800">{activeHotspot.label}</div>
            <div className="text-slate-700 mt-0.5">{activeHotspot.detail}</div>
          </div>
          <button
            type="button"
            aria-label="Close detail"
            onClick={() => setActiveId(null)}
            className="text-slate-600 hover:text-slate-900 font-bold min-w-[44px] min-h-[44px] -m-2"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
