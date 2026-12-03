import { useEffect, useState } from 'react';
import { validInvitationCode, type Credentials } from '@whiteboard/board-core';

const initialCode = () => location.pathname === '/join' ? '' : location.pathname.slice(1).replace(/\/$/, '');

export function LocalJoin({ onReady }: { onReady: (credentials: Credentials) => void }) {
  const [code, setCode] = useState(initialCode), [request, setRequest] = useState(initialCode);
  const [attempt, setAttempt] = useState(0), [busy, setBusy] = useState(!!initialCode()), [error, setError] = useState('');
  useEffect(() => {
    if (!request) return;
    const abort = new AbortController(), timeout = setTimeout(() => abort.abort(), 8000);
    let active = true;
    setBusy(true); setError('');
    void (async () => {
      try {
        if (!validInvitationCode(request)) throw new Error('请输入电视链接末尾的 5 位加入码');
        const response = await fetch('/api/join/' + request.toLowerCase(), { cache: 'no-store', signal: abort.signal });
        const value = await response.json();
        if (!response.ok) throw new Error(value.error || '此链接暂时不可用，请查看电视上的最新链接');
        if (!/^[a-f0-9]{24}$/.test(value.roomId) || !/^[a-f0-9]{64}$/.test(value.token) || value.role !== 'editor') throw new Error('加入信息无效，请重试');
        if (active) onReady(value);
      } catch (err) {
        if (active) setError(err instanceof Error && err.name !== 'AbortError' && !(err instanceof TypeError) ? err.message : '未能连接电视，请确认在同一局域网并重试');
      } finally { clearTimeout(timeout); if (active) setBusy(false); }
    })();
    return () => { active = false; clearTimeout(timeout); abort.abort(); };
    // A request is a submitted code; changing the input does not send network traffic.
  }, [request, attempt, onReady]);
  return <main className="welcome">
    <div className="welcome-brand"><img className="brand-mark" src="/brand/co-write-icon-v1.svg" alt=""/><span>共创白板</span></div>
    <form className="welcome-form" onSubmit={event => { event.preventDefault(); setRequest(code.trim()); setAttempt(value => value + 1); }}>
      <img className="welcome-symbol" src="/brand/co-write-icon-v1.svg" alt=""/>
      <h1>加入电视上的共创</h1>
      <p>电脑与电视连接同一局域网，一起写</p>
      <label>电视上的加入码<input value={code} onChange={event => setCode(event.target.value)} placeholder="例如 a7k2m · 不区分大小写" maxLength={5} autoCapitalize="none" autoComplete="off" spellCheck={false} required disabled={busy} autoFocus/></label>
      <button className="primary" type="submit" disabled={busy}>{busy ? '正在连接电视…' : '继续加入'}</button>
      <span className="welcome-hint">也可以直接输入电视二维码下方的完整链接</span>
      {error ? <p className="notice" role="alert">{error}</p> : null}
    </form>
    <p className="welcome-footnote">共创白板 · 一起写，让想法发生</p>
  </main>;
}
