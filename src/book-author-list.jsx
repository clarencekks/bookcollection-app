import React, { useLayoutEffect, useRef } from 'react';

export const bookAuthorListHash = '#book-author-list';

export function BookAuthorList({ books, loadState, onRetry }) {
  const heading = useRef(null);
  useLayoutEffect(() => {
    heading.current.focus();
  }, []);

  return <section aria-labelledby="book-author-list-title">
    <div className="library-heading">
      <h1 id="book-author-list-title" ref={heading} tabIndex={-1}>書名與作者清單</h1>
      <a className="view-link" href="#">返回書庫</a>
    </div>
    {loadState === 'loading' && <p role="status">正在載入藏書…</p>}
    {loadState === 'error' && <p role="alert">無法載入藏書。 <button onClick={onRetry}>重試</button></p>}
    {loadState === 'ready' && (books.length ? <table className="book-author-table" aria-labelledby="book-author-list-title">
      <thead><tr><th scope="col">書名</th><th scope="col">作者</th></tr></thead>
      <tbody>{books.map(book => <tr key={book.id}>
        <td>{book.title}</td>
        <td>{book.author?.trim() || '未填寫作者'}</td>
      </tr>)}</tbody>
    </table> : <p className="empty" role="status">書庫目前沒有藏書。</p>)}
  </section>;
}
