import { test } from '@playwright/test';
import { EVENT_ID, expectScreen, nav, TALK_WITHOUT_DETAILS } from '../support/navigation';
import { knownIssue } from '../support/known-issues';

test.describe('Event list <-> event schedule', () => {
  test('list -> schedule -> talk (close button) -> schedule -> header back -> list, then re-enter event', async ({ page }) => {
    await nav.openApp(page);
    await expectScreen(page, 'event-list');
    await nav.openEvent(page);
    await expectScreen(page, 'schedule');
    await nav.openTalk(page);
    await expectScreen(page, 'talk-details');
    await nav.closeTalk(page);
    await expectScreen(page, 'schedule');
    await nav.headerBack(page);
    await expectScreen(page, 'event-list');
    await nav.openEvent(page);
    await expectScreen(page, 'schedule');
    await nav.openTalk(page);
    await expectScreen(page, 'talk-details');
    await nav.closeTalk(page);
    await expectScreen(page, 'schedule');
  });

  test('browser back/forward between list, schedule and talk details', async ({ page }) => {
    await nav.openApp(page);
    await expectScreen(page, 'event-list');
    await nav.openEvent(page);
    await expectScreen(page, 'schedule');
    await nav.openTalk(page);
    await expectScreen(page, 'talk-details');
    await nav.browserBack(page);
    await expectScreen(page, 'schedule');
    await nav.browserForward(page);
    await expectScreen(page, 'talk-details');
    await nav.closeTalk(page);
    await expectScreen(page, 'schedule');
    await nav.browserBack(page);
    await expectScreen(page, 'event-list');
    await nav.browserForward(page);
    await expectScreen(page, 'schedule');
  });
});

test.describe('Event tabs', () => {
  test('browser back across tabs goes back tab by tab, then to event list', async ({ page }) => {
    await nav.openApp(page);
    await nav.openEvent(page);
    await expectScreen(page, 'schedule');
    await nav.clickTab(page, 'speakers');
    await expectScreen(page, 'speakers');
    await nav.clickTab(page, 'infos');
    await expectScreen(page, 'infos');
    await nav.browserBack(page);
    await expectScreen(page, 'speakers');
    await nav.browserBack(page);
    await expectScreen(page, 'schedule');
    await nav.browserBack(page);
    await expectScreen(page, 'event-list');
  });

  test('[issue#1] speakers tab -> speaker details (close button / browser back) -> speakers tab -> header back', async ({ page }) => {
    knownIssue(['chromium', 'firefox', 'webkit'], 'issue#1: header back after a browser back from speaker details (leaves app on chromium, stacked pages on firefox)');
    await nav.openApp(page);
    await nav.openEvent(page);
    await nav.clickTab(page, 'speakers');
    await expectScreen(page, 'speakers');
    await nav.openSpeaker(page, 0);
    await expectScreen(page, 'speaker-details');
    await nav.closeSpeaker(page);
    await expectScreen(page, 'speakers');
    await nav.openSpeaker(page, 1);
    await expectScreen(page, 'speaker-details');
    await nav.browserBack(page);
    await expectScreen(page, 'speakers');
    await nav.headerBack(page);
    await expectScreen(page, 'event-list');
  });

  test('[issue#1] header back after having used browser back across tabs returns to event list', async ({ page }) => {
    knownIssue(['chromium', 'firefox', 'webkit'], 'issue#1: header back miscomputes history offset after browser back (leaves app on chromium/webkit, stacked pages on firefox)');
    await nav.openApp(page);
    await nav.openEvent(page);
    await nav.clickTab(page, 'speakers');
    await expectScreen(page, 'speakers');
    await nav.openSpeaker(page, 0);
    await expectScreen(page, 'speaker-details');
    await nav.browserBack(page);
    await expectScreen(page, 'speakers');
    await nav.browserBack(page);
    await expectScreen(page, 'schedule');
    await nav.headerBack(page);
    await expectScreen(page, 'event-list');
    await nav.openEvent(page);
    await expectScreen(page, 'schedule');
  });

  test('header back after browser back (tabs only) + forward returns to event list', async ({ page }) => {
    await nav.openApp(page);
    await nav.openEvent(page);
    await nav.clickTab(page, 'speakers');
    await expectScreen(page, 'speakers');
    await nav.browserBack(page);
    await expectScreen(page, 'schedule');
    await nav.browserBack(page);
    await expectScreen(page, 'event-list');
    await nav.browserForward(page);
    await expectScreen(page, 'schedule');
    await nav.clickTab(page, 'speakers');
    await expectScreen(page, 'speakers');
    await nav.headerBack(page);
    await expectScreen(page, 'event-list');
  });

  test('[issue#2] speaker details + browser back + tab switches + talk details never stack event pages', async ({ page }) => {
    knownIssue(['chromium', 'firefox', 'webkit'], 'issue#2: a second event tabbed page gets stacked (2 visible ion-tab-bar)');
    await nav.openApp(page);
    await nav.openEvent(page);
    await nav.clickTab(page, 'speakers');
    await expectScreen(page, 'speakers');
    await nav.openSpeaker(page, 0);
    await expectScreen(page, 'speaker-details');
    await nav.browserBack(page);
    await expectScreen(page, 'speakers');
    await nav.clickTab(page, 'infos');
    await expectScreen(page, 'infos');
    await nav.clickTab(page, 'schedule');
    await expectScreen(page, 'schedule');
    await nav.openTalk(page);
    await expectScreen(page, 'talk-details');
    await nav.closeTalk(page);
    await expectScreen(page, 'schedule');
    await nav.clickTab(page, 'speakers');
    await expectScreen(page, 'speakers');
    await nav.headerBack(page);
    await expectScreen(page, 'event-list');
  });
});

