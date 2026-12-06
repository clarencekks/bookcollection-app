import { test, expect, logIn, signInClient } from './fixtures.js';

const listPath = '/#book-author-list';
const title = '書名與作者清單';

test('lists the signed-in member’s copies and supports direct links and back navigation', async ({ page, accounts }) => {
  const owner = await accounts.create();
  const other = await accounts.create();
  const ownerClient = await signInClient(accounts, owner);
  const otherClient = await signInClient(accounts, other);
  const isbn = '9780140328721';
  expect((await ownerClient.from('books').insert([
    { title: 'Fantastic Mr. Fox', author: 'Roald Dahl', isbn },
    { title: 'Fantastic Mr. Fox', author: 'Roald Dahl', isbn },
    { title: 'Anonymous book', author: '   ' },
  ])).error).toBeNull();
  expect((await otherClient.from('books').insert({ title: 'Other account book' })).error).toBeNull();

  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(listPath);
  await expect(page.getByRole('heading', { name: '登入書庫' })).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await page.getByLabel('電子郵件').fill(owner.email);
  await page.getByLabel('密碼', { exact: true }).fill(owner.password);
  await page.getByRole('button', { name: '登入書庫' }).click();

  const list = page.getByRole('table', { name: title });
  await expect(list.getByRole('columnheader')).toHaveText(['書名', '作者']);
  await expect(list.getByRole('row').filter({ hasText: 'Fantastic Mr. Fox' })).toHaveCount(2);
  await expect(list.getByRole('row').filter({ hasText: 'Roald Dahl' })).toHaveCount(2);
  await expect(list.getByRole('row').filter({ hasText: 'Anonymous book' })).toContainText('未填寫作者');
  await expect(list.getByText('Other account book')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.reload();
  await expect(list).toBeVisible();
  await page.getByRole('link', { name: '返回書庫' }).click();
  await expect(page.getByRole('heading', { name: '我的藏書' })).toBeVisible();
  await page.getByRole('link', { name: title }).click();
  await expect(list).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: '我的藏書' })).toBeVisible();
  await expect(page.getByRole('link', { name: title })).toBeFocused();
});

test('distinguishes a failed list request from an empty collection', async ({ page, accounts }) => {
  const account = await accounts.create();
  const booksRequest = url => url.pathname === '/rest/v1/books';
  await page.route(booksRequest, route => route.fulfill({ status: 400, json: { message: 'Test request rejected' } }), { times: 1 });
  await logIn(page, account);
  await page.getByRole('link', { name: title }).click();
  await expect(page.getByRole('alert')).toContainText('無法載入藏書');
  await page.getByRole('button', { name: '重試' }).click();
  await expect(page.getByRole('status')).toHaveText('書庫目前沒有藏書。');
  await expect(page.getByRole('table')).toHaveCount(0);
});
