---
name: verify-tiernerd
description: 'Use once after the last edit of a task that changed a TierNerd UI source file (a .tsx file under frontend/src or a use*.ts hook in frontend/src/components), or for "verify", "smoke test", "show me a screenshot", or "audit the verify skill": starts a throwaway backend and the web build of the app, drives the scoped feature journeys in omp''s browser at iPhone size, and captures evidence.'
---

# Verify TierNerd in the browser

The app ships on iOS only. Its web build (`react-native-web`) exists only for this skill: it runs the same screens and logic as the iPhone app without Xcode.

## When to run

Once per task, after the last edit and after the task's checks pass (`make test` and `make typecheck`, or `make ci`), when the task changed a file named in the Source map in [features/README.md](features/README.md). Never after each edit. `make verify-up` takes about 5 seconds. Tasks that changed only other files (`services/`, `utils/`, `config/`, `fastapi/`, scripts, tests, docs) skip it, as do minor styling tweaks and single-line fixes.

Scope of that run:

1. Look up each file the task changed in the Source map.
2. Drive at most two feature files: the ones the most changed files map to, ties broken by Index order.
3. In each, drive only the drive bullets for the controls the task changed, plus the earlier bullets that create the state they need (a list, items, a ranking mode).
4. Report every other mapped feature file, every skipped bullet, and every `(needs iPhone)` sub-feature the task touched as not driven.

Drive both files in one `make verify-up` session, then run `make verify-down`.

When a drive bullet fails, read the source for that control before changing anything. If the app does what the task intended and the bullet is out of date, fix the bullet and drive it once more. If the app is wrong, fix the app, rerun the task's checks, and drive that bullet once more. If it still fails, stop, run `make verify-down`, and report the failure with its evidence path.

The full sweep (every feature file, in Index order) runs only when the user asks, normally at the end of a branch.

## Launch

Run `make verify-up` from the repo root. It starts:

- a throwaway SQLite backend on `http://127.0.0.1:8099` (`.verify/db.sqlite`, log `.verify/backend.log`) that accepts browser requests from the dev server's origin only;
- Metro on `http://127.0.0.1:8082` (log `.verify/metro.log`), with the web bundle built and pointed at that backend.

It prints `URL=…` and `API_URL=…`; running it again while both are healthy prints them and exits. It writes `.verify/session.json` (a session for `dev@tiernerd.com`, username `devuser`) and `.verify/token` (a bearer token for read-backs). Other ports: `VERIFY_PORT`, `VERIFY_BACKEND_PORT`.

A fresh `up` starts from an empty database; `make verify-down && make verify-up` is the reset. The shared dev API and its database are never used.

AI suggestions go through Vertex project `tiernerd-dev` with the same model as deployed dev, using the credentials from `make verify-ai-login`, which the user runs once in their own terminal, choosing `maxward4@gmail.com`. To use another project or model: `AI_PROJECT=<project> AI_MODEL=<model> make verify-up`.

## Drive

```js
const url = 'http://127.0.0.1:8082';
const { start } = await import(`${process.cwd()}/.agents/skills/verify-tiernerd/drive.mjs`);
const tab = await start(browser, url);
```

- Always open the tab with `start`, never `browser.open`. It opens its own browser at iPhone size, dismisses dialogs, and makes clicks, fills and waits allow 10 s for the control and let fades finish. A miss lists the controls on screen.
- Start from the signed-in baseline in [features/README.md](features/README.md).
- Code edits arrive by hot reload. `tab.reload()` keeps storage, so it is the persistence round-trip.
- Labelled controls are `` `aria/<label>` `` exactly as the feature file writes it. Dynamic or duplicated labels come from `tab.observe()`, then `tab.id(n)`.
- Wait with `waitForText` or `waitForSelector`, never fixed sleeps.
- Confirmations are browser confirm dialogs whose text is `<title>`, a blank line, then `<message>`. Keep the tab on `setDialogs('dismiss')` (dismiss is `Cancel`). To read the text, click from `tab.run`:
  ```js
  const text = await tab.run(async ({ page }) => {
    const seen = new Promise((resolve) => page.once('dialog', (dialog) => resolve(dialog.message())));
    await page.click('aria/Delete list');
    return seen;
  });
  ```
  To confirm (the destructive button), `await tab.setDialogs('accept')`, click, then `await tab.setDialogs('dismiss')` again.
