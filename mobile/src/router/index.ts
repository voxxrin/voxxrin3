import { createRouter, createWebHistory } from '@ionic/vue-router';
import {RouteLocation, RouteRecordRaw} from 'vue-router';
import EventSelectorPage from "@/views/EventSelectorPage.vue";
import {isPlatform, UseIonRouterResult} from "@ionic/vue";
import {RouteDirection} from "@ionic/vue/dist/types/hooks/router";
import type {PreloadedModules} from './preloaded-pages'
import type {PreloadedAdminModules} from './preloaded-admin-pages'

async function preloadedPage<M extends keyof PreloadedModules>(moduleName: M): Promise<PreloadedModules[M]> {
  const modules = await import('./preloaded-pages')
  return modules.default[moduleName];
}
async function preloadedAdminPage<M extends keyof PreloadedAdminModules>(moduleName: M): Promise<PreloadedAdminModules[M]> {
  const modules = await import('./preloaded-admin-pages')
  return modules.default[moduleName];
}

const SPACES = [
  {pathPrefix: '', resolvedPathPrefix: (route: RouteLocation) => ``},
  {pathPrefix: '/spaces/:spaceId', resolvedPathPrefix: (route: RouteLocation) => `/spaces/${route.params.spaceId}`},
] as const

const routes: Array<RouteRecordRaw> = [
  { path: '/', redirect: '/event-selector' },
  { path: '/index.html', redirect: '/event-selector' },
  { path: '/event-selector', component: EventSelectorPage },
  ...SPACES.flatMap(space => [
    { path: `${space.pathPrefix}/events/:eventId`, component: () => preloadedPage('_BaseEventPages'), children: [
        { path: '', redirect: (route: RouteLocation) => `${space.resolvedPathPrefix(route)}/events/${route.params.eventId}/schedule` },
        { path: 'schedule', component: () => preloadedPage('SchedulePage') },
        { path: 'speakers', component: () => preloadedPage('SpeakersDirectoryPage') },
        { path: 'feedbacks', component: () => preloadedPage('FeedbacksPage') },
        { path: 'notifications', component: () => preloadedPage('NotificationsPage') },
        { path: 'infos', component: () => preloadedPage('InfosPage') },
      ]},
    { path: `${space.pathPrefix}/events/:eventId/embedded-schedule`, component: () => import('@/views/event/EmbeddedSchedulePage.vue') },
    { path: `${space.pathPrefix}/events/:eventId/new-feedback-for-timeslot/:timeslotId`, component: () => preloadedPage('NewFeedbackPage') },
    { path: `${space.pathPrefix}/events/:eventId/rate-talk/:talkId`, component: () => preloadedPage('RateTalkPage') },
    { path: `${space.pathPrefix}/events/:eventId/speakers/:speakerId/details`, component: () => preloadedPage('SpeakerDetailsPage') },
    { path: `${space.pathPrefix}/events/:eventId/talks/:talkId/details`, component: () => preloadedPage('TalkDetailsPage') },
    { path: `${space.pathPrefix}/events/:eventId/talks/:talkId/asFeedbackViewer/:secretFeedbacksViewerToken`, component: () => preloadedPage('_BaseEventDetailsPages'), children: [
        { path: '', redirect: (route: RouteLocation) => `${space.resolvedPathPrefix(route)}/events/${route.params.eventId}/talks/${route.params.talkId}/asFeedbackViewer/${route.params.secretFeedbacksViewerToken}/details` },
        { path: 'details', component: () => preloadedPage('TalkDetailsPage') },
        { path: 'feedbacks', component: () => preloadedPage('TalkFeedbacksPage') },
      ]},
    { path: `${space.pathPrefix}/events/:eventId/asOrganizer/:secretOrganizerToken`, component: () => preloadedAdminPage('_BaseEventAdminPages'), children: [
        { path: '', redirect: (route: RouteLocation) => `${space.resolvedPathPrefix(route)}/events/${route.params.eventId}/asOrganizer/${route.params.secretOrganizerToken}/config` },
        { path: 'config', component: () => preloadedAdminPage('EventAdminConfiguration') },
        { path: 'talks-config', component: () => preloadedAdminPage('EventAdminTalksConfiguration') },
      ]},
    { path: `${space.pathPrefix}/events/:eventId/asOrganizer/:secretOrganizerToken/talk-feedbacks/:talkId`, component: () => preloadedAdminPage('EventAdminTalkFeedbacks') },
  ]),
  { path: '/faq', component: () => preloadedPage('FAQPage') },
  { path: '/user/dashboard', component: () => preloadedPage('UserDashboardPage') },
  { path: '/user/talks', component: () => preloadedPage('ViewableTalksHavingFeedbacksPage') },
  ...SPACES.flatMap(space => [
    { path: `/user${space.pathPrefix}/events/:eventId/talks/:talkId/asFeedbackViewer/:secretFeedbacksViewerToken`, component: () => preloadedPage('TalkFeedbacksPage') },
  ]),
  { path: '/user/my-global-settings', component: () => preloadedPage('MyGlobalSettingsPage') },
  { path: '/user/my-personal-data', component: () => preloadedPage('MyPersonalDataPage') },
  { path: '/user-tokens/register', component: () => preloadedPage('UserTokenRegistrationPage') },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

/**
 * Tracking of the browser history position at which we "entered" a tabbed context (for instance,
 * event-selector --> /events/:eventId/schedule).
 *
 * This allows to exit the tabbed context (see exitTabbedContextOrNavigateTo()) with a *single* history.go(-n)
 * call, landing on the history entry which was preceding the tabbed context. This is exactly what
 * the browser back button does, which is properly handled by ionic router (even with tabs involved, and even
 * after browser back/forward navigations happened in the tabbed context).
 *
 * Entries are stored in sessionStorage so that they survive page reloads (history.state.position survives
 * them too).
 */
type TabbedContextEntry = { position: number, hasPreviousEntry: boolean }
const TABBED_CONTEXT_ENTRIES_STORAGE_KEY = 'voxxrin:tabbed-context-entries';

function tabbedContextRootOf(route: { path: string, matched: unknown[] }): string|undefined {
  // Tabbed pages are declared as nested routes (parent component declaring <ion-tabs>)
  return route.matched.length > 1 ? route.path.substring(0, route.path.lastIndexOf('/')) : undefined;
}
function readTabbedContextEntries(): Record<string, TabbedContextEntry> {
  try {
    return JSON.parse(sessionStorage.getItem(TABBED_CONTEXT_ENTRIES_STORAGE_KEY) || '{}');
  } catch(e) {
    return {};
  }
}

router.afterEach((to, from, failure) => {
  const tabbedContextRoot = tabbedContextRootOf(to);
  if(failure || !tabbedContextRoot) {
    return;
  }

  const position: number|undefined = history.state?.position;
  if(typeof position !== 'number') {
    return;
  }

  const entries = readTabbedContextEntries();
  const existingEntry = entries[tabbedContextRoot] as TabbedContextEntry|undefined;
  const isInitialNavigation = from.matched.length === 0;
  const comesFromTabbedContext = !isInitialNavigation && (from.path === tabbedContextRoot || from.path.startsWith(`${tabbedContextRoot}/`));

  let entry: TabbedContextEntry|undefined = existingEntry;
  if(isInitialNavigation) {
    // Page (re)load: keep previously known entry if it is still consistent with current history
    const hasPreviousEntry = !!history.state?.back;
    if(!hasPreviousEntry || !existingEntry || existingEntry.position > position) {
      entry = { position, hasPreviousEntry: false };
    }
  } else if(!comesFromTabbedContext || !existingEntry || existingEntry.position > position) {
    entry = { position, hasPreviousEntry: true };
  }

  if(entry !== existingEntry) {
    entries[tabbedContextRoot] = entry!;
    sessionStorage.setItem(TABBED_CONTEXT_ENTRIES_STORAGE_KEY, JSON.stringify(entries));
  }
})

export default router

/**
 * Exits current tabbed context, either by going back in history to the entry which was preceding the tabbed context
 * (when known), or by replacing current history entry with fallbackUrl
 */
export type IonicNavManager = {
  // Patched (see patches/@ionic+vue-router+*.patch) to accept a delta
  goBack: (routerAnimation: unknown, delta?: number) => void
}

export async function exitTabbedContextOrNavigateTo(ionRouter: UseIonRouterResult, navManager: IonicNavManager, fallbackUrl: string, routeDirection: RouteDirection = 'back', onEventCaught: (() => Promise<void>)|undefined = undefined) {
  if(onEventCaught) {
    await onEventCaught();
  }

  const currentRoute = router.currentRoute.value;
  const tabbedContextRoot = tabbedContextRootOf(currentRoute);
  const entry = tabbedContextRoot ? readTabbedContextEntries()[tabbedContextRoot] : undefined;
  const position: number|undefined = history.state?.position;

  const stepsBack = entry && typeof position === 'number' ? position - entry.position + 1 : undefined;
  // ionRouter.canGoBack() check: after a page reload, ionic doesn't know history entries preceding the reloaded one
  // and would mess up its views stack when going back to them => using fallback navigation in that case
  if(entry && entry.hasPreviousEntry && typeof position === 'number' && stepsBack !== undefined && stepsBack >= 1 && ionRouter.canGoBack(stepsBack)) {
    // Going through ionic's goBack() (instead of a raw router.go()) so that the tabbed page gets
    // removed (not only hidden): otherwise, re-entering the tabbed context later would re-use it, displaying its
    // last visited tab whatever the url is
    navManager.goBack(undefined, entry.position - 1 - position);
  } else {
    ionRouter.navigate(fallbackUrl, routeDirection, "replace");
  }
}

/**
 * Sometimes, it's not possible to call ionRouter.back() because, for some reasons (for instance, we
 * hit browser refresh button) it won't work properly
 *
 * Worst: in this situation, ionRouter.back() will work properly (due to some ionic magic) BUT I guess
 * that ionic history will be set as kind of "negative", which will lead to a navigation error if you
 * try to re-navigate to initial page after a ionRouter.back()
 * For instance:
 * - open talk detail page
 * - hit refresh button so that your initial page is on talk detail page
 * - hit close button on the talk detail page: you should be redirected on your previous page
 *   (let's say, event's schedule)
 * - If you try to open again the same talk detail page, even though browser URL will switch to the proper
 *   page, you will remain on the schedule page.
 * => I assume this is due to a "ionic negative navigation history offset"
 *
 * This function is intended to workaround this problem:
 * - It checks if goBack can be issued (through ionRouter.canGoBack()) :
 *   - If this is possible, then a ionRouter.back() will be performed
 *     (after some vue-router's back() magic: if you want further explanation on the why, look at useTabbedPageNav hook)
 *   - If this is not possible, then a navigation on fallback url will replace actual history state
 */
export async function goBackOrNavigateTo(ionRouter: UseIonRouterResult, fallbackUrl: string, routerGoBacks: number = 0, routeDirection: RouteDirection = 'back', onEventCaught: (() => Promise<void>)|undefined = undefined) {
  if(onEventCaught) {
    await onEventCaught();
  }

  // Regular case: we opened a tabbed context from an initial page (example: event listing)
  // => we will "go back" to this initial page by "reversing" ionic flow used to navigate to
  // current tabbed page
  if(ionRouter.canGoBack()) {
    // This back() call will happen inside tabbed page context
    //
    // Note that calling tabbed page's router back() doesn't work when there have been tabbed navigations involved
    // (I assume it has something to do with history.state.position)
    // That's why when a navigation backward is requested at the tabbed page's level, we first need to reset
    // vue router's history position to the original tabbed page's one, THEN perform a back() at ion router's level
    const platformRouterGoBacks = -1 * Math.abs(routerGoBacks)
    if(platformRouterGoBacks  < 0){
      router.go(platformRouterGoBacks)
    }

    // Calling ionRouter.back() can't be done in the same thread than router.go(-x) on iOS
    // To reproduce: navigate to schedule page from event selector screen, navigate on another tab (ex: favorites tab)
    // then click on 'back to event list screen' button in event header
    // if(isPlatform('ios') && platformRouterGoBacks < 0) {
      await new Promise((resolve) => setTimeout(() => {
        ionRouter.back();
        setTimeout(() => resolve(null), 0);
      }, 0));
    // } else {
    //   ionRouter.back();
    // }
  // Sometimes, we might be on a tabbed page without having navigated from another context
  // Typical case: if we "refresh" the page on the schedule page, canGoBack() will return false
  // because ionic doesn't have into its (memory) history the previous page we would like to navigate to
  // => in that case, we'll have to "replace" current history by this initial page that will have to be explicitely
  // provided to the event definition
  } else {
    // This navigate() call will happen inside tabbed page context
    ionRouter.navigate(fallbackUrl, routeDirection, "replace");
  }
}
