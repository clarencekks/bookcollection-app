import React, { useEffect, useLayoutEffect, useState } from 'react';

export function MemberSettings({ client, userId }) {
  const [theme, setTheme] = useState('light');
  const [loadState, setLoadState] = useState('loading');
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    return () => { delete root.dataset.theme; };
  }, [theme]);

  useEffect(() => {
    const request = new AbortController();
    async function load() {
      try {
        const { data, error } = await client.from('member_settings').select('theme')
          .eq('user_id', userId).abortSignal(request.signal).maybeSingle();
        if (request.signal.aborted) return;
        if (error) throw error;
        setTheme(data?.theme ?? 'light');
        setLoadState('ready');
      } catch {
        if (!request.signal.aborted) setLoadState('error');
      }
    }
    void load();
    return () => request.abort();
  }, [client, userId, reload]);

  async function save(event) {
    const next = event.target.value;
    setSaving(true);
    setSaveError(false);
    try {
      const { error } = await client.from('member_settings').upsert({ user_id: userId, theme: next });
      if (error) throw error;
      setTheme(next);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  function retryLoad() {
    setLoadState('loading');
    setReload(count => count + 1);
  }

  return <div className="member-settings">
    <details>
      <summary>會員設定</summary>
      <div className="member-settings-content">
        <label>顯示主題
          <select value={theme} onChange={save} disabled={loadState !== 'ready' || saving}>
            <option value="light">淺色</option>
            <option value="dark">深色</option>
          </select>
        </label>
        {loadState === 'loading' && <p role="status">正在載入會員設定…</p>}
        {loadState === 'error' && <p role="alert">無法載入主題設定。 <button onClick={retryLoad}>重試</button></p>}
        {saving && <p role="status">正在儲存主題…</p>}
      </div>
    </details>
    {saveError && <p role="alert">無法儲存主題，請重新選擇後再試。</p>}
  </div>;
}
