import { test, expect, logIn, signInClient } from './fixtures.js';

test('maintains a private collection across desktop and mobile sessions', async ({ browser, page, accounts }) => {
  const account = await accounts.create();
  const ownerClient = await signInClient(accounts, account);
  const seed = await ownerClient.from('books').insert({ title: 'Unrelated book', author: 'Other author', location: 'Back room' });
  expect(seed.error).toBeNull();
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const mobilePage = await mobile.newPage();
    await logIn(mobilePage, account);
    await mobilePage.getByRole('button', { name: '新增藏書' }).click();
    const editor = mobilePage.getByRole('dialog');
    await editor.getByLabel('書名').fill('Bookshelf test');
    await editor.getByLabel('作者').fill('Test author');
    await editor.getByLabel('存放位置').fill('Shelf A');
    await editor.getByRole('button', { name: '儲存' }).click();
    await expect(mobilePage.getByRole('heading', { name: 'Bookshelf test' })).toBeVisible();

    await logIn(page, account);
    const collection = page.getByRole('region', { name: '書庫', exact: true });
    const search = collection.getByRole('searchbox');
    const card = collection.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Bookshelf test' }) });
    const unrelated = collection.getByRole('heading', { name: 'Unrelated book' });
    await expect(unrelated).toBeVisible();
    for (const keyword of ['Shelf A', 'Test author', 'Bookshelf']) {
      await search.fill(keyword);
      await expect(card).toContainText('Shelf A');
      await expect(unrelated).toHaveCount(0);
    }
    await search.fill('Different shelf');
    await expect(card).toHaveCount(0);
    await search.fill('Shelf A');
    await card.getByRole('button', { name: '編輯' }).click();
    await page.getByRole('dialog').getByLabel('存放位置').fill('Shelf B');
    await page.getByRole('dialog').getByRole('button', { name: '儲存' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await search.fill('Shelf B');
    await expect(card).toContainText('Shelf B');
    await mobilePage.reload();
    await expect(mobilePage.getByText('Shelf B', { exact: true })).toBeVisible();

    await card.getByRole('button', { name: '刪除' }).click();
    await page.getByRole('dialog').getByRole('button', { name: '取消' }).click();
    await expect(card).toBeVisible();
    await card.getByRole('button', { name: '刪除' }).click();
    await page.getByRole('dialog').getByRole('button', { name: '確認刪除' }).click();
    await expect(card).toHaveCount(0);
    await mobilePage.reload();
    await expect(mobilePage.getByRole('heading', { name: 'Unrelated book' })).toBeVisible();
    await expect(mobilePage.getByRole('heading', { name: 'Bookshelf test' })).toHaveCount(0);
  } finally {
    await mobile.close();
  }
});

test('the API isolates anonymous requests and two signed-in accounts', async ({ accounts }) => {
  const owner = await accounts.create();
  const other = await accounts.create();
  const ownerClient = await signInClient(accounts, owner);
  const otherClient = await signInClient(accounts, other);
  const inserted = await ownerClient.from('books').insert({ title: 'Private book' }).select('id').single();
  expect(inserted.error).toBeNull();
  const { id } = inserted.data;

  for (const operation of [
    otherClient.from('books').select('id').eq('id', id),
    otherClient.from('books').update({ title: 'Different title' }).eq('id', id).select('id'),
    otherClient.from('books').delete().eq('id', id).select('id'),
  ]) {
    const result = await operation;
    expect(result.error).toBeNull();
    expect(result.data).toEqual([]);
  }
  const forgedOwner = await otherClient.from('books').insert({ title: 'Wrong owner', owner_id: owner.id });
  expect(forgedOwner.error?.code).toBe('42501');
  const transfer = await ownerClient.from('books').update({ owner_id: other.id }).eq('id', id);
  expect(transfer.error?.code).toBe('42501');

  const anon = accounts.publicClient();
  for (const operation of [
    anon.from('books').select('id').eq('id', id),
    anon.from('books').insert({ title: 'Anonymous entry' }),
    anon.from('books').update({ title: 'Anonymous update' }).eq('id', id),
    anon.from('books').delete().eq('id', id),
  ]) {
    const result = await operation;
    expect(result.error?.code).toBe('42501');
  }

  const own = await ownerClient.from('books').select('title').eq('id', id).single();
  expect(own.error).toBeNull();
  expect(own.data.title).toBe('Private book');
});

test('the editor rejects invalid fields and keeps input when saving fails', async ({ page, accounts }) => {
  await logIn(page, await accounts.create());
  await page.getByRole('button', { name: '新增藏書' }).click();
  const editor = page.getByRole('dialog');
  await editor.getByLabel('書名').fill('Validated book');
  await editor.getByLabel('存放位置').fill('Shelf C');
  await editor.getByLabel('ISBN').fill('9780140328720');
  await editor.getByRole('button', { name: '儲存' }).click();
  await expect(editor.getByRole('alert')).toContainText('請輸入有效的 ISBN');

  await editor.getByLabel('ISBN').fill('');
  await editor.getByLabel('封面網址').fill('ftp://example.com/cover.jpg');
  await editor.getByRole('button', { name: '儲存' }).click();
  await expect(editor.getByRole('alert')).toContainText('請使用 http 或 https');

  await editor.getByLabel('封面網址').fill('');
  await page.route('**/rest/v1/books*', route => route.request().method() === 'POST'
    ? route.fulfill({ status: 400, json: { message: 'Test request rejected' } })
    : route.continue(), { times: 1 });
  await editor.getByRole('button', { name: '儲存' }).click();
  await expect(editor.getByRole('alert')).toContainText('儲存失敗');
  await expect(editor.getByLabel('書名')).toHaveValue('Validated book');
  await expect(editor.getByLabel('存放位置')).toHaveValue('Shelf C');

  await editor.getByRole('button', { name: '儲存' }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Validated book' })).toBeVisible();
});

test('books are listed newest first in the library and the title list', async ({ page, accounts }) => {
  await logIn(page, await accounts.create());
  for (const title of ['Older book', 'Newer book']) {
    await page.getByRole('button', { name: '新增藏書' }).click();
    await page.getByRole('dialog').getByLabel('書名').fill(title);
    await page.getByRole('dialog').getByRole('button', { name: '儲存' }).click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  }
  const collection = page.getByRole('region', { name: '書庫', exact: true });
  await expect(collection.getByRole('article').getByRole('heading')).toHaveText(['Newer book', 'Older book']);
  await page.getByRole('link', { name: '書名與作者清單' }).click();
  const titles = page.getByRole('table', { name: '書名與作者清單' }).locator('tbody tr td:first-child');
  await expect(titles).toHaveText(['Newer book', 'Older book']);
});
