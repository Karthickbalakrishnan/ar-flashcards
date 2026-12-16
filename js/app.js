/* ==========================================================================
   OrganoAR — app logic
   Sections: 1 helpers · 2 research log · 3 state · 4 A-Frame component
             5 gestures · 6 UI rendering · 7 targets · 8 start-up
   ========================================================================== */
(function () {
  'use strict';

  const D = window.ORGANOAR;
  const $ = (id) => document.getElementById(id);
  const DEBUG = new URLSearchParams(location.search).has('debug');
  const FIT_LIMITS = { w: 0.95, h: 1.15, d: 0.9 };   // card is 1 × 1.25 units
  const LOG_KEY = 'organoar.log.v1';
  const REDUCED_MOTION = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- 1 helpers */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const phaseOf = (years) => (years >= 10 ? 'late' : years >= 3 ? 'mid' : 'early');
  // Bounded, smooth 0–100 score: more years and more substances → higher, never above 100.
  const impactOf = (years, nSubstances) => Math.round(100 * (1 - Math.exp(-(years * Math.max(1, nSubstances)) / 18)));
  const levelOf = (impact) => (impact >= 67 ? 'high' : impact >= 34 ? 'mid' : 'low');
  const yearsText = (y) => y + (y === 1 ? ' year' : ' years');
  function el(tag, props, children) {
    const n = document.createElement(tag);
    Object.assign(n, props || {});
    (children || []).forEach((c) => n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return n;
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
    active: null,                 // organ key currently in view
    visible: new Set(),           // organ keys whose card is currently tracked
    mode: 'explore',              // 'explore' | 'recall'
    years: 1,
    substances: new Set(),
    chipsTouched: false,
    hotspot: null,
    infoOpen: true,
    recall: {},                   // organ key → {i, results[], revealed, shownAt}
    modelStatus: {},              // organ key → idle | loading | ready | error
    pivots: {}                    // organ key → component instance
  };
  window.OrganoApp = App;
  const effectState = () => ({ years: App.years, n: Math.max(1, App.substances.size) });

  /* --------------------------------------------------- 4 A-Frame component */
  // Tint target per phase (schematic pathology colours blended into the model's own colours).
  const PHASE_TINT = {};
  function tintFor(phase) {
    if (!PHASE_TINT.early) {
      PHASE_TINT.early = new THREE.Color(0xd9a441);
      PHASE_TINT.mid = new THREE.Color(0x8b4513);
      PHASE_TINT.late = new THREE.Color(0x2e2222);
    }
    return PHASE_TINT[phase];
  }

  AFRAME.registerComponent('organ-pivot', {
    schema: { organ: { type: 'string' } },

    init: function () {
      this.organ = D.ORGANS[this.data.organ];
      this.status = 'idle';
      this.unit = 1;
      this.hotspots = [];
      this.baseYaw = THREE.MathUtils.degToRad(this.organ.yaw || 0);
      this.view = { yaw: this.baseYaw, pitch: 0, scale: 1 };

      this.el.object3D.position.set(0, 0.05, 0.4);        // float just above the card
      this.modelEl = document.createElement('a-entity');
      this.el.appendChild(this.modelEl);

      this.modelEl.addEventListener('model-loaded', () => this.onLoaded());
      this.modelEl.addEventListener('model-error', () => this.setStatus('error'));
      App.pivots[this.data.organ] = this;
      this.applyView();
    },

    setStatus: function (s) {
      this.status = s;
      App.modelStatus[this.data.organ] = s;
      if (App.active === this.data.organ) UI.renderSub();
      Log.add('model_' + s, this.data.organ, { ms: Math.round(performance.now() - (this.t0 || performance.now())) });
    },

    /** Lazy: called the first time this card is seen (models are 4–23 MB each). */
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
      const fit = OrganoFit.fit(mesh, FIT_LIMITS, this.organ.fit);
      this.unit = fit.unit;
      this.buildHotspots();
      this.setStatus('ready');
      this.applyEffects();
      this.setHotspotsVisible(App.mode === 'explore');
    },

    buildHotspots: function () {
      this.hotspots.forEach((h) => h.el.remove());
      this.hotspots = [];
      this.organ.hotspots.forEach((data) => {
        const g = document.createElement('a-entity');
        g.setAttribute('position', { x: data.pos[0] * this.unit, y: data.pos[1] * this.unit, z: data.pos[2] * this.unit });

        const halo = document.createElement('a-sphere');
        halo.setAttribute('radius', 0.036);
        halo.setAttribute('material', 'shader: flat; color: #ffffff; opacity: 0.55; transparent: true');
        if (!REDUCED_MOTION) {
          halo.setAttribute('animation', 'property: scale; from: 1 1 1; to: 1.6 1.6 1.6; dir: alternate; loop: true; dur: 800; easing: easeInOutSine');
        }
        const dot = document.createElement('a-sphere');
        dot.setAttribute('radius', 0.022);
        dot.setAttribute('material', 'shader: flat; color: #0ea5e9');

        // Generous invisible hit-target: dots themselves are too small for a fingertip.
        const hit = document.createElement('a-sphere');
        hit.setAttribute('radius', 0.06);
        hit.setAttribute('class', 'clickable');
        hit.setAttribute('material', 'opacity: 0; transparent: true; depthWrite: false');
        hit.addEventListener('click', () => {
          if (G.moved > 12 || App.mode !== 'explore') return;   // ignore drags and Recall mode
          UI.selectHotspot(data);
        });

        g.appendChild(halo); g.appendChild(dot); g.appendChild(hit);
        this.modelEl.appendChild(g);
        this.hotspots.push({ data: data, el: g, dot: dot });
      });
    },

    setHotspotsVisible: function (v) {
      this.hotspots.forEach((h) => h.el.setAttribute('visible', v));
    },

    highlight: function (id) {
      this.hotspots.forEach((h) => h.dot.setAttribute('material', 'color', h.data.id === id ? '#f59e0b' : '#0ea5e9'));
    },

    applyView: function () {
      const o = this.el.object3D;
      o.rotation.set(this.view.pitch, this.view.yaw, 0);
      o.scale.setScalar(this.view.scale);
    },
    resetView: function () {
      this.view.yaw = this.baseYaw; this.view.pitch = 0; this.view.scale = 1;
      this.applyView();
    },

    /** Schematic visual change: tint toward pathology colour, roughen, optional atrophy/dilation. */
    applyEffects: function () {
      const mesh = this.modelEl.getObject3D('mesh');
      if (!mesh) return;
      const s = effectState();
      const t = impactOf(s.years, s.n) / 100;
      const tint = tintFor(phaseOf(s.years));
      mesh.traverse((n) => {
        if (!n.isMesh || !n.material) return;
        (Array.isArray(n.material) ? n.material : [n.material]).forEach((m) => {
          if (!m.userData.base) m.userData.base = { color: m.color ? m.color.clone() : null, rough: m.roughness };
          const b = m.userData.base;
          if (m.color && b.color) m.color.copy(b.color).lerp(tint, Math.min(0.85, t * 1.15));
          if (b.rough !== undefined) m.roughness = Math.min(1, b.rough + 0.5 * t);
        });
      });
      this.modelEl.object3D.scale.setScalar(1 + (this.organ.sizeShift || 0) * t);
    }
  });

  /* -------------------------------------------------------------- 5 gestures */
  // One pointer = rotate, two pointers = pinch-zoom, wheel = zoom (desktop testing). Ignores UI.
  const G = { pts: new Map(), moved: 0, rotated: 0, pinchD: 0, scale0: 1, pinched: false };
  const activePivot = () => (App.active ? App.pivots[App.active] : null);
  const inUi = (t) => !!(t && t.closest && t.closest('.ui, .gate'));
  const pinchDist = () => { const p = [...G.pts.values()]; return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); };

  document.addEventListener('pointerdown', (e) => {
    if (inUi(e.target) || !activePivot()) return;
    G.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (G.pts.size === 1) { G.moved = 0; G.rotated = 0; G.pinched = false; }
    if (G.pts.size === 2) { G.pinchD = pinchDist(); G.scale0 = activePivot().view.scale; }
  });
  document.addEventListener('pointermove', (e) => {
    const p = G.pts.get(e.pointerId), pv = activePivot();
    if (!p || !pv) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (G.pts.size === 1) {
      pv.view.yaw += dx * 0.01;
      pv.view.pitch = clamp(pv.view.pitch + dy * 0.008, -1.1, 1.1);
      G.moved += Math.abs(dx) + Math.abs(dy);
      G.rotated += Math.abs(dx) * 0.01;
    } else if (G.pts.size === 2 && G.pinchD) {
      pv.view.scale = clamp(G.scale0 * (pinchDist() / G.pinchD), 0.5, 2.2);
      G.pinched = true;
    }
    pv.applyView();
  });
  function endPointer(e) {
    if (!G.pts.delete(e.pointerId)) return;
    if (G.pts.size === 0) {
      const o = App.active;
      if (G.pinched) Log.add('pinch_zoom', o, { scale: +activePivot().view.scale.toFixed(2) });
      else if (G.moved > 12) Log.add('rotate', o, { degrees: Math.round(G.rotated * 180 / Math.PI) });
    }
    if (G.pts.size < 2) G.pinchD = 0;
  }
  document.addEventListener('pointerup', endPointer);
  document.addEventListener('pointercancel', endPointer);
  document.addEventListener('wheel', (e) => {
    const pv = activePivot();
    if (!pv || inUi(e.target)) return;
    pv.view.scale = clamp(pv.view.scale * (e.deltaY < 0 ? 1.08 : 0.92), 0.5, 2.2);
    pv.applyView();
  }, { passive: true });

  /* ------------------------------------------------------------ 6 UI render */
  const UI = {
    renderSub() {
      const k = App.active; if (!k) return;
      const st = App.modelStatus[k] || 'idle';
      let msg;
      if (st === 'loading') msg = 'Loading 3D model…';
      else if (st === 'error') msg = 'Model failed to load. Check your connection.';
      else msg = App.mode === 'explore' ? 'Drag · pinch · tap the dots' : 'Answer from memory, then reveal';
      $('organSub').textContent = msg;
    },

    renderChips() {
      const box = $('chips'); box.textContent = '';
      D.SUBSTANCES.forEach((s) => {
        const b = el('button', { type: 'button', className: 'chip' });
        b.dataset.s = s.id;
        b.setAttribute('aria-pressed', String(App.substances.has(s.id)));
        b.appendChild(el('span', { textContent: s.icon + ' ' }));
        b.appendChild(document.createTextNode(s.id));
        box.appendChild(b);
      });
    },

    renderInfo() {
      const o = D.ORGANS[App.active]; if (!o) return;
      const phase = phaseOf(App.years);
      const subs = D.SUBSTANCES.filter((s) => App.substances.has(s.id));
      const impact = impactOf(App.years, subs.length);
      const lvl = levelOf(impact);

      const badge = $('phaseBadge');
      badge.textContent = D.PHASES[phase].label + ' · ' + D.PHASES[phase].range;
      badge.title = D.PHASES[phase].label + ' phase (' + D.PHASES[phase].range + ' of exposure)';
      badge.className = 'badge is-' + phase;

      const pill = $('impactPill');
      pill.textContent = 'Impact ' + impact + '/100';
      pill.title = 'Illustrative impact index (0–100)';
      pill.className = 'pill is-' + lvl;
      $('impactBar').className = 'bar is-' + lvl;
      $('impactBar').firstElementChild.style.width = impact + '%';

      const ul = $('symptoms'); ul.textContent = '';
      o.phases[phase].forEach((t) => ul.appendChild(el('li', { textContent: t })));

      const mech = $('mechanisms'); mech.textContent = '';
      subs.forEach((s) => mech.appendChild(el('li', {}, [el('b', { textContent: s.id + ': ' }), o.mechanisms[s.id]])));

      $('yearsOut').textContent = yearsText(App.years);
      $('years').setAttribute('aria-valuetext', yearsText(App.years));

      const hs = App.hotspot;
      $('hotspotBox').hidden = !hs;
      if (hs) { $('hsName').textContent = hs.name; $('hsNote').textContent = hs.note; }

      const pv = App.pivots[App.active];
      if (pv) pv.applyEffects();
    },

    selectHotspot(h) {
      App.hotspot = h;
      if (!App.infoOpen) UI.setInfoOpen(true);
      const pv = activePivot(); if (pv) pv.highlight(h.id);
      Log.add('hotspot_tap', App.active, { id: h.id });
      UI.renderInfo();
    },

    setInfoOpen(open) {
      App.infoOpen = open;
      $('infoBody').hidden = !open;
      const b = $('infoToggle');
      b.setAttribute('aria-expanded', String(open));
      b.setAttribute('aria-label', open ? 'Hide details' : 'Show details');
      b.textContent = open ? '▾' : '▴';
    },

    renderRecall() {
      const o = D.ORGANS[App.active]; if (!o) return;
      const st = App.recall[o.key] || (App.recall[o.key] = { i: 0, results: [], revealed: false, shownAt: performance.now() });
      const box = $('recallPanel'); box.textContent = '';
      const total = o.cards.length;

      if (st.i >= total) {
        const got = st.results.filter(Boolean).length;
        if (!st.doneLogged) { st.doneLogged = true; Log.add('deck_done', o.key, { recalled: got, total: total }); }
        box.appendChild(el('div', { className: 'recall-summary' }, [
          el('div', { className: 'recall-meta', textContent: o.name + ' deck complete' }),
          el('strong', { textContent: got + ' of ' + total + ' recalled' }),
          Object.assign(el('button', { type: 'button', className: 'btn btn--primary', textContent: 'Practice again' }), {
            onclick: () => { st.i = 0; st.results = []; st.revealed = false; st.doneLogged = false; st.shownAt = performance.now(); UI.renderRecall(); }
          })
        ]));
        return;
      }

      const card = o.cards[st.i];
      box.appendChild(el('div', { className: 'recall-meta' }, [el('span', { textContent: o.name }), el('span', { textContent: 'Card ' + (st.i + 1) + ' of ' + total })]));
      box.appendChild(el('p', { className: 'recall-q', textContent: card.q }));

      if (!st.revealed) {
        box.appendChild(Object.assign(el('button', { type: 'button', className: 'btn btn--primary', textContent: 'Reveal answer' }), {
          onclick: () => {
            st.revealed = true;
            Log.add('card_reveal', o.key, { card: st.i, latency_ms: Math.round(performance.now() - st.shownAt) });
            UI.renderRecall();
          }
        }));
      } else {
        box.appendChild(el('p', { className: 'recall-a', textContent: card.a }));
        const rate = (ok) => () => {
          Log.add('card_rating', o.key, { card: st.i, recalled: ok });
          st.results.push(ok); st.i += 1; st.revealed = false; st.shownAt = performance.now();
          UI.renderRecall();
        };
        box.appendChild(el('div', { className: 'recall-actions' }, [
          Object.assign(el('button', { type: 'button', className: 'btn btn--warn', textContent: 'Review again' }), { onclick: rate(false) }),
          Object.assign(el('button', { type: 'button', className: 'btn btn--good', textContent: 'Got it' }), { onclick: rate(true) })
        ]));
      }
    },

    setMode(mode, silent) {
      App.mode = mode;
      $('modeExplore').setAttribute('aria-pressed', String(mode === 'explore'));
      $('modeRecall').setAttribute('aria-pressed', String(mode === 'recall'));
      $('infoCard').hidden = mode !== 'explore';           // never show answers while quizzing
      $('explorePanel').hidden = mode !== 'explore';
      $('recallPanel').hidden = mode !== 'recall';
      App.hotspot = null;
      const pv = activePivot();
      if (pv) { pv.setHotspotsVisible(mode === 'explore'); pv.highlight(null); }
      if (!silent) Log.add('mode', App.active, { mode: mode });
      if (mode === 'recall') { const st = App.recall[App.active]; if (st) st.shownAt = performance.now(); UI.renderRecall(); }
      else UI.renderInfo();
      UI.renderSub();
    },

    showOrgan(key) {
      const o = D.ORGANS[key];
      $('scanHint').hidden = true;
      $('topbar').hidden = false;
      $('dock').hidden = false;
      $('organName').textContent = o.name;
      UI.renderChips();
      UI.setMode(App.mode, true);
      UI.renderSub();
    },
    hideOrgan() {
      $('topbar').hidden = true;
      $('dock').hidden = true;
      $('scanHint').hidden = false;
    }
  };

  /* ---------------------------------------------------------------- 7 targets */
  let lostTimer = null;

  function setActive(key) {
    if (App.active !== key) {
      const prev = activePivot(); if (prev) prev.highlight(null);
      App.active = key;
      App.hotspot = null;
      if (!App.chipsTouched) App.substances = new Set([D.ORGANS[key].primary]);
      const pv = App.pivots[key];
      if (pv) { pv.load(); pv.setHotspotsVisible(App.mode === 'explore'); }
      if (App.mode === 'recall' && App.recall[key]) App.recall[key].shownAt = performance.now();
    }
    UI.showOrgan(key);
    if (App.mode === 'explore') UI.renderInfo();
    debugHud();
  }
  function onFound(key) {
    clearTimeout(lostTimer);
    App.visible.add(key);
    Log.add('target_found', key);
    setActive(key);
  }
  function onLost(key) {
    App.visible.delete(key);
    Log.add('target_lost', key);
    if (App.active !== key) return debugHud();
    const next = [...App.visible].pop();
    if (next) return setActive(next);
    // Short grace period so tracking flicker doesn't make the panel flash off and on.
    lostTimer = setTimeout(() => {
      if (App.visible.size) return;
      App.active = null; App.hotspot = null;
      UI.hideOrgan(); debugHud();
    }, 900);
  }
  function debugHud() {
    if (!DEBUG) return;
    const d = $('debug'); d.hidden = false;
    d.textContent = 'active: ' + (App.active || '-') + '\nvisible: ' + [...App.visible].join(',') +
      '\nmodels: ' + JSON.stringify(App.modelStatus) + '\nmode: ' + App.mode;
  }

  /* ----------------------------------------------------------- 8 wire + start */
  function setGateStatus(msg, isError) {
    const s = $('gateStatus'); s.textContent = msg || ''; s.className = 'gate-status' + (isError ? ' is-error' : '');
  }
  function resetStartButton() {
    const b = $('startBtn'); b.disabled = false; b.textContent = 'Start AR';
  }
  function failStart(msg) {
    resetStartButton(); setGateStatus(msg, true);
  }

  function startAR() {
    Log.enabled = $('consent').checked;
    if (!window.isSecureContext) return failStart('Camera access needs HTTPS (or localhost). Open the HTTPS link of this page.');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return failStart('This browser cannot access the camera. Try Chrome or Safari.');
    try { if (!document.createElement('canvas').getContext('webgl')) throw 0; }
    catch (e) { return failStart('WebGL is unavailable on this device, so 3D cannot be shown.'); }

    const b = $('startBtn'); b.disabled = true;
    b.textContent = ''; b.appendChild(el('span', { className: 'spinner' })); b.appendChild(document.createTextNode('Starting camera…'));
    setGateStatus('Allow camera access if asked.');

    const scene = document.querySelector('a-scene');
    const timeout = setTimeout(() => failStart('Starting took too long. Check your connection and reload.'), 30000);
    scene.addEventListener('arReady', () => {
      clearTimeout(timeout);
      $('gate').hidden = true;
      $('scanHint').hidden = false;
      Log.add('session_start', null, { ua: navigator.userAgent.slice(0, 80) });
      debugHud();
    }, { once: true });
    scene.addEventListener('arError', (e) => {
      clearTimeout(timeout);
      const code = e && e.detail && e.detail.error;
      failStart(code === 'VIDEO_FAIL'
        ? 'Camera blocked or unavailable. Allow camera permission for this site in your browser settings, then try again.'
        : 'AR could not start. Reload the page and try again.');
    }, { once: true });

    const go = () => {
      if (scene.renderer) scene.renderer.setClearColor(0x000000, 0);
      const sys = scene.systems['mindar-image-system'];
      if (!sys) return failStart('The AR engine did not load. Check your connection and reload.');
      Promise.resolve(sys.start()).catch(() => failStart('AR could not start. Reload the page and try again.'));
    };
    if (scene.hasLoaded) go(); else scene.addEventListener('loaded', go, { once: true });
  }

  function refreshLogTools() {
    const n = Log.read().length;
    $('logTools').hidden = n === 0;
    if (n) $('exportBtn').textContent = 'Export session log (CSV, ' + n + ' events)';
  }

  document.addEventListener('DOMContentLoaded', () => {
    // Card → organ listeners
    D.LIST.filter((o) => o.available).forEach((o) => {
      const t = $('target' + o.targetIndex);
      if (!t) return console.warn('OrganoAR: no <a-entity id="target' + o.targetIndex + '"> for ' + o.key);
      t.addEventListener('targetFound', () => onFound(o.key));
      t.addEventListener('targetLost', () => onLost(o.key));
    });

    // Gate
    $('cardsAvail').textContent = 'Cards available: ' + D.LIST.filter((o) => o.available).map((o) => o.name).join(', ') +
      (D.LIST.some((o) => !o.available) ? ' (more coming)' : '');
    refreshLogTools();
    $('startBtn').addEventListener('click', startAR);
    $('exportBtn').addEventListener('click', () => Log.download());
    $('clearBtn').addEventListener('click', () => { Log.clear(); refreshLogTools(); });

    // Top bar
    $('modeExplore').addEventListener('click', () => App.mode !== 'explore' && UI.setMode('explore'));
    $('modeRecall').addEventListener('click', () => App.mode !== 'recall' && UI.setMode('recall'));
    $('resetViewBtn').addEventListener('click', () => { const pv = activePivot(); if (pv) { pv.resetView(); Log.add('reset_view', App.active); } });

    // Info card
    $('infoToggle').addEventListener('click', () => UI.setInfoOpen(!App.infoOpen));
    $('hsClose').addEventListener('click', () => { App.hotspot = null; const pv = activePivot(); if (pv) pv.highlight(null); UI.renderInfo(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && App.hotspot) $('hsClose').click(); });

    // Controls
    $('chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      const id = chip.dataset.s;
      App.chipsTouched = true;
      if (App.substances.has(id)) { if (App.substances.size > 1) App.substances.delete(id); }   // keep at least one
      else App.substances.add(id);
      chip.setAttribute('aria-pressed', String(App.substances.has(id)));
      Log.add('substance', App.active, { selected: [...App.substances] });
      UI.renderChips(); UI.renderInfo();
    });
    let sliderTimer;
    $('years').addEventListener('input', (e) => {
      App.years = parseInt(e.target.value, 10);
      UI.renderInfo();
      clearTimeout(sliderTimer);
      sliderTimer = setTimeout(() => Log.add('timeline', App.active, { years: App.years }), 600);
    });

    $('years').value = App.years;
  });
})();