- Read-backs use `curl` with `.verify/token` after `source .verify/state.env`.

## Not driven here

The web build cannot show these. Report each one the change touches as not driven, with the iPhone steps that would check it, and never write app state by script to stand in for them:

- Google sign-in;
- the on-screen keyboard and anything positioned relative to it;
- native alert appearance and button labels;
- pull to refresh;
- the photo picker (`My photo`);
- VoiceOver actions;
- safe-area insets;
- haptics;
- the iOS share sheet (`Share list` opens it);
- anything in `frontend/ios` or a native dependency.

## Evidence

[features/README.md](features/README.md) holds the selector convention and the proof and skip reporting rules. Evidence goes in `.verify/evidence/<YYYYMMDD-HHMMSS>-<feature>/`. `tab.screenshot({ format: 'png' })` returns a temporary PNG path; copy it to `NN-<step>.png` there. The final report lists the feature files and sub-features driven, the evidence paths, and what was not verified.

## Cleanup

Close the tab (`browser.close({ name: 'verify' })`), then run `make verify-down` after the last drive and after every failed attempt. It stops only the two servers `up` started and deletes the database, session and token. Logs stay in `.verify/` until the next `up` overwrites them, and `.verify/evidence/` survives; confirm it exists after teardown.

## Feature map

[features/README.md](features/README.md) indexes one file per feature area. Its Source map says which feature file a changed source file is driven with (see When to run). Update the feature file matching a change in the same change when behavior or labels move. `make feature-map` (also in `make ci` and the pre-commit hook) enforces the index, Source map and selector labels.

## Upkeep

Triggered by "audit the verify skill".

1. Fix the index and the Source map: every feature file listed, every link resolves, every source file mapped (`make feature-map`).
2. For each feature file, read the source it names and fix drift in sub-features, paths, and labels.
3. Drive every feature once live with the proof bar in [features/README.md](features/README.md).
4. Edit only this skill directory and `scripts/verify.sh`, never product code.
5. A behavior the app no longer has is either map drift (fix the map) or a product bug (report it; do not paper over it).

Report the outcome as one of `clean`, `changed`, or `blocked`, with the evidence paths.

## Gotchas

- A confirm raised by a click on a tab with no dialog policy wedges the tab: every later call fails with `Operation aborted`, including `handleDialog`. Close the tab and open a new one. `start` sets the policy.
- A dev warning banner that covers a control is closed with its own close button, not suppressed in app code.
- The console's `<button> cannot contain a nested <button>` error on Home comes from the list card's emoji button inside the card button; it is a dev warning, not a failure.
- An idle tab can freeze ("frozen and could not be resumed"). Close it, open a new one and re-run the seed; server data is untouched.
- `waitForText` matches visible text only. A label that exists only as an accessibility label (`Back`, `List options`) needs `waitForSelector('aria/…')`.
- `tab.reload()` can reopen the last screen instead of Home (navigation state is stored per user), so wait for the screen the bullet expects.
- Sheets fade in and out, so a text wait can resolve mid-fade. Before a screenshot of the screen behind a sheet, wait until the sheet's text is gone.
- To wait for something to disappear, pass `{ hidden: true }` to `waitFor`. `tab.id(n).click()` does not wait for fades; call `tab.observe()` right before it.
- Radios do not expose their checked state on web (`tab.observe()` reports every one unchecked). Read the choice from a screenshot or the API.
- AI fills a new list's or item's emoji a moment after it is created, so `List emoji:` and `Change emoji for …` buttons can appear late.
