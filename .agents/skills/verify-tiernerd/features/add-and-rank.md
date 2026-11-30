# Add and rank

Adding an item to a list and placing it by comparing it with the items already there: the add sheet (with `Add to wishlist`, which saves the item for later instead), the "Which is better?" comparison, undo, discard, and the result sheet.

## Sub-features

- Add sheet (`Add item`): a `Name` field (required, 60 characters at most, unique within the list), an optional description, `Cancel`, and an `Add item` button. A field holding text shows a `Clear <field>` button (`Clear Name`, `Clear Description`) that empties it.
- `Add to wishlist`: a button under the description in the add sheet opened inside a list. It saves the name and description to the list's wishlist instead of ranking the item, closes the sheet, and shows the toast `Saved "<name>" to your wishlist.`; the entry appears in the list's `Wishlist` section (see `list-detail.md`). The name is checked like `Add item` (required, 60 characters at most, not already ranked in the list), and a name already on the wishlist shows "This is already on your wishlist." under `Name`. An entry saved here has no emoji and shows 🔖 until it is ranked. It is queued offline like any other change (see `offline-sync.md`).
- Ranking from the wishlist: tapping a `Wishlist` row opens the add sheet filled with that entry's name, description, and emoji; `Cancel` closes it with no `Discard changes?` dialog because nothing has changed, and `Add item` starts the usual comparison. Ranking an item with the same name, in any letter case, takes the entry off the wishlist.
- Keyboard behavior of the add sheet (needs iPhone): `Cancel` and `Add item` stay above the keyboard; no `Done` / `Hide keyboard` button appears; dragging the sheet content down closes the keyboard.
- First item skips ranking: in an empty list the item is saved straight away; there is no comparison and no result sheet.
- Comparison (`Which is better?`): from the second item on, the new item is compared with existing items, one choice per screen. Choices read `<new name>. New.` and `<existing name>. Ranked <N> of <M>.`; a line "Landing between #<a> and #<b> of <total>" narrows with each answer; the list's title shows above it.
- `Undo last answer`: steps back one answer (disabled until one is given).
- `Discard item`: drops the new item without saving anything and shows the toast `"<name>" wasn't added.`.
- Result sheet: once the place is decided the item is saved and a sheet shows `Ranked!` (list in `Ranked positions` mode, with "Ranked #<N> of <M>") or `Scored!` (list in `Scores out of 10` mode, with "Scored <X>"); it closes by itself after about 1.5 seconds, or at once with `Done`.
- New lists default to `Ranked positions`, so a default list shows `Ranked!`; `Scored!` needs a list in `Scores out of 10` mode.
- Item rows: `<name>, rank <N>, <X> out of 10` in scores mode and `<name>, rank <N>` in rank mode, best first. An item with a description shows it under the name in muted italic text (two lines at most), and its label ends with `, <description>`.

## How to get to it (user POV)

- Open a list, tap the round `Add` button at the bottom, then `Add item`.
- On an empty list, tap the "Add your first item" card.
- From Home, creating a list through `Create` → `New list` ends in the same `Add item` sheet (the first item, so no comparison).
- Open a list, tap `Add`, then `Add item`, type a name, and tap `Add to wishlist`; later, tap its row in the `Wishlist` section to rank it.

## Driving it in the browser

