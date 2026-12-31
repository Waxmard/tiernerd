# Offline and sync

Changes are saved on the device first, queued in an outbox, and sent to the server when it is reachable; failures show as toasts.

## Sub-features

- Outbox: every list, item, ranking, and wishlist change is applied locally at once, then queued under the AsyncStorage key `outbox:v1:<user id>` and sent in order. The screen shows the local result whether or not the server answered. The Home sort choice and manual list order are queued the same way.
- Flush: runs after each change, when the app becomes active, when the connection state changes to online, when the user session loads, and on every Home refresh. A request that fails to connect or times out (10 seconds) or gets a 5xx keeps the op queued; nothing is lost and no queue toast appears.
- Rejected ops: a 409 rolls the local change back and shows the server message; a 422 keeps the op and shows `Saved on this device — sync failed: <message>`; a 404 on a list or item edit shows `A list you edited was deleted on another device. Your edit was discarded.` or `An item you edited was deleted on another device. Your edit was discarded.`; a 404 on a new item or wish drops it with `An item couldn't be saved because its list no longer exists.` (or `A wishlist item …`); an expired sign-in is renewed silently through Google, and if that fails or the token is missing it shows `Sign in again to save your pending changes.`; a change the device cannot store shows `Couldn't save this change on your device. Try again.`
- Load failure: a failed Home refresh shows the toast `Unable to reach the server. Check your connection and try again.`; with no cached lists Home shows the card `Couldn't load your lists` with `Try again`. A failed wishlist load shows the toast `Couldn't load your wishlist.`; with no saved copy, or offline with no saved copy (no toast then), the Wishlist view shows the card `Couldn't load your wishlist` with `Try again`, above any entries added since; the card stays until the wishlist loads, also after reopening the list.
- Offline-disabled actions: when the device reports no connection, `Suggest list` and `Suggest next` are disabled, `Add emoji to <N> item(s)` is hidden, automatic emoji are skipped, and failure toasts are suppressed.
- Toasts: a short message with role alert, shown for 6 seconds at the top of the screen, or inline at the bottom of an open sheet.

## How to get to it (user POV)

There is no screen for it. A user meets it by changing data while the server is unreachable, then using the app normally until it syncs. Device offline mode is not driven; the server-unreachable path below covers the queue.

## Driving it in the browser

`source .verify/state.env` gives `$BACKEND_PID` and `$API_URL`. API reads hang while the backend is stopped, so read back only after `kill -CONT`.

- Stop the server: `kill -STOP "$BACKEND_PID"` → the app keeps running on Home with no visible change.
- Queue a list: click `aria/Create`, click `aria/New list`, `tab.fill` the Title field with `Queued A`, click the sheet's `Create` button (by id from `tab.observe()`; Home behind it has one too) → the button shows a spinner for up to 10 seconds, then the sheet becomes `Add item` (`tab.waitForText('Add item')`).
- Click `aria/Cancel` → the sheet closes and Home lists a row `Queued A, 0 items`, although the server never saw it.
- `tab.waitForText('Unable to reach the server. Check your connection and try again.')` → the toast shows (it comes from Home's background refresh), and Home still lists `Queued A, 0 items` with no `Couldn't load your lists` card.
- Read the outbox from the page's storage: `await tab.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith('outbox:v1:'))))` → one entry whose JSON text contains `"kind":"list.create"` and `Queued A`.
- AI is not queued: click `aria/Create`, click `aria/Suggest list` → after up to 10 seconds the toast `Unable to reach the server. Check your connection and try again.` shows and no `Create new list` sheet opens.
- Restore the server: `kill -CONT "$BACKEND_PID"`, then `tab.reload()` and wait for `My lists` → the page reloads on Home.
- Flush proof: `for i in $(seq 30); do curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | grep -q "Queued A" && break; sleep 1; done; curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq '.[] | {title}'` → `Queued A` is returned by the server; Home still lists `Queued A, 0 items`; the outbox read above now shows the `outbox:v1:` value as `[]`.

## Gotchas

- Rejected-op toasts (409, 422, 404) need the server to refuse a queued op; the baseline has no UI path to that, so report them as unreachable.
- A stopped process does not act on `SIGTERM` until continued: always `kill -CONT "$BACKEND_PID"` before `make verify-down`.
- Toasts disappear after 6 seconds; wait for the text right after the action.
