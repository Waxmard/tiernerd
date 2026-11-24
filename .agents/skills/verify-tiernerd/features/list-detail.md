# List detail

A single list: header, title and description editing, the options sheet, ranking mode, and deleting the list.

## Sub-features

- Header: `Back` (reads "Lists"), `List options` (gear), and `Open profile`; once the page scrolls past the title, the title moves into the header bar.
- Title block: the list title (a button labelled with the title), the description under it when one is set, and the list emoji when one is set (`List emoji: <emoji>`, covered in `emoji-and-ai.md`).
- Empty list: a dashed card "Add your first item" / "Add an item, then compare to rank it." (label `Add your first item. Add an item, then compare to rank it.`) opens the add sheet (see `add-and-rank.md`).
- Options sheet (`List options`): `Title`, `Description`, `List emoji`, a `Ranking mode` choice (`Ranked positions` or `Scores out of 10`), `Delete list`, `Cancel`, and `Save`. `Title` and `Description` show `Clear Title` / `Clear Description` when they hold text; `Cancel` and `Save` stay above the keyboard.
- Tapping the title or the description opens the options sheet with that field focused.
- Ranking mode decides how item rows read: scores mode `<name>, rank <N>, <X> out of 10`, rank mode `<name>, rank <N>`.
- Delete list: confirms, deletes the list and its items, and returns to Home.

## How to get to it (user POV)

- Home → tap a list card (`<title>, <N> items`).
- Home → `Create` → `New list` → type a title → `Create` → add a first item (the app opens the new list).
- A relaunch may reopen the last open list (session restore); `Back` leaves it.

Precondition for every bullet below: a list `Verify A` exists (create it through `lists-home.md`) and is open.

## Driving it with AXe

- Tap the card `Verify A, 0 items` (by ref from `axe describe-ui --agent --view navigation --udid "$UDID"`) → `describe-ui` contains `Verify A`, `List options`, `Back`, and `Add your first item. Add an item, then compare to rank it.`.
- `axe tap --label "List options" --wait-timeout 5 --udid "$UDID"` → the `List options` sheet opens with `Title`, `Description`, `Delete list`, `Cancel`, and `Save`; the `Title` field holds `Verify A`.
- Edit the title: capture refs, `axe type ' v2' --agent --focus --udid "$UDID" --snapshot-id <id> --ref <Title field ref>` (appends to the existing text), then `axe tap --label "Save" --wait-timeout 5 --udid "$UDID"` → the sheet closes and the header shows `Verify A v2`.
- Read-back: `LIST_ID=$(curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq -r '.[] | select(.title=="Verify A v2") | .list_id')`, then `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID" | tee api.json | jq '{title, description, ranking_mode}'` → `"title": "Verify A v2"`.
- Edit the description: `List options` → type `Notes` into the `Description` field (by ref) → `Save` → the text `Notes` appears under the title; `api.json` shows `"description": "Notes"`.
- Tap the title (the button labelled `Verify A v2`, by ref) → the options sheet opens with the `Title` field focused; `axe tap --label "Cancel" --wait-timeout 5 --udid "$UDID"` after typing extra text → the sheet closes and the title is unchanged.
- Ranking mode: `List options`, then tap the `Ranked positions. 1, 2, 3 — best first.` radio (by ref) → it becomes the checked radio; `Save` → `api.json` shows `"ranking_mode": "rank"`. Repeat with the `Scores out of 10. Based on list order, with optional manual scores.` radio → `"ranking_mode": "score"`. With items present (`add-and-rank.md`), rows then read `<name>, rank <N>` in rank mode and `<name>, rank <N>, <X> out of 10` in scores mode.
- `make verify-reload`, then poll `describe-ui` for `My lists` or `List options` (tap `Back` if needed) → Home shows `Verify A v2, 0 items`; the title edit survived.
- `axe tap --label "Back" --wait-timeout 5 --udid "$UDID"` → Home, with the card `Verify A v2, 0 items`.
- Delete: open the list, `List options`, then `axe tap --label "Delete list" --wait-timeout 5 --udid "$UDID"` → an iOS alert titled "Delete list" says "Are you sure you want to delete this list? All items will be permanently deleted." with `Cancel` and `Delete`. Capture refs and tap `Cancel` → the alert closes and the list stays open. Repeat `Delete list` and tap `Delete` (by ref) → Home appears without the card (the empty-state card shows when it was the only list), and `curl … "$API_URL/api/lists/"` no longer contains the title.

## Gotchas

- `List options` is disabled while the list is loading or while an item sheet is open; wait for the title and `Add your first item…` (or the rows) before tapping it.
- `Title` and `Description` each appear twice in the sheet (section label and input), so address the fields by agent ref, never `--label`.
- The ranking radios and the item rows have dynamic labels; use agent refs.
- `Delete list` confirmation is an iOS alert (system UI), so its buttons are tapped by ref. There is no undo.
- `Save` with nothing changed closes the sheet without a request; an empty title shows "Title is required" and keeps the sheet open.
