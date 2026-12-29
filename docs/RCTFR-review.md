# OrganoAR code and design review (RCTFR)

> **Superseded in part by [RCTFR-review-2.md](RCTFR-review-2.md).** Finding 1 and open actions 1 and 2 below assumed the wrong card order; the review never opened the images stored in `organs.mind`.

Framework used: **R**ole · **C**ontext · **T**ask · **F**ormat · **R**eview (results and open actions).

## R — Role

Senior UX engineer and WebAR reviewer. The brief is to read every source file, find what breaks or misleads, and fix it. Code, interaction design and visual design are all in scope. Standards applied: WCAG 2.1 AA, mobile WebAR performance, and consistency with the research claims in `README`/`METHODOLOGY.md`.

## C — Context

- **Owner:** Karthick B, UX/HCI research scholar, NITTTR Chennai. The repo is both a working prototype and the study instrument for a PhD on embodied learning with AR.
- **Stack:** static site on GitHub Pages; A-Frame 1.4.2 and MindAR 1.2.2 from a CDN; no build step. Six GLB models, one compiled MindAR target file.
- **Audience:** school and college students on phones, held over printed cards.
- **Gap found:** the research documents promise flashcard recall, retrieval practice and interaction metrics. The old `index.html` (renamed "Precision Spatial Health Suite") had none of these, only a substance-exposure explorer.

## T — Task

1. Read all code and assets: `index.html`, `ar-stem-flashcards.jsx`, the 6 GLB models, the `.mind` target files, and the docs.
2. Test what can be tested without a printed card: render each model, inspect the target file, run the page headlessly.
3. Update code and design to fix the findings and close the gap between prototype and research claims.

## F — Format

Findings are ranked by impact. "Fixed" means changed in this update and verified as described in the Review section; "Action" means it needs something only the owner has.

### Findings

| # | Severity | Finding | Evidence | Status |
|---|----------|---------|----------|--------|
| 1 | Blocker | **Stomach card can never be detected.** `organs.mind` holds 5 images (targets 0–4) but the app registered 6. | Decoded the `.mind` file: 5 entries. | Fixed in code (Stomach shown as "more coming", no dead target). **Action:** recompile with 6 cards (README → Cards). |
| 2 | Blocker | **Fixed `scale="0.8"` on models of very different native sizes.** Fitted to the card, the kidney needs ×0.24, the lung ×3.1, the heart ×0.72, so most organs were tiny, huge or overflowed. | Measured rendered bounds of all 6 GLBs. | Fixed: `js/fit.js` auto-fits every model. |
| 3 | Blocker | **Liver model depends on Google's server.** `liver.glb` is Draco-compressed and A-Frame fetched the decoder from `gstatic.com`; blocked or offline networks get a silent failure. | Model failed to load when gstatic was unreachable. | Fixed: decoder vendored in `assets/draco/`. |
| 4 | High | **All ~69 MB of models load at start-up**, before the user scans anything. | `a-assets` listed all six. | Fixed: lazy load on first sighting, with a "Loading 3D model…" state and an error state. |
| 5 | High | **Dragging the slider also rotated the model.** Six `window` touch listeners rotated every organ, including ones not in view. | Code review; reproduced by test (slider drag → yaw unchanged now). | Fixed: one pointer controller, ignores UI, rotates only the active organ. |
| 6 | High | **Research claims not implemented:** flashcard recall, reveal-to-answer latency, rotation counts. | README/METHODOLOGY vs code. | Fixed: Recall mode + opt-in local research log (CSV export). |
| 7 | High | **Substance chips did not change the text.** Symptoms were identical for alcohol, smoking and narcotics; some wording was substance-specific ("Smoker's cough" under Alcohol). | `ORGAN_DATA` structure. | Fixed: phase text made substance-neutral, plus a per-substance mechanism line for each organ. |
| 8 | High | **"Health: 100%" was an invented number presented as a health score**; this conflicts with the study's "no misleading educational claims" rule. | Formula `100 − years × n × 3.8`. | Fixed: renamed "Impact index", smooth 0–100 formula, disclaimer on screen. Needs SME review of content. |
| 9 | Medium | **Tracking flicker and ordering bugs.** `targetLost` hid the UI immediately and a lost event for card A could hide the UI of card B just found. | Code review; tested. | Fixed: visible-set tracking, 0.9 s grace period. |
| 10 | Medium | **No error handling** for denied camera, no HTTPS, no WebGL, or MindAR failing; MindAR scanning UI was turned off with nothing in its place. | Code review. | Fixed: explicit messages, 30 s timeout, own scan hint. |
| 11 | Medium | **Accessibility.** Contrast failures (4 of 5 key pairs below 4.5:1), 12–32 px touch targets, no labels on slider/chips, zoom disabled. | Computed contrast ratios (below). | Fixed: AA colours, ≥44 px targets, ARIA labels/values, live regions, reduced motion, zoom allowed. |
| 12 | Medium | **Hotspot dots were guessed positions**, 0.04 radius (too small to tap), and only printed a name. | Rendered each model with a grid. | Fixed: positions read off the models by raycast, larger invisible hit areas, name + explanation, occlusion by the organ. |
| 13 | Medium | **Model recolouring lost original colours** (always lerped from white) and was not reversible. | Code review. | Fixed: base colours cached; tint, roughness and optional size shift are schematic and reversible. |
| 14 | Low | `ar-stem-flashcards.jsx` is not used by the page; stale `spin` prop, a React state update every frame, GPU memory never freed, no resize handling, hotspots visible through atoms. | Code review; bundled and run headlessly. | Fixed all five; documented as a reference component. |
| 15 | Low | `README.md` and `RESEARCH.md` were byte-identical; no run/deploy instructions. | `diff`. | Fixed: real README; `RESEARCH.md` keeps the research framing. |
| 16 | Low | 28 MB of per-organ `.mind` files are unused; 100vh breaks on mobile browser bars; no safe-area insets. | Code review. | 100vh/insets fixed. **Action:** delete the unused `.mind` files if not needed. |

