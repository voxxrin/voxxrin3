import { test } from '@playwright/test';

type BrowserName = 'chromium' | 'firefox' | 'webkit';

/**
 * Declares a known (not yet fixed) issue for the given browsers: the test is then *expected* to fail there.
 * When the issue gets fixed, Playwright reports the test as "expected to fail, but passed": remove the
 * knownIssue() call (or the fixed browser) at that moment, so that the test becomes a regression guard.
 *
 * See tests/e2e/KNOWN_ISSUES.md for the baseline.
 */
export function knownIssue(browsers: BrowserName[], description: string) {
  test.info().annotations.push({ type: 'known-issue', description });
  test.fail(browsers.includes(test.info().project.name as BrowserName), description);
}
