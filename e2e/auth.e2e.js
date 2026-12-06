import { randomUUID } from 'node:crypto';
import { test, expect, expireRecoveryLink, logIn, mailLink, signInClient } from './fixtures.js';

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
  await page.reload();
  await expect(page.getByRole('heading', { name: '登入書庫' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '我的藏書' })).toHaveCount(0);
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

function authRequests(page) {
  const paths = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/auth/v1/')) paths.push(request.method() + ' ' + path);
  });
  return paths;
}

async function signInForm(page, account) {
  await page.getByLabel('電子郵件').fill(account.email);
  await page.getByLabel('密碼', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: '登入書庫' }).click();
}

test('an unconfirmed account cannot sign in', async ({ page, accounts }) => {
  const account = accounts.fresh();
  await page.goto('/');
  await page.getByRole('button', { name: '建立帳號' }).click();
  await page.getByLabel('電子郵件').fill(account.email);
  await page.getByLabel('密碼', { exact: true }).fill(account.password);
  const signup = page.waitForResponse(response => new URL(response.url()).pathname === '/auth/v1/signup');
  await page.getByRole('button', { name: '建立帳號' }).click();
  const record = await (await signup).json();
  accounts.track(record.user?.id ?? record.id);
  expect(record.access_token ?? record.session?.access_token).toBeUndefined();
  await expect(page.getByRole('status')).toContainText('請查看信箱');

  await page.getByRole('button', { name: '返回登入' }).click();
  await signInForm(page, account);
  await expect(page.getByRole('status')).toContainText('請確認信箱已驗證');
  await expect(page.getByRole('heading', { name: '我的藏書' })).toHaveCount(0);
});

test('wrong passwords and short passwords are rejected', async ({ page, request, accounts }) => {
  const account = await accounts.create();
  await page.goto('/');
  await signInForm(page, { ...account, password: account.password + '-wrong' });
  await expect(page.getByRole('status')).toContainText('登入失敗');
  await expect(page.getByRole('heading', { name: '我的藏書' })).toHaveCount(0);

  const requests = authRequests(page);
  await page.getByRole('button', { name: '建立帳號' }).click();
  await page.getByLabel('電子郵件').fill(accounts.fresh().email);
  const signupPassword = page.getByLabel('密碼', { exact: true });
  await signupPassword.fill('short7!');
  await page.getByRole('button', { name: '建立帳號' }).click();
  await expect(signupPassword).toHaveJSProperty('validity.tooShort', true);
  expect(requests.filter(entry => entry.endsWith('/auth/v1/signup'))).toEqual([]);

  const reset = await requestReset(page, request, account);
  await page.goto(reset);
  const newPassword = page.getByLabel('新密碼');
  await newPassword.fill('short7!');
  await page.getByRole('button', { name: '設定新密碼' }).click();
  await expect(newPassword).toHaveJSProperty('validity.tooShort', true);
  expect(requests.filter(entry => entry === 'PUT /auth/v1/user')).toEqual([]);
  await expect(page.getByRole('heading', { name: '設定新密碼' })).toBeVisible();
});

test('reset requests do not reveal whether an email is registered', async ({ page, accounts }) => {
  async function noticeFor(email) {
    await page.goto('/');
    await page.getByRole('button', { name: '忘記密碼' }).click();
    await page.getByLabel('電子郵件').fill(email);
    await page.getByRole('button', { name: '寄出重設郵件' }).click();
    const notice = page.getByRole('status');
    await expect(notice).not.toBeEmpty();
    return notice.textContent();
  }
  const registered = await noticeFor((await accounts.create()).email);
  expect(registered).toContain('若此信箱已註冊');
  expect(await noticeFor(accounts.fresh().email)).toBe(registered);

  await page.route('**/auth/v1/recover*', route => route.fulfill({ status: 500, json: { code: 'unexpected_failure', msg: 'Test failure' } }));
  expect(await noticeFor(accounts.fresh().email)).toContain('目前無法送出重設郵件');
});

test('a second account in the same browser does not see the first account’s data', async ({ page, accounts }) => {
  const first = await accounts.create();
  const second = await accounts.create();
  const isbn = '9780140328721';
  const firstClient = await signInClient(accounts, first);
  expect((await firstClient.from('books').insert({ title: 'First account book', isbn })).error).toBeNull();

  await page.goto('/');
  await signInForm(page, first);
  await expect(page.getByRole('heading', { name: 'First account book' })).toBeVisible();
  await page.getByRole('textbox', { name: 'ISBN', exact: true }).fill(isbn);
  await page.getByRole('button', { name: '查詢', exact: true }).click();
  await expect(page.getByRole('region', { name: 'ISBN 查詢結果' })).toContainText('已收藏 1 本');

  await page.getByRole('button', { name: '登出' }).click();
  await signInForm(page, second);
  await expect(page.getByRole('heading', { name: '我的藏書' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: '書庫目前沒有藏書' })).toBeVisible();
  await expect(page.getByText('First account book')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'ISBN 查詢結果' })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'ISBN', exact: true })).toHaveValue('');
});
