import { test, expect } from '@playwright/test';

// The four content e2e suites this file replaces (app/books/school/hadraawi)
// asserted signed-out access to books and lessons. Per the owner's decision
// paid content now requires an approved account: a signed-out visitor sees the
// access gate on every learning route, and the marketing homepage stays open.
// Deep component behaviour remains covered by the vitest suite (142 tests).

const GATED_ROUTES = [
  '/#/dugsi',
  '/#/books',
  '/#/xaraf',
  '/#/xaraf?view=culture',
  '/#/paths',
  '/#/dashboard',
  '/#/book/01',
];

test.beforeEach(async ({ page }) => {
  // Clear stored state before each app navigation. `addInitScript` runs before
  // page scripts on every load (the old direct evaluate hit about:blank, where
  // localStorage is denied in current Chromium).
  await page.addInitScript(() => localStorage.clear());
});

for (const route of GATED_ROUTES) {
  test(`signed-out visitor sees the access gate at ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole('heading', { name: 'Akoon ayaa loo baahan yahay' })).toBeVisible();
    await expect(page.getByText(/An approved account is needed for the books, reader and lessons/)).toBeVisible();
    // no learning content leaks through the gate
    await expect(page.getByRole('heading', { name: /Salam, saaxiib/ })).toHaveCount(0);
    await expect(page.locator('.bk-card')).toHaveCount(0);
    await expect(page.locator('.sc-stage-card, .sc-grid > *')).toHaveCount(0);
  });
}

test('the gate links into the real auth pages and keeps the destination', async ({ page }) => {
  await page.goto('/#/dugsi');
  const signIn = page.getByRole('link', { name: 'Soo gal · Sign in' });
  await expect(signIn).toBeVisible();
  await expect(signIn).toHaveAttribute('href', /#\/signin\?next=/);
  await signIn.click();
  await expect(page).toHaveURL(/#\/signin\?next=/);
  await expect(page.getByRole('heading', { name: 'Soo gal' })).toBeVisible();
  await page.goBack();
  await page.getByRole('link', { name: 'Samee akoon · Create account' }).click();
  await expect(page).toHaveURL(/#\/signup\?next=/);
  await expect(page.getByRole('heading', { name: 'Abuur akoon' })).toBeVisible();
});

test('#/account asks signed-out visitors to sign in', async ({ page }) => {
  await page.goto('/#/account');
  await expect(page.getByRole('heading', { name: 'Soo gal si aad akoonkaaga u aragto' })).toBeVisible();
  await page.getByRole('link', { name: 'Soo gal · Sign in' }).click();
  await expect(page).toHaveURL(/#\/signin\?next=%23%2Faccount/);
});

test('gate renders cleanly on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/dugsi');
  await expect(page.getByRole('heading', { name: 'Akoon ayaa loo baahan yahay' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'screenshots/gate-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: 'screenshots/gate-desktop.png', fullPage: true });
});

test('auth pages render signed out: signup carries a plan param, signin offers recovery', async ({ page }) => {
  await page.goto('/#/signup?plan=sr-website-lessons');
  await expect(page.getByText(/Website Access \+ Lessons/)).toBeVisible();
  await expect(page.getByLabel(/Taleefan/)).toBeVisible();
  await page.goto('/#/signin');
  await expect(page.getByRole('button', { name: /Forgot password/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Create account/ })).toBeVisible();
});
