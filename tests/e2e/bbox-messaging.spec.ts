import { test, expect } from '@playwright/test';

test.describe('5M BBOX Live Two-User Messaging E2E', () => {
  test('HOD sends a message, MEMBER receives it in realtime, and both persist after refresh', async ({ browser }) => {
    const hodEmail = process.env.E2E_HOD_EMAIL;
    const hodPassword = process.env.E2E_HOD_PASSWORD;
    const memberEmail = process.env.E2E_MEMBER_EMAIL;
    const memberPassword = process.env.E2E_MEMBER_PASSWORD;

    test.skip(
      !hodEmail || !hodPassword || !memberEmail || !memberPassword,
      'E2E_HOD_EMAIL, E2E_HOD_PASSWORD, E2E_MEMBER_EMAIL, and E2E_MEMBER_PASSWORD must be set'
    );

    const uniqueMsg = `BBOX_E2E_MSG_${Date.now()}`;

    const hodContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const memberContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });

    const hodPage = await hodContext.newPage();
    const memberPage = await memberContext.newPage();

    hodPage.on('console', (msg) => {
      if (msg.text().includes('[RT_DIAG]')) console.log('[HOD]', msg.text());
    });
    memberPage.on('console', (msg) => {
      if (msg.text().includes('[RT_DIAG]')) console.log('[MEMBER]', msg.text());
    });

    // 1. HOD signs in
    await hodPage.goto('/login');
    await hodPage.fill('#email', hodEmail!);
    await hodPage.fill('#password', hodPassword!);
    await hodPage.click('button[type="submit"]');
    await hodPage.waitForURL((url) => url.pathname === '/', { timeout: 15000 });

    // 2. MEMBER signs in
    await memberPage.goto('/login');
    await memberPage.fill('#email', memberEmail!);
    await memberPage.fill('#password', memberPassword!);
    await memberPage.click('button[type="submit"]');
    await memberPage.waitForURL((url) => url.pathname === '/', { timeout: 15000 });

    // 3. Both open the Tech-Core topic and allow Realtime subscription to connect
    await hodPage.getByText('Tech-Core Live Messaging Verification').first().click();
    await memberPage.getByText('Tech-Core Live Messaging Verification').first().click();
    await memberPage.waitForTimeout(2500);

    // 4. HOD sends unique message
    const hodComposer = hodPage.locator('textarea[placeholder*="Message"]');
    await expect(hodComposer).toBeVisible({ timeout: 10000 });
    await hodComposer.fill(uniqueMsg);
    await hodComposer.press('Enter');

    // 4. Verify HOD sees the sent message
    await expect(hodPage.getByText(uniqueMsg)).toBeVisible({ timeout: 10000 });

    // 5. Verify MEMBER receives the exact message without refreshing (Realtime)
    await expect(memberPage.getByText(uniqueMsg)).toBeVisible({ timeout: 15000 });

    // 6. MEMBER sends a reply through the visible composer
    const memberReply = `BBOX_E2E_REPLY_${Date.now()}`;
    const memberComposer = memberPage.locator('textarea[placeholder*="Message"]');
    await expect(memberComposer).toBeVisible({ timeout: 10000 });
    await memberComposer.fill(memberReply);
    await memberComposer.press('Enter');

    // 7. HOD receives MEMBER's reply without refreshing
    await expect(hodPage.getByText(memberReply)).toBeVisible({ timeout: 15000 });

    // 8. Both refresh, reopen the topic, and confirm persistence
    await hodPage.reload();
    await memberPage.reload();
    await hodPage.locator('textarea[placeholder*="Message"]').waitFor({ state: 'visible', timeout: 15000 });
    await memberPage.locator('textarea[placeholder*="Message"]').waitFor({ state: 'visible', timeout: 15000 });
    await hodPage.getByText(uniqueMsg).scrollIntoViewIfNeeded();
    await expect(hodPage.getByText(uniqueMsg)).toBeVisible({ timeout: 15000 });
    await expect(hodPage.getByText(memberReply)).toBeVisible({ timeout: 15000 });
    await memberPage.getByText(uniqueMsg).scrollIntoViewIfNeeded();
    await expect(memberPage.getByText(uniqueMsg)).toBeVisible({ timeout: 15000 });
    await expect(memberPage.getByText(memberReply)).toBeVisible({ timeout: 15000 });

    await hodContext.close();
    await memberContext.close();
  });
});
