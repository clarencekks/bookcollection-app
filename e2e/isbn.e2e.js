import { test, expect, logIn } from './fixtures.js';

async function lookUp(page, isbn) {
  const lookup = page.getByRole('region', { name: 'ISBN 查詢', exact: true });
  await lookup.getByRole('textbox', { name: 'ISBN', exact: true }).fill(isbn);
  await lookup.getByRole('button', { name: '查詢', exact: true }).click();
  return lookup;
}

test('looks up equivalent ISBNs and keeps two copies separate', async ({ page, accounts }) => {
  await logIn(page, await accounts.create());
  const isbn = '9780140328721';
  const cover = new URL('/e2e-cover.svg', page.url()).href;
  await page.route(cover, route => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
  }));
  let release;
  const waitForUserEdit = new Promise(resolve => { release = resolve; });
  await page.route('**/api/metadata/' + isbn, async route => {
    await waitForUserEdit;
    await route.fulfill({ json: { title: 'Catalog title', author: 'Catalog author', cover_url: cover } });
  });
  const lookup = await lookUp(page, '9780140328720');
  await expect(lookup.getByRole('alert')).toContainText('請輸入有效');
  await lookUp(page, '0-14-032872-6');
  const results = page.getByRole('region', { name: 'ISBN 查詢結果' });
  await expect(results).toContainText('尚未收藏');
  await results.getByRole('button', { name: '以此 ISBN 新增' }).click();
  const editor = page.getByRole('dialog');
  try {
    await editor.getByLabel('書名').fill('My copy');
  } finally {
    release();
  }
  await expect(editor.getByLabel('作者')).toHaveValue('Catalog author');
  await expect(editor.getByLabel('封面網址')).toHaveValue(cover);
  await expect(editor.getByLabel('書名')).toHaveValue('My copy');
  await editor.getByLabel('存放位置').fill('Shelf A');
  await editor.getByRole('button', { name: '儲存' }).click();
  await lookUp(page, isbn);
  await expect(results.getByRole('article')).toHaveCount(1);

  await results.getByRole('button', { name: '新增另一本' }).click();
  await expect(editor.getByLabel('書名')).toHaveValue('Catalog title');
  await editor.getByLabel('存放位置').fill('Shelf B');
  await editor.getByRole('button', { name: '儲存' }).click();
  await expect(results.getByRole('article')).toHaveCount(2);
  await expect(results.getByRole('article').filter({ hasText: 'My copy' })).toContainText('Shelf A');
  await expect(results.getByRole('article').filter({ hasText: 'Catalog title' })).toContainText('Shelf B');
});

for (const { name, status, json, message } of [
  { name: 'no catalog match', status: 200, json: null, message: '查無書目' },
  { name: 'catalog unavailable', status: 502, json: { error: 'Catalog unavailable' }, message: '書目服務暫時無法使用' },
]) {
  test('manual entry remains available with ' + name, async ({ page, accounts }) => {
    await page.route('**/api/metadata/*', route => route.fulfill({ status, json }));
    await logIn(page, await accounts.create());
    await lookUp(page, '9780140328721');
    await page.getByRole('button', { name: '以此 ISBN 新增' }).click();
    const editor = page.getByRole('dialog');
    await expect(editor.getByRole('status')).toContainText(message);
    await expect(editor.getByLabel('ISBN')).toHaveValue('9780140328721');
    await editor.getByLabel('書名').fill('Manual entry');
    await editor.getByRole('button', { name: '儲存' }).click();
    await expect(page.getByRole('region', { name: '書庫', exact: true }).getByRole('heading', { name: 'Manual entry' })).toBeVisible();
  });
}
