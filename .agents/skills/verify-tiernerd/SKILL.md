---
name: verify-tiernerd
description: Use after any TierNerd frontend UI or behavior change, or for "verify", "smoke test", "show me a screenshot", or "audit the verify skill": launches the iOS app on a dedicated simulator against a throwaway backend, drives it with AXe, and captures evidence.
---

# Verify TierNerd on the simulator

## Launch

Run `make verify-up` from the repo root. It starts:

- the simulator `TierNerd Verify` (booted if needed);
- a throwaway SQLite backend on `http://127.0.0.1:8099` (`.verify/db.sqlite`, log `.verify/backend.log`);
- Metro on port 8082 (log `.verify/metro.log`), with the bundle pointed at that backend;
- the dev client, signed in as `dev@tiernerd.com` (username `devuser`) with an empty library.

AI suggestions go through Vertex project `tiernerd-dev` with the same model as deployed dev, using the credentials from `make verify-ai-login`. To use another project or model: `AI_PROJECT=<project> AI_MODEL=<model> make verify-up`.

Prerequisites the user runs in their own terminal (Homebrew and `xcodebuild` are sandbox-blocked in agent sessions):

- `brew install cameroncooke/axe/axe`
- `make verify-build`: installs the Debug dev client on the simulator. Needed once, and again after native dependency changes.
- `make verify-ai-login`: once, choosing `maxward4@gmail.com`.

Every `up` starts from an empty database and cleared app storage. One instance at a time: `up` refuses to start while `.verify/state.env` exists. The shared dev API and its database are never used.

## Doctor

Run `make verify-doctor` first whenever anything looks off, and again after any failed drive. Every line should read `ok`; `warn ai` means AI suggestions are unavailable (see `emoji-and-ai.md`).

## Drive

```bash
source .verify/state.env   # UDID, API_URL, METRO_URL, BACKEND_PID, METRO_PID
```

Then use AXe with `--udid "$UDID"`. Read `axe init --print` once and `axe <command> --help` for flags; this section only sets the house rules.

- Select by accessibility label. Use coordinates only for a control with no label, and say so.
- Labels that appear verbatim in `frontend/src`: `axe tap --label "<label>" --wait-timeout 5 --udid "$UDID"`.
- Dynamic or repeated labels (list rows `<title>, <N> items`, item rows, ranking choices) and iOS system UI: `axe describe-ui --agent --view navigation --udid "$UDID"`, then `axe tap --agent --udid "$UDID" --snapshot-id <id> --ref <ref>`.
- Type with `axe type '<text>' --agent --focus --udid "$UDID" --snapshot-id <id> --ref <field ref>`.
- Wait on a label appearing or disappearing, never on fixed sleeps.
- Code edits arrive by Fast Refresh. `make verify-reload` forces a clean relaunch and keeps app storage, so it doubles as the persistence round-trip.

## Evidence

- Directory: `.verify/evidence/<YYYYMMDD-HHMMSS>-<feature>/`.
- Numbered screenshots `NN-<step>.png` (`axe screenshot --udid "$UDID" --output <path>`) of both the action and the resulting state.
- `api.json` proving the side effect: `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/"` (or the item endpoint).
- A `make verify-reload` round-trip for anything that must persist.

Proof bar:

- Drive the real user path. Internal setters or direct API writes are never the proof; API reads only confirm what the UI did.
- "It opens" is not a proof. Show the end state the feature file names.
- A path that cannot be reached is reported by name with its prerequisite, never skipped silently or weakened to pass.

The final report lists the feature files and sub-features driven, the evidence paths, and what was not verified.

## Cleanup

Run `make verify-down` after the last drive and after every failed attempt. It stops only the processes `up` started, shuts the simulator down (also when nothing is up), and deletes the database, token and logs. `.verify/evidence/` survives; confirm it exists after teardown.

## Feature map

[features/README.md](features/README.md) indexes one file per feature area. The file matching a change defines its coverage set: drive its journeys and update it in the same change when behavior or labels move. `make feature-map` (also in `make ci` and the pre-commit hook) fails when a file is missing from the index or a `--label "…"` no longer exists in `frontend/src`.

## Upkeep

Triggered by "audit the verify skill".

1. Fix the index: every feature file listed, every link resolves (`make feature-map`).
2. For each feature file, read the source it names and fix drift in sub-features, paths, and labels.
3. Drive every feature once live with the proof bar above.
4. Edit only this skill directory and `scripts/verify.sh`, never product code.
5. A behavior the app no longer has is either map drift (fix the map) or a product bug (report it; do not paper over it).

Report the outcome as one of `clean`, `changed`, or `blocked`, with the evidence paths.

## Gotchas

- The first `axe describe-ui` right after a cold boot can fail with `Timed out creating the simulator remote automation session`. Run it again; `make verify-up` already polls through this.
- On a fresh simulator, the first time the keyboard opens, iOS covers it with "Speed up your typing by sliding your finger across the letters to compose a word." Dismiss it once with `axe tap --label "Continue" --wait-timeout 5 --udid "$UDID"`.
- The capture an agent tap returns right after a navigation or a sheet opening can be mid-transition (controls listed as `pinchWithin|other`, or the previous screen). If the control you need is missing or has no `tap` action, run `describe-ui` again before acting.
- Sheets keep the screen behind them in the accessibility tree, and the ranking choices never advertise `tap`; [features/README.md](features/README.md) says how to tap both.
- If no on-screen keyboard appears when a field is focused (any `axe type` call, even from an earlier session, flips iOS into hardware-keyboard mode), run `xcrun simctl spawn "$UDID" defaults write com.apple.keyboard.preferences HardwareKeyboardLastSeen -bool false` and the same for `AutomaticMinimizationEnabled`, then focus the field again by tapping. Rebooting the simulator does not reset it.
- Back-to-back `axe swipe` calls can close the on-screen keyboard. Pause about a second between swipes while the keyboard must stay up.
- `describe-ui --agent --view navigation` lists at most 64 rows, so in a long emoji grid the keyboard keys and `Clear Search emoji` can be missing. Use `axe tap --label`, or read frames from plain `describe-ui`.
