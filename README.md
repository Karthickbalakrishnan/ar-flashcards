# OrganoAR - AR Anatomy Flashcards

A mobile-first WebAR prototype for science education. Point a phone at a printed organ card and a 3D model appears over it.

- **Explore** — rotate and zoom the organ, tap the dots to learn about its parts, and use the substance and timeline controls to see how alcohol, smoking and narcotics affect it.
- **Recall** — answer short flashcard questions about the organ you are looking at, reveal the answer, then rate yourself.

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

| Index | Organ | Status |
|------:|-------|--------|
| 0 | Brain | active |
| 1 | Lungs | active |
| 2 | Heart | active |
| 3 | Liver | active |
| 4 | Kidneys | active |
| 5 | Stomach | **not in `organs.mind`** (the file holds 5 images) |

To enable the Stomach: recompile all six card images with the [MindAR compiler](https://hiukim.github.io/mind-ar-js-doc/tools/compile) (Stomach as image 6), replace `assets/targets/organs.mind`, set `MIND_TARGET_COUNT = 6` in `js/data.js`, and uncomment the `target5` entity in `index.html`. Confirm the mapping by scanning each card with `?debug=1`.

## Project layout

```
index.html                 page + A-Frame scene (one target entity per card)
css/styles.css             design tokens and components
js/data.js                 ALL content: organs, phases, hotspots, flashcards, card→index map
js/fit.js                  auto-fits any GLB to the card (models ship at very different sizes)
js/app.js                  components, gestures, Explore/Recall UI, opt-in research log
assets/models/*.glb        organ models (loaded lazily, only when a card is first seen)
assets/draco/              Draco decoder, self-hosted (liver.glb is Draco-compressed)
assets/targets/            MindAR target files
tools/hotspot-picker.html  tap a model to read hotspot coordinates for js/data.js
ar-stem-flashcards.jsx     reference React/Three.js molecule viewer (not used by index.html)
research/, *.md            study design, hypotheses, literature review, protocols
docs/RCTFR-review.md       code review: findings, changes, verification, open actions
```

## Editing content

Everything a subject-matter reviewer needs is in `js/data.js`: phase text, per-substance mechanisms, hotspot notes and the flashcard questions. Hotspot positions are normalised to the model's bounding box, so they stay correct if the fit changes. To add or move one, open `tools/hotspot-picker.html` (served over HTTP), pick the organ, tap the surface and paste the printed `pos`.

## Research log (opt-in)

On the start screen a participant can tick *record my taps and quiz results anonymously on this device*. Events are stored in the browser's `localStorage` only and exported as CSV with the link on the start screen. Nothing is uploaded.

| Event | Detail |
|-------|--------|
| `session_start`, `target_found`, `target_lost` | organ |
| `model_loading` / `model_ready` / `model_error` | load time (ms) |
| `rotate` / `pinch_zoom` | degrees / scale |
| `hotspot_tap` | hotspot id |
| `substance`, `timeline`, `mode`, `reset_view` | selection / years / mode |
| `card_reveal` | card index, reveal latency (ms) |
| `card_rating` | card index, recalled yes/no |
| `deck_done` | recalled / total |

These cover the interaction metrics named in METHODOLOGY.md (rotations, time on task, reveal-to-answer latency).

## Performance notes

The six models total about 3.3 MB (lung 1.3 MB is the largest). They were compressed from about 69 MB with the command below and still load on demand. To compress a new or replacement model the same way:

```bash
npx @gltf-transform/cli optimize in.glb out.glb --compress draco --texture-compress webp --texture-size 1024
```

The models now require the Draco and WebP glTF extensions (Draco decoder is self-hosted in `assets/draco/`). Re-check each model afterwards (and its hotspots) with the picker tool.

## Stack

A-Frame 1.4.2 · MindAR 1.2.2 (image tracking) · three.js (via A-Frame). No build step.
