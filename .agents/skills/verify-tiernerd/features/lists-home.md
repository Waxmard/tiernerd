# Lists home

Home ("My lists"): the list of the user's lists, its empty state, creating a list, sorting and manual order, pull to refresh, and the load-error card.

## Sub-features

- Home list: a header "My lists" with the avatar button (`Open profile`), and one card per list in the saved sort order (default `Recently modified`, newest change first), labelled `<title>, <N> items` (`1 item` for one) and showing "Modified today".
- Sort: with two or more lists, a `Sort lists` button beside the header opens a sheet of four radios (`Recently modified`, `Newest created`, `Title A to Z`, `Manual`). Picking one applies it, closes the sheet, and saves the choice to the account; `Cancel` closes it unchanged.
- Manual: each card shows a drag handle (three lines) in place of the chevron, labelled `Reorder <title>` for VoiceOver but grouped into the card's element. Dragging it moves the list and saves the order to the account. Lists never placed (new ones) come first, newest first. Cards also offer the VoiceOver actions `Move up` and `Move down`.
- Empty state: with no lists, a dashed card "Create a list" / "Start ranking what you love." (label `Create a list. Start ranking what you love.`) opens the create sheet.
- Create button: the round `Create` button at the bottom opens a menu with `New list` and `Suggest list` (`Suggest list` is covered in `emoji-and-ai.md`); while the menu is open the button is labelled `Close`.
- Create sheet (`Create New List`): `Title` (required), a `Description: <text or Not set>` row, a `Ranking mode: <Ranked positions | Scores out of 10>` row (default `Ranked positions`), `Cancel`, and `Create`. `Title` and the description field show `Clear <field>` when they hold text; `Cancel` and `Create` stay above the keyboard.
- After a list is created from `New list`, the sheet becomes an `Add item` sheet for that list (see `add-and-rank.md`); `Cancel` closes it and leaves the empty list on Home. Adding a first item instead opens the list.
- Open a list: tapping a card opens its detail screen (see `list-detail.md`).
- Pull to refresh: dragging the list down re-fetches the lists.
- Load error: "Couldn't load your lists" / "Check your connection and try again." with a `Try again` button.

## How to get to it (user POV)

- Home is the first screen after sign-in, and the screen `Back` returns to from a list or from Profile.
- The create sheet is reached with `Create` then `New list`, or by tapping the empty-state card.

## Driving it with AXe

- Fresh state: `axe describe-ui --udid "$UDID"` → contains `My lists` and `Create a list. Start ranking what you love.`, and no row labelled `<title>, <N> items`.
- Create a list (the main journey): `axe tap --label "Create" --wait-timeout 5 --udid "$UDID"` → the menu opens and `describe-ui` contains `New list`, `Suggest list`, and `Close`.
- `axe tap --label "New list" --wait-timeout 5 --udid "$UDID"` → the `Create New List` sheet opens with the `Title` field focused and `Create` and `Cancel` visible.
- Capture refs (`axe describe-ui --agent --view navigation --udid "$UDID"`), then `axe type 'Verify A' --agent --focus --udid "$UDID" --snapshot-id <id> --ref <Title field ref>` → the field shows `Verify A`.
- Tap the sheet's `Create` button by ref (Home's `Create` button stays in the accessibility tree behind the sheet, so `--label "Create"` is ambiguous here) → the sheet becomes `Add item` with the intro text “Verify A”.
- `axe tap --label "Cancel" --wait-timeout 5 --udid "$UDID"` → the sheet closes and Home shows a card labelled `Verify A, 0 items`; the empty-state card is gone. Save `01-created.png` with `axe screenshot --udid "$UDID" --output <path>`.
- Read-back: `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | tee api.json | jq '.[] | {title, item_count, ranking_mode}'` → one entry with `"title": "Verify A"`, `"item_count": 0`, `"ranking_mode": "score"`. This also proves the bundle talks to the throwaway backend.
- `make verify-reload`, then poll `describe-ui` for `My lists` or `Back` (and tap `Back` if the app restored into the list) → Home still shows `Verify A, 0 items`.
- Validation: `Create` → `New list` → `Create` with the Title left empty → the sheet stays open and shows "Title is required".
- Options: in the create sheet, tap the `Ranking mode: Ranked positions` row (by ref) → the `Ranking mode` view opens with two radios (`Scores out of 10` and `Ranked positions`, by ref); tap `Scores out of 10`, then `axe tap --label "Done" --wait-timeout 5 --udid "$UDID"` → back on the overview, the row now reads `Ranking mode: Scores out of 10`. Finish with `Create` and `Cancel` → the read-back shows `"ranking_mode": "score"` for that list. The `Description: Not set` row (by ref) opens a `Description` field the same way and `Done` returns.
- First item from the create flow: after `Create`, in the `Add item` sheet type a name into `Name` (by ref) and tap the sheet's `Add item` button (by ref) → the app opens the new list with a row labelled `<name>, rank 1` (default ranked positions mode).
- Open a list: tap the card `Verify A, 0 items` (by ref) → the list detail screen opens (`describe-ui` contains `List options` and `Back`); `axe tap --label "Back" --wait-timeout 5 --udid "$UDID"` → Home.
- Pull to refresh: drag from near the top of the list downward with the AXe swipe/gesture command (`axe swipe --help`; the list has no label, so coordinates are the only option) → the refresh spinner ends and the cards still match the `GET /api/lists/` read-back.
- Sort (needs `Verify A`, then `Verify B`, created as above): Home lists `Verify B, 0 items` above `Verify A, 0 items`. `axe tap --label "Sort lists" --wait-timeout 5 --udid "$UDID"` → the sheet shows four radios with `Recently modified` checked. `axe tap --agent --udid "$UDID" --label-regex '^Title A to Z\. '` → the sheet closes and Home lists A above B; `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/users/me" | jq .list_sort` → `"title"`.
- Manual order: `Sort lists`, then `--label-regex '^Manual\. '` → every card shows a handle and Home lists B above A. Save a `GET /api/lists/` read-back, read both card frames from `axe describe-ui --udid "$UDID"`, then `axe drag --start-x 346 --start-y <B card centre y> --end-x 346 --end-y <A card centre y + 20> --hold 0.4 --duration 1.0 --udid "$UDID"` → Home lists A above B; a new read-back shows `Verify A` with `"position": 0`, `Verify B` with `"position": 1`, and both `updated_at` values unchanged.
- Tap the `Verify A` card by ref → the list opens (the handle did not swallow the tap); tap `Back`, then `make verify-reload` → Home still lists A above B with the handles showing.

## Gotchas

- Creating a list without suggesting one always continues into the `Add item` sheet; dismiss it with `Cancel` to see the list on Home.
- If the AI is on, a created list may gain an emoji shortly after creation (the app asks for one in the background); a card then shows a `Change emoji for <title>` button as well.
- "Couldn't load your lists" with `Try again` shows only when the load fails and the device has no cached list snapshot. A snapshot is written after the first successful load, so on the baseline (backend already answering) a failed refresh shows a toast instead and keeps the cards. Report the error card as unreachable unless the app is launched with the backend down and no cache.
- Pull to refresh cannot show new server data without a direct API write, which is not proof; its end state is a completed refresh that matches the read-back.
- The handle sits inside the card's accessibility element, so `describe-ui` does not list it; drag at x 346 (card right edge less 40) on the card's centre line. The sort radios show in agent captures without a `tap` action, so tap them with `--label-regex`, as for ranking choices.
- On the throwaway SQLite backend, cards read "Modified -1 days ago" instead of "Modified today": its timestamps have no time zone. This predates the sort change.
