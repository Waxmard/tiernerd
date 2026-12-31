# Lists home

Home ("My lists"): the list of the user's lists, its empty state, creating a list, sorting and manual order, pull to refresh, and the load-error card.

## Sub-features

- Home list: a header "My lists" with the avatar button (`Open profile`), and one card per list in the saved sort order (default `Recently modified`, newest change first), labelled `<title>, <N> items` (`1 item` for one) and showing "Modified today" ("Created today" under `Recently created`).
- Sort: with two or more lists, a `Sort lists` button beside the header opens a sheet of four radios (`Recently modified`, `Recently created`, `Title A to Z`, `Manual`). Picking one applies it, closes the sheet, and saves the choice to the account; `Cancel` closes it unchanged.
- Manual: each card shows a drag handle (three lines) in place of the chevron, labelled `Reorder <title>`. Dragging it moves the list and saves the order to the account. Lists never placed (new ones) come first, newest first.
- Manual, VoiceOver actions `Move up` and `Move down` on a card (needs iPhone).
- Empty state: with no lists, a dashed card "Create a list" / "Start ranking what you love." (label `Create a list. Start ranking what you love.`) opens the create sheet.
- Create button: the round `Create` button at the bottom opens a menu with `New list` and `Suggest list` (`Suggest list` is covered in `emoji-and-ai.md`); while the menu is open the button is labelled `Close`.
- Create sheet (`Create new list`): `Title` (required), a `Description: <text or Not set>` row, a `Ranking mode: <Ranked positions | Scores out of 10>` row (default `Ranked positions`), `Cancel`, and `Create`. `Title` and the description field show `Clear <field>` when they hold text.
- Closing the create sheet after changing the title, description or ranking mode asks "Discard changes?" first. An untouched sheet, or one holding only an untouched suggested title, closes at once.
- Create sheet, `Cancel` and `Create` stay above the keyboard (needs iPhone).
- After a list is created from `New list`, the sheet becomes an `Add item` sheet for that list (see `add-and-rank.md`); `Cancel` closes it and leaves the empty list on Home. Adding a first item instead opens the list.
- Open a list: clicking a card opens its detail screen (see `list-detail.md`).
- Pull to refresh: dragging the list down re-fetches the lists (needs iPhone).
- Load error: "Couldn't load your lists" / "Check your connection and try again." with a `Try again` button.

## How to get to it (user POV)

- Home is the first screen after sign-in, and the screen `Back` returns to from a list or from Profile.
- The create sheet is reached with `Create` then `New list`, or by tapping the empty-state card.

## Driving it in the browser

