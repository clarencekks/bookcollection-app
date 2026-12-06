import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import { Library } from './library.jsx';
import { MemberSettings } from './member-settings.jsx';
import './styles.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const client = url && key ? createClient(url, key) : null;

function AuthForm({ mode, setMode }) {
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const recovery = mode === 'recovery';

  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const email = String(values.get('email') ?? '').trim();
    const password = String(values.get('password') ?? '');
    setBusy(true);
    setNotice('');
    try {
      if (mode === 'forgot') {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: location.origin + '/reset-password',
        });
        setNotice(error?.status >= 500
          ? '目前無法送出重設郵件，請稍後再試。'
          : '若此信箱已註冊，你會收到重設密碼的郵件。');
      } else if (recovery) {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        const signOut = await client.auth.signOut();
        if (signOut.error) throw signOut.error;
        history.replaceState(null, '', '/');
        setMode('sign-in');
        setNotice('密碼已更新，請重新登入。');
      } else if (mode === 'sign-up') {
        const { data, error } = await client.auth.signUp({
          email, password, options: { emailRedirectTo: location.origin + '/' },
        });
        if (error) throw error;
        if (!data.session) setNotice('請查看信箱並開啟驗證連結。');
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      setNotice(mode === 'sign-in' ? '登入失敗。請確認信箱已驗證，並檢查電子郵件與密碼。'
        : '無法完成操作。' + (error.message ? ' ' + error.message : ''));
    } finally {
      setBusy(false);
    }
  }

  function switchTo(nextMode) {
    if (location.pathname === '/reset-password') history.replaceState(null, '', '/');
    setNotice('');
    setMode(nextMode);
  }

  const title = { 'sign-in': '登入書庫', 'sign-up': '建立帳號', forgot: '重設密碼', recovery: '設定新密碼', expired: '重設連結無效或已過期' }[mode];
  return <section className="auth-card">
    <h1>{title}</h1>
    {mode === 'expired' ? <button onClick={() => switchTo('forgot')}>重新申請重設連結</button> :
      <form onSubmit={submit} key={mode}>
        {!recovery && <label>電子郵件<input name="email" type="email" autoComplete="email" required /></label>}
        {mode !== 'forgot' && <label>{recovery ? '新密碼' : '密碼'}
          <input name="password" type="password" autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            minLength={mode === 'sign-in' ? undefined : 8} required />
        </label>}
        <button className="primary" disabled={busy}>{busy ? '處理中…' : mode === 'forgot' ? '寄出重設郵件' : title}</button>
      </form>}
    {notice && <p role="status">{notice}</p>}
    <div className="auth-actions">
      {mode === 'sign-in' ? <>
        <button onClick={() => switchTo('sign-up')} disabled={busy}>建立帳號</button>
        <button onClick={() => switchTo('forgot')} disabled={busy}>忘記密碼</button>
      </> : mode !== 'recovery' && <button onClick={() => switchTo('sign-in')} disabled={busy}>返回登入</button>}
    </div>
  </section>;
}

function App() {
  const [session, setSession] = useState(null);
  const [initialized, setInitialized] = useState(false);
  const [mode, setMode] = useState(location.pathname === '/reset-password' ? 'expired' : 'sign-in');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === 'PASSWORD_RECOVERY') setMode('recovery');
      if (event === 'SIGNED_OUT') setMode(current => current === 'recovery' ? 'sign-in' : current);
      setInitialized(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const showLibrary = session && !['recovery', 'expired'].includes(mode);
  async function signOut() {
    setNotice('');
    const { error } = await client.auth.signOut();
    if (error) setNotice('登出失敗，請再試一次。');
  }

  return <>
    <header className="site-header"><div className="layout header-inner">
      <span className="brand">藏書室</span>
      {showLibrary && <div className="account"><span>{session.user.email}</span><button onClick={signOut}>登出</button></div>}
    </div></header>
    <main className="layout">
      {notice && <p role="alert">{notice}</p>}
      {!client ? <section className="auth-card"><h1>尚未連接 Supabase</h1><p>請依專案 README 設定 Supabase URL 與公開金鑰。</p></section>
        : !initialized ? <p role="status">載入帳號…</p>
        : showLibrary ? <React.Fragment key={session.user.id}>
          <MemberSettings client={client} userId={session.user.id} />
          <Library client={client} />
        </React.Fragment>
        : <AuthForm mode={mode} setMode={setMode} />}
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
