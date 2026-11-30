# Item detail

Open a ranked item from a list to read its details, edit it, set a manual score, re-rank it, or delete it.

## Sub-features

- Edit sheet (titled `Edit item`), opened by tapping an item row: Name, emoji (`Choose emoji` / `Change emoji` plus `Remove`), `Score (optional)` (score-mode lists only), Description, and the buttons `Cancel`, `Save`, `Re-rank`, `Details`, `Delete Item`. Name and Description show `Clear <field>`; the score field has none (`Reset score to automatic` empties it).
- Details sheet (titled with the item name), opened from the Edit sheet with `Details`: rank medal, score or rank badge, `Rank #<N> of <M>` (score mode) or `of <M> ranked` (rank mode), and the buttons `Re-rank`, `Edit`, `Delete Item`, `Close details`. Tapping the title, the description, or the score card (score mode) opens the Edit sheet with that field focused.
- Manual score: a typed score pins the item; blank means automatic. Details shows `Manual score · items without one adjust around it.` when pinned and `Scores are based on list order and any manual scores.` otherwise. `Reset score to automatic` clears the field.
- Score validation: input outside 0 to 10 gives `Score must be between 0.0 and 10.0.`; more than one decimal gives `Use at most one decimal place (for example, 7.5).`; scores outside the neighbouring manual scores give a `Score must be …` message naming the neighbour.
- Re-rank: the comparison sheet `Which is better?` with caption `Re-ranking`, `Undo last answer`, `Cancel ranking`; ends on the `Scored!` result sheet (score mode) or `Ranked!` (rank mode).
- Delete item: confirm dialog titled `Delete Item`.
- Discard guard: leaving a changed Edit sheet asks `Discard changes?`.

## How to get to it (user POV)

Home, tap a list row, tap an item row: the Edit sheet opens. Tap `Details` in it for the Details sheet. The list needs at least two ranked items; the fresh state has no lists, so create them through the UI first (first bullet below).

## Driving it in the browser

Item rows, ranking choices and the sheet's `Create` / `Add item` buttons come from `tab.observe()`, then `tab.id(n)`. Confirm dialogs follow the dialog steps in `../SKILL.md`.

- Precondition, create list `Detail A` with two items in Scores mode (a new list defaults to Ranked positions, which has no score field): click `aria/Create`, then `aria/New list`; `tab.fill` the Title field with `Detail A`; click the `Ranking mode: Ranked positions` row (by id), click the radio `Scores out of 10. …` (by id) and its `Done` button → the row now reads `Ranking mode: Scores out of 10`; click the sheet's `Create` button (by id) → the sheet turns into `Add item` for that list. `tab.fill` Name with `Alpha` and click the sheet's `Add item` button (by id; the title and the button share the label) → first item has nothing to compare against, so the app opens `Detail A` with a row whose label starts `Alpha, rank 1`. Then click `aria/Add`, then the `Add item` option it shows (by id), `tab.fill` Name with `Beta`, click the sheet's `Add item` button (by id) → sheet `Which is better?` appears; click the choice labelled `Beta. New.` (by id) → `Scored!` shows briefly, then rows `Beta, rank 1, …` and `Alpha, rank 2, …` are listed.
- Read back: `LIST_ID=$(curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq -r '.[] | select(.title=="Detail A") | .list_id')`, then `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID/items" | jq '[.[] | {name, rating, manual_rating}]'` → two items, `manual_rating` null for both. Reuse this read-back after each step below.
- Click the `Alpha, rank 2, …` row (by id) → sheet titled `Edit item` with Name `Alpha`, and `aria/Save`, `aria/Re-rank`, `aria/Details`, `aria/Delete Item` present.
- Click `aria/Details` → Details sheet titled `Alpha` showing `Rank #2 of 2` and `Scores are based on list order and any manual scores.`
- Click `aria/Close details` → `Close details` disappears and both list rows are visible.
- Manual score: click the `Alpha` row (by id), `tab.fill` `aria/Score (optional)` with `7.5` (its placeholder reads `Automatic (…)`), then click `aria/Save` → sheet closes and the row label becomes `Alpha, rank 2, 7.5 out of 10`; read-back shows Alpha `manual_rating` 7.5.
- Details of a pinned item: click the `Alpha` row (by id), then `aria/Details` → Details sheet shows `Manual score · items without one adjust around it.`; click `aria/Close details`.
- Reset: click the `Alpha` row (by id), click `aria/Reset score to automatic` → the Score field is empty again with an `Automatic (…)` placeholder; click `aria/Save` → read-back shows Alpha `manual_rating` null.
- Invalid score: click the `Alpha` row (by id), `tab.fill` `aria/Score (optional)` with `11`, click `aria/Save` → sheet stays open and `Score must be between 0.0 and 10.0.` shows on the field; click `aria/Cancel` → a confirm dialog reading `Discard changes?` / `Your unsaved changes will be discarded.`; dismiss keeps the sheet open, accept closes it with Alpha unchanged.
- Cancel a re-rank: click the `Alpha` row (by id), click `aria/Re-rank` → sheet `Which is better?` with choices `Alpha. Re-ranking.` and `Beta. Ranked 1 of 2.`; click `aria/Cancel ranking` → sheet closes and the order is unchanged.
- Re-rank: click the `Alpha` row (by id), click `aria/Re-rank`, click the choice `Alpha. Re-ranking.` (by id) → `Scored!` shows briefly, then rows read `Alpha, rank 1, …` and `Beta, rank 2, …`; read-back shows Alpha with the higher `rating`.
- Same re-rank from Details: click the `Beta` row (by id), click `aria/Details`, click `aria/Re-rank` → the same `Which is better?` sheet opens; click `aria/Cancel ranking` to leave → the Details sheet is still open behind it; click `aria/Close details`.
- Delete, cancel: click the `Beta` row (by id), click `aria/Delete Item` → a confirm dialog reading `Delete Item` / `Delete "Beta"? This cannot be undone.`; dismiss → Beta stays in the list and the read-back still lists two items.
- Delete, confirm: click `aria/Delete Item` again and accept the confirm dialog → sheet closes, the `Beta` row is gone, Home shows `Detail A, 1 item` after clicking `aria/Back`; read-back lists only Alpha.
- Persistence: `tab.reload()`, wait for `My lists`, open `Detail A` again → the remaining row `Alpha, rank 1, …` is still listed.

## Gotchas

- Tapping an item row opens the Edit sheet, not Details; Details is reached with `Details`.
- `Score (optional)` and the score card are score-mode only; lists created with Ranking mode `Ranked positions` show `of <M> ranked` and no score field.
- The `Scored!` / `Ranked!` sheet closes by itself after 1.5 seconds; screenshot right after answering, then read the list rows.
- `Delete Item` and `Re-rank` are disabled while the list is still loading or an operation is in flight.
- The Edit sheet scrolls inside its frame; `Details` and `Delete Item` sit below `Re-rank` and may start off-screen, so click them by `aria/` selector rather than by coordinates.
- Cancelling a re-rank started from Details returns to the Details sheet, not the list.
