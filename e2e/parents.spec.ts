import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForLoadState('networkidle');
});

test('homepage explains the product and shows both exact prices', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Baro Af-Soomaali. Akhri. Hadal. Faham.');
  await expect(page.getByText('Learn Somali. Read confidently. Speak naturally.')).toBeVisible();
  await expect(page.getByText('Wax Ka Baro Af-Soomaaliga', { ignoreCase: true })).toBeVisible();
  // pricing — exactly the two plans with the exact amounts and USD
  await expect(page.getByRole('heading', { name: 'Website Access', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Website Access + Lessons', exact: true })).toBeVisible();
  await expect(page.locator('.ph-plan').nth(0)).toContainText('$5.99');
  await expect(page.locator('.ph-plan').nth(1)).toContainText('$25');
  await expect(page.locator('.ph-plan .ph-currency').first()).toHaveText('USD');
  await expect(page.getByText('Waqti lacag-bixinta weli lama go’aamin').or(page.getByText('Waqti lacag-bixinta weli lama go\'aamin'))).toBeVisible();
  await expect(page.locator('.ph-plan')).toHaveCount(2);
  await expect(page.locator('.ph-plan.featured')).toHaveCount(1); // $25 plan gets stronger emphasis
});

test('navigation works and content links now meet the access gate when signed out', async ({ page }) => {
  // Learning routes require an approved account (owner decision): they land on
  // the gate, not straight into the content.
  await page.getByRole('link', { name: 'Learn Somali' }).first().click();
  await expect(page.getByRole('heading', { name: 'Akoon ayaa loo baahan yahay' })).toBeVisible();
  await page.goto('/');
  await page.getByRole('link', { name: 'Reading Books' }).first().click();
  await expect(page.getByRole('heading', { name: 'Akoon ayaa loo baahan yahay' })).toBeVisible();
  await page.goto('/');
  await page.getByRole('link', { name: 'Phonics' }).first().click();
  await expect(page.getByRole('heading', { name: 'Akoon ayaa loo baahan yahay' })).toBeVisible();
  await page.goto('/');
  await page.getByRole('link', { name: 'Somali Literature' }).first().click();
  await expect(page.getByRole('heading', { name: 'Akoon ayaa loo baahan yahay' })).toBeVisible();
});

test('book carousel shows every cover, navigates, and links into the reader', async ({ page }) => {
  await expect(page.locator('.ph-car-item')).toHaveCount(10);
  const broken = await page.locator('.ph-car-item img').evaluateAll(imgs => imgs.filter(i => (i as HTMLImageElement).naturalWidth === 0).length);
  expect(broken, 'every book cover must load').toBe(0);
  // arrows move the focused book and the detail panel follows
  const first = await page.locator('.ph-car-detail h3').textContent();
  await page.getByRole('button', { name: 'Buugga xiga' }).click();
  await expect(page.locator('.ph-car-detail h3')).not.toHaveText(first ?? '');
  await page.getByRole('button', { name: 'Buuggii hore' }).click();
  await expect(page.locator('.ph-car-detail h3')).toHaveText(first ?? '');
  // the focused book's reader link is present; signed-out, it meets the gate
  await page.getByRole('link', { name: /Akhri buugga/ }).click();
  await expect(page.getByRole('heading', { name: 'Akoon ayaa loo baahan yahay' })).toBeVisible();
});

test('checkout and account entry points open honestly without simulating payment', async ({ page }) => {
  await page.getByRole('button', { name: 'Hel Website Access', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Halkan lacag lama bixin');
  await expect(page.getByRole('dialog')).toContainText('access request');
  await expect(page.getByRole('dialog')).toContainText('$5.99');
  await expect(page.getByRole('link', { name: 'Samee akoon · Create account' })).toHaveAttribute('href', '#/signup?plan=sr-website-access');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Account entry points go to the real Supabase-backed auth pages.
  await page.getByRole('link', { name: 'Create Account' }).click();
  await expect(page).toHaveURL(/#\/signup/);
  await expect(page.getByRole('heading', { name: 'Abuur akoon' })).toBeVisible();
});

test('faq accordion works', async ({ page }) => {
  const q = page.getByRole('button', { name: /Waa maxay SomaliReading/ });
  await expect(q).toHaveAttribute('aria-expanded', 'true'); // first item open by default
  await q.click();
  await expect(q).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: /Sideen ku bixin karaa lacagta/ }).click();
  await expect(page.getByText('Nidaamka lacag-bixinta weli lama dhammaystirin')).toBeVisible();
});

test('parents page fits phone and desktop with no horizontal overflow', async ({ page }) => {
  for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 800 }] as const) {
    await page.setViewportSize(size);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      document.querySelectorAll('.rv').forEach(el => el.classList.add('in'));
      return Promise.all(Array.from(document.images).map(i => i.decode().catch(() => undefined)));
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `no overflow at ${size.width}`).toBe(true);
    await page.screenshot({ path: `screenshots/parents-home-${size.width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.locator('#qiimaha').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelectorAll('.rv').forEach(el => el.classList.add('in')));
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'screenshots/parents-pricing-1280.png' });
});

test('homepage raises no critical console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: /Su'aalaha laga jawaabayo|Waa maxay farqiga/ }).first().click().catch(() => undefined);
  expect(errors).toEqual([]);
});
