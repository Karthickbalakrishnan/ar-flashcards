/* OrganoAR card scanner: camera, card tracking and its messages. © 2026 Karthick B. Educational use only.
   The tracking library is loaded only when someone chooses to scan. */
(function (OA) {
  'use strict';
  const { D, App, Log, $ } = OA;
  const LOST_GRACE_MS = 900;      // ignore shorter tracking drop-outs
  const SCAN_TIP_MS = 10000;
  let startTimer = null, lostTimer = null, tipTimer = null;
  const system = () => OA.stage.Engine.scene.systems['mindar-image-system'];

  function message(text, isError) {
    const s = $('homeStatus'); s.textContent = text || ''; s.classList.toggle('is-error', !!isError);
  }
  function setButton(busy) { const b = $('startBtn'); b.disabled = busy; b.textContent = busy ? 'Starting camera' : 'Scan a card'; }

  /** Adds tracking to the scene once. */
  async function attach() {
    await OA.stage.Engine.start();
    await OA.loadScript('./assets/vendor/mindar-image-aframe-1.2.2.js');
    const scene = OA.stage.Engine.scene;
    if (scene.hasAttribute('mindar-image')) return;
    scene.setAttribute('mindar-image', 'imageTargetSrc: ./assets/targets/organs.mind?v=6; autoStart: false; uiLoading: no; uiScanning: no; uiError: no; maxTrack: 1;');
    D.LIST.forEach((o) => {
      const t = $('target' + o.targetIndex);
      t.setAttribute('mindar-image-target', 'targetIndex: ' + o.targetIndex);
      t.addEventListener('targetFound', () => onFound(o.key));
      t.addEventListener('targetLost', () => onLost(o.key));
    });
    scene.addEventListener('arReady', onReady);
    scene.addEventListener('arError', (e) => fail(e.detail && e.detail.error === 'VIDEO_FAIL'
      ? 'The camera is blocked or in use. Allow it in your browser settings, then try again.'
      : 'The card scanner could not start. Reload the page and try again.'));
  }

  function fail(text) {
    clearTimeout(startTimer);
    App.camera = 'off';
    document.querySelectorAll('#view video').forEach((v) => v.remove());
    setButton(false); message(text + ' You can still pick an organ below.', true);
  }

  async function start() {
    if (App.camera !== 'off') return;
    if (!window.isSecureContext) return fail('The camera only works on the HTTPS address of this page.');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return fail('This browser cannot use the camera. Try Chrome or Safari.');
    App.camera = 'starting';
    setButton(true); message('Allow the camera if your phone asks.');
    startTimer = setTimeout(() => message('This is taking a while. If nothing happens, reload the page.', true), 25000);
    try { await attach(); } catch (e) { return fail('The card scanner did not load. Check your connection and try again.'); }
    system().start();
  }

  function onReady() {
    if (App.camera !== 'starting') return;
    clearTimeout(startTimer);
    App.camera = 'on';
    setButton(false); message('');
    Log.add('session_start', null, { ua: navigator.userAgent.slice(0, 80) });
    if (App.screen !== 'home') return stop();          // something else was opened while waiting
    OA.screens.scan();
  }

  function stop() {
    clearTimeout(lostTimer); clearTimeout(tipTimer);
    if (App.camera !== 'on') return;                   // while 'starting', onReady decides
    App.camera = 'off';
    try { system().stop(); } catch (e) { console.warn('OrganoAR: camera stop', e); }
    // The library leaves targets marked as visible; clear them so the next scan reports "found" again.
    D.LIST.forEach((o) => { const t = $('target' + o.targetIndex); if (t.object3D.visible) t.components['mindar-image-target'].updateWorldMatrix(null); });
    App.visible.clear();
  }

  const live = () => App.camera === 'on' && (App.screen === 'scan' || App.screen === 'organ');
  function onFound(key) {
    App.visible.add(key);
    if (!live()) return;
    clearTimeout(lostTimer);
    Log.add('target_found', key);
    OA.screens.organ(key, true);
  }
  function onLost(key) {
    App.visible.delete(key);
    if (!live()) return;
    Log.add('target_lost', key);
    if (App.active !== key) return;
    clearTimeout(lostTimer);
    // Keep the organ on screen after its card leaves, so notes and quiz answers are never interrupted.
    lostTimer = setTimeout(() => { if (App.active === key && !App.visible.has(key)) OA.screens.organ(key, false); }, LOST_GRACE_MS);
  }

  /** Called when the scan screen opens. */
  function help() {
    clearTimeout(tipTimer);
    $('scanMsg').textContent = 'Fit the whole card inside the frame';
    tipTimer = setTimeout(() => { $('scanMsg').textContent = 'Still looking. Lay the card flat, move closer and avoid glare.'; }, SCAN_TIP_MS);
  }

  OA.scanner = { start: start, stop: stop, help: help };
})(window.OA);
