/* OrganoAR organ panels: Parts, Effects and Quiz. © 2026 Karthick B. Educational use only. */
(function (OA) {
  'use strict';
  const { D, App, Log, Progress, $, el, button, lower, shuffled, phaseOf, yearsText } = OA;
  const FIND_PER_ROUND = 5;       // each quiz round asks for this many parts, picked at random
  const hotspot = (id) => OA.organ().hotspots.find((x) => x.id === id);
  const labels = () => OA.stage.Labels;
  function face(h) {
    const pv = OA.pivot();
    if (pv) pv.turnTo((h.view !== undefined ? h.view : OA.organ().yaw || 0) * Math.PI / 180);
  }

  /* ------------------------------------------------------------------- parts */
  const Parts = {
    select(id) {
      App.part = App.part === id ? null : id;
      const h = App.part && hotspot(App.part);
      if (h) {
        face(h);
        Log.add('hotspot_tap', App.active, { id: h.id });
        setSheet(true);
        OA.announce(h.name + '. ' + h.note);
      }
      this.render(); labels().style();
    },
    step(d) {
      const list = OA.organ().hotspots, i = list.findIndex((h) => h.id === App.part);
      this.select(list[i < 0 ? (d > 0 ? 0 : list.length - 1) : (i + d + list.length) % list.length].id);
    },
    /** Phones show one part at a time. Wide screens show the whole list. CSS picks one. */
    render() {
      const o = OA.organ(), box = $('partsPanel'), i = o.hotspots.findIndex((h) => h.id === App.part), h = o.hotspots[i];
      const focused = document.activeElement && document.activeElement.dataset.focus;
      box.textContent = '';

      const arrow = (d, label) => {
        const b = el('button', { type: 'button', className: 'icon-btn step', onclick: () => Parts.step(d) });
        b.setAttribute('aria-label', label); b.dataset.focus = 'step' + d;
        b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7') + '"/></svg>';
        return b;
      };
      box.appendChild(el('div', { className: 'stepper' }, [
        arrow(-1, 'Previous part'),
        el('div', {}, [
          el('h2', { textContent: h ? h.name : o.hotspots.length + ' parts to find' }),
          el('span', { className: 'quiet', textContent: h ? 'Part ' + (i + 1) + ' of ' + o.hotspots.length : 'Tap a point, or use the arrows' })]),
        arrow(1, 'Next part')]));
      box.appendChild(el('p', { className: 'part-note', textContent: h ? h.note : 'Drag the organ to turn it. Pinch or scroll to zoom.' }));

      box.appendChild(el('ol', { className: 'part-list' }, o.hotspots.map((x) => {
        const on = x.id === App.part, b = button(x.name, '', () => Parts.select(x.id));
        b.setAttribute('aria-expanded', String(on)); b.dataset.focus = x.id;
        return el('li', { className: on ? 'is-on' : '' }, [b, on ? el('p', { textContent: x.note }) : null]);
      })));
      if (focused) { const b = [...box.querySelectorAll('[data-focus="' + focused + '"]')].find((n) => n.offsetParent); if (b) b.focus({ preventScroll: true }); }
      const on = box.querySelector('.part-list .is-on'); if (on && on.offsetParent) on.scrollIntoView({ block: 'nearest' });
    }
  };

  /* ----------------------------------------------------------------- effects */
  let sliderTimer;
  const Effects = {
    setYears(y) {
      App.years = y; this.render();
      clearTimeout(sliderTimer);
      const key = App.active;
      sliderTimer = setTimeout(() => Log.add('timeline', key, { years: App.years }), 600);
    },
    toggle(id) {
      App.chipsTouched = true;
      if (!App.substances.has(id)) App.substances.add(id);
      else if (App.substances.size > 1) App.substances.delete(id);     // keep at least one
      Log.add('substance', App.active, { selected: [...App.substances] });
      this.render();
    },
    render() {
      const o = OA.organ(), subs = D.SUBSTANCES.filter((s) => App.substances.has(s.id)), y = App.years;
      const names = subs.map((s) => s.id.toLowerCase()).join(' and ');
      $('chips').querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(App.substances.has(b.dataset.s))));
      $('stops').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.y === y)));
      $('yearsOut').textContent = yearsText(y);
      $('years').value = y;
      $('years').setAttribute('aria-valuetext', yearsText(y));
      $('splitYears').textContent = yearsText(y);

      const box = $('effectsBody'); box.textContent = '';
      if (y === 0) {
        box.appendChild(el('h2', { textContent: 'Healthy ' + lower(o.name) }));
        box.appendChild(el('p', { textContent: 'Slide to see what years of ' + names + ' use can do.' }));
      } else {
        const phase = phaseOf(y), ph = D.PHASES[phase];
        box.appendChild(el('h2', { textContent: ph.label + ' changes (' + ph.range + ')' }));
        box.appendChild(el('ul', {}, o.phases[phase].map((t) => el('li', { textContent: t }))));
        subs.forEach((s) => box.appendChild(el('p', {}, [el('b', { textContent: s.id + ': ' }), o.mechanisms[s.id]])));
        box.appendChild(el('p', { textContent: 'Harm builds up over time. Never starting is safest, and getting help to stop is worth it at any age.' }));
      }
      const pv = OA.pivot(); if (pv) pv.applyEffects();
    }
  };

  /* -------------------------------------------------------------------- quiz */
  /** Find each part on the model, then recall questions. Missed items can be practised again. */
  const Quiz = {
    roundSize: (o) => Math.min(FIND_PER_ROUND, o.hotspots.length) + o.cards.length,
    state() { return App.quiz[App.active] || this.start(); },
    allItems() {
      const o = OA.organ(), noModel = App.engine === 'error' || App.modelStatus[App.active] === 'error';
      return (noModel ? [] : shuffled(o.hotspots.map((h) => ({ type: 'find', id: h.id, text: h.name }))).slice(0, FIND_PER_ROUND))
        .concat(o.cards.map((c, i) => ({ type: 'recall', card: i, q: c.q, a: c.a, text: c.q })));
    },
    start(items) {
      return (App.quiz[App.active] = { items: items || this.allItems(), i: 0, missed: [], picked: null, revealed: false, shownAt: performance.now(), logged: false });
    },
    current() { const s = this.state(); return s.items[s.i] || null; },
    restart(items) { this.start(items); this.show(); },
    pick(id) {
      const s = this.state(), q = this.current();
      if (!q || q.type !== 'find' || s.picked) return;
      s.picked = id;
      const ok = id === q.id;
      if (!ok) { s.missed.push(q); face(hotspot(q.id)); }
      Log.add('find_answer', App.active, { target: q.id, picked: id, correct: ok, latency_ms: Math.round(performance.now() - s.shownAt) });
      setSheet(true); this.render(); labels().style();
    },
    next() { const s = this.state(); s.i += 1; s.picked = null; s.revealed = false; s.shownAt = performance.now(); this.show(); },
    show() { this.render(); labels().build(); $('panel').scrollTop = 0; $('panel').focus({ preventScroll: true }); },
    rate(ok) {
      const s = this.state(), q = this.current();
      Log.add('card_rating', App.active, { card: q.card, recalled: ok });
      if (!ok) s.missed.push(q);
      this.next();
    },
    render() {
      const o = OA.organ(), s = this.state(), q = this.current(), box = $('quizPanel');
      box.textContent = '';
      if (!q) return this.renderDone(o, s, box);
      box.appendChild(el('div', { className: 'progress' }, s.items.map((_, i) => el('i', { className: i < s.i ? 'is-done' : i === s.i ? 'is-now' : '' }))));
      box.appendChild(el('p', { className: 'quiet', textContent: 'Question ' + (s.i + 1) + ' of ' + s.items.length }));

      if (q.type === 'find') {
        box.appendChild(el('h2', { className: 'quiz-q', textContent: 'Tap the ' + lower(q.text) + ' on the 3D ' + lower(o.name) }));
        if (!s.picked) { box.appendChild(el('p', { className: 'quiet', textContent: 'Faded points are on the far side. Drag to turn the organ.' })); return; }
        const h = hotspot(q.id), ok = s.picked === q.id;
        const a = el('p', { className: 'quiz-a' + (ok ? '' : ' is-bad') }, [
          el('b', { textContent: ok ? 'Correct. ' : 'You tapped the ' + lower(hotspot(s.picked).name) + '. The ' + lower(h.name) + ' is now marked green. ' }), h.note]);
        a.setAttribute('role', 'status');
        box.appendChild(a);
        box.appendChild(button('Next', 'btn btn--primary btn--wide', () => this.next()));
        return;
      }
      box.appendChild(el('h2', { className: 'quiz-q', textContent: q.q }));
      if (!s.revealed) {
        box.appendChild(el('p', { className: 'quiet', textContent: 'Say your answer first, then check it.' }));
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
      const total = s.items.length, got = total - s.missed.length, next = OA.neighbour(1);
      if (!s.logged) {
        s.logged = true;
        Log.add('deck_done', o.key, { recalled: got, total: total });
        if (total === this.roundSize(o)) Progress.quiz(o.key, got);   // full rounds only
      }
      box.appendChild(el('h2', { className: 'quiz-q', textContent: got + ' of ' + total + ' right' }));
      if (s.missed.length) {
        box.appendChild(el('p', { className: 'quiet', textContent: 'Worth another look' }));
        box.appendChild(el('ul', { className: 'missed' }, s.missed.map((m) => el('li', { textContent: m.text }))));
      }
      box.appendChild(el('div', { className: 'stack' }, [
        s.missed.length ? button('Practise missed', 'btn btn--primary btn--wide', () => this.restart(s.missed.slice())) : null,
        button('Next organ: ' + next.name, 'btn btn--wide' + (s.missed.length ? '' : ' btn--primary'), () => OA.screens.organ(next.key)),
        button('Start over', 'btn btn--wide', () => this.restart())]));
    }
  };

  /* -------------------------------------------------------- sheet and tabs */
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
    const pv = OA.pivot(); if (pv) pv.applyEffects();
    if (tab === 'parts') Parts.render();
    else if (tab === 'effects') Effects.render();
    else { Quiz.state().shownAt = performance.now(); Quiz.render(); }
    labels().build();
    $('panel').scrollTop = 0;
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('sheetToggle').addEventListener('click', () => setSheet(!App.sheetOpen));
    const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => setTab(b.dataset.tab));
      b.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
        const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); setTab(n.dataset.tab);
      });
    });
    D.SUBSTANCES.forEach((s) => {
      const b = button(s.id, 'chip', () => Effects.toggle(s.id));
      b.dataset.s = s.id; $('chips').appendChild(b);
    });
    [0, 5, 10, 20].forEach((y) => {
      const b = button(y === 20 ? '20+' : String(y), '', () => Effects.setYears(y));
      b.dataset.y = y; b.style.setProperty('--at', y / 20); b.setAttribute('aria-label', yearsText(y) === 'None' ? '0 years' : yearsText(y));
      $('stops').appendChild(b);
    });
    $('years').addEventListener('input', (e) => Effects.setYears(parseInt(e.target.value, 10)));
  });

  OA.panels = { Parts: Parts, Effects: Effects, Quiz: Quiz, setTab: setTab, setSheet: setSheet };
})(window.OA);
