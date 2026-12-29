/* ==========================================================================
   OrganoAR app logic. © 2026 Karthick B. Educational use only.
   Sections: 1 helpers, 2 research log, 3 state, 4 organ component, 5 staging + labels,
             6 gestures, 7 panels, 8 screens + card tracking, 9 camera, 10 start-up

   An organ is shown in one of two places:
     anchored  on the tracked card (its entity is a child of that card's MindAR target)
     staged    in front of the camera, sized to the free screen area. Used when an organ is
               opened without a card, and when a card drops out of view.
   ========================================================================== */
(function () {
  'use strict';

  const D = window.ORGANOAR;
  const $ = (id) => document.getElementById(id);
  const DEBUG = new URLSearchParams(location.search).has('debug');
  const FIT_LIMITS = { w: 0.95, h: 1.15, d: 0.9 };   // card is 1 × 1.25 units
  const LOG_KEY = 'organoar.log.v1';
  const LOST_GRACE_MS = 900;      // ignore shorter tracking drop-outs
  const FIND_PER_ROUND = 5;       // each quiz round asks for this many parts, picked at random
  const SCAN_TIP_MS = 10000;
  const REDUCED_MOTION = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- 1 helpers */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const phaseOf = (years) => (years >= 10 ? 'late' : years >= 3 ? 'mid' : 'early');
  // Schematic 0–1 strength of the visual change. Not shown as a number: it is not a measurement.
  const strengthOf = (years, nSubstances) => 1 - Math.exp(-(years * Math.max(1, nSubstances)) / 18);
  const yearsText = (y) => (y === 0 ? 'None' : y === 1 ? '1 year' : y >= 20 ? '20+ years' : y + ' years');
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  function el(tag, props, children) {
    const n = document.createElement(tag);
    Object.assign(n, props || {});
    (children || []).forEach((c) => n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return n;
  }
  const button = (text, cls, onclick) => el('button', { type: 'button', className: cls, textContent: text, onclick: onclick });
  const roundSize = (o) => Math.min(FIND_PER_ROUND, o.hotspots.length) + o.cards.length;
  function shuffled(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* ------------------------------------------------------------ 2 research log */
  // Opt-in, anonymous, stored only in this browser's localStorage; exported by the participant.
  const Log = {
    sid: Math.random().toString(36).slice(2, 8),
    enabled: false,
    add(event, organ, detail) {
      if (!this.enabled) return;
      const row = { t: new Date().toISOString(), session: this.sid, event: event, organ: organ || '', detail: JSON.stringify(detail || {}) };
      try {
        const all = this.read();
        all.push(row);
        localStorage.setItem(LOG_KEY, JSON.stringify(all.slice(-5000)));
      } catch (e) { /* storage unavailable: logging is best-effort */ }
    },
    read() { try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch (e) { return []; } },
    clear() { try { localStorage.removeItem(LOG_KEY); } catch (e) { /* ignore */ } },
    csv() {
      const esc = (v) => '"' + String(v).replace(/"/g, '""') + '"';
      const cols = ['t', 'session', 'event', 'organ', 'detail'];
      return [cols.join(',')].concat(this.read().map((r) => cols.map((c) => esc(r[c])).join(','))).join('\r\n');
    },
    download() {
      const url = URL.createObjectURL(new Blob([this.csv()], { type: 'text/csv' }));
      const a = el('a', { href: url, download: 'organoar-session-log.csv' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  /* ------------------------------------------------------------------ 3 state */
  const App = {
    screen: 'home',               // 'home' | 'scan' | 'organ' | 'game'
    camera: 'off',                // 'off' | 'starting' | 'on'
    active: null,                 // organ key on screen
    anchored: false,              // true while the active organ sits on its card
    visible: new Set(),           // organ keys whose card is tracked right now
    tab: 'parts',                 // 'parts' | 'effects' | 'quiz'
    sheetOpen: true,
    years: 0,
    substances: new Set(),
    chipsTouched: false,
    part: null,                   // selected hotspot id
    quiz: {},                     // organ key → quiz state (kept for this visit only)
    modelStatus: {},              // organ key → idle | loading | ready | error
    pivots: {}                    // organ key → component instance
  };
  window.OrganoApp = App;
  const activePivot = () => (App.active ? App.pivots[App.active] : null);
  const activeOrgan = () => D.ORGANS[App.active];

  /* ----------------------------------------------------- 4 organ component */
  // Tint per phase (schematic colours blended into the model's own colours).
  const TINT_HEX = { early: 0xd9a441, mid: 0x8b4513, late: 0x2e2222 };

  AFRAME.registerComponent('organ-pivot', {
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
      if (App.active === this.key) { renderStatus(); Labels.build(); }
      Log.add('model_' + s, this.key, { ms: Math.round(performance.now() - this.t0) });
      debugHud();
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

    /** Schematic change on the Effects tab only; every other tab shows the healthy organ. */
    applyEffects: function () {
      const on = App.tab === 'effects' && App.active === this.key;
      const t = on ? strengthOf(App.years, App.substances.size) : 0;
      const tint = new THREE.Color(TINT_HEX[phaseOf(App.years)]);
      this.meshes.forEach((n) => [].concat(n.material).forEach((m) => {
        if (!m.userData.base) m.userData.base = { color: m.color ? m.color.clone() : null, rough: m.roughness };
        const b = m.userData.base;
        if (b.color) m.color.copy(b.color).lerp(tint, Math.min(0.85, t * 1.15));
        if (b.rough !== undefined) m.roughness = Math.min(1, b.rough + 0.5 * t);
      }));
      this.modelEl.object3D.scale.setScalar(1 + (this.organ.sizeShift || 0) * t);
    }
  });

  /* ------------------------------------------------- 5 staging + part labels */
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
      const side = s.left > innerWidth * 0.3 && s.height > innerHeight * 0.5;   // landscape phone layout
      return { x0: 0, x1: side ? s.left : innerWidth, y0: top, y1: side ? innerHeight : (s.height ? s.top : innerHeight) };
    },
    layout(cam) {
      if (!this.group) return;
      // A-Frame's default near plane (0.005) leaves too little depth precision at this distance: surfaces flicker.
      if (cam.near < 10) { cam.near = 10; cam.updateProjectionMatrix(); }
      const a = this.area();
      const pxPerUnit = innerHeight / (2 * this.D * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
      const w = a.x1 - a.x0, h = a.y1 - a.y0;
      this.group.scale.setScalar(Math.max(1, Math.min(h * 0.84 / FIT_LIMITS.h, w * (w < 380 ? 0.58 : w < 600 ? 0.64 : 0.72) / FIT_LIMITS.w) / pxPerUnit));
      this.group.position.set(((a.x0 + a.x1) / 2 - innerWidth / 2) / pxPerUnit, (innerHeight / 2 - (a.y0 + a.y1) / 2) / pxPerUnit, -this.D);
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
      const st = App.tab === 'quiz' ? Quiz.state() : null;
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
      const GAP = 37, colL = Math.max(a.x0 + 8, cx - 300), colR = Math.min(a.x1 - 8, cx + 300);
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

  AFRAME.registerSystem('organ-stage', {
    tock: function (t) {
      const cam = this.el.camera;
      if (!cam || App.screen !== 'organ') return;
      if (!App.anchored) Stage.layout(cam);
      Labels.tick(cam, t);
    }
  });

  /* -------------------------------------------------------------- 6 gestures */
  // One pointer = rotate, two pointers = pinch-zoom, wheel = zoom. Panels are ignored; pins are not.
  const G = { pts: new Map(), moved: 0, rotated: 0, pinchD: 0, scale0: 1, pinched: false };
  const inUi = (t) => !!(t && t.closest && t.closest('.ui, .home, .game'));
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

  /* ---------------------------------------------------------------- 7 panels */
  const Parts = {
    select(id) {
      App.part = App.part === id ? null : id;
      const pv = activePivot(), h = activeOrgan().hotspots.find((x) => x.id === App.part);
      if (h) {
        pv.turnTo(THREE.MathUtils.degToRad(h.view !== undefined ? h.view : activeOrgan().yaw || 0));
        Log.add('hotspot_tap', App.active, { id: h.id });
        setSheet(true);
      }
      Parts.render(); Labels.style();
    },
    render() {
      const o = activeOrgan(), box = $('partsPanel');
      const focused = document.activeElement && document.activeElement.dataset.part;
      const old = box.querySelector('.chips'), scrolled = old ? old.scrollLeft : 0;
      box.textContent = '';
      const chips = el('div', { className: 'chips chips--scroll' });
      o.hotspots.forEach((h) => {
        const b = button(h.name, 'chip', () => Parts.select(h.id));
        b.dataset.part = h.id;
        b.setAttribute('aria-pressed', String(App.part === h.id));
        chips.appendChild(b);
      });
      box.appendChild(chips);
      const h = o.hotspots.find((x) => x.id === App.part);
      const out = el('div', { className: h ? 'note' : 'hint' }, h
        ? [el('h3', { textContent: h.name }), el('p', { textContent: h.note })]
        : ['Choose a part to see what it does. Drag the organ to turn it, pinch to zoom.']);
      out.setAttribute('aria-live', 'polite');
      box.appendChild(out);
      chips.scrollLeft = scrolled;
      const chosen = chips.querySelector('[aria-pressed="true"]');
      if (chosen) chips.scrollLeft = chosen.offsetLeft - (chips.clientWidth - chosen.offsetWidth) / 2;
      if (focused) { const b = box.querySelector('[data-part="' + focused + '"]'); if (b) b.focus({ preventScroll: true }); }
    }
  };

  const Effects = {
    render() {
      const o = activeOrgan(), subs = D.SUBSTANCES.filter((s) => App.substances.has(s.id));
      const names = subs.map((s) => s.id.toLowerCase()).join(' and ');
      $('chips').querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(App.substances.has(b.dataset.s))));
      $('yearsOut').textContent = yearsText(App.years);
      $('years').value = App.years;
      $('years').setAttribute('aria-valuetext', yearsText(App.years));

      const box = $('effectsBody'); box.textContent = '';
      if (App.years === 0) {
        box.appendChild(el('h3', { textContent: 'Healthy ' + lower(o.name) }));
        box.appendChild(el('p', { textContent: 'Slide to see what years of ' + names + ' use can do.' }));
      } else {
        const ph = D.PHASES[phaseOf(App.years)];
        box.appendChild(el('h3', { textContent: ph.label + ' changes (' + ph.range + ')' }));
        box.appendChild(el('ul', {}, o.phases[phaseOf(App.years)].map((t) => el('li', { textContent: t }))));
        subs.forEach((s) => box.appendChild(el('p', {}, [el('b', { textContent: s.id + ': ' }), o.mechanisms[s.id]])));
        box.appendChild(el('p', { textContent: 'Harm builds up over time. Never starting is safest, and getting help to stop is worth it at any age.' }));
        box.appendChild(el('p', { className: 'fine', textContent: 'Colour and size changes on the model are illustrative, not a prediction for any person.' }));
      }
      const pv = activePivot(); if (pv) pv.applyEffects();
    }
  };

  /** Quiz: find each part on the model, then recall questions. Missed items can be practised again. */
  const Quiz = {
    state() { return App.quiz[App.active] || this.start(); },
    allItems() {
      const o = activeOrgan();
      return shuffled(o.hotspots.map((h) => ({ type: 'find', id: h.id, text: h.name }))).slice(0, FIND_PER_ROUND)
        .concat(o.cards.map((c, i) => ({ type: 'recall', card: i, q: c.q, a: c.a, text: c.q })));
    },
    start(items) {
      const prev = App.quiz[App.active];
      return (App.quiz[App.active] = { items: items || this.allItems(), i: 0, missed: [], picked: null, revealed: false,
        shownAt: performance.now(), logged: false, best: prev ? prev.best : null });
    },
    current() { const s = this.state(); return s.items[s.i] || null; },
    restart(items) { this.start(items); this.show(); },
    pick(id) {
      const s = this.state(), q = this.current();
      if (!q || q.type !== 'find' || s.picked) return;
      s.picked = id;
      const ok = id === q.id;
      if (!ok) {
        s.missed.push(q);
        const h = activeOrgan().hotspots.find((x) => x.id === q.id);
        activePivot().turnTo(THREE.MathUtils.degToRad(h.view !== undefined ? h.view : activeOrgan().yaw || 0));
      }
      Log.add('find_answer', App.active, { target: q.id, picked: id, correct: ok, latency_ms: Math.round(performance.now() - s.shownAt) });
      setSheet(true); this.render(); Labels.style();
    },
    next() { const s = this.state(); s.i += 1; s.picked = null; s.revealed = false; s.shownAt = performance.now(); this.show(); },
    show() { this.render(); Labels.build(); $('panel').scrollTop = 0; $('panel').focus({ preventScroll: true }); },
    rate(ok) {
      const s = this.state(), q = this.current();
      Log.add('card_rating', App.active, { card: q.card, recalled: ok });
      if (!ok) s.missed.push(q);
      this.next();
    },
    render() {
      const o = activeOrgan(), s = this.state(), q = this.current(), box = $('quizPanel');
      box.textContent = '';
      if (!q) return this.renderDone(o, s, box);
      box.appendChild(el('p', { className: 'quiz-meta', textContent: 'Question ' + (s.i + 1) + ' of ' + s.items.length }));

      if (q.type === 'find') {
        box.appendChild(el('p', { className: 'quiz-q', textContent: 'Tap the ' + lower(q.text) + ' on the 3D ' + lower(o.name) }));
        if (!s.picked) { box.appendChild(el('p', { className: 'hint', textContent: 'Faded points are on the far side. Drag to turn the organ.' })); return; }
        const h = o.hotspots.find((x) => x.id === q.id), ok = s.picked === q.id;
        const tapped = o.hotspots.find((x) => x.id === s.picked);
        const a = el('p', { className: 'quiz-a' + (ok ? '' : ' is-bad') }, [
          el('b', { textContent: ok ? 'Correct. ' : 'You tapped the ' + lower(tapped.name) + '. The ' + lower(h.name) + ' is now marked green. ' }), h.note]);
        a.setAttribute('role', 'status');
        box.appendChild(a);
        box.appendChild(button('Next', 'btn btn--primary btn--wide', () => this.next()));
        return;
      }
      box.appendChild(el('p', { className: 'quiz-q', textContent: q.q }));
      if (!s.revealed) {
        box.appendChild(button('Reveal answer', 'btn btn--primary btn--wide', () => {
          s.revealed = true;
          Log.add('card_reveal', App.active, { card: q.card, latency_ms: Math.round(performance.now() - s.shownAt) });
          this.render();
          $('panel').focus({ preventScroll: true });
        }));
        return;
      }
      const a = el('p', { className: 'quiz-a', textContent: q.a });
      a.setAttribute('role', 'status');
      box.appendChild(a);
      box.appendChild(el('div', { className: 'row' }, [
        button('I missed it', 'btn', () => this.rate(false)),
        button('I knew it', 'btn btn--primary', () => this.rate(true))]));
    },
    renderDone(o, s, box) {
      const total = s.items.length, got = total - s.missed.length;
      if (!s.logged) {
        s.logged = true;
        Log.add('deck_done', o.key, { recalled: got, total: total });
        if (total === roundSize(o)) s.best = Math.max(s.best || 0, got);   // full rounds only
      }
      box.appendChild(el('p', { className: 'quiz-q', textContent: got + ' of ' + total + ' right' }));
      if (s.missed.length) {
        box.appendChild(el('p', { className: 'quiz-meta', textContent: 'Worth another look' }));
        box.appendChild(el('ul', { className: 'missed' }, s.missed.map((m) => el('li', { textContent: m.text }))));
        box.appendChild(el('div', { className: 'row' }, [
          button('Start over', 'btn', () => this.restart()),
          button('Practise missed', 'btn btn--primary', () => this.restart(s.missed.slice()))]));
      } else {
        box.appendChild(el('div', { className: 'row' }, [
          button('Start over', 'btn', () => this.restart()),
          button('Pick another organ', 'btn btn--primary', goBack)]));
      }
    }
  };

  function setSheet(open) {
    App.sheetOpen = open;
    $('sheet').classList.toggle('is-closed', !open);
    const b = $('sheetToggle');
    b.setAttribute('aria-expanded', String(open));
    b.setAttribute('aria-label', open ? 'Hide panel' : 'Show panel');
  }

  function setTab(tab, silent) {
    App.tab = tab;
    document.querySelectorAll('.tabs [role=tab]').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
      if (on) $('panel').setAttribute('aria-labelledby', b.id);
    });
    ['parts', 'effects', 'quiz'].forEach((t) => { $(t + 'Panel').hidden = t !== tab; });
    if (!silent) { Log.add('mode', App.active, { mode: tab }); setSheet(true); }
    const pv = activePivot(); if (pv) pv.applyEffects();
    if (tab === 'parts') Parts.render();
    else if (tab === 'effects') Effects.render();
    else { Quiz.state().shownAt = performance.now(); Quiz.render(); }
    Labels.build();
    $('panel').scrollTop = 0;
  }

  /** One line under the organ's name: loading, error, or what the camera is doing. */
  function renderStatus() {
    const st = App.modelStatus[App.active];
    $('retryBtn').hidden = !(App.screen === 'organ' && st === 'error');
    let msg = '';
    if (App.screen === 'organ') {
      if (st === 'loading') msg = 'Loading 3D model';
      else if (st === 'error') msg = 'The 3D model did not load';
      else if (App.camera === 'on') msg = App.anchored ? 'On your card' : 'Card out of view. Scan any card.';
    }
    $('organSub').textContent = msg;
  }

  /* ----------------------------------------------- 8 screens + card tracking */
  let lostTimer = null, scanTimer = null;

  function setScreen(name) {
    App.screen = name;
    document.body.dataset.screen = name;
    document.body.dataset.ar = App.camera === 'on' ? 'on' : 'off';
    $('home').hidden = name !== 'home';
    $('scan').hidden = name !== 'scan';
    $('game').hidden = name !== 'game';
    $('topbar').hidden = name === 'home';
    $('sheet').hidden = name !== 'organ';
    $('resetViewBtn').hidden = name !== 'organ';
    if (name !== 'organ') Labels.build();
    if (name === 'scan') $('organName').textContent = 'Scan a card';
    if (name === 'game') $('organName').textContent = 'Challenge';
    clearTimeout(scanTimer);
    if (name === 'scan') {
      $('scanMsg').textContent = 'Fit the whole card inside the frame';
      scanTimer = setTimeout(() => { $('scanMsg').textContent = 'Still looking. Lay the card flat, move closer and avoid glare.'; }, SCAN_TIP_MS);
    }
    renderStatus(); debugHud();
  }

  /** Show an organ. anchored = its card is being tracked right now. */
  function openOrgan(key, anchored) {
    const prev = activePivot(), changed = App.active !== key, pv = App.pivots[key];
    if (!pv) return;
    if (prev && changed) { prev.el.object3D.visible = false; prev.turn = null; }
    App.active = key;
    App.anchored = anchored;
    Stage.place(pv, anchored);
    if (changed) {
      App.part = null;
      App.years = 0;
      if (!App.chipsTouched) App.substances = new Set([D.ORGANS[key].primary]);
      pv.view.yaw = pv.baseYaw; pv.view.pitch = 0; pv.view.scale = 1; pv.applyView();
    }
    const entering = App.screen !== 'organ';
    if (entering) setScreen('organ');
    if (changed || entering) {
      $('organName').textContent = D.ORGANS[key].name;
      Log.add('organ_open', key, { via: anchored ? 'card' : 'list' });
      setTab(App.tab, true);
    }
    pv.load();
    renderStatus(); debugHud();
  }

  function onFound(key) {
    App.visible.add(key);
    if (App.camera !== 'on' || App.screen === 'home') return;
    clearTimeout(lostTimer);
    Log.add('target_found', key);
    openOrgan(key, true);
  }
  function onLost(key) {
    App.visible.delete(key);
    if (App.camera !== 'on' || App.screen === 'home') return;
    Log.add('target_lost', key);
    if (App.active !== key) return debugHud();
    clearTimeout(lostTimer);
    // Keep the organ on screen after its card leaves, so notes and quiz answers are never interrupted.
    lostTimer = setTimeout(() => { if (App.active === key && !App.visible.has(key)) openOrgan(key, false); }, LOST_GRACE_MS);
  }

  function goHome() {
    clearTimeout(lostTimer);
    stopCamera();
    const pv = activePivot(); if (pv) pv.el.object3D.visible = false;
    App.active = null; App.anchored = false;
    G.pts.clear();
    setScreen('home');
    renderDeck(); refreshLogTools();
    $('challengeBtn').textContent = App.challengeBest !== undefined ? 'Play the challenge (best: ' + App.challengeBest + ' of ' + D.LIST.length + ' organs)' : 'Play the challenge';
  }
  // Leaving home adds one history entry, so the phone's Back button returns here instead of closing the site.
  function leaveHome() { if (!history.state || !history.state.organoar) history.pushState({ organoar: true }, ''); }
  function goBack() { if (history.state && history.state.organoar) history.back(); else goHome(); }

  // Shared with js/challenge.js
  App.kit = { el: el, button: button, shuffled: shuffled, Log: Log, goBack: goBack, openGame: function () { leaveHome(); setScreen('game'); } };

  function debugHud() {
    if (!DEBUG) return;
    const d = $('debug'); d.hidden = false;
    d.textContent = 'screen: ' + App.screen + '  camera: ' + App.camera + '\nactive: ' + (App.active || '-') + (App.anchored ? ' (on card)' : '') +
      '\nvisible: ' + [...App.visible].map((k) => D.ORGANS[k].targetIndex + '=' + k).join(',') + '\nmodels: ' + JSON.stringify(App.modelStatus);
  }

  /* ---------------------------------------------------------------- 9 camera */
  let startTimer = null;
  const arSystem = () => document.querySelector('a-scene').systems['mindar-image-system'];

  function homeStatus(msg, isError) {
    const s = $('homeStatus'); s.textContent = msg || ''; s.classList.toggle('is-error', !!isError);
  }
  function resetStartButton() { const b = $('startBtn'); b.disabled = false; b.textContent = 'Scan a card'; }
  function failStart(msg) {
    clearTimeout(startTimer);
    App.camera = 'off';
    document.querySelectorAll('body > video').forEach((v) => v.remove());
    resetStartButton(); homeStatus(msg + ' You can still pick an organ below.', true);
  }

  function startCamera() {
    if (App.camera !== 'off') return;
    if (!window.isSecureContext) return failStart('The camera only works on the HTTPS address of this page.');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return failStart('This browser cannot use the camera. Try Chrome or Safari.');
    if (!arSystem()) return failStart('The card scanner did not load. Check your connection and reload the page.');
    App.camera = 'starting';
    const b = $('startBtn'); b.disabled = true; b.textContent = 'Starting camera';
    homeStatus('Allow the camera if your phone asks.');
    startTimer = setTimeout(() => homeStatus('This is taking a while. If nothing happens, reload the page.', true), 25000);
    const scene = document.querySelector('a-scene');
    const go = () => arSystem().start();
    if (scene.hasLoaded) go(); else scene.addEventListener('loaded', go, { once: true });
  }

  function onCameraReady() {
    if (App.camera !== 'starting') return;
    clearTimeout(startTimer);
    App.camera = 'on';
    resetStartButton(); homeStatus('');
    Log.add('session_start', null, { ua: navigator.userAgent.slice(0, 80) });
    if (App.screen !== 'home') { stopCamera(); return setScreen(App.screen); }   // an organ was opened while waiting
    leaveHome();
    setScreen('scan');
  }

  function stopCamera() {
    if (App.camera !== 'on') return;       // while 'starting', onCameraReady decides
    App.camera = 'off';
    try { arSystem().stop(); } catch (e) { console.warn('OrganoAR: camera stop', e); }
    // MindAR leaves targets marked as visible; clear them so the next scan reports "found" again.
    D.LIST.forEach((o) => { const t = $('target' + o.targetIndex); if (t.object3D.visible) t.components['mindar-image-target'].updateWorldMatrix(null); });
    App.visible.clear();
  }

  /* -------------------------------------------------------------- 10 start-up */
  function renderDeck() {
    const deck = $('deck'); deck.textContent = '';
    D.LIST.forEach((o) => {
      const s = App.quiz[o.key], total = roundSize(o);
      const b = el('button', { type: 'button', className: 'organ-card', onclick: () => { leaveHome(); openOrgan(o.key, false); $('organName').focus(); } }, [
        el('img', { src: o.thumb, alt: '', width: 240, height: 240 }),
        el('b', { textContent: o.name }),
        el('span', { textContent: s && s.best !== null ? 'Best quiz: ' + s.best + ' of ' + total : o.hotspots.length + ' parts, ' + total + ' questions' })]);
      b.dataset.organ = o.key;
      deck.appendChild(el('li', {}, [b]));
    });
  }
  function refreshLogTools() {
    const n = Log.read().length;
    $('logTools').hidden = n === 0;
    if (n) $('exportBtn').textContent = 'Export session log (CSV, ' + n + ' events)';
  }

  document.addEventListener('DOMContentLoaded', () => {
    // One MindAR target per organ. The mapping comes from js/data.js only.
    const scene = document.querySelector('a-scene');
    scene.setAttribute('organ-stage', '');
    D.LIST.forEach((o) => {
      const t = el('a-entity', { id: 'target' + o.targetIndex });
      t.setAttribute('mindar-image-target', 'targetIndex: ' + o.targetIndex);
      t.addEventListener('targetFound', () => onFound(o.key));
      t.addEventListener('targetLost', () => onLost(o.key));
      const p = document.createElement('a-entity');
      p.setAttribute('organ-pivot', 'organ: ' + o.key);
      t.appendChild(p);
      scene.appendChild(t);
    });
    scene.addEventListener('arReady', onCameraReady);
    scene.addEventListener('arError', (e) => failStart(e.detail && e.detail.error === 'VIDEO_FAIL'
      ? 'The camera is blocked or in use. Allow it in your browser settings, then try again.'
      : 'The card scanner could not start. Reload the page and try again.'));

    // Home
    renderDeck(); refreshLogTools();
    $('startBtn').addEventListener('click', startCamera);
    $('consent').addEventListener('change', (e) => { Log.enabled = e.target.checked; });
    $('exportBtn').addEventListener('click', () => Log.download());
    $('clearBtn').addEventListener('click', () => { Log.clear(); refreshLogTools(); });

    // Navigation
    $('backBtn').addEventListener('click', goBack);
    $('scanBrowse').addEventListener('click', goBack);
    window.addEventListener('popstate', () => { if (App.screen !== 'home') goHome(); });
    if (history.state && history.state.organoar) history.replaceState(null, '');   // reloaded mid-session

    // Organ view
    $('resetViewBtn').addEventListener('click', () => { activePivot().resetView(); Log.add('reset_view', App.active); });
    $('retryBtn').addEventListener('click', () => activePivot().load());
    $('sheetToggle').addEventListener('click', () => setSheet(!App.sheetOpen));
    const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => setTab(b.dataset.tab));
      b.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
        const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); setTab(n.dataset.tab);
      });
    });

    // Effects controls
    D.SUBSTANCES.forEach((s) => {
      const b = button(s.id, 'chip', () => {
        App.chipsTouched = true;
        if (!App.substances.has(s.id)) App.substances.add(s.id);
        else if (App.substances.size > 1) App.substances.delete(s.id);     // keep at least one
        Log.add('substance', App.active, { selected: [...App.substances] });
        Effects.render();
      });
      b.dataset.s = s.id;
      $('chips').appendChild(b);
    });
    let sliderTimer;
    $('years').addEventListener('input', (e) => {
      App.years = parseInt(e.target.value, 10);
      Effects.render();
      clearTimeout(sliderTimer);
      const key = App.active;
      sliderTimer = setTimeout(() => Log.add('timeline', key, { years: App.years }), 600);
    });
  });
})();
