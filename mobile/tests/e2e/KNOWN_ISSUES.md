# E2E navigation: known issues baseline

Baseline taken on 2026-11-29 against the `snowcamp27` event (firebase emulators data).

Each issue is captured by one or more tests in `specs/event-navigation.e2e.ts` declaring
`knownIssue([...browsers], ...)`: the test is *expected to fail* on these browsers, so the suite stays green.
Once an issue is fixed, Playwright reports `Expected to fail, but passed`: remove the `knownIssue()` call so
that the test becomes a regression guard.

## Running

```bash
# from repository root, with nothing already running on ports 4000/5173
npm run dev
# then, from mobile/
npm run test:e2e:install   # once
npm run test:e2e           # or: npx playwright test --project=firefox -g "issue#1"
```

WebKit on macOS needs an **unlocked session**: when the screen is locked, WebKit doesn't receive any click
(even on a trivial page) and all webkit tests fail with `<html> intercepts pointer events`.

## Issues

All issues below are **fixed** (2026-11-29): no test declares `knownIssue()` anymore, the suite is green on
Chromium, Firefox and WebKit (14 tests each). Tests tagged `[issue#N]` are now regression guards.

| #  | Issue | Fix |
|----|-------|-----|
| 1  | Header "back to events list" button after a browser back from a sub page: leaves the app (`about:blank`) or keeps event page stacked on top of the list | #2 fix + `exitTabbedContextOrNavigateTo()` |
| 2  | Speaker details + browser back + tab switches: a 2nd tabbed event page gets stacked (2 visible `ion-tab-bar`) | `@ionic/vue-router` patch |
| 3  | Talk cards in speaker details are not clickable | `SpeakerDetailsPage.vue` navigates to talk details |
| 4  | Talk without detailed talk document: talk details page fully blank, no close button | fallback header with close button in `TalkDetailsPage.vue` |
| 6  | (WebKit) Reload on a tab, switch tab, then header back: event page stays stacked on top of the list | `exitTabbedContextOrNavigateTo()` |

### Root causes

- **#2 (ionic bug, still present in `@ionic/vue-router@9.0.14`)**: `findViewItemByPath()` refuses to match a view
  item whose route has a parameter when the *full* path differs from the one the view was created with. For the
  parent tabbed route `/events/:eventId`, the view is created at `/events/x/schedule`: coming back to
  `/events/x/speakers` (browser back from speaker details) doesn't match it, so a 2nd `_BaseEventPages` instance
  gets mounted. Patched in `mobile/patches/@ionic+vue-router+*.patch` (patch-package) to only compare the matched
  route's own parameters (same behaviour as before for leaf routes like `/talks/:talkId/details`).
- **#1 / #6**: the header back used to do `router.go(-n)` (async, popstate based) then `ionRouter.back()` after a
  `setTimeout(0)`, with `n` computed from the history position recorded when `<event-tabs>` got mounted (wrong after
  a reload, or when 2 instances existed: both callbacks went back, leaving the app).
  It is now done in `exitTabbedContextOrNavigateTo()` (`src/router/index.ts`): a router `afterEach` records (in
  sessionStorage) the history position at which the tabbed context was entered, and exiting does a single
  `history.go()` to the entry preceding it, exactly like the browser back button (falls back to a `replace`
  navigation to the fallback url when there is no such entry, e.g. deep link).

**Dev server note**: vite pre-bundles `@ionic/vue-router`; after a change in `patches/`, restart it with
`npx vite --mode dev --force` (or delete `node_modules/.vite`) so that the patched version gets served.

Root cause for #4 (crawler side): in the snowcamp27 single-file descriptor, talks retransmitted in an overflow room
(`9OsVFQ3cnIep5plRiZvq` and `fTTBivnSMBo15LAVpsDU`) appear twice in `talks[]` with the same `id`: once with
`isOverflow: false`, once with `isOverflow: true` (another `roomId`).
`cloud/functions/src/crawlers/single-file/crawler.ts` calls `addTalk()` for both entries, so the overflow entry
overwrites the detailed talk in `FullEventBuilder.detailedTalksById`. `crawl.ts` then skips storing it
(`if(talk.isOverflow) return;`), hence the missing `events/snowcamp27/talks/<id>` documents (and the missing
organizer ratings entries). Side effect: the overflow schedule card isn't prefixed with `[OVERFLOW]` (identical
duplicated cards in schedule), as `allocateOverflowForTalk()` isn't used.
Even once the crawler is fixed, the talk details page should not be a dead-end when the document is missing.

### Not reproduced in isolation

- Firefox: talk/speaker details opened directly from url (fresh tab) rendered blank during the exploratory
  session (after a long navigation sequence including reloads), but not when run as isolated tests.
  Tests `talk/speaker details opened directly from url ...` are kept as regression guards.
