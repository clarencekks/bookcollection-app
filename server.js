import express from 'express';
import { resolve } from 'node:path';
import { normalizeIsbn } from './src/isbn.js';

const app = express();
app.disable('x-powered-by');

app.get('/api/metadata/:isbn', async (req, res) => {
  const isbn = normalizeIsbn(req.params.isbn);
  if (!isbn) return res.status(400).json({ error: 'Invalid ISBN' });
  const identifier = 'ISBN:' + isbn;
  const url = new URL('https://openlibrary.org/api/books');
  url.search = new URLSearchParams({ bibkeys: identifier, jscmd: 'data', format: 'json' });
  const agent = process.env.OPEN_LIBRARY_CONTACT
    ? 'BookCollectionApp (' + process.env.OPEN_LIBRARY_CONTACT + ')'
    : 'BookCollectionApp';
  try {
    const result = await fetch(url, {
      headers: { 'User-Agent': agent },
      signal: AbortSignal.timeout(5500),
    });
    if (!result.ok) return res.status(502).json({ error: 'Catalog unavailable' });
    const book = (await result.json())[identifier];
    if (!book?.title) return res.json(null);
    const cover = book.cover?.large || book.cover?.medium || book.cover?.small || '';
    return res.json({
      title: book.title,
      author: (book.authors ?? []).map(author => author.name).filter(Boolean).join('、'),
      cover_url: cover.replace(/^http:\/\//, 'https://'),
    });
  } catch {
    return res.status(502).json({ error: 'Catalog unavailable' });
  }
});

if (process.argv.includes('--dev')) {
  const { createServer } = await import('vite');
  const disableHmr = process.env.DISABLE_VITE_HMR === '1';
  const serverOptions = disableHmr ? { middlewareMode: true, hmr: false, ws: false } : { middlewareMode: true };
  const vite = await createServer({ server: serverOptions });
  app.use(vite.middlewares);
} else {
  app.use(express.static('dist'));
  app.get(['/reset-password', '/'], (_req, res) => res.sendFile(resolve('dist/index.html')));
}
const port = Number(process.env.PORT || 5173);
const host = process.env.HOST || '127.0.0.1';
app.listen(port, host, () => console.log('Book collection listening on http://' + host + ':' + port));
