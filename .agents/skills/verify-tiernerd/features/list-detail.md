# List detail

A single list: header, title and description editing, the options sheet, ranking mode, the wishlist, and deleting the list.

## Sub-features

- Header: `Back` (reads "Lists"), `Share list` (share icon), `List options` (gear), and `Open profile`; once the page scrolls past the title, the title moves into the header bar.
- `Share list` hands the list to the system share sheet as a text file named `<title>.txt`, with no message text: `# <title>`, the description, a short paragraph saying how to read the list, `## Ranked (<N> items, best first)` with one line per item (`<rank>. <name> | <X>/10 | <description>`, the score only in scores mode), then `## Wishlist (<N> items, wants to try, not ranked yet)`. Empty parts are left out. It works offline and is disabled when `List options` is.
- The share sheet itself, and the file arriving in another app as an attachment named after the list with an empty input box (needs iPhone).
- Title block: the list title (a button labelled with the title), the description under it when one is set, and the list emoji when one is set (`List emoji: <emoji>`, covered in `emoji-and-ai.md`).
- Empty list: a dashed card "Add your first item" / "Add an item, then compare to rank it." (label `Add your first item. Add an item, then compare to rank it.`) opens the add sheet (see `add-and-rank.md`).
- Load error: a list that fails to load, with no copy saved on the device, shows the card "Couldn't load this list" / "Check your connection and try again." with a `Try again` button in either view, and `Add` stays disabled. When only the wishlist fails to load, or the device is offline, and no copy is saved, the Wishlist view shows the card "Couldn't load your wishlist" with `Try again` in place of the empty card, and `Share list` is disabled.
- Options sheet (`List options`): `Title`, `Description`, `List emoji`, a `Ranking mode` choice (`Ranked positions` or `Scores out of 10`), `Delete list`, `Cancel`, and `Save`. `Title` and `Description` show `Clear Title` / `Clear Description` when they hold text.
- `Cancel` and `Save` stay above the keyboard (needs iPhone).
- Tapping the title or the description opens the options sheet with that field focused.
- Ranking mode decides how item rows read: scores mode `<name>, rank <N>, <X> out of 10`, rank mode `<name>, rank <N>`.
- View toggle: under the title block two tabs, `Ranked · <N>` and `Wishlist · <N>` (labels `Ranked, <N> items` and `Wishlist, <N> items`), switch between the ranked rows and the wishlist. The app remembers per list and per device which view was last open; a list opens on `Ranked` by default. Ranking any new item switches to `Ranked`.
- Wishlist view: the entries saved with `Add to wishlist` (see `add-and-rank.md`), newest first. A row shows the entry's emoji when it has one (`Change emoji for <name>` opens the picker), its name and description (two lines at most), and a `Remove` button that deletes it at once with no confirm dialog. Tapping a row opens a details sheet titled with the name: the description, an `Item emoji` field, `Rank it` (starts the comparison at once; an empty list saves it as #1), `Remove from wishlist`, and `Close details`. Ranking an item with the same name, in any letter case, takes the entry off the wishlist. An empty wishlist shows the card button `Your wishlist is empty. Add something to try later.`, which opens the wishlist-only `Add to wishlist` sheet. On this view the `Add` menu offers `Add to wishlist` instead of `Add item`; saving keeps the screen on the Wishlist view.
- Delete list: confirms, deletes the list with its items and wishlist, and returns to Home.

## How to get to it (user POV)

- Home → tap a list card (`<title>, <N> items`).
- Home → `Create` → `New list` → type a title → `Create` → add a first item (the app opens the new list).
- A relaunch may reopen the last open list (session restore); `Back` leaves it.
- Open a list, `Add` → `Add item` → type a name → `Add to wishlist`, then tap the `Wishlist` tab. On the `Wishlist` tab, tap the empty card or `Add` → `Add to wishlist`. `Suggest next` → `Add to wishlist` does the same (see `emoji-and-ai.md`).
- `Share list` is in the header, left of `List options`.

Precondition for every bullet below: a list `Verify A` exists (create it through `lists-home.md`) and is open.

## Driving it in the browser

