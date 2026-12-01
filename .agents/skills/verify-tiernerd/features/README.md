# TierNerd feature map

A user-facing sitemap of the iOS app, driven through its web build: what each feature is, how a user reaches it, how to drive it in the browser, and the end state that proves it works. `../SKILL.md` covers launching, evidence, and cleanup; this directory says what to drive.

## Baseline preconditions

Every journey assumes this state unless its file says otherwise:

- `make verify-up` has run and the tab from `../SKILL.md` is open.
- The tab is signed in as `dev@tiernerd.com` (username `devuser`) by this seed, the only scripted write to app state. It exists because Google sign-in cannot run in a browser:
  ```js
  const session = await Bun.file('.verify/session.json').text();
  await tab.goto(`${url}/status`);
  await tab.evaluate(`(() => {
    localStorage.clear();
    for (const [key, value] of Object.entries(${session})) localStorage.setItem(key, value);
  })()`);
  await tab.goto(`${url}/`);
  await tab.waitForText('My lists');
  ```
- The library is empty only right after a fresh `up`.
- `source .verify/state.env` gives `$API_URL`; `.verify/token` holds a bearer token for read-backs:
  `curl -s -H "Authorization: Bearer $(cat .verify/token)" "$API_URL/api/lists/"`
- `tab.reload()` keeps storage (the persistence round-trip). `make verify-down && make verify-up`, then the seed, restores a fresh signed-in state.

A journey that needs more than this (a list, items, a ranking mode) says how to create it through the UI.

## Proof and skip reporting

- Evidence goes in `.verify/evidence/<YYYYMMDD-HHMMSS>-<feature>/`.
- Take numbered screenshots `NN-<step>.png` (`tab.screenshot({ format: 'png' })`, then copy the returned path) of both the action and the resulting state.
- Save an `api.json` read-back of every side effect. Read-backs confirm what the UI did; a direct API write is never the proof.
- Run a `tab.reload()` round-trip for anything that must persist.
- "It opens" is not proof: reach the end state the bullet names.
- Report the sub-features driven, the evidence paths, and what was not driven, each named with its prerequisite, including every `(needs iPhone)` sub-feature the change touched. Never weaken a journey to make it pass.

## Selector convention

- `` `aria/<label>` `` is written only for a label that appears verbatim in `frontend/src` as a whole string literal or JSX text. `make feature-map` (also in `make ci` and the pre-commit hook) fails when an `` `aria/…` `` label is not in the source, a feature file is missing from the index below, or a source file is missing from the Source map.
- Dynamic labels (list cards `<title>, <N> items`, item rows `<name>, rank <N>, <X> out of 10`, ranking choices, the list view tabs `Ranked, <N> items` and `Wishlist, <N> items`, wishlist rows `<name>, on your wishlist` and `Remove <name> from wishlist`, `Change emoji for <name>`), labels that appear more than once on one screen, and confirm dialogs are never written as `` `aria/…` ``. Describe them in words and drive them from `tab.observe()` and the dialog steps in `../SKILL.md`.
- A sheet keeps the screen behind it in the page, so a sheet button that shares a label with a control behind it (`Create` on Home) is clicked by id from `tab.observe()`.
- Type with `tab.fill` on the field.
- Wait on text or a selector (`waitForText`, `waitForSelector`). No fixed sleeps.

## Full sweep order

The full sweep runs only when the user asks; a normal drive is scoped by the Source map (see ../SKILL.md). Run the index top to bottom after a fresh `make verify-up`. `account.md` ends with `Sign out`: re-run the seed before the next file (no restart needed). `lists-home.md` runs second and relies on the still-empty library. Each later file creates the lists it needs through the UI under its own names.

## Index

