# OrganoAR review 2: wrong organ on scan, and a new user flow (RCTFR)

**R**ole, **C**ontext, **T**ask, **F**ormat, **R**eview.

## R: Role

Senior WebAR engineer and UX designer, working on a research prototype that will be used with students.

## C: Context

- Owner: Karthick B, UX/HCI Research Scholar, NITTTR Chennai.
- Users: school and college students holding a phone over a printed card.
- Constraints: static GitHub Pages site, no build step, A-Frame 1.4.2 and MindAR 1.2.2. Cards already printed must keep working.
- Reported problem: scanning the Heart card shows the wrong organ.

## T: Task

1. Find out why the wrong organ appears, fix it, and make it hard to break again.
2. Check that every model, label and opening view is anatomically consistent with its card.
3. Rework the flow so a student can start without help, with or without a card, and is never interrupted.

## F: Format

### Root cause

`organs.mind` stores a small copy of each card picture. Those pictures are, in order, Heart, Kidney, Liver, Lung, Stomach. The code assumed Brain, Lungs, Heart, Liver, Kidneys, so **every** card opened the wrong organ.

| Index | Card in the file | Organ shown before | Organ shown now |
|---|---|---|---|
| 0 | Heart | Brain | Heart |
| 1 | Kidney | Lungs | Kidney |
| 2 | Liver | Heart | Liver |
| 3 | Lung | Liver | Lungs |
| 4 | Stomach | Kidneys | Stomach |
| 5 | Brain (new) | no such card | Brain |

### Other faults fixed

| Fault | Fix |
|---|---|
| Liver: right and left lobe labels were swapped, and it opened from the back while the card shows the front | Labels corrected, opens in anterior view |
| Several label points floated beside the part they name (gallbladder, renal vessels, ureter, brainstem) | Re-read from the model surface |
| Brain rendered as flat grey: its material used an extension this A-Frame version ignores | Model converted, original texture shows |
| Heart, lungs and stomach rendered too dark: metalness defaulted to 1 | Set to 0 where the model has no metalness map |
| No Brain card existed | Card drawn, compiled and added as index 5 |
| Mapping lived in both `index.html` and `js/data.js` | `js/data.js` only; targets are generated from it |

### Flow

| Before | Now |
|---|---|
| Nothing to do without a card or camera | Home screen has all six organs; the camera is optional |
| Losing the card closed the panel | Organ stays on screen, centred; notes and quiz continue |
| Effects of alcohol shown first, already at 1 year | Healthy anatomy first (Parts). Effects is its own tab and starts at healthy |
| Unlabelled dots | Named labels with leader lines, as on the cards. Choosing a part turns the model to it |
| Two recall questions per organ | Three "find it on the model" questions plus two recall questions, then practise only what was missed |
| Impact index out of 100 | Removed. It looked like a measurement and was not one |
| Phone Back button left the site | Returns to the home screen and turns the camera off |

### Research log changes

`mode` is now `parts`, `effects` or `quiz` (was `explore` or `recall`). `organ_open` and `find_answer` are new. `deck_done` now counts find and recall questions together. **Do not pool logs from before and after this change.**

## R: Review

### Tested

The real page was run in Chrome with a simulated camera showing each card at a slight angle, using MindAR's real detection.

- Old code: 0 of 5 cards opened the right organ. New code: 6 of 6.
- Losing a card, switching cards, a second scanning session, Back, drag, pinch, quiz scoring, practising missed items, a failed model download with retry, a refused camera, 320 px wide and landscape screens.

### Not tested

- Real phones, printed cards and classroom lighting.
- The medical wording. It is general teaching content and needs a subject expert before the study.

### Open actions

1. Scan all six printed cards on one Android phone and one iPhone.
2. Print `assets/cards/brain.png`.
3. Add the five original card images to `assets/cards/`; only low-resolution copies exist in this repo.
4. Have a subject expert review `js/data.js`.
