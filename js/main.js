/* OrganoAR screens and navigation. © 2026 Karthick B. Educational use only.
   The address says what is on screen: #lungs, #challenge, #schools. A teacher can share a link to one organ.
   Going deeper adds one history entry, so the phone's Back button returns to the home page. */
(function (OA) {
  'use strict';
  const { D, App, Log, $ } = OA;
  const { Engine, Stage, Labels } = OA.stage;
  const PAGES = { home: 'OrganoAR: see what smoking, alcohol and drugs do to the body', schools: 'For schools | OrganoAR', scan: 'Scan a card | OrganoAR', game: 'Challenge | OrganoAR' };

  function show(name) {
    App.screen = name;
    document.body.dataset.screen = name;
    document.body.dataset.ar = App.camera === 'on' ? 'on' : 'off';
    ['home', 'schools', 'scan', 'game'].forEach((id) => { $(id).hidden = name !== id; });
    $('topbar').hidden = name === 'home';
    $('sheet').hidden = name !== 'organ';
    $('resetViewBtn').hidden = $('nextOrgan').hidden = name !== 'organ';
    if (name !== 'organ') { Labels.build(); $('split').hidden = true; $('poster').hidden = true; $('organSub').textContent = ''; document.title = PAGES[name]; }
    Engine.run(name === 'organ' || name === 'scan');
  }
  function title(text) { $('organName').textContent = text; $('organName').focus({ preventScroll: true }); }

  /** Loading, error and camera messages for the organ on screen. */
  function status() {
    if (App.screen !== 'organ') return;
    const failed = App.engine === 'error' || App.modelStatus[App.active] === 'error', loaded = App.modelStatus[App.active] === 'ready';
    $('poster').hidden = loaded;
    $('poster').classList.toggle('is-error', failed);
    $('posterImg').src = OA.organ().thumb;
    $('posterMsg').textContent = !failed ? 'Loading 3D model' : Engine.hasWebGL() ? 'The 3D model did not load. You can still read about each part.' : 'This browser cannot show 3D. You can still read about each part.';
    $('retryBtn').hidden = !failed || !Engine.hasWebGL();
    $('resetViewBtn').hidden = !loaded;
    $('organSub').textContent = App.camera === 'on' && loaded ? (App.anchored ? 'On your card' : 'Card out of view. Scan any card.') : '';
  }

  /** Show an organ. anchored = its card is being tracked right now. */
  function organ(key, anchored) {
    const prev = OA.pivot(), changed = App.active !== key, entering = App.screen !== 'organ', o = D.ORGANS[key];
    if (prev && changed) { prev.el.object3D.visible = false; prev.turn = null; }
    App.active = key;
    App.anchored = !!anchored;
    if (changed) {
      App.part = null;
      App.years = 0;
      if (!App.chipsTouched) App.substances = new Set([o.primary]);
    }
    if (entering) show('organ');
    if (changed || entering) {
      const n = OA.neighbour(1);
      document.title = o.name + ' | OrganoAR';
      $('nextName').textContent = n.name; $('nextOrgan').setAttribute('aria-label', n.name + ', next organ');
      Log.add('organ_open', key, { via: anchored ? 'card' : 'list' });
      OA.panels.setTab(App.tab, true);
      history.replaceState(history.state, '', '#' + key.toLowerCase());
      title(o.name);
    }
    status();
    place(key, changed);
  }
  function place(key, changed) {
    Engine.start().then(() => {
      const pv = App.pivots[key];
      if (App.active !== key || App.screen !== 'organ' || !pv) return;
      Stage.place(pv, App.anchored);
      if (changed) { pv.view.yaw = pv.baseYaw; pv.view.pitch = 0; pv.view.scale = 1; pv.applyView(); }
      pv.load(); status();
    }).catch(() => { App.quiz = {}; if (App.screen === 'organ') { status(); OA.panels.setTab(App.tab, true); } });
  }

  function leaveOrgan() {
    OA.scanner.stop();
    const pv = OA.pivot(); if (pv) pv.el.object3D.visible = false;
    App.active = null; App.anchored = false;
    OA.stage.clearPointers();
  }

  /** Draw the screen that the address names. */
  function route() {
    const name = location.hash.slice(1).toLowerCase(), key = name.toUpperCase();
    if (D.ORGANS[key]) { if (App.active !== key || App.screen !== 'organ') organ(key, false); return; }
    const from = App.active;
    leaveOrgan();
    if (name === 'schools') { show('schools'); title('For schools'); $('schools').scrollTop = 0; }
    else if (name === 'challenge') { show('game'); $('organName').textContent = 'Challenge'; OA.challenge.open(); }
    else {
      show('home'); OA.home.refresh();
      const card = from && document.querySelector('[data-organ="' + from + '"]'); if (card) card.focus({ preventScroll: true });
    }
  }
  function push(hash) { history.pushState({ organoar: true }, '', hash); }
  function go(target, tab) {
    if (tab) App.tab = tab;
    push('#' + target.toLowerCase()); route();
  }
  function back() {
    if (history.state && history.state.organoar) return history.back();
    history.replaceState(null, '', location.pathname + location.search); route();    // opened from a shared link
  }

  OA.screens = {
    go: go, back: back, organ: organ, status: status,
    scan() { push('#scan'); show('scan'); title('Scan a card'); OA.scanner.help(); }
  };

  document.addEventListener('DOMContentLoaded', () => {
    $('backBtn').addEventListener('click', back);
    $('scanBrowse').addEventListener('click', back);
    $('nextOrgan').addEventListener('click', () => organ(OA.neighbour(1).key));
    $('resetViewBtn').addEventListener('click', () => { const pv = OA.pivot(); if (pv) pv.resetView(); Log.add('reset_view', App.active); });
    $('retryBtn').addEventListener('click', () => place(App.active, true));
    document.querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(a.dataset.go); }));
    window.addEventListener('popstate', route);
    route();
    // Fetch the 3D engine once the page is settled, unless the phone asks to save data.
    const saver = navigator.connection && navigator.connection.saveData;
    if (!saver) window.addEventListener('load', () => setTimeout(() => { if (App.engine === 'idle') Engine.start().catch(() => {}); }, 1200));
  });
})(window.OA);
