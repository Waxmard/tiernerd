# Emoji and AI suggestions

Pick emoji for lists and items by hand, and let the AI suggest a list, a next item, a single emoji, or emoji for every item that lacks one.

## Sub-features

- Emoji picker (sheet `Choose emoji`): `Search emoji` field, category buttons, an emoji grid, and `✨ Suggest` (AI, up to three `Suggested emoji <emoji>` buttons). Opened for a list from Home (`Change emoji for <title>`), from the list header (`List emoji: <emoji>`), from `List options`, and for an item from its row (`Change emoji for <name>`), the Edit sheet, or the Details sheet. Item pickers add `Remove emoji` and `Cancel`. `Clear Search emoji` empties the search.
- `Suggest list` on Home: asks the AI for a new list title and opens `Create New List` with the Title prefilled.
- `Suggest next` in a list: asks the AI for a new item name. In an empty list the `Add item` sheet opens with Name prefilled; in a list with items the comparison sheet `Which is better?` opens straight away.
- Automatic emoji: a new list gets an AI emoji after creation, and a new item gets one when it is added.
- Bulk fill: `Add emoji to <N> item(s)` (floating actions in a list, and in `List options`) fills every item that has no emoji.
- AI failure messages: the server's detail text, shown as a toast or inline in the picker.

## How to get to it (user POV)

- Home: `Create` opens the floating actions `New list` and `Suggest list`.
- List: `Add` opens `Add item`, `Suggest next`, and, when some items lack an emoji, `Add emoji to <N> item(s)`.
- Any emoji control above opens the picker.

Precondition for every AI bullet: `make verify-doctor` prints `ok ai`. With `warn ai`, drive only the last bullet and report the AI sub-features as unreachable, naming the prerequisite (`make verify-ai-login`, or `AI_PROJECT` set).

## Driving it with AXe

Assume `source .verify/state.env` has run. "Capture" means `axe describe-ui --agent --view navigation --udid "$UDID"`, then `axe tap --agent --udid "$UDID" --snapshot-id <id> --ref <ref>` on the named element. Type with `axe type '<text>' --agent --focus --udid "$UDID" --snapshot-id <id> --ref <field ref>`. Wait for a label with `for i in $(seq 30); do axe describe-ui --udid "$UDID" | grep -qF "<text>" && break; done`.

- Suggest list: `axe tap --label "Create" --wait-timeout 5 --udid "$UDID"`, then `axe tap --label "Suggest list" --wait-timeout 5 --udid "$UDID"` → the floating button shows a spinner, then (wait for `Create New List`) the sheet opens with a non-empty suggested title in the Title field. Screenshot it. `grep -E "(List|Item|Emoji) suggestion failed" .verify/backend.log` prints nothing.
- Create the suggested list: capture, tap the sheet's `Create` button by ref → the app opens that list, empty, with the suggested title as header; wait for `List emoji:` in `axe describe-ui --udid "$UDID"` → a `List emoji: <emoji>` button appears (the AI emoji arrives after creation). Read back: `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq '.[] | {title, icon}'` → `icon` is a non-empty emoji.
- Pick a list emoji by hand: `axe tap --label "Back" --wait-timeout 5 --udid "$UDID"`, capture, tap the `Change emoji for <title>` button by ref → sheet `Choose emoji`; `axe tap --label "Search emoji" --wait-timeout 5 --udid "$UDID"`, type `heart` into the search field by ref, capture and tap the first result by ref → sheet closes, the Home row shows the new emoji, and the read-back `icon` equals it.
- Suggest an emoji in the picker: tap `Change emoji for <title>` by ref again, `axe tap --label "✨ Suggest" --wait-timeout 5 --udid "$UDID"` → one to three `Suggested emoji <emoji>` buttons appear; capture, tap one by ref → sheet closes and the Home row shows that emoji.
- Suggest next, empty list: open the list row by ref, `axe tap --label "Add" --wait-timeout 5 --udid "$UDID"`, `axe tap --label "Suggest next" --wait-timeout 5 --udid "$UDID"` → the `Add item` sheet opens with a non-empty Name; capture, tap the sheet's `Add item` button by ref → the sheet closes and one row is listed, `<name>, rank 1, …`; wait for `Change emoji for` in `axe describe-ui --udid "$UDID"` → the row gains an emoji button (the item emoji arrives after the add). Read back: `LIST_ID=$(curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq -r '.[0].list_id')`, then `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/$LIST_ID/items" | jq '[.[] | {name, icon}]'` → one item with a non-empty `icon`.
- Suggest next, list with items: `axe tap --label "Add" --wait-timeout 5 --udid "$UDID"`, `axe tap --label "Suggest next" --wait-timeout 5 --udid "$UDID"` → the sheet `Which is better?` opens for the suggested name; capture and tap either choice by ref → the result sheet shows briefly and two rows are listed.
- Item emoji by hand: capture, tap `Change emoji for <name>` by ref → sheet `Choose emoji` with `Remove emoji` and `Cancel`; tap `Remove emoji` with `axe tap --label "Remove emoji" --wait-timeout 5 --udid "$UDID"` → sheet closes and that row loses its emoji button.
- Bulk fill: `axe tap --label "Add" --wait-timeout 5 --udid "$UDID"`, capture, tap the option `Add emoji to 1 item` by ref → the floating button shows a spinner, then a toast `Added emoji to 1 item.` appears and the row regains a `Change emoji for <name>` button. Read-back: every item in the items JSON has a non-empty `icon`.
- Bulk fill from options: remove another item's emoji as above, `axe tap --label "List options" --wait-timeout 5 --udid "$UDID"`, capture, tap the button titled `Add emoji to 1 item` in the `Item emoji` section by ref → it shows a spinner, then the item has an emoji again; `axe tap --label "Cancel" --wait-timeout 5 --udid "$UDID"` closes the sheet.
- AI unavailable (`warn ai` or any AI failure): on Home, `axe tap --label "Create" --wait-timeout 5 --udid "$UDID"`, `axe tap --label "Suggest list" --wait-timeout 5 --udid "$UDID"` → no sheet opens; a toast with the server's message appears, `AI suggestions are not configured` when the backend has no `AI_PROJECT`, or `AI suggestions are unavailable` when the Vertex call failed. Check with `for i in $(seq 15); do axe describe-ui --udid "$UDID" | grep -qF "AI suggestions are" && break; done`. `✨ Suggest` in the picker shows the same text inline.

## Gotchas

- AI output is model-generated: assert shape, not wording (a non-empty title appears; an emoji replaces the placeholder). Do not compare against fixed strings.
- A clean `ok ai` line from `make verify-doctor` is the precondition. With `warn ai`, report the AI sub-features as unreachable with that prerequisite; only the failure bullet can be driven.
- The backend runs at warning log level, so successful AI calls leave nothing in `.verify/backend.log`; failures log `List suggestion failed`, `Item suggestion failed`, `Emoji suggestion failed`, or `Emoji fill skipped`.
- Toasts disappear after 6 seconds; poll for the text right after the action.
- `Suggest list` and `Suggest next` are disabled while the app considers itself offline, and `Add emoji to <N> item(s)` is hidden then (see `offline-sync.md`).
- The list pickers opened from Home and from the list header have no `Remove emoji`; only `List options` and the item Edit sheet show a `Remove` button next to the emoji field.
- Automatic emoji are skipped when the AI call fails, with no message.
