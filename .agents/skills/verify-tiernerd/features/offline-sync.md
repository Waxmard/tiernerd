# Offline and sync

Changes are saved on the device first, queued in an outbox, and sent to the server when it is reachable; failures show as toasts.

## Sub-features

- Outbox: every list, item, and ranking change is applied locally at once, then queued under the AsyncStorage key `outbox:v1:<user id>` and sent in order. The screen shows the local result whether or not the server answered.
- Flush: runs after each change, when the app becomes active, when the connection state changes to online, when the user session loads, and on every Home refresh. A request that fails to connect or times out (10 seconds) or gets a 5xx keeps the op queued; nothing is lost and no queue toast appears.
- Rejected ops: a 409 rolls the local change back and shows the server message; a 422 keeps the op and shows `Saved on this device — sync failed: <message>`; a 404 on a list or item edit shows `A list you edited was deleted on another device. Your edit was discarded.` or `An item you edited was deleted on another device. Your edit was discarded.`; a missing token shows `Sign in again to save your pending changes.`
- Load failure: a failed Home refresh shows the toast `Unable to reach the server. Check your connection and try again.`; with no cached lists Home shows the card `Couldn't load your lists` with `Try again`.
- Offline-disabled actions: when the device reports no connection, `Suggest list` and `Suggest next` are disabled, `Add emoji to <N> item(s)` is hidden, automatic emoji are skipped, and failure toasts are suppressed.
- Toasts: a short message with role alert, shown for 6 seconds at the top of the screen, or inline at the bottom of an open sheet.

## How to get to it (user POV)

There is no screen for it. A user meets it by changing data while the server is unreachable, then using the app normally until it syncs. Device offline mode (airplane mode) is not reachable on the simulator; the server-unreachable path below covers the queue.

## Driving it with AXe

Assume `source .verify/state.env` has run. "Capture" means `axe describe-ui --agent --view navigation --udid "$UDID"`, then `axe tap --agent --udid "$UDID" --snapshot-id <id> --ref <ref>` on the named element. Type with `axe type '<text>' --agent --focus --udid "$UDID" --snapshot-id <id> --ref <field ref>`. API reads hang while the backend is stopped, so read back only after `kill -CONT`.

- Stop the server: `kill -STOP "$BACKEND_PID"` → the app keeps running on Home with no visible change.
- Queue a list: `axe tap --label "Create" --wait-timeout 5 --udid "$UDID"`, `axe tap --label "New list" --wait-timeout 5 --udid "$UDID"`, capture, type `Queued A` into the Title field by ref, tap the sheet's `Create` button by ref → the button shows a spinner for up to 10 seconds, then the sheet becomes `Add item` (wait with `for i in $(seq 30); do axe describe-ui --udid "$UDID" | grep -qF "Add item" && break; done`).
- `axe tap --label "Cancel" --wait-timeout 5 --udid "$UDID"` → the sheet closes and Home lists a row `Queued A, 0 items`, although the server never saw it.
- Wait for the failure toast: `for i in $(seq 40); do axe describe-ui --udid "$UDID" | grep -qF "Unable to reach the server. Check your connection and try again." && break; done` → the toast shows (it comes from Home's background refresh), and Home still lists `Queued A, 0 items` with no `Couldn't load your lists` card.
- Read the outbox from the app's storage: `jq 'with_entries(select(.key | startswith("outbox:v1:")))' "$(xcrun simctl get_app_container "$UDID" com.maxwellward.tiernerd data)/Library/Application Support/com.maxwellward.tiernerd/RCTAsyncLocalStorage_V1/manifest.json"` → one entry whose JSON text contains `"kind":"list.create"` and `Queued A`.
- AI is not queued: `axe tap --label "Create" --wait-timeout 5 --udid "$UDID"`, `axe tap --label "Suggest list" --wait-timeout 5 --udid "$UDID"` → after up to 10 seconds the toast `Unable to reach the server. Check your connection and try again.` shows and no `Create New List` sheet opens.
- Restore the server: `kill -CONT "$BACKEND_PID"`, then `make verify-reload` → the app relaunches on Home.
- Flush proof: `for i in $(seq 30); do curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | grep -q "Queued A" && break; sleep 1; done; curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/" | jq '.[] | {title}'` → `Queued A` is returned by the server; Home still lists `Queued A, 0 items`; the outbox read above now shows the `outbox:v1:` value as `[]`.

## Gotchas

- To confirm on the live run: the simulator has no network toggle, so device-offline (NetInfo) is unreachable. Prerequisite: airplane mode on a physical device. The offline-disabled actions (`Suggest list`, `Suggest next` disabled; `Add emoji to <N> item(s)` hidden) and suppressed failure toasts cannot be driven on the simulator; report them as unreachable with that prerequisite.
- To confirm on the live run: `kill -STOP` leaves the connection open without an answer, so each request ends only at the app's 10-second timeout, then counts as unreachable. Source says that path queues the op and keeps it; it does not show an error toast for the queued change itself.
- Rejected-op toasts (409, 422, 404) need the server to refuse a queued op; the baseline has no UI path to that, so report them as unreachable.
- A stopped process does not act on `SIGTERM` until continued: always `kill -CONT "$BACKEND_PID"` before `make verify-down`, and do not run `make verify-doctor` while stopped.
- Toasts disappear after 6 seconds; poll for the text right after the action.
