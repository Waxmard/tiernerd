# Account

Sign-in gate, session restore, the Profile screen (appearance, workspace background, opacity), and sign out.

## Sub-features

- Sign-in gate: the login screen shows the "TierNerd" title and, in the browser, the text "Google sign-in is only available on iOS."
- Sign in with Google (needs iPhone): on iOS the gate shows a `Sign in with Google` button, or the text "Google sign-in is not configured." when the Google client IDs are empty.
- Session restore: a stored `authToken` and `userData` sign the app in with no login call; the app then revalidates with `GET /api/users/me`, and a 401 or 403 clears the session back to the gate.
- Profile: shows the display name (`devuser`) and email (`dev@tiernerd.com`), the app version and "TierNerd".
- Appearance: `System`, `Light`, `Dark`; the chosen option shows a ✓ and is stored on the device.
- Workspace background: `Ridgeline` (default), `Dusk`, `Meadow`, `Shore`, `Solid`; the chosen option shows a ✓ and is stored on the device.
- My photo (needs iPhone): the `My photo` background option opens the photo picker; with a photo chosen, `GET /api/users/me` shows a non-null `background_photo_id`. Choosing a built-in background while it is active asks "Stop using your photo?" first.
- Background opacity: a slider titled "Background opacity", shown unless the background is `Solid` with no photo.
- Sign out: clears the session and returns to the gate.

## How to get to it (user POV)

- Launch the app: signed out lands on the gate; signed in lands on Home ("My lists").
- From Home or from an open list, tap the round avatar at the top right (`Open profile`) to reach Profile.
- Profile's back button is labelled `Back` and reads "Lists" (from Home) or "List" (from a list).
- Appearance, Workspace background, Background opacity, and `Sign out` are stacked on Profile, in that order.

## Driving it in the browser

- Session restore: `tab.reload()`, then `tab.waitForText('My lists')` → the app is signed in with no gate ("Google sign-in is only available on iOS." absent), and `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/users/me"` returns `dev@tiernerd.com` in `email`.
- `aria/Open profile` → `tab.waitForText('Workspace background')`, and the page contains `Profile`, `devuser`, `dev@tiernerd.com`, `Appearance`, and a `Sign out` button (its text reads "Sign Out").
- `aria/Dark` → screenshot shows the dark scheme with ✓ next to "Dark"; repeat with `aria/Light` (light scheme, ✓ next to "Light") and `aria/System` (✓ next to "System").
- `aria/Dark`, then `tab.reload()` and `tab.waitForText('Workspace background')` (a reload reopens the screen it was on, so Profile returns) → the ✓ is still on "Dark" and the page is dark (the preference survives a reload); `aria/System` restores the default.
- `aria/Dusk` → ✓ next to "Dusk" and the screenshot's backdrop differs from the `Ridgeline` one; repeat for `aria/Meadow` and `aria/Shore`, then `aria/Ridgeline` → ✓ back on "Ridgeline".
- `aria/Solid` → ✓ next to "Solid", the backdrop is a plain canvas, and the "Background opacity" section is gone; `aria/Ridgeline` → the section returns.
- Background opacity: with `Ridgeline` selected, scroll the slider (`[role="slider"]`, label "Background opacity") into view with `tab.evaluate`, read its rect, and click near its right end with `tab.clickAt` → screenshot shows the backdrop at a different strength, and `tiernerd.workspaceAppearance` in `localStorage` holds the new `backgroundOpacity`. `tab.reload()` and `tab.waitForText('Workspace background')` → the thumb is in the same place.
- `aria/Sign out` → no confirmation; the gate appears: `tab.waitForText('Google sign-in is only available on iOS.')` and the page contains `TierNerd`; `authToken` and `userData` are gone from `localStorage`. `tab.reload()` → still the gate (the stored session is gone).
- Restore the seeded session after the sign-out bullet: re-run the seed snippet from `README.md` → Home shows `My lists` again.

## Gotchas

- Appearance and background choices are device-local (no API call), so the proof is the ✓ plus the `tab.reload()` round-trip, not an API read-back.
- The gate cannot be left by signing in on the web build; the only way back to Home is the seed snippet.
- A reload reopens the last screen (navigation state is stored per user): after `tab.reload()` on Profile or an open list, wait for that screen's text, not `My lists`.
- The web slider is a `div` whose observed `value` stays at its first reading; judge it by the screenshot and the stored `backgroundOpacity`.
- `Sign out` leaves the appearance and background choices in storage; the seed's `localStorage.clear()` resets them.