- Fresh state: `tab.waitForText('My lists')` and `tab.waitForText('Start ranking what you love.')` → the empty-state card (label `Create a list. Start ranking what you love.`) is in `tab.observe()`, and no card labelled `<title>, <N> items` is.
- Create a list (the main journey): click `aria/Create`, `tab.waitForText('New list')` → the menu is open and shows `New list` and `Suggest list`, and the button reads `Close`.
- Click `aria/New list` → the `Create new list` sheet opens with `Create` and `Cancel` visible.
- `tab.fill` on the `Title` field (placeholder `Enter list title`) with `Verify A` → the field shows `Verify A`.
- Click the sheet's `Create` button by id from `tab.observe()` (Home's `Create` button stays in the page behind the sheet, so `aria/Create` is ambiguous here) → the sheet becomes `Add item` with the intro text “Verify A”.
- Click `aria/Cancel` → the sheet closes and Home shows a card labelled `Verify A, 0 items`; the empty-state card is gone. Save `01-created.png` with `tab.screenshot({ format: 'png' })`.
- Read-back: `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | tee api.json | jq '.[] | {title, item_count, ranking_mode}'` → one entry with `"title": "Verify A"`, `"item_count": 0`, `"ranking_mode": "rank"` (the default `Ranked positions`). This also proves the bundle talks to the throwaway backend.
- Duplicate title: create a list titled `Verify A` again → the sheet stays open with `List already exists for current user` under the Title field. Click `aria/Cancel` → a confirm dialog reads `Discard changes?` / `Your unsaved changes will be discarded.`; dismissed, the sheet stays open with the title. Click it again with `setDialogs('accept')`, then back to `setDialogs('dismiss')` → the sheet closes and Home still shows one `Verify A`.
- `tab.reload()`, then `tab.waitForText('My lists')` (click `aria/Back` if the app restored into the list) → Home still shows `Verify A, 0 items`.
- Validation: click `aria/Create`, then `aria/New list`, then the sheet's `Create` by id from `tab.observe()` with the Title left empty → the sheet stays open and shows "Title is required".
- Options (in the same sheet, which creates `Verify B`): `tab.fill` the Title with `Verify B`, then click the `Ranking mode: Ranked positions` row (by id from `tab.observe()`) → the `Ranking mode` view opens with two radios (`Scores out of 10` and `Ranked positions`, by id; the checked one is the filled circle in the screenshot); click `Scores out of 10`, then `aria/Done` → back on the overview, the row now reads `Ranking mode: Scores out of 10`. The `Description: Not set` row (by id) opens a `Description` field the same way: `tab.fill` it with `Notes B`, then `aria/Done` → the row reads `Description: Notes B`. Finish with the sheet's `Create` (by id) and `aria/Cancel` → the read-back shows `"ranking_mode": "score"` and `"description": "Notes B"` for `Verify B`.
- Open a list: click the card `Verify A, 0 items` (by id from `tab.observe()`) → the list detail screen opens (`tab.waitForSelector('aria/List options')` and `aria/Back` resolve; both are accessibility labels, not page text); click `aria/Back` → Home.
- Sort (needs `Verify A`, then `Verify B`, created as above): Home lists `Verify B, 0 items` above `Verify A, 0 items`. Click `aria/Sort lists` → the sheet shows four radios with `Recently modified` checked (filled circle in the screenshot). Click the `Title A to Z` radio (by id from `tab.observe()`) → the sheet closes and Home lists A above B; `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/users/me" | jq .list_sort` → `"title"`. Open the sheet again and click `aria/Cancel` → it closes with the order and `list_sort` unchanged.
- Manual order: click `aria/Sort lists`, then the `Manual` radio (by id) → every card shows a handle and Home lists B above A. Save a `GET /api/lists/` read-back. Drag the `Reorder Verify B` handle to below the `Verify A` card with the mouse recipe in Gotchas → Home lists A above B; a new read-back shows `Verify A` with `"position": 0`, `Verify B` with `"position": 1`, and both `updated_at` values unchanged.
- Click the `Verify A` card (by id) → the list opens (the handle did not swallow the click); click `aria/Back`, then `tab.reload()` and `tab.waitForText('My lists')` → Home still lists A above B with the handles showing.
- First item from the create flow (this creates `Verify C`, so run it after the sort bullets): click `aria/Create`, `aria/New list`, `tab.fill` the Title with `Verify C`, click the sheet's `Create` (by id), then in the `Add item` sheet `tab.fill` the `Name` field (placeholder `Enter item name`) with `Alpha` and click the sheet's `Add item` button (by id from `tab.observe()`) → the app opens the new list with a row labelled `Alpha, rank 1` (default ranked positions mode), and the items endpoint returns `Alpha`.

## Gotchas

- Creating a list without suggesting one always continues into the `Add item` sheet; dismiss it with `Cancel` to see the list on Home.
- If the AI is on, a created list may gain an emoji shortly after creation (the app asks for one in the background); a card then shows a `Change emoji for <title>` button as well.
- "Couldn't load your lists" with `Try again` shows only when the load fails and the app has no cached list snapshot. A snapshot is written after the first successful load, so on the baseline (backend already answering) a failed refresh shows a toast instead and keeps the cards. Report the error card as unreachable unless the app loads with the backend down and no cache.
- `Create` and `Close` occur more than once while a sheet or the create menu is open (the screen behind stays in the page); use `tab.observe()` and `tab.id(n)` for those.
- `tab.drag` moves too fast to start a reorder. The handle is a `div` with no role, so `tab.observe()` does not list it: read its centre from `[aria-label="Reorder <title>"]` with `tab.evaluate`, then in `tab.run` call `page.mouse.move(x, y)`, `page.mouse.down()`, `wait(400)`, `page.mouse.move(x, y + i * 8)` for `i` = 1 to 20 with `wait(30)` between, `wait(300)`, and `page.mouse.up()`.
