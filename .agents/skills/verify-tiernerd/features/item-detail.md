# Item detail

Open a ranked item from a list to read its details, edit it, set a manual score, re-rank it, or delete it.

## Sub-features

- Edit sheet (titled `Edit item`), opened by tapping an item row: Name, emoji (`Choose emoji` / `Change emoji` plus `Remove`), `Score (optional)` (score-mode lists only), Description, and the buttons `Cancel`, `Save`, `Re-rank`, `Details`, `Delete Item`. Name and Description show `Clear <field>`; the score field has none (`Reset score to automatic` empties it). Score and Description show `Hide keyboard` while focused.
- Details sheet (titled with the item name), opened from the Edit sheet with `Details`: rank medal, score or rank badge, `Rank #<N> of <M>` (score mode) or `of <M> ranked` (rank mode), and the buttons `Re-rank`, `Edit`, `Delete Item`, `Close details`. Tapping the title, the description, or the score card (score mode) opens the Edit sheet with that field focused.
- Manual score: a typed score pins the item; blank means automatic. Details shows `Manual score · items without one adjust around it.` when pinned and `Scores are based on list order and any manual scores.` otherwise. `Reset score to automatic` clears the field.
- Score validation: input outside 0 to 10 gives `Score must be between 0.0 and 10.0.`; more than one decimal gives `Use at most one decimal place (for example, 7.5).`; scores outside the neighbouring manual scores give a `Score must be …` message naming the neighbour.
- Re-rank: the comparison sheet `Which is better?` with caption `Re-ranking`, `Undo last answer`, `Cancel ranking`; ends on the `Scored!` result sheet (score mode) or `Ranked!` (rank mode).
- Delete item: confirm alert titled `Delete Item`.
- Discard guard: leaving a changed Edit sheet asks `Discard changes?`.

## How to get to it (user POV)

Home, tap a list row, tap an item row: the Edit sheet opens. Tap `Details` in it for the Details sheet. The list needs at least two ranked items; the fresh state has no lists, so create them through the UI first (first bullet below).

## Driving it with AXe

Assume `source .verify/state.env` has run. "Capture" means `axe describe-ui --agent --view navigation --udid "$UDID"`, then `axe tap --agent --udid "$UDID" --snapshot-id <id> --ref <ref>` on the named element. Type with `axe type '<text>' --agent --focus --udid "$UDID" --snapshot-id <id> --ref <field ref>`.

