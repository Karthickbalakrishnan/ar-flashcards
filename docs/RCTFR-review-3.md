# OrganoAR review 3: full redesign of UX, interface and code (RCTFR)

**R**ole, **C**ontext, **T**ask, **F**ormat, **R**eview.

## R: Role

Product designer and front-end engineer, improving a working research prototype.

## C: Context

- Owner: Karthick B, UX/HCI Research Scholar, NITTTR Chennai.
- Users: school students on phones, and teachers with a laptop or projector.
- Kept as they were: health wording, statistics, helplines, hotspot positions, card mapping, research log events, and the look taken from the printed cards.
- Constraints: static GitHub Pages site, no build step, A-Frame 1.4.2 and MindAR 1.2.2.

## T: Task

Improve the user experience, the design and the code across the whole app.

## F: Format

### Problems found, most serious first

| # | Problem | Change |
|---|---|---|
| 1 | The main button was "Scan a card", but most visitors have no card, and only five of the ten can be downloaded | The home page opens with a slider that shows the idea at once. "Open the lungs in 3D" comes first and scanning second |
| 2 | Effects had nothing to compare with. The healthy organ was gone as soon as the slider moved | Split view: the same organ, healthy on the left and changed on the right, with a line you can drag. Stops at 0, 5, 10 and 20+ years |
| 3 | Laptops and projectors showed a phone layout | Panel beside the organ, full list of parts, and challenge text large enough for a classroom |
| 4 | The page waited for 3 MB of 3D code from two other websites. If a school network blocked them, the page was empty | Both libraries are in this repo and load when needed. The home page and challenge work without them |
| 5 | Parts were in a sideways strip that hid most of them | Previous and next on phones, a full list on laptops. The chosen part gets the organ to itself on phones |
| 6 | Student, teacher and research content shared one long page | Schools have their own page: lesson, printable cards, facts, study options and credits |
| 7 | Organs away from the centre leaned and bulged, and tall ones ran under the top bar | A narrower lens, and the picture is moved instead of the organ |
| 8 | Leaving the challenge halfway lost the round | The round is kept until the page is closed |
| 9 | No way to go from one organ to the next | "Next organ" in the top bar and at the end of a quiz |
| 10 | Wrong answers were shown in red | Plain dark text. Red is kept for the main action |

### Code

| Before | Now |
|---|---|
| One 813-line `app.js` | Six focused files. See the README |
| The 3D engine kept drawing behind the home page | Drawing stops when no organ is on screen |
| No tests | Content checks and a walk through the app |
| No address for an organ | `#heart`, `#challenge` and `#schools` can be shared |
| Without 3D support an organ page was empty | A picture, all the part notes and the recall questions still work |

Removed because nothing used them: `ar-stem-flashcards.jsx` (an old React molecule viewer) and `assets/targets/placeholder.txt`. Both are still in the Git history.

### Research log

Event names and fields have not changed, and logging is still off until a participant agrees. The interface has changed a lot, so **do not pool logs from before and after this change.** Previous and next also record `hotspot_tap`.

## R: Review

### Tested

- `tests/data.test.mjs` and `tests/ui.test.mjs`, including 320, 360, 390, 768 and 1440 px wide screens and a phone held sideways.
- Automatic accessibility scan (axe, WCAG 2.2 AA rules) of home, schools, Parts, Effects, Quiz and the challenge.
- Scanning, in Chrome with a simulated camera: the Brain card was found, lost, and followed by the Eye card, using MindAR's real detection.

### Not tested

- Real phones, printed cards and classroom light. The other eight cards were not scanned again; their mapping is unchanged and is checked by a test.
- Screen readers with real users.
- Whether the split view, or any other part of the app, helps students learn. That is the study's question.

### Open actions

1. Scan every printed card on one Android phone and one iPhone.
2. Add the original Heart, Kidney, Liver, Lungs and Stomach card images to `assets/cards/`, then list them in `PRINTABLE` in `js/home.js` and in `cards.html`.
3. Have a medical expert review `js/data.js` and `js/challenge-data.js`.
4. Replace the kidney and stomach models before any commercial use.
5. Decide whether saved scores should be switched off on study phones.