- Click the card `Verify A, 0 items` (find it with `tab.observe()`, then `tab.id(n)`) → `tab.waitForSelector('aria/List options')` and `aria/Back` resolve (both are accessibility labels, not page text), and the page shows `Verify A` and the card `Add your first item. Add an item, then compare to rank it.`.
- Click `aria/List options` → the `List options` sheet opens with `Title`, `Description`, `Delete list`, `Cancel`, and `Save`; the `Title` field holds `Verify A`.
- Edit the title: `tab.fill` the `Title` field with `Verify A v2` (find the field with `tab.observe()`), then click `aria/Save` → the sheet closes and the header shows `Verify A v2`.
- Read-back: `LIST_ID=$(curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq -r '.[] | select(.title=="Verify A v2") | .list_id')`, then `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID" | tee api.json | jq '{title, description, ranking_mode}'` → `"title": "Verify A v2"`.
- Edit the description: `aria/List options` → `tab.fill` the `Description` field with `Notes` → `aria/Save` → the text `Notes` appears under the title; `api.json` shows `"description": "Notes"`.
- Click the title (the heading `Verify A v2`, found with `tab.observe({ includeAll: true })`; a heading is not in the default `tab.observe()`) → the options sheet opens with the `Title` field focused; `tab.fill` extra text into it, then click `aria/Cancel` → the sheet closes with no confirm dialog and the title is unchanged. Click the description (the button `Notes`) → the sheet opens with the `Description` field focused; `aria/Cancel` closes it.
- Ranking mode: `aria/List options`, then click the `Scores out of 10. Based on list order, with optional manual scores.` radio (from `tab.observe()`; the checked one is the filled circle in the screenshot) → `aria/Save` → `api.json` shows `"ranking_mode": "score"`. Reopen, click the `Ranked positions. 1, 2, 3 — best first.` radio, `aria/Save` → `"ranking_mode": "rank"` (a new list starts in rank mode, so choosing `Ranked positions` first would send nothing). With an item in the list (for example `Verify C` from `lists-home.md`), rows read `<name>, rank <N>` in rank mode and `<name>, rank <N>, <X> out of 10` in scores mode.
- Wishlist: click the card `Add your first item. Add an item, then compare to rank it.`, `tab.fill` `Name` with `Dune` (find the field with `tab.observe()`), then click `aria/Add to wishlist` → the sheet closes without a comparison and `tab.waitForText('Saved "Dune" to your wishlist.')` finds the toast. `tab.observe()` lists the tabs `Ranked, 0 items` and `Wishlist, 1 item`; click the Wishlist tab → the row `Dune, on your wishlist` and the button `Remove Dune from wishlist` are listed and the empty-list card is gone. Read-back: `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID/wishes" | tee wishes.json | jq -c '[.[].name]'` → `["Dune"]`.
- `tab.reload()` → the app reopens the list (`tab.waitForSelector('aria/Back')`) with the title `Verify A v2` and the description `Notes`, on the Wishlist view with the row `Dune, on your wishlist`; the edits and the view survived. Another list opens on Ranked.
- Share list: record what the app hands to the share sheet with `await tab.evaluate(() => { window.__shared = null; navigator.share = async (data) => { const file = data.files[0]; window.__shared = { name: file.name, type: file.type, text: await file.text(), message: data.text ?? null }; }; })`, click `aria/Share list`, then `await tab.evaluate(() => window.__shared)` → `name` is `Verify A v2.txt`, `type` is `text/plain`, `message` is `null`, and `text` is exactly `# Verify A v2\nNotes\n\nThis is a personal ranked list exported from TierNerd. The owner ranked the items by comparing them head to head. 1 is their favorite. Notes after "|" are the owner's own words.\n\n## Wishlist (1 item, wants to try, not ranked yet)\n- Dune`. The recorder only reads what the app sends; it stands in for the share sheet, which a browser cannot show.
- Details: click the row `Dune, on your wishlist` → a sheet titled `Dune` with `aria/Rank it`, `aria/Remove from wishlist` and `aria/Close details`, and no `Which is better?`; `aria/Close details` closes it.
- Remove: click `Remove Dune from wishlist` (by id from `tab.observe()`) → the row disappears at once with no confirm dialog, `Your wishlist is empty` shows, and the same read-back now prints `[]`.
- Wishlist load error: with the wishlist empty and its view open, click `aria/Back`, then fail only the wishlist request and drop its saved copy: `await tab.evaluate(() => { window.__fetch = window.fetch; window.fetch = (input, init) => String(input?.url ?? input).endsWith('/wishes') ? Promise.reject(new TypeError('Failed to fetch')) : window.__fetch(input, init); for (const key of Object.keys(localStorage)) if (key.startsWith('cachedListWishes:')) localStorage.removeItem(key); })`. Reopen the list → the card `Couldn't load your wishlist` with `aria/Try again` shows, `Your wishlist is empty` does not, and `Share list` is disabled. Restore with `await tab.evaluate(() => { window.fetch = window.__fetch; })` and click `aria/Try again` → the empty card returns and `Share list` is enabled.
- Click `aria/Back` → Home, with the card `Verify A v2, 0 items`.
- Delete: open the list, `aria/List options`, then click `aria/Delete list` → a confirm dialog reading `Delete list` / `Are you sure you want to delete this list? All items will be permanently deleted.`. Dismiss (the tab stays on `setDialogs('dismiss')`) → the dialog closes and the list stays open. Repeat `aria/Delete list` with `setDialogs('accept')`, then back to `setDialogs('dismiss')` → Home appears without the card (the empty-state card shows when it was the only list), and `curl … "$API_URL/api/lists/"` no longer contains the title.

## Gotchas

- `List options` is disabled while the list is loading or while an item sheet is open; wait for the title and `Add your first item…` (or the rows) before clicking it.
- `Share list` is disabled under the same conditions as `List options`, and when the wishlist failed to load with no copy saved. Without the recorder, a browser with no share support shows the toast `Couldn't open the share sheet.`
- `Title` and `Description` each appear twice in the sheet (section label and input); `aria/Title` and `aria/Description` reach the input because the section label is plain text. `Clear Title` and `Clear Description` appear while a field holds text.
- The ranking radios and the item rows have dynamic labels; use `tab.observe()`.
- `Delete list` confirmation is a browser confirm dialog (title, blank line, message). There is no undo.
- `Save` with nothing changed closes the sheet without a request; an empty title shows "Title is required" and keeps the sheet open.
- On web the list title is a heading, not a button: `tab.observe({ includeAll: true })` lists it, and clicking it opens the options sheet.
- The tabs, the wishlist rows and their `Remove` buttons have dynamic labels (`Wishlist, <N> items`, `<name>, on your wishlist`, `Remove <name> from wishlist`): find them with `tab.observe()`. Rows are disabled while a sheet is open or the list is loading.
- A wishlist entry's name and description cannot be edited, only its emoji: remove and re-add. `Remove` has no undo.
