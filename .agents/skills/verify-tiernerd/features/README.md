# TierNerd feature map

A user-facing sitemap of the iOS app: what each feature is, how a user reaches it, how to drive it with AXe on the simulator, and the end state that proves it works. `../SKILL.md` covers launching, evidence, and cleanup; this directory says what to drive.

## Baseline preconditions

Every journey assumes this state unless its file says otherwise:

- `make verify-up` has run and `make verify-doctor` shows no `FAIL` (and `ok ai` for AI-backed journeys).
- The app is signed in as `dev@tiernerd.com` (username `devuser`) on simulator `TierNerd Verify`, with an empty library (no lists).
- `source .verify/state.env` gives `$UDID` and `$API_URL`; `.verify/token` holds a bearer token for read-backs:
  `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/"`
- `make verify-reload` relaunches the app and keeps its storage (the persistence round-trip). `make verify-down && make verify-up` restores a fresh signed-in state.

A journey that needs more than this (a list, items, a ranking mode) says how to create it through the UI.

## Proof and skip reporting

- Evidence goes in `.verify/evidence/<YYYYMMDD-HHMMSS>-<feature>/`.
- Take numbered screenshots `NN-<step>.png` (`axe screenshot --udid "$UDID" --output <path>`) of both the action and the resulting state.
- Save an `api.json` read-back of every side effect. Read-backs confirm what the UI did; a direct API write is never the proof.
- Run a `make verify-reload` round-trip for anything that must persist.
- "It opens" is not proof: reach the end state the bullet names.
- Report the sub-features driven, the evidence paths, and what was not verified, each unreached path by name with its prerequisite. Never weaken a journey to make it pass.

## Label convention

- `axe tap --label "<label>" --wait-timeout 5 --udid "$UDID"` is written only for a label that appears verbatim in `frontend/src` as a whole string literal or JSX text. `make feature-map` (also in `make ci` and the pre-commit hook) fails when a `--label "…"` text is not in the source or a feature file is missing from the index below.
- Dynamic labels (list rows `<title>, <N> items`, item rows `<name>, rank <N>, <X> out of 10`, ranking choices, `Change emoji for <name>`), labels that appear more than once on one screen, and iOS system UI (alerts, pickers) never use `--label`. Capture refs with `axe describe-ui --agent --view navigation --udid "$UDID"`, then `axe tap --agent --udid "$UDID" --snapshot-id <id> --ref <ref>` on the element whose label matches.
- Exception, observed live: the ranking choices (`<name>. New.`, `<name>. Ranked <N> of <M>.`, `<name>. Re-ranking.`) show in agent captures without a `tap` action, so tap them with an agent selector: `axe tap --agent --udid "$UDID" --label-regex '^<name>\. '`.
- When a sheet is open, the screen behind it stays in the accessibility tree. A sheet button that shares a label with a control behind it (`Create` on Home) is tapped by ref.
- Type with `axe type '<text>' --agent --focus --udid "$UDID" --snapshot-id <id> --ref <field ref>`.
- Wait on a label appearing: `--wait-timeout` on the tap that needs it, or poll `axe describe-ui --udid "$UDID"` for the text. No fixed sleeps.

## Full sweep order

Run the index top to bottom. `account.md` ends with `Sign out`, which ends the seeded session: run `make verify-down && make verify-up` before the next file. Each later file states the list or items it needs and how to create them through the UI.

## Index

- [account](account.md): sign-in gate, session restore, profile, appearance, workspace background, sign out
- [lists-home](lists-home.md): home list, empty state, create list, sort and manual order, pull to refresh, load error
- [list-detail](list-detail.md): list header, title and description edit, options sheet, ranking mode, delete list
- [add-and-rank](add-and-rank.md): add an item, comparison flow, undo, discard, result sheet, first-item skip
- [item-detail](item-detail.md): item details, edit, manual score, re-rank, delete item
- [emoji-and-ai](emoji-and-ai.md): emoji picker for lists and items, suggest list, suggest next, bulk emoji fill
- [offline-sync](offline-sync.md): outbox queueing and flush, offline-disabled actions, error toasts

## Entry contract

Every feature file has:

- an H1 and a one-line summary;
- exactly four H2s in this order: `## Sub-features`, `## How to get to it (user POV)`, `## Driving it with AXe`, `## Gotchas`;
- drive bullets of the form `action → observable end state`;
- behavior-level wording short enough to run without reading source, with quoted wording copied from the source.

`## Gotchas` holds only known limits and facts read from source (a confirm alert, an auto-dismissing sheet), never guesses.
