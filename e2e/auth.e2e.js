import { randomUUID } from 'node:crypto';
import { test, expect, expireRecoveryLink, logIn, mailLink } from './fixtures.js';

async function requestReset(page, request, account) {
  await page.goto('/');
  await page.getByRole('button', { name: '忘記密碼' }).click();
  await page.getByLabel('電子郵件').fill(account.email);
  await page.getByRole('button', { name: '寄出重設郵件' }).click();
  return mailLink(request, account.email, 'recovery');
}

test('register, confirm, sign out and recover an account', async ({ page, request, accounts }) => {
  const account = accounts.fresh();
  await page.goto('/');
  await page.getByRole('button', { name: '建立帳號' }).click();
  await page.getByLabel('電子郵件').fill(account.email);
  await page.getByLabel('密碼', { exact: true }).fill(account.password);
  const signup = page.waitForResponse(response => new URL(response.url()).pathname === '/auth/v1/signup' &&
    response.request().method() === 'POST');
  await page.getByRole('button', { name: '建立帳號' }).click();
  const signupResponse = await signup;
  expect(signupResponse.ok()).toBe(true);
  const record = await signupResponse.json();
  const userId = record.user?.id ?? record.id;
  expect(userId).toBeTruthy();
  accounts.track(userId);
  await page.goto(await mailLink(request, account.email, 'signup'));
  await expect(page.getByRole('heading', { name: '我的藏書' })).toBeVisible();

  await page.getByRole('button', { name: '登出' }).click();
  await expect(page.getByRole('heading', { name: '登入書庫' })).toBeVisible();
  const reset = await requestReset(page, request, account);
  await page.goto(reset);
  const updatedPassword = randomUUID();
  await page.getByLabel('新密碼').fill(updatedPassword);
  await page.getByRole('button', { name: '設定新密碼' }).click();
  await expect(page.getByRole('heading', { name: '登入書庫' })).toBeVisible();
  const oldLogin = await accounts.publicClient().auth.signInWithPassword(account);
  expect(oldLogin.error?.code).toBe('invalid_credentials');
  await logIn(page, { ...account, password: updatedPassword });

  await page.getByRole('button', { name: '登出' }).click();
  await page.goto(reset);
  await expect(page.getByRole('heading', { name: '重設連結無效或已過期' })).toBeVisible();
});

test('expired recovery links cannot open the password form', async ({ page, request, accounts }) => {
  const account = await accounts.create();
  const reset = await requestReset(page, request, account);
  expireRecoveryLink(account.id);
  await page.goto(reset);
  await expect(page.getByRole('heading', { name: '重設連結無效或已過期' })).toBeVisible();
  await expect(page.getByLabel('新密碼')).toHaveCount(0);
});
