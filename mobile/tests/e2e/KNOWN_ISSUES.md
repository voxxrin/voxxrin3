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

| #  | Issue | Chromium | Firefox | WebKit |
|----|-------|----------|---------|--------|
| 1  | Header "back to events list" button after a browser back from a sub page (speaker/talk details) | leaves the app (`about:blank`) | url is `/event-selector` but event page stays stacked on top of the list, event can't be re-opened | leaves the app / stacked pages |
| 2  | Speaker details + browser back + tab switches + talk details: a 2nd tabbed event page gets stacked (2 visible `ion-tab-bar`), then header back / speaker cards stop working | KO | KO | KO |
| 3  | Talk cards in speaker details are not clickable (`talk-clicked` emitted by `SpeakerDetailsPage.vue` is not handled) | KO | KO | KO |
| 4  | Talk listed in schedule without a detailed talk document (e.g. keynote `9OsVFQ3cnIep5plRiZvq`): talk details page is fully blank, without any close button (`v-if` on the whole `ion-content`) | KO | KO | KO |
| 6  | Reload on a tab (e.g. speakers), switch tab, then header back: url is `/event-selector` but event page stays stacked on top of the list | OK | OK | KO |

Probable root cause for #1: `routerGoBacks = startingHistoryPosition - history.state.position` in
`src/state/useTabbedPageNav.ts` + `ionRouter.back()` in `goBackOrNavigateTo()` (`src/router/index.ts`)
don't account for history steps made with the browser back button.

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

### Baseline verification status

Baseline verified with this Playwright suite on Chromium, Firefox and WebKit (14 tests each, all green with
known issues expected to fail).
