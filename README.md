# OrganoAR

**See what smoking, alcohol and drugs do inside the body, before anyone offers you the first one.**

OrganoAR is a free, educational web app for students and schools. Point a phone at a printed organ card, or simply pick an organ, and explore it in 3D. No install and no headset.

**Open it:** https://karthickbalakrishnan.github.io/ar-flashcards/

**Organs:** heart, lungs, brain, liver, kidney, stomach, mouth and throat, pancreas, bladder and eye.

## Why it exists

- Among Indian students aged 13 to 15 who smoke cigarettes, 38% first tried one before age 10. ([GYTS India 2019](https://pib.gov.in/PressReleasePage.aspx?PRID=1744555))
- Tobacco kills more than 7 million people every year. ([WHO, 2026](https://www.who.int/news-room/fact-sheets/detail/tobacco))
- Alcohol caused 2.6 million deaths and drug use 0.6 million in 2019. ([WHO, 2024](https://www.who.int/news/item/25-06-2024-over-3-million-annual-deaths-due-to-alcohol-and-drug-use-majority-among-men))
- About 4 in 10 cancer cases are linked to preventable causes, and tobacco is the biggest. ([WHO and IARC, 2026](https://www.iarc.who.int/wp-content/uploads/2026/02/pr375_E.pdf))
- Tobacco use among those Indian students fell by 42% between 2009 and 2019. Change is possible.

## What students can do

- **Parts**: explore ten healthy organs with 71 labelled parts, each with a short explanation. Step through them or tap a point.
- **Effects**: choose alcohol, smoking or narcotics and slide the years. The organ is split down the middle, healthy on one side and changed on the other.
- **Quiz**: find five parts on the 3D model, picked at random each round, then answer two questions from memory.
- **Challenge**: *Protect the organs*. Sixteen questions: facts, myths and real situations, such as a friend offering a cigarette. Missed organs get a second chance. Play alone or in two teams.
- **Help**: who to talk to, with helpline numbers for India.

## For schools

We ask every school to start before age 10, show what happens inside the body, keep tobacco, alcohol and drugs away from the gate, and give every child an adult they can talk to without fear.

A 20-minute lesson:

1. **5 minutes:** open the lungs and find the parts on the healthy organ.
2. **5 minutes:** go to Effects, slide the years, and ask what changed.
3. **8 minutes:** play the challenge in two teams on one phone or a projector.
4. **2 minutes:** tell students who they can talk to in your school.

## Research

Built for the research project *Embodied Learning with AR and Interactive 3D Visualization for Science Education* by Karthick B, UX/HCI Research Scholar, NITTTR Chennai. See [RESEARCH.md](RESEARCH.md), [METHODOLOGY.md](METHODOLOGY.md) and `research/`.

This is an early prototype. It has not yet been shown to improve learning or change behaviour; that is what the study will test. The health content still needs review by a medical expert.

## Run it

The camera needs a secure context, so use `localhost` or HTTPS.

```bash
python3 -m http.server 8000      # from the repo root
# desktop: http://localhost:8000          phone: use the GitHub Pages URL (HTTPS)
```

## Cards

`assets/targets/organs.mind` is a compiled MindAR image-target file. The image order used when it was compiled decides which index is which organ:

| Index | Card | Organ |
|---|---|---|
| 0 | Heart | Heart |
| 1 | Kidney | Kidney |
| 2 | Liver | Liver |
| 3 | Lung | Lungs |
| 4 | Stomach | Stomach |
| 5 | Brain | Brain |
| 6 | Mouth | Mouth and throat |
| 7 | Pancreas | Pancreas |
| 8 | Bladder | Bladder |
| 9 | Eye | Eye |

Print cards 5 to 9 from `assets/cards/`.

The mapping is set in one place: `targetIndex` in `js/data.js`. **After recompiling `organs.mind`, open `tools/check-cards.html`.** It shows the picture stored at each index beside the organ it opens.

## Project layout

```
index.html              every screen of the app
cards.html              the five printable cards, one per A4 page
css/styles.css          design tokens and components
js/data.js              ALL organ content: phases, hotspots, flashcards, card→index map
js/challenge-data.js    challenge questions, facts, helplines and model credits, with sources
js/core.js              shared state, helpers, research log, saved scores
js/stage.js             3D: engine loading, organ component, labels, split view, gestures
js/panels.js            Parts, Effects and Quiz
js/scanner.js           camera and card tracking
js/home.js              home and schools pages
js/challenge.js         "Protect the organs" challenge
js/main.js              screens, addresses and the Back button
js/fit.js               auto-fits any GLB to the card (models ship at very different sizes)
assets/models/*.glb     organ models (loaded only when an organ is opened)
assets/vendor/          A-Frame 1.4.2 and MindAR 1.2.2, self-hosted, with their licences
assets/draco/           Draco decoder, self-hosted (liver.glb is Draco-compressed)
assets/targets/         MindAR target file
assets/cards/           printable card images
assets/home/            home page lungs, sharing picture and icons (renders of lung.glb)
assets/thumbs/          picture of each organ
assets/fonts/           Barlow, self-hosted (SIL Open Font License)
tests/                  content checks and a walk through the app, see tests/README.md
tools/hotspot-picker.html   tap a model to read hotspot coordinates for js/data.js
tools/check-cards.html      see which picture each card index holds and which organ it opens
ar-stem-flashcards.jsx  reference React/Three.js molecule viewer (not used by the app)
research/, *.md         study design, hypotheses, literature review, protocols
docs/RCTFR-review*.md   code and design reviews
LICENSE.md, CREDITS.md  copyright and permitted use, third-party credits
```

The scripts are plain files, not modules, so version numbers stay in the page. They share one object, `window.OA`, and load in the order listed in `index.html`.

## Links to share

Add the organ's key from `js/data.js` to the address to open it directly, for example `#heart`, `#lungs` or `#kidneys`. `#challenge` opens the challenge and `#schools` opens the page for teachers.

## Editing content

A subject-matter reviewer needs two files. `js/data.js` holds phase text, per-substance mechanisms, hotspot notes and flashcard questions. `js/challenge-data.js` holds the challenge, facts and helplines. Check the helpline numbers every year.

When you publish a change, raise every `?v=` number in `index.html`, `cards.html` and `js/scanner.js` so browsers load matching files.

Hotspot positions are normalised to the model's bounding box, so they stay correct if the fit changes. To add or move one, open `tools/hotspot-picker.html` (served over HTTP), pick the organ, tap the surface and paste the printed `pos`.

## Research log (opt-in)

On the schools page, under **Research study options**, a participant can tick *record my taps and quiz results anonymously on this device*. Events are stored in the browser's `localStorage` only and exported as CSV from the same place. Nothing is uploaded.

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
| `challenge_start` | teams yes/no |
| `challenge_answer` | question, correct yes/no, second chance yes/no, latency (ms) |
| `challenge_done` | right first time, organs protected, team score |

These cover the interaction metrics named in METHODOLOGY.md (rotations, time on task, reveal-to-answer latency).

## Saved scores

Best quiz and challenge scores are kept in `localStorage` under `organoar.progress.v1`, on the device only and separate from the research log. On a shared phone, clear them on the schools page between students.

## Performance notes

The home page loads without the 3D engine. A-Frame (1.3 MB) loads just after the page settles, or when an organ is opened if the phone asks to save data. MindAR (1.7 MB) and the card file (5.5 MB) load only when someone scans. Drawing stops when no organ is on screen, which saves battery. The app requests nothing from other websites.

The ten models total about 4 MB (lung 1.3 MB is the largest). The first six were compressed from about 69 MB with the command below and still load on demand. To compress a new or replacement model the same way:

```bash
npx @gltf-transform/cli optimize in.glb out.glb --compress draco --texture-compress webp --texture-size 1024
```

The models now require the Draco and WebP glTF extensions (Draco decoder is self-hosted in `assets/draco/`). Re-check each model afterwards (and its hotspots) with the picker tool.

## Stack

A-Frame 1.4.2 · MindAR 1.2.2 (image tracking) · three.js (via A-Frame). No build step.

## Copyright

© 2026 Karthick B. For educational, non-commercial use only. See [LICENSE.md](LICENSE.md).

The 3D models, libraries and fonts belong to their creators and keep their own licences. See [CREDITS.md](CREDITS.md).

OrganoAR is a teaching illustration, not medical advice.