- [account](account.md): sign-in gate, session restore, profile, appearance, workspace background, sign out
- [lists-home](lists-home.md): home list, empty state, create list, sort and manual order, pull to refresh, load error
- [list-detail](list-detail.md): list header, title and description edit, options sheet, ranking mode, wishlist, delete list
- [add-and-rank](add-and-rank.md): add an item, add to wishlist, comparison flow, undo, discard, result sheet, first-item skip
- [item-detail](item-detail.md): item details, edit, manual score, re-rank, delete item
- [emoji-and-ai](emoji-and-ai.md): emoji picker for lists and items, suggest list, suggest next, bulk emoji fill
- [offline-sync](offline-sync.md): outbox queueing and flush, offline-disabled actions, error toasts

## Source map

Which feature file to drive for a changed source file. Paths are relative to `frontend/src/`. Each line names at most two feature files, the most direct first. `make feature-map` fails when a `.tsx` file under `frontend/src/`, or a `use*.ts` hook in its `components/` folder, is not named here, or when a path named here no longer exists.

- `screens/LoginScreen.tsx`, `screens/ProfileScreen.tsx`, `providers/AuthContext.tsx`, `providers/ThemeProvider.tsx`, `components/SceneBackdrop.tsx`, `components/WorkspacePhotoBackdrop.tsx` → [account](account.md)
- `navigation/AppNavigator.tsx` → [account](account.md), [lists-home](lists-home.md)
- `components/HomeListCard.tsx` → [lists-home](lists-home.md)
- `screens/HomeScreen.tsx`, `components/CreateListModal.tsx` → [lists-home](lists-home.md), [emoji-and-ai](emoji-and-ai.md)
- `components/ImmersiveBoard.tsx`, `design-system/components/ChoiceSelector.tsx` → [lists-home](lists-home.md), [list-detail](list-detail.md)
- `design-system/components/BaseModalContent.tsx`, `design-system/components/SheetModal.tsx`, `design-system/components/Input.tsx`, `design-system/components/Button.tsx` → [lists-home](lists-home.md), [add-and-rank](add-and-rank.md)
- `components/ListDetailHeader.tsx`, `components/useListDetailData.ts`, `components/useListViewRestore.ts` → [list-detail](list-detail.md)
- `components/ListRankingOptions.tsx` → [list-detail](list-detail.md), [lists-home](lists-home.md)
- `screens/ListDetailScreen.tsx` → [list-detail](list-detail.md), [add-and-rank](add-and-rank.md)
- `components/AddItemContent.tsx`, `components/RankingContent.tsx`, `components/ListDetailWorkspaceHost.tsx`, `components/ListDetailItemRow.tsx`, `components/useItemWorkspace.ts` → [add-and-rank](add-and-rank.md), [item-detail](item-detail.md)
- `components/WishlistSection.tsx`, `components/ListViewToggle.tsx`, `components/WishDetailContent.tsx`, `components/useWishlist.ts` → [list-detail](list-detail.md), [add-and-rank](add-and-rank.md)
- `components/ItemDetailContent.tsx` → [item-detail](item-detail.md)
- `components/EmojiPicker.tsx`, `components/useItemEmojiFill.ts`, `components/useSuggestNextItem.ts` → [emoji-and-ai](emoji-and-ai.md)
- `design-system/components/Emoji.tsx` → [emoji-and-ai](emoji-and-ai.md), [lists-home](lists-home.md)
- `providers/SyncProvider.tsx` → [offline-sync](offline-sync.md)
- `providers/NotificationProvider.tsx` → [offline-sync](offline-sync.md), [emoji-and-ai](emoji-and-ai.md)

## Entry contract

Every feature file has:

- an H1 and a one-line summary;
- exactly four H2s in this order: `## Sub-features`, `## How to get to it (user POV)`, `## Driving it in the browser`, `## Gotchas`;
- drive bullets of the form `action → observable end state`;
- every sub-feature the web build cannot show marked `(needs iPhone)` in `## Sub-features` and left out of the drive bullets;
- behavior-level wording short enough to run without reading source, with quoted wording copied from the source.

`## Gotchas` holds only known limits and facts read from source (a confirm dialog, an auto-dismissing sheet), never guesses.
