# Add and rank

Adding an item to a list and placing it by comparing it with the items already there: the add sheet, the "Which is better?" comparison, undo, discard, and the result sheet.

## Sub-features

- Add sheet (`Add item`): a `Name` field (required, 60 characters at most, unique within the list), an optional description, `Cancel`, and an `Add item` button. `Cancel` and `Add item` stay above the keyboard. A field holding text shows a `Clear <field>` button (`Clear Name`, `Clear Description`) that empties it. No `Done` / `Hide keyboard` button appears; dragging the sheet content down closes the keyboard.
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

## Driving it with AXe

- Precondition, through the UI: create a list `Verify R` with the default `Ranked positions` mode (`lists-home.md`: `Create`, `New list`, type the title, `Create`, then `Cancel`), then open it with the card `Verify R, 0 items` (by ref) → `describe-ui` contains `Add your first item. Add an item, then compare to rank it.`.
- `axe tap --label "Add" --wait-timeout 5 --udid "$UDID"` → the menu opens and `describe-ui` contains `Add item`, `Suggest next`, and `Close`.
- `axe tap --label "Add item" --wait-timeout 5 --udid "$UDID"` → the `Add item` sheet opens with the `Name` field focused.
- Capture refs (`axe describe-ui --agent --view navigation --udid "$UDID"`), then `axe type 'Alpha' --agent --focus --udid "$UDID" --snapshot-id <id> --ref <Name field ref>`, then tap the sheet's `Add item` button by its ref (the sheet shows `Add item` as title and as button) → the sheet closes without a comparison and the row `Alpha, rank 1` is in the list.
- Repeat for `Beta` (`Add`, `Add item`, type `Beta`, tap the `Add item` button by ref) → the sheet becomes `Which is better?` showing `Landing between #1 and #2 of 2`, the choices `Beta. New.` and `Alpha. Ranked 1 of 1.`, `Undo last answer` disabled, and `Discard item`. Save `NN-compare.png`.
- `axe tap --agent --view reading --udid "$UDID" --label-regex '^Alpha\. Ranked'`, then screenshot straight away → the result sheet titled `Ranked!` shows `Beta` and the label `Ranked #2 of 2. Tap to continue.`; about 1.5 seconds later it closes on its own.
- `axe describe-ui --udid "$UDID"` → the list shows `Alpha, rank 1` and `Beta, rank 2`.
- Read-back: `LIST_ID=$(curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq -r '.[] | select(.title=="Verify R") | .list_id')`, then `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID/items" | tee api.json | jq -r '.[].name'` → `Alpha` then `Beta` (best first).
- `make verify-reload`, then poll `describe-ui` for `Back` or `My lists` (open `Verify R` again if the app restored to Home) → the rows `Alpha, rank 1` and `Beta, rank 2` are still there.
- Choosing the new item: in a second `Ranked positions` list holding only `Alpha`, add `Beta` and tap `Beta. New.` (by ref) → `Ranked!` with the label `Ranked #1 of 2. Tap to continue.`, the list reads `Beta, rank 1` then `Alpha, rank 2`, and the items endpoint returns `Beta` then `Alpha`.
- Undo: with `Alpha` and `Beta` ranked, add `Gamma`; the first comparison is `Gamma. New.` against `Alpha. Ranked 1 of 2.`. Tap `Alpha. Ranked 1 of 2.` (by ref) → the next comparison is against `Beta. Ranked 2 of 2.` and `Undo last answer` is enabled; `axe tap --label "Undo last answer" --wait-timeout 5 --udid "$UDID"` → the comparison against `Alpha. Ranked 1 of 2.` returns and `Undo last answer` is disabled again.
- Discard: in that comparison, `axe tap --label "Discard item" --wait-timeout 5 --udid "$UDID"` → no confirmation; the sheet closes, `describe-ui` contains `"Gamma" wasn't added.`, the list still has only `Alpha` and `Beta`, and the items endpoint returns two items.
- Scores mode: create a list in `Scores out of 10` mode (in the create sheet tap the `Ranking mode: Ranked positions` row, the `Scores out of 10` radio, `Done`, `Create`), add `Alpha`, then `Beta` and tap `Alpha. Ranked 1 of 1.` → the sheet is titled `Scored!` with the label `Scored <X>. Tap to continue.`; rows read `Alpha, rank 1, <X> out of 10` and `Beta, rank 2, <X> out of 10`. The sheet's `Done` closes it early: `axe tap --label "Done" --wait-timeout 5 --udid "$UDID"`.
- Description on the row: in a `Scores out of 10` list (created by switching the create sheet's `Ranking mode: Ranked positions` row to the `Scores out of 10` radio, `Done`, `Create`), add `Alpha` with the description `First letter`, then `Beta` with no description, and rank it → `describe-ui --agent` shows `Alpha, rank <N>, <X> out of 10, First letter` and `Beta, rank <N>, <X> out of 10` with no trailing text; the screenshot shows `First letter` in muted italic under `Alpha` and the `Beta` row at its usual height.
- Clear and keyboard: open `Add item` and, before typing anything, screenshot → `Cancel` and `Add item` are above the keyboard. Tap the description field by coordinates → `describe-ui` does not contain `Hide keyboard`, and `Cancel` and `Add item` are still above the keyboard; swipe from the description field down past the bottom of the screen → the keyboard closes. Type `Temp` into `Name`, capture, tap `Clear Name` by ref → the field shows `Enter item name` and `Clear Name` is gone.
- Validation: open `Add item`, leave `Name` empty, tap the `Add item` button (by ref) → the sheet stays open with "Name is required"; type an existing name such as `Alpha` and submit → "An item with this name already exists in this list.".
- Cancel with text typed: type `Temp` into `Name`, then `axe tap --label "Cancel" --wait-timeout 5 --udid "$UDID"` → an iOS alert "Discard changes?" ("Your unsaved changes will be discarded.") with `Discard`; tap `Discard` by ref → the sheet closes and no `Temp` row exists. With `Name` empty, `Cancel` closes the sheet without an alert.

## Gotchas

- The `Ranked!` / `Scored!` sheet lasts about 1.5 seconds (the app closes it on a timer), so tap the answer and screenshot in the same shell line, or poll `describe-ui` in a tight loop; the rows and the API read-back are the lasting proof.
- A list's mode picks the sheet: only `Scores out of 10` lists show `Scored!`; the default `Ranked positions` shows `Ranked!`.
- The `Add item` text appears as the sheet title and as its submit button, so tap the submit by agent ref; `--label "Add item"` is only safe for the menu entry, before the sheet opens.
- The choice buttons (`<name>. New.`, `<name>. Ranked <N> of <M>.`) appear in agent captures as `pinchWithin|other` rows with no `tap` action, so a ref tap is refused (`unsupportedReference`). Tap them with `axe tap --agent --udid "$UDID" --label-regex '^<name>\. '`. Item rows are dynamic labels; use agent refs.
- Cancelling an existing item's ranking (from `item-detail.md`) asks "Cancel ranking?" once an answer was given; discarding a new item never asks.
- The `Add item` sheet's description field (`Description Add a description`) does not take focus from a ref tap or `axe type --focus`; tap it by coordinates (about the middle of the field, under `Name`), then `axe type '<text>' --udid "$UDID"` without a ref. When the sheet's `Add item` button shows as `pinchWithin|other` after typing, tap it by coordinates too, once: a second tap lands on the comparison's `Discard item`.
- Names are checked per list: the same name cannot be added twice in one list.
