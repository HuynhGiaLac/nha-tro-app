// [1.9.1.3.1] Khung chat trợ lý ảo nhúng trong ứng dụng (chỉ hiện với người thuê)
// Nút tròn góc dưới bên phải; khi đã chuyển chủ trọ thì tự tải lại mỗi 5 giây để nhận tin chủ trọ trả lời.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';

const SENDER = { bot: 'Trợ lý ảo', landlord: 'Chủ trọ' };

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ enabled: true, conversation: null, messages: [], suggestions: [] });
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [unread, setUnread] = useState(0);
  const bodyRef = useRef(null);
  const lastCount = useRef(0);

  const status = data.conversation?.status || 'bot';

  const load = useCallback(() => api('/chat/me').then((d) => {
    setData(d);
    if (!open && d.messages.length > lastCount.current && lastCount.current > 0) setUnread((n) => n + d.messages.length - lastCount.current);
    lastCount.current = d.messages.length;
  }).catch((e) => setError(e.message)), [open]);

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Đang chờ chủ trọ: tải lại định kỳ
  useEffect(() => {
    if (status !== 'handed_over') return undefined;
    const t = setInterval(load, open ? 5000 : 15000);
    return () => clearInterval(t);
  }, [status, open, load]);

  // Cuộn khung tin nhắn xuống cuối (chỉ cuộn trong khung, không cuộn cả trang)
  useEffect(() => {
    if (!open) return;
    setUnread(0);
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [open, data.messages.length, sending]);

  const send = async (content) => {
    const q = (content ?? text).trim();
    if (!q || sending) return;
    setText('');
    setError('');
    setSending(true);
    // Hiện ngay câu hỏi của người thuê trong lúc chờ trả lời
    setData((d) => ({ ...d, messages: [...d.messages, { id: `tmp-${Date.now()}`, sender: 'tenant', content: q }] }));
    try {
      const r = await api('/chat/me/messages', { method: 'POST', body: { content: q } });
      setData((d) => ({ ...d, conversation: r.conversation, messages: [...d.messages.filter((m) => !String(m.id).startsWith('tmp-')), ...r.messages] }));
      lastCount.current += r.messages.length;
    } catch (e) {
      setError(e.message);
      setData((d) => ({ ...d, messages: d.messages.filter((m) => !String(m.id).startsWith('tmp-')) }));
      setText(q);
    } finally {
      setSending(false);
    }
  };

  const handoff = async () => {
    try {
      const r = await api('/chat/me/handoff', { method: 'POST' });
      setData((d) => ({ ...d, conversation: r.conversation, messages: [...d.messages, ...r.messages] }));
    } catch (e) { setError(e.message); }
  };

  return (
    <>
      <button className={`chat-fab ${open ? 'is-open' : ''}`} onClick={() => setOpen(!open)} aria-label={open ? 'Đóng trợ lý ảo' : 'Mở trợ lý ảo'}>
        {open ? '✕' : '💬'}
        {!open && unread > 0 && <span className="chat-dot">{unread}</span>}
      </button>

      {open && (
        <section className="chat-panel" aria-label="Trợ lý ảo">
          <header className="chat-head">
            <div>
              <b>Trợ lý ảo nhà trọ</b>
              <small>{status === 'handed_over' ? 'Đang chờ chủ trọ trả lời' : 'Trả lời tự động, có thể chưa chính xác'}</small>
            </div>
            {status !== 'handed_over' && <button className="btn btn-ghost chat-human" onClick={handoff}>Gặp chủ trọ</button>}
            <button className="chat-close" onClick={() => setOpen(false)} aria-label="Đóng">✕</button>
          </header>

          <div className="chat-body" ref={bodyRef}>
            {!data.messages.length && (
              <div className="chat-empty">
                <p>Xin chào! Bạn có thể hỏi về hóa đơn, tiền điện nước, hạn đóng tiền, hợp đồng, tiền cọc hoặc nội quy.</p>
                <div className="chat-suggest">
                  {data.suggestions.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}
                </div>
              </div>
            )}
            {data.messages.map((m) => (
              <div key={m.id} className={`msg msg-${m.sender}`}>
                {m.sender !== 'tenant' && <span className="msg-from">{SENDER[m.sender]}</span>}
                <div className="msg-bubble">{m.content}</div>
              </div>
            ))}
            {sending && <div className="msg msg-bot"><div className="msg-bubble typing">Đang trả lời...</div></div>}
          </div>

          {error && <div className="chat-error">{error}</div>}
          {!data.enabled && <div className="chat-error">Trợ lý ảo đang tạm tắt, tin nhắn sẽ được chuyển cho chủ trọ.</div>}

          <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              placeholder={status === 'handed_over' ? 'Nhắn cho chủ trọ...' : 'Nhập câu hỏi...'}
              aria-label="Câu hỏi"
            />
            <button className="btn btn-primary" disabled={!text.trim() || sending}>Gửi</button>
          </form>
          <p className="chat-note">Không gửi số CCCD, số tài khoản hay mật khẩu trong khung chat.</p>
        </section>
      )}
    </>
  );
}
