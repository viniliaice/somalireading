import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForLoadState('networkidle');
});

test('homepage explains the product and shows both exact prices', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Help Your Child Read Somali with Confidence');
  await expect(page.getByText('From learning their first Somali sounds to mastering reading')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start Learning' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Explore Free Lessons' })).toBeVisible();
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
  // all seven real stages are listed — real titles/levels, no invented ages
  await expect(page.locator('.ph-stage-card')).toHaveCount(7);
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

test('phonics demo: tap a letter, hear it, and switch to combinations and words', async ({ page }) => {
  const demo = page.locator('#dhawaaq');
  await demo.scrollIntoViewIfNeeded();
  await expect(demo.getByRole('heading', { name: 'Tap. Listen. Learn to Read.' })).toBeVisible();
  // letters: all 26 real graphemes; tapping one selects it and shows its example word
  await expect(demo.locator('.ph-letter-chip')).toHaveCount(26);
  await demo.locator('.ph-letter-chip[aria-label="Xarafka b, dhagayso dhawaaqiisa"]').click();
  await expect(demo.locator('.ph-letter-chip.on')).toHaveText('B');
  await expect(demo.locator('.ph-letter-word-so')).toContainText('bisad');
  // the approved recording plays through the real engine — an unapproved/missing
  // sound would surface a message, so none may appear after the tap
  await page.waitForTimeout(900);
  await expect(demo.locator('.ph-demo-msg')).toHaveCount(0);
  // combinations: A / BA / BAA drive the sound-out tiles
  await demo.getByRole('tab', { name: 'Isku-darka' }).click();
  await demo.locator('.ph-demo-chip', { hasText: /^ba$/ }).click();
  await expect(demo.locator('.ph-seq-tile')).toHaveCount(2); // b + a
  await demo.getByRole('tab', { name: 'Erayada' }).click();
  await demo.locator('.ph-demo-chip', { hasText: /^bar$/ }).click();
  await expect(demo.locator('.ph-seq-tile')).toHaveCount(3); // b + a + r
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('grammar demo: tap a word for its role, switch examples, legend is shown', async ({ page }) => {
  const gram = page.locator('#naxwe');
  await gram.scrollIntoViewIfNeeded();
  await expect(gram.getByRole('heading', { name: 'Understand Somali Grammar Visually' })).toBeVisible();
  // default example: Kani waa buug — tap the noun for its role and explanation
  await expect(gram.locator('.ph-gtoken')).toHaveCount(3);
  await gram.locator('.ph-gtoken', { hasText: /^buug$/ }).click();
  await expect(gram.locator('.ph-role-chip')).toContainText('Magac');
  await expect(gram.locator('.ph-gram-why')).toBeVisible();
  // switch to the focus-particle example and tap “baa”
  await gram.getByRole('tab', { name: 'Diirad: baa' }).click();
  await expect(gram.locator('.ph-gtoken')).toHaveCount(3);
  await gram.locator('.ph-gtoken', { hasText: /^baa$/ }).click();
  await expect(gram.locator('.ph-role-chip')).toContainText('Diirad');
  // legend shows every role
  await expect(gram.locator('.ph-legend-item')).toHaveCount(7);
});

test('lesson preview: sample activities give real feedback and track progress', async ({ page }) => {
  const prev = page.locator('#cashar');
  await prev.scrollIntoViewIfNeeded();
  await expect(prev.getByRole('heading', { name: 'Experience a Real Lesson' })).toBeVisible();
  // phonics sample: first-letter question — wrong greys out, right passes
  await expect(prev.locator('.ph-preview-tabs button')).toHaveCount(4);
  const wrong = prev.locator('.sc-kid-option').filter({ hasNotText: 'B b' }).first();
  const right = prev.locator('.sc-kid-option', { hasText: /^B b$/ });
  await wrong.click();
  await expect(prev.locator('.sc-kid-option.wrong')).toHaveCount(1);
  await right.click();
  await expect(prev.locator('.ph-preview-feedback')).toContainText('Waa sax');
  // grammar sample: fill in the focus particle
  await prev.getByRole('tab', { name: 'Naxwe' }).click();
  await prev.locator('.sc-chip', { hasText: /^waa$/ }).click();
  await prev.getByRole('button', { name: 'Hubi' }).click();
  await expect(prev.getByText('Jawaabta saxda ah:', { exact: false })).toBeVisible();
  await expect(prev.locator('.ph-preview-feedback')).toContainText('Mar kale');
  await prev.getByRole('button', { name: /Mar kale/ }).click();
  await prev.locator('.sc-chip', { hasText: /^baa$/ }).click();
  await prev.getByRole('button', { name: 'Hubi' }).click();
  await expect(prev.locator('.ph-preview-feedback')).toContainText('Waa sax');
  await expect(prev.locator('.ph-preview-progress span.on')).toHaveCount(2); // phonics + grammar
  // limited free content: a note points at pricing, nothing is written anywhere
  await expect(prev.locator('.ph-preview-note')).toContainText('Tusaale kooban');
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