test.describe('Sub pages', () => {
  test('[issue#3] clicking a talk from speaker details opens talk details, closing it gets back to speaker details', async ({ page }) => {
    knownIssue(['chromium', 'firefox', 'webkit'], 'issue#3: talk-clicked emitted by SpeakerDetailsPage talk cards is not handled');
    await nav.openApp(page);
    await nav.openEvent(page);
    await nav.clickTab(page, 'speakers');
    await nav.openSpeaker(page, 0);
    await expectScreen(page, 'speaker-details');
    await page.locator('.ion-page:not(.ion-page-hidden) ion-card.talkCard').filter({ visible: true }).first().click();
    await expectScreen(page, 'talk-details');
    await nav.closeTalk(page);
    await expectScreen(page, 'speaker-details');
    await nav.closeSpeaker(page);
    await expectScreen(page, 'speakers');
  });

  test('[issue#4] talk without detailed talk document still offers a way to close the page', async ({ page }) => {
    knownIssue(['chromium', 'firefox', 'webkit'], 'issue#4: talk details page is fully blank (no close button) when talk document is missing');
    await nav.openApp(page);
    await nav.openEvent(page);
    await expectScreen(page, 'schedule');
    await nav.openTalk(page, TALK_WITHOUT_DETAILS.title);
    await expectScreen(page, 'talk-details');
    await nav.closeTalk(page);
    await expectScreen(page, 'schedule');
  });
});

test.describe('Deep links & reloads', () => {
  test('header back on a directly opened tab (no history) goes to event list', async ({ page }) => {
    await page.goto(`/events/${EVENT_ID}/speakers`);
    await expectScreen(page, 'speakers');
    await nav.headerBack(page);
    await expectScreen(page, 'event-list');
  });

  test('reload on talk details, then close it and re-open a talk', async ({ page }) => {
    await page.goto(`/events/${EVENT_ID}/schedule`);
    await expectScreen(page, 'schedule');
    await nav.openTalk(page);
    await expectScreen(page, 'talk-details');
    await page.reload();
    await expectScreen(page, 'talk-details');
    await nav.closeTalk(page);
    await expectScreen(page, 'schedule');
    await nav.openTalk(page);
    await expectScreen(page, 'talk-details');
    await nav.closeTalk(page);
    await expectScreen(page, 'schedule');
  });

  test('talk details opened directly from url is displayed and can be closed', async ({ page }) => {
    await page.goto(`/events/${EVENT_ID}/schedule`);
    await nav.openTalk(page);
    await expectScreen(page, 'talk-details');
    const talkUrl = page.url();
    await page.goto('about:blank');
    await page.goto(talkUrl);
    await expectScreen(page, 'talk-details');
    await nav.closeTalk(page);
    await expectScreen(page, 'schedule');
  });

  test('speaker details opened directly from url is displayed and can be closed', async ({ page }) => {
    await page.goto(`/events/${EVENT_ID}/speakers`);
    await nav.openSpeaker(page, 0);
    await expectScreen(page, 'speaker-details');
    const speakerUrl = page.url();
    await page.goto('about:blank');
    await page.goto(speakerUrl);
    await expectScreen(page, 'speaker-details');
    await nav.closeSpeaker(page);
    await expectScreen(page, 'speakers');
  });

  test('[issue#6] reload on a tab, switch tab, then header back goes to event list', async ({ page }) => {
    knownIssue(['webkit'], 'issue#6: after a reload on a tab + tab switch, header back leaves event page stacked on top of event list (webkit only)');
    await nav.openApp(page);
    await nav.openEvent(page);
    await nav.clickTab(page, 'speakers');
    await expectScreen(page, 'speakers');
    await page.reload();
    await expectScreen(page, 'speakers');
    await nav.clickTab(page, 'schedule');
    await expectScreen(page, 'schedule');
    await nav.headerBack(page);
    await expectScreen(page, 'event-list');
  });
});
