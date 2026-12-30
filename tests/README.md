# Tests

**Content and files.** Needs only Node 20 or newer. Run it after every change to `js/data.js` or `js/challenge-data.js`.

```
node --test tests/data.test.mjs
```

**The app itself.** Walks through every screen in Chrome: parts, effects, quiz, challenge, research log, refused camera, failed download, no 3D support, and five screen sizes.

```
npm install --no-save playwright
npx playwright install chromium
node tests/ui.test.mjs
```

Add `SHOTS=screens` in front of the last line to save a picture of every screen. Set `CHROME=/path/to/chrome` to use a browser you already have.

Not covered: real cameras, printed cards and classroom light. Check those by hand on one Android phone and one iPhone before a study.
