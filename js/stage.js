/* OrganoAR 3D stage: engine loading, organ component, layout, labels, healthy | changed split view, gestures.
   © 2026 Karthick B. Educational use only.

   An organ is shown in one of two places:
     anchored  on the tracked card (its entity is a child of that card's target)
     staged    in front of the camera, sized to the free screen area. Used when an organ is
               opened without a card, and when a card drops out of view. */
(function (OA) {
  'use strict';
  const { D, App, Log, $, el, clamp, phaseOf, strengthOf } = OA;
  const activePivot = OA.pivot, activeOrgan = OA.organ;
  const FIT_LIMITS = { w: 0.95, h: 1.15, d: 0.9 };   // card is 1 × 1.25 units
  const LENS = 28;                                   // degrees, when no camera picture is behind the organ
  const REDUCED_MOTION = OA.reducedMotion;

  /* ------------------------------------------------------------------ engine */
  const Engine = {
    scene: null, ready: null,
    hasWebGL() {
      try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
    },
    /** Loads A-Frame and builds the scene the first time it is needed. Safe to call often. */
    start() {
      if (this.ready) return this.ready;
      App.engine = 'loading';
      this.ready = (this.hasWebGL() ? OA.loadScript('./assets/vendor/aframe-1.4.2.min.js') : Promise.reject(new Error('No WebGL')))
        .then(() => { if (!AFRAME.components['organ-pivot']) register(); return this.build(); })
        .then(() => { App.engine = 'ready'; this.run(App.screen === 'organ' || App.screen === 'scan'); })
        .catch((e) => { console.warn('OrganoAR 3D:', e); App.engine = 'error'; this.ready = null; throw e; });
      return this.ready;
    },
    build() {
      // Parsed as HTML on purpose: scene settings such as the decoder path are only read from markup.
      $('view').innerHTML =
        '<a-scene embedded organ-stage color-space="sRGB" gltf-model="dracoDecoderPath: ./assets/draco/"' +
        ' renderer="colorManagement: true; physicallyCorrectLights: true; alpha: true;"' +
        ' vr-mode-ui="enabled: false" device-orientation-permission-ui="enabled: false" keyboard-shortcuts="enterVR: false" loading-screen="enabled: false">' +
        '<a-camera position="0 0 0" look-controls="enabled: false" wasd-controls="enabled: false"></a-camera>' +
        '<a-light type="ambient" intensity="1.6"></a-light>' +
        '<a-light type="directional" position="1 2 3" intensity="1.8"></a-light>' +
        '<a-light type="directional" position="-2 -1 3" intensity="1.1"></a-light></a-scene>';
      const scene = this.scene = $('view').firstChild;
      // One card target per organ. js/scanner.js attaches the tracking later, only if a card is scanned.
      D.LIST.forEach((o) => {
        const t = el('a-entity', { id: 'target' + o.targetIndex }), p = el('a-entity');
        p.setAttribute('organ-pivot', 'organ: ' + o.key);
        t.appendChild(p); scene.appendChild(t);
      });
      return scene.hasLoaded ? null : new Promise((ok) => scene.addEventListener('loaded', () => ok(), { once: true }));
    },
    /** Draw only while an organ or the camera is on screen, to save battery. */
    run(on) {
      const s = this.scene;
      if (!s || !s.renderer || s.isDrawing === on) return;
      s.isDrawing = on;
      s.renderer.setAnimationLoop(on ? s.render : null);
    }
  };

  /* --------------------------------------------------------- organ component */
  // Tint per phase (schematic colours blended into the model's own colours).
  const TINT_HEX = { early: 0xd9a441, mid: 0x8b4513, late: 0x2e2222 };
  const TINT = {};

  function register() {
    Object.keys(TINT_HEX).forEach((k) => { TINT[k] = new THREE.Color(TINT_HEX[k]); });
    AFRAME.registerComponent('organ-pivot', PIVOT);
    AFRAME.registerSystem('organ-stage', SYSTEM);
  }

  const PIVOT = {
    schema: { organ: { type: 'string' } },

    init: function () {
      this.key = this.data.organ;
      this.organ = D.ORGANS[this.key];
      this.status = 'idle';
      this.unit = 1;
      this.meshes = [];
      this.baseYaw = THREE.MathUtils.degToRad(this.organ.yaw || 0);
      this.view = { yaw: this.baseYaw, pitch: 0, scale: 1 };
      this.turn = null;                                   // animated turn towards a part
      this.home = this.el.object3D.parent;                // the card's anchor

      this.modelEl = document.createElement('a-entity');
      this.el.appendChild(this.modelEl);
      this.modelEl.addEventListener('model-loaded', () => this.onLoaded());
      this.modelEl.addEventListener('model-error', () => this.setStatus('error'));
      App.pivots[this.key] = this;
      this.applyView();
    },

    setStatus: function (s) {
      this.status = s;
      App.modelStatus[this.key] = s;
      if (App.active === this.key) { OA.screens.status(); Labels.build(); }
      Log.add('model_' + s, this.key, { ms: Math.round(performance.now() - this.t0) });
    },

    /** Lazy: a model is fetched the first time its organ is opened. */
    load: function () {
      if (this.status === 'loading' || this.status === 'ready') return;
      if (this.status === 'error') this.modelEl.removeAttribute('gltf-model');
      this.t0 = performance.now();
      this.setStatus('loading');
      this.modelEl.setAttribute('gltf-model', this.organ.model);
    },

    onLoaded: function () {
      const mesh = this.modelEl.getObject3D('mesh');
      if (!mesh) return this.setStatus('error');
      this.unit = OrganoFit.fit(mesh, FIT_LIMITS, this.organ.fit).unit;
      mesh.traverse((n) => {
        if (!n.isMesh) return;
        this.meshes.push(n);
        n.userData.solid = ![].concat(n.material).some((m) => m.transparent);   // clear parts don't hide pins
        // glTF defaults metalness to 1; with no environment map that renders nearly black.
        [].concat(n.material).forEach((m) => { if ('metalness' in m && !m.metalnessMap) m.metalness = 0; });
      });
      this.setStatus('ready');
      this.applyEffects();
    },

    applyView: function () {
      const o = this.el.object3D;
      o.rotation.set(this.view.pitch, this.view.yaw, 0);
      o.scale.setScalar(this.view.scale * (this.stageScale || 1));
    },
    turnTo: function (yaw) {
      const full = Math.PI * 2;
      const d = ((yaw - this.view.yaw) % full + full * 1.5) % full - Math.PI;   // shortest way round
      this.turn = { yaw0: this.view.yaw, dyaw: d, pitch0: this.view.pitch, t: REDUCED_MOTION ? 1 : 0 };
    },
    resetView: function () { this.view.scale = 1; this.turnTo(this.baseYaw); this.applyView(); },
    tick: function (t, dt) {
      const a = this.turn; if (!a) return;
      a.t = Math.min(1, a.t + dt / 450);
      const k = 1 - Math.pow(1 - a.t, 3);
      this.view.yaw = a.yaw0 + a.dyaw * k;
      this.view.pitch = a.pitch0 * (1 - k);
      this.applyView();
      if (a.t === 1) this.turn = null;
    },

    /** World position of a hotspot. */
    pointOf: function (h, out) {
      return this.modelEl.object3D.localToWorld(out.set(h.pos[0], h.pos[1], h.pos[2]).multiplyScalar(this.unit));
    },

    /** Strength of the schematic change: Effects tab only, every other tab shows the healthy organ. */
    strength: function () {
      return App.tab === 'effects' && App.active === this.key ? strengthOf(App.years, App.substances.size) : 0;
    },
    applyEffects: function () { this.look(this.strength()); },
    look: function (t) {
      const tint = TINT[phaseOf(App.years)];
      this.meshes.forEach((n) => [].concat(n.material).forEach((m) => {
        const b = m.userData.base || (m.userData.base = { color: m.color ? m.color.clone() : null, rough: m.roughness });
        if (b.color) m.color.copy(b.color).lerp(tint, Math.min(0.85, t * 1.15));
        if (b.rough !== undefined) m.roughness = Math.min(1, b.rough + 0.5 * t);
      }));
      this.modelEl.object3D.scale.setScalar(1 + (this.organ.sizeShift || 0) * t);
    }
  };

  /* ------------------------------------------------- staging and labels */
  const Stage = {
    group: null,                  // follows the camera
    D: 2000,                      // distance; MindAR's near plane is 10, so it can't be small
    ensure() {
      if (this.group) return this.group;
      this.group = new THREE.Group();
      document.querySelector('a-camera').object3D.add(this.group);
      return this.group;
    },
    place(pivot, anchored) {
      const o = pivot.el.object3D, parent = anchored ? pivot.home : this.ensure();
      if (o.parent !== parent) parent.add(o);
      o.position.set(0, anchored ? 0.05 : 0, anchored ? 0.4 : 0);   // on a card: float just above it
      pivot.stageScale = anchored ? 0.8 : 1;        // leave room for labels around the card
      pivot.applyView();
      o.visible = true;
    },
    /** Free screen area between the top bar and the sheet, in px. */
    area() {
      const s = $('sheet').getBoundingClientRect(), top = $('topbar').getBoundingClientRect().bottom;
      const side = s.left > innerWidth * 0.3 && s.height > innerHeight * 0.5;   // laptop and landscape layout
      const y0 = top + (Split.on() ? 44 : 0);           // room for the Healthy and years labels
      return { x0: 0, x1: side ? s.left : innerWidth, y0: y0, y1: side ? innerHeight : (s.height ? s.top : innerHeight) };
    },
    layout(cam) {
      if (!this.group) return;
      // A narrow lens keeps the organ from leaning or bulging. The scanner sets its own lens to match the phone's camera.
      // A-Frame's default near plane (0.005) leaves too little depth precision at this distance: surfaces flicker.
      if (App.camera === 'off' && cam.fov !== LENS) { cam.fov = LENS; cam.near = 100; cam.far = 10000; cam.updateProjectionMatrix(); }
      const a = this.area();
      const pxPerUnit = innerHeight / (2 * this.D * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
      const w = a.x1 - a.x0, h = a.y1 - a.y0;
      const unitPx = Math.max(1 * pxPerUnit, Math.min(h * 0.84 / FIT_LIMITS.h, w * (App.tab === 'effects' ? 0.76 : w < 600 ? 0.56 : 0.7) / FIT_LIMITS.w));
      this.halfW = unitPx * FIT_LIMITS.w / 2;
      this.group.scale.setScalar(unitPx / pxPerUnit);
      this.group.position.set(0, 0, -this.D);
      // Slide the picture, not the organ, into the free area, so it is always seen straight on.
      const dx = Math.round(innerWidth / 2 - (a.x0 + a.x1) / 2), dy = Math.round(innerHeight / 2 - (a.y0 + a.y1) / 2), v = cam.view;
      if (!v || !v.enabled || v.offsetX !== dx || v.offsetY !== dy || v.fullWidth !== innerWidth || v.fullHeight !== innerHeight) {
        cam.setViewOffset(innerWidth, innerHeight, dx, dy, innerWidth, innerHeight);
      }
    }
  };

  /** Pins and name tags are HTML, so they stay readable at any distance and work with a keyboard. */
  const Labels = {
    items: [],
    checkAt: 0,
    build() {
      const box = $('labels'), svg = $('leaders');
      this.items.forEach((i) => { i.pin.remove(); i.tag.remove(); i.line.remove(); });
      this.items = [];
      const pv = activePivot();
      const Quiz = OA.panels.Quiz, Parts = OA.panels.Parts;
      const q = App.tab === 'quiz' && App.active ? Quiz.current() : null;
      const show = App.screen === 'organ' && pv && pv.status === 'ready' && (App.tab === 'parts' || (q && q.type === 'find'));
      box.hidden = !show;
      if (!show) return;
      const quiz = App.tab === 'quiz';
      box.classList.toggle('is-quiz', quiz);
      this.checkAt = 0;
      activeOrgan().hotspots.forEach((h, i) => {
        const tap = () => { if (G.moved > 12) return; if (quiz) Quiz.pick(h.id); else Parts.select(h.id); };
        const pin = el('button', { type: 'button', className: 'pin', onclick: tap });
        const tag = el('button', { type: 'button', className: 'tag', textContent: h.name, tabIndex: -1, onclick: tap });
        tag.setAttribute('aria-hidden', 'true');           // the pin carries the name for assistive tech
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        svg.appendChild(line); box.appendChild(pin); box.appendChild(tag);
        this.items.push({ h: h, n: i + 1, pin: pin, tag: tag, line: line, behind: false, w: tag.offsetWidth });
      });
      this.style();
    },
    style() {
      const Quiz = OA.panels.Quiz, st = App.tab === 'quiz' ? Quiz.state() : null;
      $('labels').classList.toggle('has-part', !st && !!App.part);
      this.items.forEach((i) => {
        const named = !st || !!st.picked;
        const on = !st && App.part === i.h.id;
        const good = !!(st && st.picked && i.h.id === Quiz.current().id);
        const bad = !!(st && st.picked === i.h.id && !good);
        i.pin.setAttribute('aria-label', named ? i.h.name : 'Point ' + i.n);
        [i.pin, i.tag, i.line].forEach((n) => { n.classList.toggle('is-on', on); });
        i.pin.classList.toggle('is-good', good); i.pin.classList.toggle('is-bad', bad);
        i.tag.hidden = !named; i.line.style.display = named ? '' : 'none';
        i.w = i.tag.offsetWidth;
      });
    },
    tick(cam, now) {
      if (!this.items.length || $('labels').hidden) return;
      const pv = activePivot(); if (!pv) return;
      pv.el.object3D.updateWorldMatrix(true, true);
      cam.updateWorldMatrix(true, false);
      if (now > this.checkAt) { this.checkAt = now + 350; this.occlusion(pv, cam); }
      const a = Stage.area(), c = pv.el.object3D.getWorldPosition(new THREE.Vector3()).project(cam);
      // Between losing a card and staging the organ, MindAR's matrix is all zeros.
      const lost = !isFinite(c.x) || (App.anchored && !App.visible.has(App.active));
      $('labels').style.visibility = lost ? 'hidden' : '';
      if (lost) return;
      const cx = (c.x + 1) / 2 * innerWidth, used = { l: [], r: [] };
      this.items.forEach((i) => {
        const p = pv.pointOf(i.h, new THREE.Vector3()).project(cam);
        i.x = (p.x + 1) / 2 * innerWidth; i.y = (1 - p.y) / 2 * innerHeight;
        i.side = i.x < cx ? 'l' : 'r';
      });
      // Tags line up in a column on each side of the organ, like the printed cards.
      const GAP = 37, reach = App.anchored ? 300 : Math.max(180, Stage.halfW + 150);
      const colL = Math.max(a.x0 + 8, cx - reach), colR = Math.min(a.x1 - 8, cx + reach);
      this.items.slice().sort((p, q) => p.y - q.y).forEach((i) => {
        i.tx = i.side === 'l' ? colL : colR - i.w;
        // Pin under its own tag (zoomed in, or near the edge): put the tag above it.
        i.covers = i.tx < i.x + 18 && i.tx + i.w > i.x - 18;
        i.ty = i.covers ? i.y - 40 : i.y;
        const col = used[i.side];
        if (col.length) i.ty = Math.max(i.ty, col[col.length - 1].ty + GAP);
        i.ty = Math.max(i.ty, a.y0 + 22);
        col.push(i);
      });
      // Stacking can push a tag onto a pin: slide it to the nearest clear spot.
      const onPin = (t, ty) => this.items.some((p) => p.x > t.tx - 12 && p.x < t.tx + t.w + 12 && Math.abs(p.y - ty) < 29);
      [used.l, used.r].forEach((col) => col.forEach((t, k) => {
        const least = k ? col[k - 1].ty + GAP : a.y0 + 22;
        t.ty = Math.max(t.ty, least);
        for (let d = 0; d < 160; d += 4) {
          if (t.ty - d >= least && !onPin(t, t.ty - d)) { t.ty -= d; break; }
          if (!onPin(t, t.ty + d)) { t.ty += d; break; }
        }
      }));
      // Tags pushed past the bottom move back up as a stack.
      [used.l, used.r].forEach((col) => {
        let max = a.y1 - 22;
        for (let k = col.length - 1; k >= 0; k--) { col[k].ty = Math.min(col[k].ty, max); max = col[k].ty - GAP; }
      });
      this.items.forEach((i) => {
        const tx = i.tx, ty = i.ty, covers = i.covers;
        i.pin.style.transform = 'translate(' + i.x + 'px,' + i.y + 'px)';
        i.tag.style.transform = 'translate(' + tx + 'px,' + (ty - 17) + 'px)';
        i.line.setAttribute('x1', i.x); i.line.setAttribute('y1', i.y);
        i.line.setAttribute('x2', covers ? clamp(i.x, tx, tx + i.w) : i.side === 'l' ? tx + i.w : tx); i.line.setAttribute('y2', ty);
      });
    },
    /** Dim a pin when the organ itself is in the way. */
    occlusion(pv, cam) {
      const eye = cam.getWorldPosition(new THREE.Vector3()), rc = new THREE.Raycaster();
      const world = pv.modelEl.object3D.getWorldScale(new THREE.Vector3()).x * pv.unit;
      this.items.forEach((i) => {
        const p = pv.pointOf(i.h, new THREE.Vector3()), dist = p.distanceTo(eye);
        rc.set(eye, p.sub(eye).normalize());
        const hit = rc.intersectObjects(pv.meshes.filter((m) => m.userData.solid), false)[0];
        i.behind = !!hit && hit.distance < dist - 0.06 * world;
        [i.pin, i.tag, i.line].forEach((n) => n.classList.toggle('is-behind', i.behind));
      });
    }
  };

  /* ---------------------------------------------- healthy | changed split view */
  /** Left of the line the organ is drawn healthy, right of it changed. Same organ, same angle, two passes. */
  const Split = {
    on() { return App.screen === 'organ' && App.tab === 'effects' && App.years > 0 && App.modelStatus[App.active] === 'ready'; },
    layout() {
      const on = this.on(), box = $('split');
      if (box.hidden === on) box.hidden = !on;
      if (!on) return null;
      const a = Stage.area(), x = Math.round(a.x0 + (a.x1 - a.x0) * App.split);
      box.style.top = (a.y0 - 44) + 'px'; box.style.height = (a.y1 - a.y0 + 44) + 'px'; box.style.width = (a.x1 - a.x0) + 'px';
      box.style.setProperty('--x', x + 'px');
      return x;
    },
    draw(scene, cam) {
      const x = this.layout(), pv = activePivot();
      if (x === null || !pv || this.busy) return;
      this.busy = true;                               // drawing calls tock again; do not start a third pass
      const r = scene.renderer;                       // the changed organ is already drawn; draw the healthy side over it
      pv.look(0);
      r.setScissorTest(true); r.setScissor(0, 0, x, innerHeight);
      r.render(scene.object3D, cam);
      r.setScissorTest(false);
      pv.applyEffects();
      this.busy = false;
    },
    set(v) {
      App.split = clamp(v, 0.08, 0.92);
      const p = Math.round(App.split * 100), h = $('splitHandle');
      h.setAttribute('aria-valuenow', p); h.setAttribute('aria-valuetext', p + '% healthy');
    }
  };

  const SYSTEM = {
    tock: function (t) {
      const cam = this.el.camera;
      if (!cam || App.screen !== 'organ' || Split.busy) return;
      if (!App.anchored) Stage.layout(cam);
      else if (cam.view && cam.view.enabled) cam.clearViewOffset();      // on a card the picture must match the camera
      Labels.tick(cam, t);
      Split.draw(this.el, cam);
    }
  };

  /* ---------------------------------------------------------------- gestures */
  // One pointer = rotate, two pointers = pinch-zoom, wheel = zoom. Panels are ignored; pins are not.
  const G = { pts: new Map(), moved: 0, rotated: 0, pinchD: 0, scale0: 1, pinched: false };
  const inUi = (t) => !!(t && t.closest && t.closest('.ui, .page, #splitHandle'));
  const pinchDist = () => { const p = [...G.pts.values()]; return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); };

  document.addEventListener('pointerdown', (e) => {
    if (G.pts.size === 0) { G.moved = 0; G.rotated = 0; G.pinched = false; }
    const pv = activePivot();
    if (inUi(e.target) || !pv) return;
    G.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (G.pts.size === 2) { G.pinchD = pinchDist(); G.scale0 = pv.view.scale; }
  });
  document.addEventListener('pointermove', (e) => {
    const p = G.pts.get(e.pointerId), pv = activePivot();
    if (!p || !pv) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    G.moved += Math.abs(dx) + Math.abs(dy);
    if (G.pts.size === 1) {
      pv.turn = null;
      pv.view.yaw += dx * 0.01;
      pv.view.pitch = clamp(pv.view.pitch + dy * 0.008, -1.1, 1.1);
      G.rotated += Math.abs(dx) * 0.01;
    } else if (G.pts.size === 2 && G.pinchD) {
      pv.view.scale = clamp(G.scale0 * (pinchDist() / G.pinchD), 0.5, 2.2);
      G.pinched = true;
    }
    pv.applyView();
  });
  function endPointer(e) {
    if (!G.pts.delete(e.pointerId)) return;
    if (G.pts.size < 2) G.pinchD = 0;
    const pv = activePivot();
    if (G.pts.size || !pv) return;
    if (G.pinched) Log.add('pinch_zoom', App.active, { scale: +pv.view.scale.toFixed(2) });
    else if (G.moved > 12) Log.add('rotate', App.active, { degrees: Math.round(G.rotated * 180 / Math.PI) });
  }
  document.addEventListener('pointerup', endPointer);
  document.addEventListener('pointercancel', endPointer);
  // A keyboard "click" has no pointerdown, so clear the drag distance left by an earlier drag.
  document.addEventListener('keydown', () => { G.moved = 0; });
  document.addEventListener('wheel', (e) => {
    const pv = activePivot();
    if (!pv || inUi(e.target)) return;
    pv.view.scale = clamp(pv.view.scale * (e.deltaY < 0 ? 1.08 : 0.92), 0.5, 2.2);
    pv.applyView();
  }, { passive: true });

  document.addEventListener('DOMContentLoaded', () => {
    const h = $('splitHandle');
    h.addEventListener('pointerdown', (e) => { h.setPointerCapture(e.pointerId); e.preventDefault(); h.focus(); });
    h.addEventListener('pointermove', (e) => {
      if (!h.hasPointerCapture(e.pointerId)) return;
      const a = Stage.area(); Split.set((e.clientX - a.x0) / (a.x1 - a.x0));
    });
    h.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -0.05, ArrowDown: -0.05, ArrowRight: 0.05, ArrowUp: 0.05, Home: -1, End: 1 }[e.key];
      if (d) { e.preventDefault(); Split.set(App.split + d); }
    });
    Split.set(0.5);
  });

  OA.stage = { Engine: Engine, Stage: Stage, Labels: Labels, Split: Split, clearPointers: () => G.pts.clear() };
})(window.OA);
