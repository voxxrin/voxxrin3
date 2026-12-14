import { expect, Page, Locator } from '@playwright/test';

export const EVENT_ID = 'snowcamp27';
export const EVENT_TITLE = 'Snowcamp 2027';

/**
 * Talks having a detailed talk document in firestore (used to open talk details safely)
 */
export const TALK_WITH_DETAILS = 'IA Agentique en Production';
/**
 * Talks listed in schedule but having NO detailed talk document in firestore (events/snowcamp27/talks/<id>)
 */
export const TALK_WITHOUT_DETAILS = { id: '9OsVFQ3cnIep5plRiZvq', title: 'Les Bronzés cherchent une Vidéo' };

export type Screen =
  | 'event-list'
  | 'schedule' | 'speakers' | 'feedbacks' | 'infos'
  | 'talk-details' | 'speaker-details';

const URL_BY_SCREEN: Record<Screen, RegExp> = {
  'event-list': /\/event-selector$/,
  schedule: new RegExp(`/events/${EVENT_ID}/schedule$`),
  speakers: new RegExp(`/events/${EVENT_ID}/speakers$`),
  feedbacks: new RegExp(`/events/${EVENT_ID}/feedbacks$`),
  infos: new RegExp(`/events/${EVENT_ID}/infos$`),
  'talk-details': new RegExp(`/events/${EVENT_ID}/talks/[^/]+/details$`),
  'speaker-details': new RegExp(`/events/${EVENT_ID}/speakers/[^/]+/details$`),
};

const TAB_LABELS = { schedule: 'Schedule', speakers: 'Speakers', feedbacks: 'Feedbacks', infos: 'Infos' } as const;
export type Tab = keyof typeof TAB_LABELS;

/**
 * Returns the list of "screens" currently visible to the user.
 * Ionic keeps previous pages in DOM (with .ion-page-hidden => display:none), so we
 * rely on actual visibility: more than 1 entry means pages are stacked on top of each other.
 */
export async function visibleScreens(page: Page): Promise<{ url: string, screens: string[], visibleTabBars: number }> {
  return page.evaluate((eventTitle) => {
    const vis = (el: Element | null) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0
        && getComputedStyle(el).visibility !== 'hidden'
        && el.closest('.ion-page-hidden') === null;
    };
    const TABS: Record<string, string> = { Schedule: 'schedule', Speakers: 'speakers', Feedbacks: 'feedbacks', Infos: 'infos' };
    const screens: string[] = [];
    if ([...document.querySelectorAll('.eventItem-infos')].some(it => vis(it) && (it as HTMLElement).innerText.includes(eventTitle))) {
      screens.push('event-list');
    }
    if ([...document.querySelectorAll('[data-testid=close-talk-details]')].some(vis)) screens.push('talk-details');
    if ([...document.querySelectorAll('[data-testid=close-speaker-details]')].some(vis)) screens.push('speaker-details');
    if ([...document.querySelectorAll('[data-testid=back-to-events-list]')].some(vis)) {
      const selected = [...document.querySelectorAll('ion-tab-button.tab-selected')].find(vis) as HTMLElement | undefined;
      const selectedTab = TABS[selected?.innerText.trim() ?? ''] ?? 'unknown-tab';
      // Selected tab button & url are not enough: also check that displayed tab content is consistent with them
      // (a cached tabbed page may display its last visited tab content, whatever the url is)
      const displaysSpeakerCards = [...document.querySelectorAll('ion-tabs ion-card.speakerCard')].some(vis);
      const contentMismatch = (selectedTab === 'speakers') !== displaysSpeakerCards;
      screens.push(contentMismatch ? `${selectedTab}(content-mismatch)` : selectedTab);
    }
    return {
      url: location.pathname,
      screens,
      visibleTabBars: [...document.querySelectorAll('ion-tab-bar')].filter(vis).length,
    };
  }, EVENT_TITLE);
}

/**
 * Asserts that the user sees exactly the expected screen (url + single visible page, no stacked page)
 */
export async function expectScreen(page: Page, screen: Screen) {
  await expect.poll(async () => {
    const s = await visibleScreens(page);
    return {
      url: URL_BY_SCREEN[screen].test(s.url) ? 'ok' : s.url,
      screens: s.screens,
      visibleTabBars: s.visibleTabBars,
    };
  }, { message: `expected to see only [${screen}] screen` }).toEqual({
    url: 'ok',
    screens: [screen],
    visibleTabBars: ['event-list', 'talk-details', 'speaker-details'].includes(screen) ? 0 : 1,
  });
}

/**
 * Same as expectScreen(), but re-checks it after a while: some glitches (like a cached tabbed page switching back to
 * its last visited tab content) only show up after the screen *looked* ok for a short period of time
 */
export async function expectStableScreen(page: Page, screen: Screen) {
  await expectScreen(page, screen);
  await page.waitForTimeout(1500);
  await expectScreen(page, screen);
}

function firstVisible(locator: Locator) {
  return locator.filter({ visible: true }).first();
}

export const nav = {
  openApp: (page: Page) => page.goto('/'),
  openEvent: (page: Page) => firstVisible(page.locator('.eventItem-infos', { hasText: EVENT_TITLE })).click(),
  clickTab: (page: Page, tab: Tab) => firstVisible(page.locator('ion-tab-button', { hasText: TAB_LABELS[tab] })).click(),
  headerBack: (page: Page) => firstVisible(page.getByTestId('back-to-events-list')).click(),
  closeTalk: (page: Page) => firstVisible(page.getByTestId('close-talk-details')).click(),
  closeSpeaker: (page: Page) => firstVisible(page.getByTestId('close-speaker-details')).click(),
  openTalk: (page: Page, title = TALK_WITH_DETAILS) =>
    firstVisible(page.locator('.ion-page:not(.ion-page-hidden) ion-card.talkCard', { hasText: title })).click(),
  openSpeaker: (page: Page, index = 0) =>
    page.locator('.ion-page:not(.ion-page-hidden) ion-card.speakerCard').filter({ visible: true }).nth(index).click(),
  openSpeakerFromTalkCard: (page: Page, title = TALK_WITH_DETAILS) =>
    firstVisible(page.locator('.ion-page:not(.ion-page-hidden) ion-card.talkCard', { hasText: title }).locator('.avatarItem')).click(),
  openSpeakerFromTalkDetails: (page: Page) =>
    firstVisible(page.locator('.ion-page:not(.ion-page-hidden) .talkDetails-speakers-list ion-item')).click(),
  browserBack: (page: Page) => page.goBack({ waitUntil: 'commit' }),
  browserForward: (page: Page) => page.goForward({ waitUntil: 'commit' }),
};