- Precondition, create list `Detail A` with two items: `axe tap --label "Create" --wait-timeout 5 --udid "$UDID"`, then `axe tap --label "New list" --wait-timeout 5 --udid "$UDID"`; capture, type `Detail A` into the Title field, tap the sheet's `Create` button by ref → the sheet turns into `Add item` for that list. Type `Alpha` into Name, tap the sheet's `Add item` button by ref (the title and the button share the label) → first item has nothing to compare against, so the app opens `Detail A` with a row whose label starts `Alpha, rank 1`. Then `axe tap --label "Add" --wait-timeout 5 --udid "$UDID"`, `axe tap --label "Add item" --wait-timeout 5 --udid "$UDID"`, type `Beta`, tap the sheet's `Add item` button by ref → sheet `Which is better?` appears; tap the choice labelled `Beta. New.` by ref → `Scored!` shows briefly, then rows `Beta, rank 1, …` and `Alpha, rank 2, …` are listed.
- Read back: `LIST_ID=$(curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq -r '.[] | select(.title=="Detail A") | .list_id')`, then `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID/items" | jq '[.[] | {name, rating, manual_rating}]'` → two items, `manual_rating` null for both. Reuse this read-back after each step below.
- Capture, tap the `Alpha, rank 2, …` row by ref → sheet titled `Edit item` with Name `Alpha`, and `Save`, `Re-rank`, `Details`, `Delete Item` present.
- `axe tap --label "Details" --wait-timeout 5 --udid "$UDID"` → Details sheet titled `Alpha` showing `Rank #2 of 2` and `Scores are based on list order and any manual scores.`
- `axe tap --label "Close details" --wait-timeout 5 --udid "$UDID"` → the label `Close details` disappears from `axe describe-ui --udid "$UDID"` and both list rows are visible.
- Manual score: capture, tap the `Alpha` row by ref, capture the Edit sheet, type `7.5` into the `Score (optional)` field by ref (its placeholder reads `Automatic (…)`), then `axe tap --label "Save" --wait-timeout 5 --udid "$UDID"` → sheet closes and the row label becomes `Alpha, rank 2, 7.5 out of 10`; read-back shows Alpha `manual_rating` 7.5.
- Details of a pinned item: tap the `Alpha` row by ref, then `axe tap --label "Details" --wait-timeout 5 --udid "$UDID"` → Details sheet shows `Manual score · items without one adjust around it.`; `axe tap --label "Close details" --wait-timeout 5 --udid "$UDID"`.
- Reset: tap the `Alpha` row by ref, `axe tap --label "Reset score to automatic" --wait-timeout 5 --udid "$UDID"` → the Score field is empty again with an `Automatic (…)` placeholder; `axe tap --label "Save" --wait-timeout 5 --udid "$UDID"` → read-back shows Alpha `manual_rating` null.
- Invalid score: tap the `Alpha` row by ref, type `11` into the Score field by ref, `axe tap --label "Save" --wait-timeout 5 --udid "$UDID"` → sheet stays open and `Score must be between 0.0 and 10.0.` shows on the field; `axe tap --label "Cancel" --wait-timeout 5 --udid "$UDID"` → alert `Discard changes?` appears; capture and tap its `Discard` button by ref → sheet closes with Alpha unchanged.
- Cancel a re-rank: tap the `Alpha` row by ref, `axe tap --label "Re-rank" --wait-timeout 5 --udid "$UDID"` → sheet `Which is better?` with choices `Alpha. Re-ranking.` and `Beta. Ranked 1 of 2.`; `axe tap --label "Cancel ranking" --wait-timeout 5 --udid "$UDID"` → sheet closes and the order is unchanged.
- Re-rank: tap the `Alpha` row by ref, `axe tap --label "Re-rank" --wait-timeout 5 --udid "$UDID"`, capture and tap the choice `Alpha. Re-ranking.` by ref → `Scored!` shows briefly, then rows read `Alpha, rank 1, …` and `Beta, rank 2, …`; read-back shows Alpha with the higher `rating`.
- Same re-rank from Details: tap the `Beta` row by ref, `axe tap --label "Details" --wait-timeout 5 --udid "$UDID"`, `axe tap --label "Re-rank" --wait-timeout 5 --udid "$UDID"` → the same `Which is better?` sheet opens; `axe tap --label "Cancel ranking" --wait-timeout 5 --udid "$UDID"` to leave.
- Delete, cancel: tap the `Beta` row by ref, `axe tap --label "Delete Item" --wait-timeout 5 --udid "$UDID"` → alert `Delete Item` with `Delete "Beta"? This cannot be undone.`; capture and tap the alert's `Cancel` button by ref → Beta stays in the list and the read-back still lists two items.
- Delete, confirm: `axe tap --label "Delete Item" --wait-timeout 5 --udid "$UDID"` again, capture and tap the alert's `Delete Item` button by ref → sheet closes, the `Beta` row is gone, Home shows `Detail A, 1 item` after `axe tap --label "Back" --wait-timeout 5 --udid "$UDID"`; read-back lists only Alpha.
- Persistence: run `make verify-reload`, open `Detail A` again → the remaining row `Alpha, rank 1, …` is still listed.

## Gotchas

- Tapping an item row opens the Edit sheet, not Details; Details is reached with `Details`.
- `Score (optional)` and the score card are score-mode only; lists created with Ranking mode `Ranked positions` show `of <M> ranked` and no score field.
- The alert titled `Delete Item` has a button with the same label as the one on the sheet behind it; drive the alert by agent ref.
- The `Scored!` / `Ranked!` sheet closes by itself after 1.5 seconds; screenshot right after answering, then read the list rows.
- `Delete Item` and `Re-rank` are disabled while the list is still loading or an operation is in flight.
- `axe type '7.5'` into `Score (optional)` can drop the `.` and leave `75`. Type `7`, `.`, and `5` as separate `axe type` calls.
