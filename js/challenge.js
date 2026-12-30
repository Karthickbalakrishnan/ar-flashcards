/* ==========================================================================
   OrganoAR: "Protect the organs" challenge.
   Content lives in js/challenge-data.js. © 2026 Karthick B. Educational use only.

   Solo: one right answer protects each organ. Missed organs come back once at the end.
   Two teams: the same questions, taking turns. For one phone or a projector in class.
   Leaving halfway keeps the round until the page is closed.
   ========================================================================== */
(function (OA) {
  'use strict';
  const { D, App, Log, Progress, $, el, button, shuffled } = OA;
  const A = window.ORGANOAR_AWARE;
  let g = null;                   // the round in play

  function screen(nodes, name) {
    const box = $('gameBody'); box.textContent = ''; box.dataset.view = name;
    nodes.forEach((n) => n && box.appendChild(n));
    $('game').scrollTop = 0;
    const h = box.querySelector('h1, h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  const main = (nodes) => el('div', { className: 'game-main' }, nodes);

  function open() {
    const resume = g && g.i + (g.answered ? 1 : 0) < g.queue.length;
    screen([
      shelf(resume ? g.safe : new Set()),
      main([
          el('h2', { textContent: 'Protect the organs' }),
        el('p', { className: 'game-lede', textContent: 'Smoking, alcohol and drugs put these ' + D.LIST.length + ' organs at risk. Answer well to protect each one. It takes about six minutes.' }),
        el('div', { className: 'stack' }, [
          resume ? button('Continue your round', 'btn btn--primary btn--wide', ask) : null,
          button('Play on my own', 'btn btn--wide' + (resume ? '' : ' btn--primary'), () => start(false)),
          button('Play in two teams', 'btn btn--wide', () => start(true))])])
    ], 'intro');
  }

  function start(teams) {
    const organs = shuffled(A.questions.filter((q) => q.organ)), rest = shuffled(A.questions.filter((q) => !q.organ)), queue = [];
    while (organs.length || rest.length) { if (organs.length) queue.push(organs.shift()); if (organs.length) queue.push(organs.shift()); if (rest.length) queue.push(rest.shift()); }
    g = { teams: teams, queue: queue, base: queue.length, i: 0, right: 0, score: [0, 0], safe: new Set(), shownAt: 0 };
    Log.add('challenge_start', null, { teams: teams });
    ask();
  }

  /** All ten organs. Protected ones light up and get a tick. */
  function shelf(safe, now) {
    return el('ul', { className: 'shelf' }, D.LIST.map((o) => {
      const on = safe.has(o.key);
      return el('li', { className: (on ? 'is-safe' : '') + (now === o.key ? ' is-now' : '') }, [
        el('img', { src: o.thumb, alt: '', width: 80, height: 80 }), el('span', { textContent: o.name }), el('em', { className: 'sr', textContent: on ? ' protected' : '' })]);
    }));
  }
  function status() {
    const bar = el('div', { className: 'bar' }, [el('i')]);
    bar.firstChild.style.width = Math.min(100, g.i / g.queue.length * 100) + '%';
    const team = (n) => el('span', { className: 'team' + (g.i % 2 === n ? ' is-turn' : '') }, ['Team ' + 'AB'[n], el('b', { textContent: g.score[n] }), g.i % 2 === n ? el('small', { textContent: 'Your turn' }) : null]);
    return el('div', { className: 'game-status' }, [
      el('p', { className: 'quiet', textContent: g.i >= g.base ? 'Second chance' : 'Question ' + (g.i + 1) + ' of ' + g.base }), bar,
      g.teams ? el('div', { className: 'teams' }, [team(0), team(1)]) : null]);
  }

  function ask() {
    if (g.answered) { g.i += 1; g.answered = false; }
    if (g.i >= g.queue.length) return done();
    const q = g.queue[g.i];
    g.shownAt = performance.now();
    const opts = q.kind === 'myth' ? [['Fact', q.answer === true], ['Myth', q.answer === false]] : shuffled(q.options.map((t, i) => [t, i === 0]));
    screen([
      shelf(g.safe, q.organ),
      main([
          status(),
        el('h2', { className: 'game-q', textContent: q.q }),
        el('div', { className: q.kind === 'myth' ? 'row' : 'stack' }, opts.map((o) => button(o[0], 'btn btn--wide btn--answer', () => answer(q, o[1], opts))))])
    ], 'ask');
  }

  function answer(q, ok, opts) {
    const retry = g.i >= g.base;
    g.answered = true;
    Log.add('challenge_answer', q.organ || null, { id: q.id, correct: ok, retry: retry, latency_ms: Math.round(performance.now() - g.shownAt) });
    if (ok) { if (!retry) g.right += 1; if (g.teams) g.score[g.i % 2] += 1; if (q.organ) g.safe.add(q.organ); }
    else if (q.organ && !g.teams && !retry) g.queue.push(q);
    const best = opts.find((o) => o[1])[0];
    const head = q.kind === 'myth' ? (ok ? 'Right. It’s a ' : 'Not quite. It’s a ') + best.toLowerCase() + '.' : ok ? 'Good choice.' : 'A better choice: ' + best.charAt(0).toLowerCase() + best.slice(1) + '.';
    const organ = q.organ && D.ORGANS[q.organ].name;
    screen([
      shelf(g.safe, q.organ),
      main([
        status(),
      el('p', { className: 'game-asked', textContent: q.q }),
      el('h2', { className: 'game-q ' + (ok ? 'is-good' : 'is-bad'), textContent: head }),
      el('p', { textContent: q.why }),
      q.src ? el('p', { className: 'quiet', textContent: 'Source: ' + q.src }) : null,
      organ && !g.teams ? el('p', { className: 'game-note', textContent: ok ? organ + ' protected.' : retry ? 'Open the ' + organ.toLowerCase() + ' in 3D later to learn more.' : 'You’ll get a second chance to protect the ' + organ.toLowerCase() + '.' }) : null,
      button(g.i + 1 < g.queue.length ? 'Next' : 'See the result', 'btn btn--primary btn--wide', ask)])
    ], ok ? 'right' : 'wrong');
  }

  function done() {
    const n = g.safe.size, s = g.score;
    Log.add('challenge_done', null, { teams: g.teams, right: g.right, of: g.base, organs: n, score: s });
    if (!g.teams) Progress.challenge(n);
    const title = g.teams ? (s[0] === s[1] ? 'It’s a draw, ' + s[0] + ' each' : 'Team ' + (s[0] > s[1] ? 'A' : 'B') + ' wins, ' + Math.max(s[0], s[1]) + ' to ' + Math.min(s[0], s[1]))
      : n === D.LIST.length ? 'All ' + n + ' organs protected' : n + ' of ' + D.LIST.length + ' organs protected';
    const shared = el('p', { className: 'quiet' }); shared.setAttribute('role', 'status');
    screen([
      shelf(g.safe),
      main([
        el('h2', { textContent: title }),
      el('p', { textContent: g.teams ? 'Talk about it together: which answer surprised you most?' : 'You got ' + g.right + ' of ' + g.base + ' right first time.' }),
      el('p', { className: 'game-note', textContent: 'Now protect your own. Tell one friend something you learned today.' }),
      el('div', { className: 'stack' }, [
        button('Share the challenge', 'btn btn--primary btn--wide', () => share(shared)),
        button('Play again', 'btn btn--wide', open),
        button('Explore the organs in 3D', 'btn btn--wide', OA.screens.back)]),
      shared,
      el('h3', { textContent: 'Need to talk to someone?' }), OA.home.helpList()])
    ], 'done');
  }

  async function share(out) {
    const url = location.href.split(/[?#]/)[0] + '#challenge', text = 'Can you protect every organ? A short challenge about smoking, alcohol and drugs.';
    try {
      if (navigator.share) await navigator.share({ title: 'OrganoAR', text: text, url: url });
      else { await navigator.clipboard.writeText(text + ' ' + url); out.textContent = 'Link copied.'; }
    } catch (e) { if (e.name !== 'AbortError') out.textContent = 'Copy this link to share: ' + url; }
  }

  OA.challenge = { open: open };
})(window.OA);
