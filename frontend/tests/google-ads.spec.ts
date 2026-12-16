import { expect, test, type Page } from '@playwright/test';

const conversionSendTo = 'AW-18463389736/pGVNCL3mps0dEKjwg-RE';

async function mockCommonApi(page: Page) {
  await page.route('**/api/v1/auth/csrf/', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ csrfToken: 'test-csrf-token' }),
  }));
  await page.route('**/api/v1/auth/me/', route => route.fulfill({
    status: 401,
    contentType: 'application/json',
    body: JSON.stringify({ detail: 'Authentication required.' }),
  }));
  await page.route('**/googletagmanager.com/**', route => route.abort());
}

async function conversionEvents(page: Page) {
  return page.evaluate((sendTo) => {
    const dataLayer = (window as typeof window & { dataLayer?: unknown[] }).dataLayer || [];
    return dataLayer.map((entry) => Array.from(entry as ArrayLike<unknown>)).filter((values) => {
      return values[0] === 'event'
        && values[1] === 'conversion'
        && (values[2] as { send_to?: string } | undefined)?.send_to === sendTo;
    });
  }, conversionSendTo);
}

async function fillTeacherRegistration(page: Page) {
  await page.getByLabel('First name').fill('Nadia');
  await page.getByLabel('Last name').fill('Khan');
  await page.getByLabel('Email address').fill('nadia.ads@example.com');
  await page.getByLabel('Username').fill('nadia_ads');
  await page.getByLabel('Password (min 8 chars)').fill('StrongPassword123!');
}

test.describe('Google Ads new teacher conversion', () => {
  test.beforeEach(async ({ page }) => {
    await mockCommonApi(page);
  });

  test('new teacher registration fires exactly once and does not repeat after refresh', async ({ page }) => {
    await page.route('**/api/v1/independent/register/', route => route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 42,
        role: 'teacher',
        is_independent: true,
        isNewTeacher: true,
        email_verified: false,
        requires_email_verification: true,
      }),
    }));

    await page.goto('/login?tab=register&mode=independent');
    await fillTeacherRegistration(page);
    await page.getByRole('button', { name: 'Create teacher workspace & sign in' }).click();

    await expect(page.getByText(/We sent a 6-digit verification code/)).toBeVisible();
    expect(await conversionEvents(page)).toHaveLength(1);
    expect((await conversionEvents(page))[0]).toEqual(expect.arrayContaining([
      'event',
      'conversion',
      expect.objectContaining({ transaction_id: '42', send_to: conversionSendTo }),
    ]));

    await page.reload();
    expect(await conversionEvents(page)).toHaveLength(0);
  });

  test('existing login, failed registration, and non-teacher registration do not fire', async ({ page }) => {
    await page.route('**/api/v1/auth/login/', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id: 42, role: 'teacher', is_independent: true }),
    }));
    await page.goto('/login');
    await page.getByLabel('Username or email').fill('existing.ads@example.com');
    await page.locator('input[autocomplete="current-password"]').fill('StrongPassword123!');
    await page.getByRole('button', { name: 'Sign in to workspace', exact: true }).click();
    expect(await conversionEvents(page)).toHaveLength(0);

    await page.evaluate(() => {
      localStorage.removeItem('optimus_user');
      localStorage.removeItem('optimus_auth_scope');
    });
    await page.reload();
    await page.goto('/login?tab=register&mode=independent');
    await page.route('**/api/v1/independent/register/', route => route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'Email already registered.' }),
    }));
    await fillTeacherRegistration(page);
    await page.getByRole('button', { name: 'Create teacher workspace & sign in' }).click();
    await expect(page.getByText('Email already registered.')).toBeVisible();
    expect(await conversionEvents(page)).toHaveLength(0);

    await page.goto('/login?tab=register');
    await page.route('**/api/v1/auth/register/', route => route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ id: 99, role: 'organisation_admin', is_independent: false }),
    }));
    await page.getByLabel('First name').fill('Amina');
    await page.getByLabel('Last name').fill('Khan');
    await page.getByLabel('Official email').fill('admin.ads@example.com');
    await page.getByLabel('Username').fill('admin_ads');
    await page.getByLabel('Password (min 8 chars)').fill('StrongPassword123!');
    await page.getByLabel('Organisation / Trust Name').fill('Ads Test School');
    await page.getByRole('button', { name: 'Create workspace & sign in' }).click();
    expect(await conversionEvents(page)).toHaveLength(0);
  });
});
