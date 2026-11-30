# List detail

A single list: header, title and description editing, the options sheet, ranking mode, the wishlist, and deleting the list.

## Sub-features

- Header: `Back` (reads "Lists"), `List options` (gear), and `Open profile`; once the page scrolls past the title, the title moves into the header bar.
- Title block: the list title (a button labelled with the title), the description under it when one is set, and the list emoji when one is set (`List emoji: <emoji>`, covered in `emoji-and-ai.md`).
- Empty list: a dashed card "Add your first item" / "Add an item, then compare to rank it." (label `Add your first item. Add an item, then compare to rank it.`) opens the add sheet (see `add-and-rank.md`).
- Options sheet (`List options`): `Title`, `Description`, `List emoji`, a `Ranking mode` choice (`Ranked positions` or `Scores out of 10`), `Delete list`, `Cancel`, and `Save`. `Title` and `Description` show `Clear Title` / `Clear Description` when they hold text.
- `Cancel` and `Save` stay above the keyboard (needs iPhone).
- Tapping the title or the description opens the options sheet with that field focused.
- Ranking mode decides how item rows read: scores mode `<name>, rank <N>, <X> out of 10`, rank mode `<name>, rank <N>`.
- Wishlist: under the item rows (and under the empty-list card) a `Wishlist` section lists the entries saved with `Add to wishlist` (see `add-and-rank.md`). A card shows the entry's emoji (🔖 when it has none), its name, and its description (two lines at most), with a `Remove` button. Tapping a card opens the add sheet filled with that entry, ready to rank; `Remove` deletes the entry at once, with no confirm dialog. Ranking an item with the same name, in any letter case, takes the entry off the wishlist. The section is hidden while the wishlist is empty.
- Delete list: confirms, deletes the list with its items and wishlist, and returns to Home.

## How to get to it (user POV)

- Home → tap a list card (`<title>, <N> items`).
- Home → `Create` → `New list` → type a title → `Create` → add a first item (the app opens the new list).
- A relaunch may reopen the last open list (session restore); `Back` leaves it.
- Open a list, `Add` → `Add item` → type a name → `Add to wishlist`: the `Wishlist` section appears under the items. `Suggest next` → `Add to wishlist` does the same (see `emoji-and-ai.md`).

Precondition for every bullet below: a list `Verify A` exists (create it through `lists-home.md`) and is open.

## Driving it in the browser

- Click the card `Verify A, 0 items` (find it with `tab.observe()`, then `tab.id(n)`) → `tab.waitForSelector('aria/List options')` and `aria/Back` resolve (both are accessibility labels, not page text), and the page shows `Verify A` and the card `Add your first item. Add an item, then compare to rank it.`.
- Click `aria/List options` → the `List options` sheet opens with `Title`, `Description`, `Delete list`, `Cancel`, and `Save`; the `Title` field holds `Verify A`.
- Edit the title: `tab.fill` the `Title` field with `Verify A v2` (find the field with `tab.observe()`), then click `aria/Save` → the sheet closes and the header shows `Verify A v2`.
- Read-back: `LIST_ID=$(curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq -r '.[] | select(.title=="Verify A v2") | .list_id')`, then `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID" | tee api.json | jq '{title, description, ranking_mode}'` → `"title": "Verify A v2"`.
- Edit the description: `aria/List options` → `tab.fill` the `Description` field with `Notes` → `aria/Save` → the text `Notes` appears under the title; `api.json` shows `"description": "Notes"`.
- Click the title (the heading `Verify A v2`, found with `tab.observe({ includeAll: true })`; a heading is not in the default `tab.observe()`) → the options sheet opens with the `Title` field focused; `tab.fill` extra text into it, then click `aria/Cancel` → the sheet closes with no confirm dialog and the title is unchanged. Click the description (the button `Notes`) → the sheet opens with the `Description` field focused; `aria/Cancel` closes it.
- Ranking mode: `aria/List options`, then click the `Scores out of 10. Based on list order, with optional manual scores.` radio (from `tab.observe()`; the checked one is the filled circle in the screenshot) → `aria/Save` → `api.json` shows `"ranking_mode": "score"`. Reopen, click the `Ranked positions. 1, 2, 3 — best first.` radio, `aria/Save` → `"ranking_mode": "rank"` (a new list starts in rank mode, so choosing `Ranked positions` first would send nothing). With an item in the list (for example `Verify C` from `lists-home.md`), rows read `<name>, rank <N>` in rank mode and `<name>, rank <N>, <X> out of 10` in scores mode.
- Wishlist: click the card `Add your first item. Add an item, then compare to rank it.`, `tab.fill` `Name` with `Dune` (find the field with `tab.observe()`), then click `aria/Add to wishlist` → the sheet closes without a comparison, `tab.waitForText('Saved "Dune" to your wishlist.')` finds the toast, and a `Wishlist` section appears under the empty-list card with the row `Dune, on your wishlist` and the button `Remove Dune from wishlist` (both found with `tab.observe()`). Read-back: `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID/wishes" | tee wishes.json | jq -c '[.[].name]'` → `["Dune"]`.
- `tab.reload()` → the app reopens the list (`tab.waitForSelector('aria/Back')`) with the title `Verify A v2` and the description `Notes`, and the row `Dune, on your wishlist` is still under the empty-list card; the edits survived.
- Remove: click `Remove Dune from wishlist` (by id from `tab.observe()`) → the row and the `Wishlist` section disappear at once with no confirm dialog, and the same read-back now prints `[]`.
- Click `aria/Back` → Home, with the card `Verify A v2, 0 items`.
- Delete: open the list, `aria/List options`, then click `aria/Delete list` → a confirm dialog reading `Delete list` / `Are you sure you want to delete this list? All items will be permanently deleted.`. Dismiss (the tab stays on `setDialogs('dismiss')`) → the dialog closes and the list stays open. Repeat `aria/Delete list` with `setDialogs('accept')`, then back to `setDialogs('dismiss')` → Home appears without the card (the empty-state card shows when it was the only list), and `curl … "$API_URL/api/lists/"` no longer contains the title.

## Gotchas

- `List options` is disabled while the list is loading or while an item sheet is open; wait for the title and `Add your first item…` (or the rows) before clicking it.
- `Title` and `Description` each appear twice in the sheet (section label and input); `aria/Title` and `aria/Description` reach the input because the section label is plain text. `Clear Title` and `Clear Description` appear while a field holds text.
- The ranking radios and the item rows have dynamic labels; use `tab.observe()`.
- `Delete list` confirmation is a browser confirm dialog (title, blank line, message). There is no undo.
- `Save` with nothing changed closes the sheet without a request; an empty title shows "Title is required" and keeps the sheet open.
- On web the list title is a heading, not a button: `tab.observe({ includeAll: true })` lists it, and clicking it opens the options sheet.
- The wishlist rows and their `Remove` buttons have dynamic labels (`<name>, on your wishlist`, `Remove <name> from wishlist`): find them with `tab.observe()`. They are disabled while a sheet is open or the list is loading.
- Wishlist entries cannot be edited: remove and re-add. `Remove` has no undo. Renaming the item in the sheet opened from a row before ranking it leaves the original entry on the wishlist.