### Design changes

- **Flow:** start gate with 3 steps and optional research consent → scan hint → organ panel. Mode switch **Explore | Recall** in the top bar.
- **Explore:** phase badge, impact meter, substance chips, timeline slider, tap-a-dot explanations; the details card can be collapsed to see more of the model.
- **Recall:** question → *Reveal answer* → *Got it / Review again* → deck summary. The details card and hotspots are hidden in this mode so answers are not visible.
- **Visual language:** same sky-blue/slate identity, frosted white panels over the camera feed, dark ink on tinted chips.

### Contrast (WCAG AA needs 4.5:1 for small text)

| Pair | Before | After |
|------|-------:|------:|
| Primary text on primary tint | 3.57 | 6.59 |
| Warning text on warning tint | 2.86 | 6.37 |
| Success text on success tint | 3.00 | 6.49 |
| Secondary text on white | 4.76 | 7.58 |
| White on primary button | 4.10 | 5.93 |

## R — Review

### Verified (headless Chrome, simulated card detection)

21 interaction checks pass with no console errors, including: all five models load (Draco liver included) and are fitted; hotspot tap and close; chips cannot all be deselected; phase and impact update with the timeline; canvas drag rotates and slider drag does not; wheel zoom and reset; Recall hides answers and scores a deck; short tracking flicker keeps the UI, real loss hides it; the latest card becomes active and the previous one is restored; nothing is stored unless the participant opts in. The React viewer was bundled and run: badges follow the model, occlusion works, `spin` updates live, switching molecules works.

### Not verified (needs a phone and printed cards)

- Real camera tracking and the card→organ index mapping (0–4). Scan each card once with `?debug=1`.
- Two-finger pinch on a touch screen (mouse and wheel paths were tested).
- Performance on mid-range phones with the 4–23 MB models; consider compressing them (README → Performance notes).
- The medical wording is general teaching content. Have a subject-matter reviewer check `js/data.js` and add citations before publication or a study.

### Open actions for the owner

1. Recompile `organs.mind` with 6 cards, then set `MIND_TARGET_COUNT = 6` and uncomment `target5`.
2. Scan all five existing cards with `?debug=1` to confirm the organ order.
3. Compress the GLB models; delete unused `.mind` files if they are not needed.
4. SME review of content; decide whether the optional research log needs ethics-committee wording on the start screen.
