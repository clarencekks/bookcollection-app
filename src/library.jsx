import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { normalizeIsbn } from './isbn.js';
import { Scanner } from './scanner.jsx';
import { BookAuthorList, bookAuthorListHash } from './book-author-list.jsx';

function Dialog({ title, onClose, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={event => {
    event.preventDefault();
    onClose();
  }}>
    <h2 id="dialog-title">{title}</h2>
    {children}
  </dialog>;
}

const emptyBook = { title: '', author: '', isbn: '', location: '', cover_url: '' };

function BookEditor({ book, client, onClose, onSaved }) {
  const [fields, setFields] = useState(() => Object.fromEntries(
    Object.keys(emptyBook).map(key => [key, book[key] ?? '']),
  ));
  const edited = useRef(new Set());
  const [metadata, setMetadata] = useState('');
  const [lookup, setLookup] = useState(() => {
    const isbn = book.id ? null : normalizeIsbn(book.isbn ?? '');
    return isbn ? { isbn } : null;
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const isbn = lookup?.isbn;
    if (!isbn) return;
    const request = new AbortController();
    async function fetchMetadata() {
      setMetadata('正在查詢書目…');
      try {
        const response = await fetch('/api/metadata/' + isbn, { signal: request.signal });
        if (!response.ok) throw new Error('Catalog unavailable');
        const result = await response.json();
        if (request.signal.aborted) return;
        if (!result) return setMetadata('查無書目，可手動填寫。');
        setFields(current => {
          const filled = { ...current };
          if (normalizeIsbn(current.isbn) !== isbn) return current;
          for (const key of ['title', 'author', 'cover_url']) {
            if (!current[key] && !edited.current.has(key) && result[key]) filled[key] = result[key];
          }
          return filled;
        });
        setMetadata('');
      } catch {
        if (!request.signal.aborted) setMetadata('書目服務暫時無法使用，可手動填寫。');
      }
    }
    void fetchMetadata();
    return () => request.abort();
  }, [lookup]);

  async function save(event) {
    event.preventDefault();
    const title = fields.title.trim();
    const isbn = normalizeIsbn(fields.isbn);
    const cover = fields.cover_url.trim();
    if (!title) return setError('請填寫書名。');
    if (fields.isbn.trim() && !isbn) return setError('請輸入有效的 ISBN-10 或 ISBN-13。');
    if (cover && !/^https?:\/\//i.test(cover)) return setError('請使用 http 或 https 封面網址。');
    setError('');
    setSaving(true);
    const data = {
      title, isbn, cover_url: cover || null,
      author: fields.author.trim() || null,
      location: fields.location.trim() || null,
    };
    try {
      const table = client.from('books');
      const operation = book.id ? table.update(data).eq('id', book.id) : table.insert(data);
      const result = await operation.select('id').single();
      if (result.error) throw result.error;
      onSaved();
    } catch {
      setError('儲存失敗，請確認連線或重新登入後再試。');
      setSaving(false);
    }
  }

  return <Dialog title={book.id ? '編輯藏書' : '新增藏書'} onClose={() => !saving && onClose()}>
    <form onSubmit={save}>
      {metadata && <p role="status" className="muted">{metadata}</p>}
      {Object.entries({ title: '書名', author: '作者', isbn: 'ISBN', location: '存放位置', cover_url: '封面網址' }).map(([key, label]) =>
        <label key={key}>{label}
          <input value={fields[key]} name={key} required={key === 'title'} disabled={saving}
            type={key === 'cover_url' ? 'url' : 'text'}
            onChange={event => {
              edited.current.add(key);
              const value = event.target.value;
              if (key === 'isbn') {
                setLookup(null);
                setMetadata('');
              }
              setFields(current => ({ ...current, [key]: value }));
            }} />
        </label>)}
      {!book.id && fields.isbn.trim() && <button type="button" disabled={saving}
        onClick={() => {
          const isbn = normalizeIsbn(fields.isbn);
          if (!isbn) return setError('請輸入有效的 ISBN-10 或 ISBN-13。');
          setError('');
          setLookup({ isbn });
        }}>帶入書目</button>}
      {error && <p role="alert">{error}</p>}
      <div className="actions"><button type="button" onClick={onClose} disabled={saving}>取消</button>
        <button className="primary" disabled={saving}>{saving ? '儲存中…' : '儲存'}</button></div>
    </form>
  </Dialog>;
}

function BookCard({ book, onEdit, onDelete }) {
  const [broken, setBroken] = useState(false);
  return <article className="book-card">
    <div className="cover" aria-hidden="true">
      {book.cover_url && !broken
        ? <img src={book.cover_url} alt="" loading="lazy" onError={() => setBroken(true)} referrerPolicy="no-referrer" />
        : <span>{book.title}</span>}
    </div>
    <div className="book-info">
      <h3>{book.title}</h3>
      {book.author && <p>{book.author}</p>}
      <p className="location">{book.location || '尚未填寫位置'}</p>
      {book.isbn && <p className="isbn-detail">{book.isbn}</p>}
      <div className="card-actions">
        <button onClick={() => onEdit(book)}>編輯</button>
        <button onClick={() => onDelete(book)}>刪除</button>
      </div>
    </div>
  </article>;
}

export function Library({ client }) {
  const [listView, setListView] = useState(() => location.hash === bookAuthorListHash);
  const wasListView = useRef(listView);
  const listLink = useRef(null);
  const [books, setBooks] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [isbnInput, setIsbnInput] = useState('');
  const [isbn, setIsbn] = useState(null);
  const [isbnError, setIsbnError] = useState('');
  const [scanner, setScanner] = useState(false);
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    function updateView() {
      const showList = location.hash === bookAuthorListHash;
      setListView(showList);
      if (showList) setScanner(false);
    }
    window.addEventListener('hashchange', updateView);
    return () => window.removeEventListener('hashchange', updateView);
  }, []);

  useEffect(() => {
    const request = new AbortController();
    async function refresh() {
      setLoadState('loading');
      try {
        const records = [];
        const pageSize = 500;
        for (let offset = 0; ; offset += pageSize) {
          const result = await client.from('books').select('*')
            .order('created_at', { ascending: false }).order('id')
            .range(offset, offset + pageSize - 1).abortSignal(request.signal);
          if (result.error) throw result.error;
          records.push(...result.data);
          if (result.data.length < pageSize) break;
        }
        if (request.signal.aborted) return;
        setBooks(records);
        setLoadState('ready');
      } catch {
        if (!request.signal.aborted) setLoadState('error');
      }
    }
    void refresh();
    return () => request.abort();
  }, [client, revision]);

  useLayoutEffect(() => {
    if (wasListView.current && !listView) listLink.current?.focus();
    wasListView.current = listView;
  }, [listView]);

  function checkIsbn(value) {
    setIsbnInput(value);
    const normalized = normalizeIsbn(value);
    setIsbn(normalized);
    setIsbnError(normalized ? '' : '請輸入有效的 ISBN-10 或 ISBN-13。');
  }

  function refresh() {
    setRevision(current => current + 1);
  }

  async function remove() {
    setDeleteBusy(true);
    setNotice('');
    try {
      const { error } = await client.from('books').delete().eq('id', deleting.id).select('id').single();
      if (error) throw error;
      setDeleting(null);
      setNotice('已刪除藏書。');
      refresh();
    } catch {
      setNotice('刪除失敗，請確認連線或重新登入後再試。');
    } finally {
      setDeleteBusy(false);
    }
  }

  if (listView) return <BookAuthorList books={books} loadState={loadState} onRetry={refresh} />;

  const query = search.trim().toLocaleLowerCase();
  const matches = books.filter(book => [book.title, book.author, book.location]
    .some(value => value?.toLocaleLowerCase().includes(query)));
  const copies = isbn ? books.filter(book => book.isbn === isbn) : [];
  const cards = records => <div className="book-grid">{records.map(book => <BookCard
    key={book.id + (book.cover_url ?? '')} book={book} onEdit={setEditor}
    onDelete={selected => { setNotice(''); setDeleting(selected); }} />)}</div>;

  return <>
    <section className="library-heading">
      <div><h1>我的藏書</h1>{loadState === 'ready' && <p>{books.length} 本藏書</p>}</div>
      <div className="library-actions">
        <a className="view-link" ref={listLink} href={bookAuthorListHash}>書名與作者清單</a>
        <button className="primary" onClick={() => setEditor({})}>＋ 新增藏書</button>
      </div>
    </section>
    <section className="lookup" aria-labelledby="isbn-title">
      <h2 id="isbn-title">ISBN 查詢</h2>
      <form className="lookup-form" onSubmit={event => { event.preventDefault(); checkIsbn(isbnInput); }}>
        <input aria-label="ISBN" placeholder="輸入 ISBN-10 或 ISBN-13" value={isbnInput} onChange={event => {
          setIsbnInput(event.target.value);
          setIsbn(null);
          setIsbnError('');
        }} />
        <button className="primary">查詢</button>
        <button type="button" onClick={() => setScanner(true)} disabled={scanner}>掃描條碼</button>
      </form>
      {isbnError && <p role="alert">{isbnError}</p>}
      {scanner && <Scanner onCancel={() => setScanner(false)} onScan={value => {
        setScanner(false);
        checkIsbn(value);
      }} />}
      {isbn && loadState === 'ready' && <section className="isbn-results" aria-label="ISBN 查詢結果">
        <div className="section-heading"><p role="status">{copies.length ? '已收藏 ' + copies.length + ' 本' : '尚未收藏'}</p>
          <button onClick={() => setEditor({ isbn })}>{copies.length ? '新增另一本' : '以此 ISBN 新增'}</button></div>
        {cards(copies)}
      </section>}
    </section>
    <section className="collection" aria-labelledby="collection-title">
      <div className="section-heading"><h2 id="collection-title">書庫</h2>
        <input type="search" aria-label="搜尋藏書" placeholder="搜尋書名、作者或位置" value={search}
          onChange={event => setSearch(event.target.value)} /></div>
      {loadState === 'loading' && <p role="status">正在載入藏書…</p>}
      {loadState === 'error' && <p role="alert">無法載入藏書。 <button onClick={refresh}>重試</button></p>}
      {loadState === 'ready' && (matches.length ? cards(matches)
        : <p className="empty" role="status">{query ? '查無符合的藏書。' : '書庫目前沒有藏書。'}</p>)}
      {notice && !deleting && <p role="status">{notice}</p>}
    </section>
    {editor && <BookEditor book={editor} client={client} onClose={() => setEditor(null)}
      onSaved={() => { setEditor(null); refresh(); setNotice('藏書已儲存。'); }} />}
    {deleting && <Dialog title="刪除藏書" onClose={() => !deleteBusy && setDeleting(null)}>
      <p>要刪除《{deleting.title}》這本藏書嗎？</p>
      {notice && <p role="alert">{notice}</p>}
      <div className="actions"><button disabled={deleteBusy} onClick={() => setDeleting(null)}>取消</button>
        <button className="danger" disabled={deleteBusy} onClick={remove}>{deleteBusy ? '刪除中…' : '確認刪除'}</button></div>
    </Dialog>}
  </>;
}
