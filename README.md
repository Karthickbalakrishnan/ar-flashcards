# OrganoAR - AR Anatomy Flashcards

A mobile-first WebAR prototype for science education. Point a phone at a printed organ card and a 3D model appears over it.

- **Scan a card**, or pick an organ from the home screen without one.
- **Parts**: labels point at each part of the healthy organ. Choose one to read about it; the model turns to show it.
- **Effects**: pick alcohol, smoking or narcotics and slide the years of use to see how the organ changes.
- **Quiz**: find each part on the 3D model, then answer recall questions. Missed items can be practised again.

If the card drops out of view the organ stays on screen, so reading and quizzes are never interrupted.

Built for the research project *Embodied Learning with AR and Interactive 3D Visualization for Science Education* (see [RESEARCH.md](RESEARCH.md), [METHODOLOGY.md](METHODOLOGY.md) and `research/`).

> Teaching illustration only. The "impact index" is a simplified score, not a clinical measure or medical advice.

## Run it

The camera needs a secure context, so use `localhost` or HTTPS.

```bash
python3 -m http.server 8000      # from the repo root
# desktop: http://localhost:8000          phone: use the GitHub Pages URL (HTTPS)
```

Append `?debug=1` to show a small HUD (active organ, visible cards, model load status). On GitHub Pages this repo deploys as-is (`.nojekyll` is present).

## Cards

`assets/targets/organs.mind` is a compiled MindAR image-target file. The image order used when it was compiled decides which index is which organ:

| Index | Card | Organ |
|---|---|---|
| 0 | Heart | Heart |
| 1 | Kidney | Kidney |
| 2 | Liver | Liver |
| 3 | Lung | Lungs |
| 4 | Stomach | Stomach |
| 5 | Brain | Brain (print `assets/cards/brain.png`) |

The mapping is set in one place: `targetIndex` in `js/data.js`. **After recompiling `organs.mind`, open `tools/check-cards.html`.** It shows the picture stored at each index beside the organ it opens.

## Project layout

```
index.html                 page + A-Frame scene (card targets are generated from js/data.js)
css/styles.css             design tokens and components
js/data.js                 ALL content: organs, phases, hotspots, flashcards, card→index map
js/fit.js                  auto-fits any GLB to the card (models ship at very different sizes)
js/app.js                  organ component, labels, gestures, Parts/Effects/Quiz, camera, opt-in research log
assets/models/*.glb        organ models (loaded lazily, only when a card is first seen)
assets/draco/              Draco decoder, self-hosted (liver.glb is Draco-compressed)
assets/targets/            MindAR target files
tools/hotspot-picker.html  tap a model to read hotspot coordinates for js/data.js
tools/check-cards.html    see which picture each card index holds and which organ it opens
assets/cards/             printable card images
assets/thumbs/            home-screen pictures of each organ
assets/fonts/             Barlow, self-hosted (SIL Open Font License)
ar-stem-flashcards.jsx     reference React/Three.js molecule viewer (not used by index.html)
research/, *.md            study design, hypotheses, literature review, protocols
docs/RCTFR-review.md       code review: findings, changes, verification, open actions
```

## Editing content

Everything a subject-matter reviewer needs is in `js/data.js`: phase text, per-substance mechanisms, hotspot notes and the flashcard questions. Hotspot positions are normalised to the model's bounding box, so they stay correct if the fit changes. To add or move one, open `tools/hotspot-picker.html` (served over HTTP), pick the organ, tap the surface and paste the printed `pos`.

## Research log (opt-in)

On the home screen, under **Research study options**, a participant can tick *record my taps and quiz results anonymously on this device*. Events are stored in the browser's `localStorage` only and exported as CSV from the same place. Nothing is uploaded.

| Event | Detail |
|-------|--------|
| `session_start`, `target_found`, `target_lost` | organ |
| `model_loading` / `model_ready` / `model_error` | load time (ms) |
| `rotate` / `pinch_zoom` | degrees / scale |
| `hotspot_tap` | hotspot id |
| `substance`, `timeline`, `mode`, `reset_view` | selection / years / mode |
| `organ_open` | via `card` or `list` |
| `find_answer` | target part, tapped part, correct yes/no, latency (ms) |
| `card_reveal` | card index, reveal latency (ms) |
| `card_rating` | card index, recalled yes/no |
| `deck_done` | recalled / total |

These cover the interaction metrics named in METHODOLOGY.md (rotations, time on task, reveal-to-answer latency).

## Performance notes

The six models total about 3.6 MB (lung 1.3 MB is the largest). They were compressed from about 69 MB with the command below and still load on demand. To compress a new or replacement model the same way:

```bash
npx @gltf-transform/cli optimize in.glb out.glb --compress draco --texture-compress webp --texture-size 1024
```

The models now require the Draco and WebP glTF extensions (Draco decoder is self-hosted in `assets/draco/`). Re-check each model afterwards (and its hotspots) with the picker tool.

## Stack

A-Frame 1.4.2 · MindAR 1.2.2 (image tracking) · three.js (via A-Frame). No build step.
