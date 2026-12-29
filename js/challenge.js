/* ==========================================================================
   OrganoAR: "Protect the organs" challenge and the awareness sections on the home screen.
   Content lives in js/challenge-data.js. © 2026 Karthick B. Educational use only.

   Solo: one right answer protects each organ. Missed organs come back once at the end.
   Two teams: the same questions, taking turns. For one phone or a projector in class.
   ========================================================================== */
(function () {
  'use strict';
  const A = window.ORGANOAR_AWARE, D = window.ORGANOAR, App = window.OrganoApp;
  const $ = (id) => document.getElementById(id);
  const { el, button, shuffled, Log } = App.kit;
  let g = null;

  const link = (text, href) => el('a', { href: href, textContent: text, target: '_blank', rel: 'noopener' });

  function open() { g = null; App.kit.openGame(); intro(); }
  function screen(nodes) {
    const box = $('gameBody'); box.textContent = '';
    nodes.forEach((n) => n && box.appendChild(n));
    $('game').scrollTop = 0;
    const h = box.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }

  function intro() {
    screen([
      el('h2', { textContent: 'Protect the organs' }),
      el('p', { className: 'game-lede', textContent: 'Smoking, alcohol and drugs put these ' + D.LIST.length + ' organs at risk. Answer well to protect each one. It takes about six minutes.' }),
      shelf(new Set()),
      el('div', { className: 'stack' }, [
        button('Play on my own', 'btn btn--primary btn--wide', () => start(false)),
        button('Play in two teams', 'btn btn--wide', () => start(true))])
    ]);
  }

  function start(teams) {
    const organs = shuffled(A.questions.filter((q) => q.organ)), rest = shuffled(A.questions.filter((q) => !q.organ)), queue = [];
    while (organs.length || rest.length) { if (organs.length) queue.push(organs.shift()); if (organs.length) queue.push(organs.shift()); if (rest.length) queue.push(rest.shift()); }
    g = { teams: teams, queue: queue, base: queue.length, i: 0, right: 0, score: [0, 0], safe: new Set(), shownAt: 0 };
    Log.add('challenge_start', null, { teams: teams });
    ask();
  }

  function shelf(safe) {
    return el('ul', { className: 'shelf' }, D.LIST.map((o) => {
      const on = safe.has(o.key);
      return el('li', { className: on ? 'is-safe' : '' }, [
        el('img', { src: o.thumb, alt: '', width: 80, height: 80 }), el('span', { textContent: o.name + (on ? ' safe' : '') })]);
    }));
  }
  const status = () => (g.teams ? 'Team ' + (g.i % 2 ? 'B' : 'A') + '’s turn. A ' + g.score[0] + ', B ' + g.score[1]
    : g.i >= g.base ? 'Second chance' : 'Question ' + (g.i + 1) + ' of ' + g.base);

  function ask() {
    if (g.i >= g.queue.length) return done();
    const q = g.queue[g.i];
    g.shownAt = performance.now();
    const opts = q.kind === 'myth' ? [['Fact', q.answer === true], ['Myth', q.answer === false]] : shuffled(q.options.map((t, i) => [t, i === 0]));
    screen([
      shelf(g.safe),
      el('p', { className: 'game-meta', textContent: status() }),
      el('h2', { className: 'game-q', textContent: q.q }),
      el('div', { className: q.kind === 'myth' ? 'row' : 'stack' }, opts.map((o) => button(o[0], 'btn btn--wide btn--answer', () => answer(q, o[1], opts))))
    ]);
  }

  function answer(q, ok, opts) {
    const retry = g.i >= g.base;
    Log.add('challenge_answer', q.organ || null, { id: q.id, correct: ok, retry: retry, latency_ms: Math.round(performance.now() - g.shownAt) });
    if (ok) { if (!retry) g.right += 1; if (g.teams) g.score[g.i % 2] += 1; if (q.organ) g.safe.add(q.organ); }
    else if (q.organ && !g.teams && !retry) g.queue.push(q);
    const best = opts.find((o) => o[1])[0];
    const head = q.kind === 'myth' ? (ok ? 'Right. It’s a ' : 'Not quite. It’s a ') + best.toLowerCase() + '.' : ok ? 'Good choice.' : 'A better choice: ' + best.charAt(0).toLowerCase() + best.slice(1) + '.';
    const organ = q.organ && D.ORGANS[q.organ].name;
    screen([
      shelf(g.safe),
      el('p', { className: 'game-meta', textContent: q.q }),
      el('h2', { className: 'game-q ' + (ok ? 'is-good' : 'is-bad'), textContent: head }),
      el('p', { textContent: q.why }),
      q.src ? el('p', { className: 'game-meta', textContent: 'Source: ' + q.src }) : null,
      organ && !g.teams ? el('p', { className: 'game-note', textContent: ok ? organ + ' protected.' : retry ? 'Open the ' + organ.toLowerCase() + ' in 3D later to learn more.' : 'You’ll get a second chance to protect the ' + organ.toLowerCase() + '.' }) : null,
      button(g.i + 1 < g.queue.length ? 'Next' : 'See the result', 'btn btn--primary btn--wide', () => { g.i += 1; ask(); })
    ]);
  }

  function done() {
    const n = g.safe.size, s = g.score;
    Log.add('challenge_done', null, { teams: g.teams, right: g.right, of: g.base, organs: n, score: s });
    if (!g.teams) App.challengeBest = Math.max(App.challengeBest || 0, n);
    const title = g.teams ? (s[0] === s[1] ? 'It’s a draw, ' + s[0] + ' each' : 'Team ' + (s[0] > s[1] ? 'A' : 'B') + ' wins, ' + Math.max(s[0], s[1]) + ' to ' + Math.min(s[0], s[1]))
      : n === D.LIST.length ? 'All ' + n + ' organs protected' : n + ' of ' + D.LIST.length + ' organs protected';
    const shared = el('p', { className: 'game-meta' }); shared.setAttribute('role', 'status');
    screen([
      el('h2', { textContent: title }),
      shelf(g.safe),
      el('p', { textContent: g.teams ? 'Talk about it together: which answer surprised you most?' : 'You got ' + g.right + ' of ' + g.base + ' right first time.' }),
      el('p', { className: 'game-note', textContent: 'Now protect your own. Tell one friend something you learned today.' }),
      el('div', { className: 'stack' }, [
        button('Share the challenge', 'btn btn--primary btn--wide', () => share(shared)),
        button('Play again', 'btn btn--wide', intro),
        button('Explore the organs in 3D', 'btn btn--wide', App.kit.goBack)]),
      shared,
      el('h3', { textContent: 'Need to talk to someone?' }), helpList()
    ]);
  }

  async function share(out) {
    const url = location.href.split(/[?#]/)[0], text = 'Can you protect every organ? A short challenge about smoking, alcohol and drugs.';
    try {
      if (navigator.share) await navigator.share({ title: 'OrganoAR', text: text, url: url });
      else { await navigator.clipboard.writeText(text + ' ' + url); out.textContent = 'Link copied.'; }
    } catch (e) { if (e.name !== 'AbortError') out.textContent = 'Copy this link to share: ' + url; }
  }

  function helpList() {
    return el('div', { className: 'help' }, [
      el('p', { textContent: 'Talk to a parent, teacher, doctor or another adult you trust. Asking for help is a strong thing to do.' }),
      el('ul', {}, A.help.map((h) => el('li', {}, [el('span', { textContent: h.n }), el('a', { href: 'tel:' + h.tel, textContent: h.show || h.tel })]))),
      el('p', { className: 'game-meta', textContent: 'These numbers work in India. Elsewhere, call your local emergency number or ask a doctor.' })]);
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('challengeBtn').addEventListener('click', open);
    A.facts.forEach((f) => $('facts').appendChild(el('li', {}, [el('b', { textContent: f.n }), el('span', {}, [f.t + ' ', link(f.src, f.url)])])));
    $('helpBox').appendChild(helpList());
    A.models.forEach((m) => $('modelCredits').appendChild(el('li', {}, [link(m.t, m.url), ' by ' + m.by + ', ', link(m.lic, A.licenceUrl[m.lic])])));
  });
})();