- Precondition, through the UI: create a list `Verify R` with the default `Ranked positions` mode (`lists-home.md`: `aria/Create`, `aria/New list`, `tab.fill` the title, click the sheet's `Create` by id from `tab.observe()`, then `aria/Cancel`), then open it with the card `Verify R, 0 items` (by id from `tab.observe()`) → `tab.waitForText('Add your first item')` finds `Add your first item. Add an item, then compare to rank it.`.
- Click `aria/Add` → the menu opens: `tab.waitForText('Suggest next')`; it lists `Add item`, `Suggest next`, and `Close`.
- Click the `Add item` menu entry (by id from `tab.observe()`; the label recurs as the sheet's title and submit button) → the `Add item` sheet opens with the `Name` field focused.
- `tab.fill` `Name` with `Alpha`, then click the sheet's `Add item` button (by id from `tab.observe()`) → the sheet closes without a comparison and the row `Alpha, rank 1` is in the list.
- Repeat for `Beta` (`aria/Add`, the `Add item` menu entry, `tab.fill` `Beta`, the sheet's `Add item` button) → `tab.waitForText('Which is better?')`: the sheet shows `Landing between #1 and #2 of 2`, the choices `Beta. New.` and `Alpha. Ranked 1 of 1.`, `aria/Undo last answer` disabled, and `aria/Discard item`. Save `NN-compare.png`.
- Click the choice `Alpha. Ranked 1 of 1.` (by id from `tab.observe()`), then `tab.waitForText('Ranked!')` and screenshot in the same cell → the result sheet titled `Ranked!` shows `Beta` and the label `Ranked #2 of 2. Tap to continue.`; about 1.5 seconds later it closes on its own.
- `tab.observe()` → the list shows `Alpha, rank 1` and `Beta, rank 2`.
- Read-back: `LIST_ID=$(curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq -r '.[] | select(.title=="Verify R") | .list_id')`, then `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID/items" | tee api.json | jq -r '.[].name'` → `Alpha` then `Beta` (best first).
- `tab.reload()` → the app reopens `Verify R` (`tab.waitForSelector('aria/Back')`; `Back` is an accessibility label, not page text) and the rows `Alpha, rank 1` and `Beta, rank 2` are still there.
- Choosing the new item: in a second `Ranked positions` list holding only `Alpha` (`Verify C` from `lists-home.md` is one), add `Beta` and click `Beta. New.` (by id from `tab.observe()`) → `Ranked!` with the label `Ranked #1 of 2. Tap to continue.`, the list reads `Beta, rank 1` then `Alpha, rank 2`, and the items endpoint returns `Beta` then `Alpha`.
- Undo: with `Alpha` and `Beta` ranked, add `Gamma`; the first comparison is `Gamma. New.` against `Alpha. Ranked 1 of 2.`. Click `Alpha. Ranked 1 of 2.` (by id from `tab.observe()`) → the next comparison is against `Beta. Ranked 2 of 2.` and `aria/Undo last answer` is enabled; click `aria/Undo last answer` → the comparison against `Alpha. Ranked 1 of 2.` returns and `Undo last answer` is disabled again.
- Discard: in that comparison, click `aria/Discard item` → no confirmation; the sheet closes, `tab.waitForText('"Gamma" wasn\'t added.')` finds the toast, the list still has only `Alpha` and `Beta`, and the items endpoint returns two items.
- Scores mode: create a list in `Scores out of 10` mode (in the create sheet click the `Ranking mode: Ranked positions` row and the `Scores out of 10` radio, `aria/Done`, then the sheet's `Create`, each by id from `tab.observe()`), add `Alpha`, then `Beta` and click `Alpha. Ranked 1 of 1.` → the sheet is titled `Scored!` with the label `Scored <X>. Tap to continue.`; rows read `Alpha, rank 1, <X> out of 10` and `Beta, rank 2, <X> out of 10`. The sheet's `aria/Done` closes it early.
- Description on the row: in a `Scores out of 10` list (created as in the Scores mode bullet above), add `Alpha` with the description `First letter` (`tab.fill` `Description`), then `Beta` with no description, and rank it → `tab.observe()` shows `Alpha, rank <N>, <X> out of 10, First letter` and `Beta, rank <N>, <X> out of 10` with no trailing text; the screenshot shows `First letter` in muted italic under `Alpha` and the `Beta` row at its usual height.
- Clear: open `Add item`, `tab.fill` `Name` with `Temp`, click the `Clear Name` button (by id from `tab.observe()`) → the field shows `Enter item name` and `Clear Name` is gone.
- Validation: open `Add item`, leave `Name` empty, click the sheet's `Add item` button (by id from `tab.observe()`) → the sheet stays open with "Name is required"; `tab.fill` an existing name such as `Alpha` and submit → "An item with this name already exists in this list.".
- Cancel with text typed: `tab.fill` `Name` with `Temp`, then click `aria/Cancel` → a confirm dialog reading `Discard changes?` / `Your unsaved changes will be discarded.`; dismiss keeps the sheet open, accept closes it and no `Temp` row exists (dialog steps in `../SKILL.md`). With `Name` empty, `aria/Cancel` closes the sheet without a dialog.
- Save to the wishlist: in `Verify R` (`Alpha` and `Beta` ranked, `LIST_ID` set as in the read-back bullet above), click `aria/Add`, the `Add item` menu entry, `tab.fill` `Name` with `Dune`, then click `aria/Add to wishlist` → the sheet closes with no comparison, `tab.waitForText('Saved "Dune" to your wishlist.')` finds the toast, the rows `Alpha, rank 1` and `Beta, rank 2` are unchanged, and a `Wishlist` section lists `Dune, on your wishlist`. Read-back: `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID/wishes" | jq -c '[.[].name]'` → `["Dune"]`; the items endpoint still returns two items.
- Wishlist duplicates: open `Add item`, `tab.fill` `Name` with `dune`, click `aria/Add to wishlist` → the sheet stays open with "This is already on your wishlist." under `Name`; `tab.fill` `Alpha` and click `aria/Add to wishlist` again → "An item with this name already exists in this list.". Click the `Clear Name` button (by id from `tab.observe()`), then `aria/Cancel` → the sheet closes with no dialog.
- Rank from the wishlist: click the row `Dune, on your wishlist` (by id from `tab.observe()`) → the `Add item` sheet opens with `Dune` in `Name`; click `aria/Cancel` → the sheet closes with no confirm dialog and the row is still there. Click the row again, then the sheet's `Add item` button (by id from `tab.observe()`) → `tab.waitForText('Which is better?')`; answer the comparisons until `tab.waitForText('Ranked!')` → the list shows a row `Dune, rank <N>`, the `Wishlist` section is gone, and the same read-back prints `[]`.
- Remove from the wishlist: save `Arrival` as above, then click `Remove Arrival from wishlist` (by id from `tab.observe()`) → the row and the `Wishlist` section disappear with no confirm dialog, and the read-back prints `[]`.
- Wishlist offline: `source .verify/state.env`, then `kill -STOP "$BACKEND_PID"`; open `Add item`, `tab.fill` `Name` with `Tenet`, click `aria/Add to wishlist` → after up to 10 seconds the sheet closes and the row `Tenet, on your wishlist` is listed although the server never saw it. `kill -CONT "$BACKEND_PID"`, `tab.reload()`, then poll the read-back as in the flush proof of `offline-sync.md` → it prints `["Tenet"]` and the row is still listed.

## Gotchas

- The `Ranked!` / `Scored!` sheet lasts about 1.5 seconds (the app closes it on a timer), so click the answer and screenshot in the same cell, or wait on its text straight away; the rows and the API read-back are the lasting proof.
- A list's mode picks the sheet: only `Scores out of 10` lists show `Scored!`; the default `Ranked positions` shows `Ranked!`.
- The `Add item` text appears as the menu entry, the sheet title and its submit button, so click each by id from `tab.observe()`.
- The choice buttons (`<name>. New.`, `<name>. Ranked <N> of <M>.`) and item rows are dynamic labels; find them with `tab.observe()`.
- Cancelling an existing item's ranking (from `item-detail.md`) asks "Cancel ranking?" once an answer was given; discarding a new item never asks.
- Names are checked per list: the same name cannot be added twice in one list.
- `Add to wishlist` is not in the first-item sheet that follows `Create` → `New list` on Home, nor in the edit sheet.
- A wishlist entry is not a ranked item: it has no rank and is not counted in a Home card's `<N> items`.
