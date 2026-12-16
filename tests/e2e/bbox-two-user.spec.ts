import { test, expect } from '@playwright/test';

test.describe('5M BBOX Two-User & Responsive E2E', () => {
  test('HOD and MEMBER sign in independently and pass desktop/mobile responsive checks', async ({ browser }) => {
    const hodEmail = process.env.E2E_HOD_EMAIL;
    const hodPassword = process.env.E2E_HOD_PASSWORD;
    const memberEmail = process.env.E2E_MEMBER_EMAIL;
    const memberPassword = process.env.E2E_MEMBER_PASSWORD;

    test.skip(
      !hodEmail || !hodPassword || !memberEmail || !memberPassword,
      'E2E_HOD_EMAIL, E2E_HOD_PASSWORD, E2E_MEMBER_EMAIL, and E2E_MEMBER_PASSWORD must be set'
    );

    const hodContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const memberContext = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const hodPage = await hodContext.newPage();
    const memberPage = await memberContext.newPage();

    // 1. HOD signs in on desktop (1440x900)
    await hodPage.goto('/login');
    await hodPage.fill('#email', hodEmail!);
    await hodPage.fill('#password', hodPassword!);
    await hodPage.click('button[type="submit"]');
    await hodPage.waitForURL((url) => url.pathname === '/', { timeout: 15000 });
    await expect(hodPage.locator('header')).toBeVisible();

    // Check no horizontal overflow on desktop
    const desktopOverflow = await hodPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(desktopOverflow).toBe(false);

    // 2. MEMBER signs in on mobile (390x844)
    await memberPage.goto('/login');
    await memberPage.fill('#email', memberEmail!);
    await memberPage.fill('#password', memberPassword!);
    await memberPage.click('button[type="submit"]');
    await memberPage.waitForURL((url) => url.pathname === '/', { timeout: 15000 });
    await expect(memberPage.locator('header')).toBeVisible();

    // Check no horizontal overflow on mobile
    const mobileOverflow = await memberPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(mobileOverflow).toBe(false);

    // 3. Sign Out redirects back to /login
    await hodPage.click('button[aria-label="Account menu"]');
    await hodPage.click('button[aria-label="Sign Out"]');
    await hodPage.waitForURL('**/login', { timeout: 10000 });

    await hodContext.close();
    await memberContext.close();
  });
});
