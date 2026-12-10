# Emoji and AI suggestions

Pick emoji for lists and items by hand, and let the AI suggest a list, a next item, a single emoji, or emoji for every item that lacks one.

## Sub-features

- Emoji picker (sheet `Choose emoji`): `Search emoji` field, category buttons, an emoji grid, `✨ Suggest` (AI, up to three `Suggested emoji <emoji>` buttons) and `Cancel`. Opened for a list from Home (`Change emoji for <title>`), from the list header (`List emoji: <emoji>`), from `List options`, for an item from its row (`Change emoji for <name>`), the Edit sheet, or the Details sheet, and for a wishlist entry from its row or the `Item emoji` field of its details sheet. Item pickers add `Remove emoji` when the item has an emoji. `Clear Search emoji` empties the search.
- `Suggest list` on Home: asks the AI for a new list title and opens `Create new list` with the Title prefilled.
- `Suggest next` in a list: asks the AI for one more item that fits the list's ranking, then opens the `Add item` sheet with Name prefilled, in empty and non-empty lists alike; no comparison starts. `Add item` ranks it (the first item of an empty list is saved straight away), `Add to wishlist` saves it to the list's wishlist (see `add-and-rank.md`), and `Cancel` discards it with no confirm dialog. On the Wishlist view it opens the wishlist-only `Add to wishlist` sheet instead. Names already ranked or on the wishlist are not suggested.
- Automatic emoji: a new list gets an AI emoji after creation, a new item gets one when it is added, and a wishlist entry gets one after it is saved (online only). A ranked wishlist entry keeps its emoji.
- Bulk fill: `Add emoji to <N> item(s)` (floating actions in a list, and in `List options`) fills every item and wishlist entry that has no emoji.
- `Ask AI` (sparkle button in a list's header, sheet `Ask AI`): type into `Question` and press `Ask`; the answer appears under the field, drawn from the list's title, description, ranked items (with scores and notes) and wishlist. Later questions in the same sheet are answered with the earlier ones as context and stack newest first. `Close` forgets the conversation; nothing is saved. A failure shows the server's detail text under the field and keeps the typed question.
- AI failure messages: the server's detail text, shown as a toast or inline in the picker.

## How to get to it (user POV)

- Home: `Create` opens the floating actions `New list` and `Suggest list`.
- List: `Add` opens `Add item`, `Suggest next`, and, when some items lack an emoji, `Add emoji to <N> item(s)`.
- List: the `Ask AI` button in the header, left of `List options`.
- Any emoji control above opens the picker.

Precondition for every AI bullet: this prints `200` (AI on); anything else means AI off:

```bash
curl -s -o /dev/null -w '%{http_code}' -X POST -H "Authorization: Bearer $(cat .verify/token)" -H 'Content-Type: application/json' -d '{"name":"pizza","kind":"item"}' "$API_URL/api/ai/emoji"
```

With AI off, drive only the last bullet and report the AI sub-features as unreachable, naming the prerequisite (`make verify-ai-login`, or `AI_PROJECT` set).

## Driving it in the browser

- Suggest list: click `aria/Create`, then `aria/Suggest list` → (`tab.waitForText('Create new list')`) the sheet opens with a non-empty suggested title in the Title field. Screenshot it. `grep -E "(List|Item|Emoji) suggestion failed" .verify/backend.log` prints nothing.
- Create the suggested list: from `tab.observe()` click the sheet's `Create` button (it shares its label with the floating `Create` behind it) → the app opens that list, empty, with the suggested title as header; `tab.waitForSelector('[aria-label^="List emoji:"]')` → a `List emoji: <emoji>` button appears (the AI emoji arrives after creation). Read back, keeping the suggested title as `$TITLE`: `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq --arg t "$TITLE" '.[] | select(.title == $t) | {list_id, title, icon}'` → `icon` is a non-empty emoji.
- Pick a list emoji by hand: click `aria/Back`, click the `Change emoji for <title>` button from `tab.observe()` → sheet `Choose emoji`; `tab.fill` `aria/Search emoji` with `heart`, then click the first result button from `tab.observe()` → sheet closes, the Home row shows the new emoji, and the read-back `icon` equals it.
- Suggest an emoji in the picker: click `Change emoji for <title>` again, click `aria/✨ Suggest` → one to three `Suggested emoji <emoji>` buttons appear (click the button, not the sheet's container that also contains the text); click one from `tab.observe()` → sheet closes and the Home row shows that emoji.
- Suggest next, empty list: click the list card from `tab.observe()`, click `aria/Add`, then `aria/Suggest next` → the `Add item` sheet opens with a non-empty Name; click the sheet's `Add item` button from `tab.observe()` (the floating `Add item` is behind it) → the sheet closes and one row is listed, `<name>, rank 1`; `tab.waitForSelector('[aria-label^="Change emoji for"]')` → the row gains an emoji button (the item emoji arrives after the add). Read back: `LIST_ID` is the `list_id` of the list selected by title above, then `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID/items" | jq '[.[] | {name, icon}]'` → one item with a non-empty `icon`.
- Suggest next, list with items: click `aria/Add`, then `aria/Suggest next` → the `Add item` sheet opens with a non-empty Name and no comparison starts (`Which is better?` does not appear). Click the sheet's `Add item` button from `tab.observe()` → `tab.waitForText('Which is better?')` shows the comparison for the suggested name; click either choice from `tab.observe()` → the result sheet shows briefly and two rows are listed.
- Suggest next, wishlist: click `aria/Add`, then `aria/Suggest next`, then `aria/Add to wishlist` → the sheet closes, `tab.waitForText('to your wishlist.')` finds the toast `Saved "<name>" to your wishlist.`, and a `Wishlist` section lists `<name>, on your wishlist`. Read back: `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID/wishes" | jq -c '[.[].name]'` → the suggested name; the items endpoint still returns two items.
- Ask AI: click `aria/Ask AI` → the sheet opens with an empty `Question` field; `tab.fill` `aria/Question` with `Which item is ranked first, and what is on my wishlist?`, click `aria/Ask` → `tab.waitForText('Which item is ranked first')` shows the question above a non-empty answer that names the list's rank 1 item and a wishlist entry (names read from the items and wishes read-backs), and the field is empty. Screenshot it. `grep "List answer failed" .verify/backend.log` prints nothing.
- Ask AI follow-up: `tab.fill` `aria/Question` with `Why might I have ranked that first?`, click `aria/Ask` → both questions are on screen, the new one on top, each with an answer.
- Ask AI close: click `aria/Close`, then `aria/Ask AI` → the sheet reopens with no earlier questions.
- Suggest next, Wishlist view: click the Wishlist tab, `aria/Add`, then `aria/Suggest next` → a sheet headed `Add to wishlist` with a non-empty `Name` and no `Add item` button; click its submit (by id from `tab.observe()`) → a new `<name>, on your wishlist` row, and the items endpoint still returns two items.
- Suggest next, discard: click `aria/Add`, then `aria/Suggest next`, then `aria/Cancel` → the sheet closes with no confirm dialog, and the items and wishes read-backs are unchanged.
- Item emoji by hand: click `Change emoji for <name>` from `tab.observe()` → sheet `Choose emoji` with `Remove emoji` and `Cancel`; click `aria/Remove emoji` → sheet closes and that row loses its emoji button.
- Bulk fill: click `aria/Add`, click the option `Add emoji to 1 item` from `tab.observe()` → (`tab.waitForText('Added emoji to 1 item.')`) a toast appears and the row regains a `Change emoji for <name>` button. Read-back: every item in the items JSON has a non-empty `icon`.
- Wishlist emoji: save `Dune` with `aria/Add to wishlist`, open the Wishlist tab → `tab.waitForSelector('[aria-label="Change emoji for Dune"]')` (the AI emoji arrives after the save); the wishes read-back `jq -c '[.[] | {name, icon}]'` gives `Dune` a non-empty `icon`. Click the row, then the `Item emoji` field's `Remove` (by id from `tab.observe()`), `aria/Close details` → `Add emoji to 1 item`; click it → `tab.waitForText('Added emoji to 1 item.')` and the read-back `icon` is non-empty again.
- Bulk fill from options: remove another item's emoji as above, click `aria/List options`, click the button titled `Add emoji to 1 item` in the `Item emoji` section from `tab.observe()` → the item has an emoji again (read back; the section's button disappears and the toast `Added emoji to 1 item.` shows); click `aria/Cancel` to close the sheet.
- AI unavailable: on Home, click `aria/Create`, then `aria/Suggest list` → no sheet opens; a toast with the server's message appears, `AI suggestions are not configured` when the backend has no `AI_PROJECT`, or `AI suggestions are unavailable` when the Vertex call failed. Check with `tab.waitForText('AI suggestions are')`. `✨ Suggest` in the picker shows the same text inline, and `Ask AI` shows the same text under the `Question` field. With AI on, drive this bullet last: `make verify-down && AI_PROJECT=tiernerd-missing make verify-up`, re-run the seed, then drive it for the `unavailable` text.

## Gotchas

- AI output is model-generated: assert shape, not wording (a non-empty title appears; an emoji replaces the placeholder). Do not compare against fixed strings.
- The backend runs at warning log level, so successful AI calls leave nothing in `.verify/backend.log`; failures log `List suggestion failed`, `Item suggestion failed`, `Emoji suggestion failed`, `Emoji fill skipped`, or `List answer failed`.
- Toasts disappear after 6 seconds; wait for the text right after the action.
- `Suggest list`, `Suggest next` and `Ask AI` are disabled while the app considers itself offline, and `Add emoji to <N> item(s)` is hidden then (see `offline-sync.md`).
- The list pickers opened from Home and from the list header have no `Remove emoji`; only `List options` and the item Edit sheet show a `Remove` button next to the emoji field.
- Automatic emoji are skipped when the AI call fails, with no message.
- A suggested title and emoji are model-generated and the library is shared with other feature files: read lists back by the title shown in the app, never by position.
- The `Choose emoji` sheet's whole container is also an `observe()` entry whose name contains `Suggested emoji …` text; clicking it taps the middle of the sheet and picks a grid emoji. Click the role `button` entries.
- Every suggestion is remembered and not offered again while the list screen stays open, whether it was ranked, saved to the wishlist, or cancelled.
