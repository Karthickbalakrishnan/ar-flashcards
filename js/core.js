/* OrganoAR core: shared state, helpers, research log and saved progress. © 2026 Karthick B. Educational use only.
   Every file in js/ is a plain script that adds to window.OA. Load order is set in index.html. */
window.OA = (function () {
  'use strict';
  const D = window.ORGANOAR;
  const $ = (id) => document.getElementById(id);

  /* ---- small helpers ---- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  function el(tag, props, children) {
    const n = document.createElement(tag);
    Object.assign(n, props || {});
    (children || []).forEach((c) => { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  const button = (text, cls, onclick) => el('button', { type: 'button', className: cls, textContent: text, onclick: onclick });
  const link = (text, href) => el('a', { href: href, textContent: text, target: '_blank', rel: 'noopener' });
  function shuffled(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const scripts = {};
  /** Loads a script once. A failed load can be tried again. */
  function loadScript(src) {
    return scripts[src] || (scripts[src] = new Promise((ok, fail) => {
      const s = el('script', { src: src, onload: ok, onerror: () => { s.remove(); delete scripts[src]; fail(new Error('Could not load ' + src)); } });
      document.head.appendChild(s);
    }));
  }
  /** Reads a short message to screen readers. */
  function announce(text) { $('live').textContent = ''; requestAnimationFrame(() => { $('live').textContent = text; }); }

  /* ---- years slider ---- */
  const phaseOf = (years) => (years >= 10 ? 'late' : years >= 3 ? 'mid' : 'early');
  // Schematic 0 to 1 strength of the visual change. Never shown as a number: it is not a measurement.
  const strengthOf = (years, nSubstances) => 1 - Math.exp(-(years * Math.max(1, nSubstances)) / 18);
  const yearsText = (y) => (y === 0 ? 'None' : y === 1 ? '1 year' : y >= 20 ? '20+ years' : y + ' years');

  /* ---- research log: opt-in, anonymous, kept in this browser, exported by the participant ---- */
  const LOG_KEY = 'organoar.log.v1';
  const Log = {
    sid: Math.random().toString(36).slice(2, 8),
    enabled: false,
    add(event, organ, detail) {
      if (!this.enabled) return;
      try {
        const all = this.read();
        all.push({ t: new Date().toISOString(), session: this.sid, event: event, organ: organ || '', detail: JSON.stringify(detail || {}) });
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

  /* ---- best scores, kept on this device only and separate from the research log ---- */
  const SAVE_KEY = 'organoar.progress.v1';
  const Progress = {
    data: { quiz: {}, challenge: null },
    load() {
      try {
        const d = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {};
        this.data = { quiz: d.quiz && typeof d.quiz === 'object' ? d.quiz : {}, challenge: Number.isFinite(d.challenge) ? d.challenge : null };
      } catch (e) { /* damaged or blocked storage: start fresh */ }
    },
    save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* scores last for this visit only */ } },
    quiz(key, score) { this.data.quiz[key] = Math.max(this.data.quiz[key] || 0, score); this.save(); },
    challenge(score) { this.data.challenge = Math.max(this.data.challenge || 0, score); this.save(); },
    clear() { this.data = { quiz: {}, challenge: null }; try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }
  };
  Progress.load();

  /* ---- state shared by all screens ---- */
  const App = {
    screen: 'home',               // 'home' | 'schools' | 'scan' | 'organ' | 'game'
    engine: 'idle',               // 3D engine: 'idle' | 'loading' | 'ready' | 'error'
    camera: 'off',                // 'off' | 'starting' | 'on'
    active: null,                 // organ key on screen
    anchored: false,              // true while the active organ sits on its card
    visible: new Set(),           // organ keys whose card is tracked right now
    tab: 'parts',                 // 'parts' | 'effects' | 'quiz'
    sheetOpen: true,
    years: 0,
    split: 0.5,                   // where the healthy | changed line sits, 0 to 1 across the free area
    substances: new Set(),
    chipsTouched: false,
    part: null,                   // selected hotspot id
    quiz: {},                     // organ key → quiz state (kept for this visit only)
    modelStatus: {},              // organ key → idle | loading | ready | error
    pivots: {}                    // organ key → component instance
  };
  window.OrganoApp = App;         // for tests and debugging

  return {
    D: D, App: App, Log: Log, Progress: Progress, $: $, el: el, button: button, link: link, clamp: clamp, lower: lower, shuffled: shuffled,
    loadScript: loadScript, announce: announce, phaseOf: phaseOf, strengthOf: strengthOf, yearsText: yearsText,
    organ: () => D.ORGANS[App.active],
    pivot: () => (App.active ? App.pivots[App.active] : null),
    neighbour: (step) => D.LIST[(D.LIST.findIndex((o) => o.key === App.active) + step + D.LIST.length) % D.LIST.length],
    reducedMotion: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)
  };
})();
