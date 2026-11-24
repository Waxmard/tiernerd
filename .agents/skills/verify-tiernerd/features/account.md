# Account

Sign-in gate, session restore, the Profile screen (appearance, workspace background, opacity), and sign out.

## Sub-features

- Sign-in gate: the login screen shows the "TierNerd" title and a `Sign in with Google` button, or the text "Google sign-in is not configured." when the Google client IDs are empty.
- Session restore: a stored `authToken` and `userData` sign the app in with no login call; the app then revalidates with `GET /api/users/me`, and a 401 or 403 clears the session back to the gate.
- Profile: shows the display name (`devuser`) and email (`dev@tiernerd.com`), the app version and "TierNerd".
- Appearance: `System`, `Light`, `Dark`; the chosen option shows a ✓ and is stored on the device.
- Workspace background: `Ridgeline` (default), `Dusk`, `Meadow`, `Shore`, `Solid`, `My photo`; the chosen option shows a ✓ and is stored on the device.
- Background opacity: a slider titled "Background opacity", shown unless the background is `Solid` with no photo.
- Sign out: clears the session and returns to the gate.

## How to get to it (user POV)

- Launch the app: signed out lands on the gate; signed in lands on Home ("My lists").
- From Home or from an open list, tap the round avatar at the top right (`Open profile`) to reach Profile.
- Profile's back button is labelled `Back` and reads "Lists" (from Home) or "List" (from a list).
- Appearance, Workspace background, Background opacity, and `Sign out` are stacked on Profile, in that order.

## Driving it with AXe

- Session restore: `make verify-reload`, then poll `axe describe-ui --udid "$UDID"` until it contains `My lists` or `Back` → the app is signed in with no gate (`Sign in with Google` absent), and `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/users/me"` returns `dev@tiernerd.com` in `email`.
- `axe tap --label "Open profile" --wait-timeout 5 --udid "$UDID"` → `describe-ui` contains `Profile`, `devuser`, `dev@tiernerd.com`, `Appearance`, `Workspace background`, and `Sign out`.
- `axe tap --label "Dark" --wait-timeout 5 --udid "$UDID"` → screenshot shows the dark scheme with ✓ next to "Dark"; repeat with `Light` (light scheme, ✓ next to "Light") and `System` (✓ next to "System").
- `make verify-reload`, then reopen Profile if the app did not restore to it (`Open profile`) → the ✓ is still on the option chosen last (the preference survives a relaunch).
- `axe tap --label "Dusk" --wait-timeout 5 --udid "$UDID"` → ✓ next to "Dusk" and the screenshot's backdrop differs from the `Ridgeline` one; repeat for `Meadow` and `Shore`, then `axe tap --label "Ridgeline" --wait-timeout 5 --udid "$UDID"` → ✓ back on "Ridgeline".
- `axe tap --label "Solid" --wait-timeout 5 --udid "$UDID"` → ✓ next to "Solid", the backdrop is a plain canvas, and the "Background opacity" section is gone; tap `Ridgeline` → the section returns.
- Background opacity: with `Ridgeline` selected, `describe-ui --agent` shows the slider (the label "Background opacity" is on both the section title and the slider, so use its ref, not `--label`); move it → screenshot shows the backdrop at a different strength. `make verify-reload` and reopen Profile → the slider keeps the new position.
- `axe tap --label "My photo" --wait-timeout 5 --udid "$UDID"` → the iOS photo picker opens (system UI: use `describe-ui --agent` refs to pick a photo, or report this sub-feature as manual); with a photo chosen, `GET /api/users/me` shows a non-null `background_photo_id` and "My photo" has the ✓.
- `axe tap --label "Sign out" --wait-timeout 5 --udid "$UDID"` → no confirmation; the gate appears: `describe-ui` contains `TierNerd` and `Sign in with Google`. `make verify-reload` → still the gate (the stored session is gone).
- Restore the seeded session after the sign-out bullet: `make verify-down && make verify-up` → Home shows `My lists` again.

## Gotchas

- Completing Google sign-in is manual (to confirm on the live run): it needs a real Google account in the iOS system auth sheet. Automation covers the gate rendering after `Sign out` and the seeded session.
- `Sign out` ends the seeded session (to confirm on the live run); restore it with `make verify-down && make verify-up`, which also resets the library to empty.
- `My photo` opens the system photo picker; drive it only if AXe can operate the picker, otherwise mark it manual (to confirm on the live run).
- Choosing any built-in background while `My photo` is active raises an alert "Stop using your photo?" with a destructive "Stop using" button; it is system UI, so tap it by ref.
- Appearance and background choices are device-local (no API call), so the proof is the ✓ plus the `make verify-reload` round-trip, not an API read-back.
