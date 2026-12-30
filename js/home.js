/* OrganoAR home and schools pages. © 2026 Karthick B. Educational use only. */
(function (OA) {
  'use strict';
  const { D, App, Log, Progress, $, el, button, link, strengthOf, yearsText } = OA;
  const A = window.ORGANOAR_AWARE;
  // Card pictures that can be printed from assets/cards/. The other cards exist only as earlier prints.
  const PRINTABLE = ['BRAIN', 'MOUTH', 'PANCREAS', 'BLADDER', 'EYE'];

  function deck() {
    const box = $('deck'); box.textContent = '';
    D.LIST.forEach((o) => {
      const best = Progress.data.quiz[o.key], total = OA.panels.Quiz.roundSize(o);
      const b = el('button', { type: 'button', className: 'organ-card', onclick: () => OA.screens.go(o.key) }, [
        el('img', { src: o.thumb, alt: '', width: 360, height: 360 }),
        el('span', {}, [el('b', { textContent: o.name }), el('small', { textContent: best !== undefined ? 'Best quiz: ' + best + ' of ' + total : o.hotspots.length + ' parts' })])]);
      b.dataset.organ = o.key;
      box.appendChild(el('li', {}, [b]));
    });
    const best = Progress.data.challenge;
    $('challengeBest').textContent = best !== null ? 'Your best: ' + best + ' of ' + D.LIST.length + ' organs protected.' : '';
  }

  function helpList() {
    return el('div', { className: 'help' }, [
      el('p', { textContent: 'Talk to a parent, teacher, doctor or another adult you trust. Asking for help is a strong thing to do.' }),
      el('ul', {}, A.help.map((h) => el('li', {}, [el('span', { textContent: h.n }), el('a', { href: 'tel:' + h.tel, textContent: h.show || h.tel })]))),
      el('p', { className: 'quiet', textContent: 'These numbers work in India. Elsewhere, call your local emergency number or ask a doctor.' })]);
  }

  function logTools() {
    const n = Log.read().length;
    $('logTools').hidden = n === 0;
    if (n) $('exportBtn').textContent = 'Export session log (CSV, ' + n + ' events)';
  }

  document.addEventListener('DOMContentLoaded', () => {
    deck();
    $('heroYears').addEventListener('input', (e) => {
      const y = +e.target.value;
      $('heroChanged').style.opacity = y === 0 ? 0 : strengthOf(y, 1) / strengthOf(20, 1);
      $('heroOut').textContent = yearsText(y);
      e.target.setAttribute('aria-valuetext', yearsText(y));
    });
    $('heroBtn').addEventListener('click', () => OA.screens.go('LUNGS', 'effects'));
    $('startBtn').addEventListener('click', () => OA.scanner.start());
    $('helpBox').appendChild(helpList());

    // Schools page
    A.facts.forEach((f) => $('facts').appendChild(el('li', {}, [el('b', { textContent: f.n }), el('span', {}, [f.t + ' ', link(f.src, f.url)])])));
    PRINTABLE.forEach((k) => $('cards').appendChild(el('li', {}, [el('a', { href: './cards.html#' + k.toLowerCase() }, [
      el('img', { src: './assets/cards/' + k.toLowerCase() + '.png', alt: D.ORGANS[k].name + ' card', width: 1080, height: 1350, loading: 'lazy' })])])));
    const missing = D.LIST.filter((o) => PRINTABLE.indexOf(o.key) < 0).map((o) => OA.lower(o.name));
    $('cardsNote').textContent = 'The ' + missing.slice(0, -1).join(', ') + ' and ' + missing[missing.length - 1] + ' cards are not ready to download yet. Those organs open without a card.';
    A.models.forEach((m) => $('modelCredits').appendChild(el('li', {}, [link(m.t, m.url), ' by ' + m.by + ', ', link(m.lic, A.licenceUrl[m.lic])])));
    $('consent').addEventListener('change', (e) => { Log.enabled = e.target.checked; });
    $('exportBtn').addEventListener('click', () => Log.download());
    $('clearBtn').addEventListener('click', () => { Log.clear(); logTools(); });
    $('clearScores').addEventListener('click', () => { Progress.clear(); App.quiz = {}; $('clearScores').textContent = 'Saved scores cleared'; });
  });

  OA.home = { refresh: () => { deck(); logTools(); $('clearScores').textContent = 'Clear saved scores'; }, helpList: helpList };
})(window.OA);
