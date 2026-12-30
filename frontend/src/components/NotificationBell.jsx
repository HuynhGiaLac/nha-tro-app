// Sprint 6: chuông thông báo trên thanh trên cùng (mọi vai trò)
// Tải lại mỗi 30 giây; bấm một thông báo có gắn hóa đơn thì mở hóa đơn đó.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, formatDate } from '../api';

export default function NotificationBell() {
  const [data, setData] = useState({ unread: 0, items: [] });
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const box = useRef(null);

  const load = useCallback(() => api('/notifications/me').then(setData).catch(() => {}), []);
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  // Bấm ra ngoài thì đóng
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const readAll = async () => { await api('/notifications/all/read', { method: 'PATCH' }).catch(() => {}); load(); };
  const openItem = async (n) => {
    if (n.status !== 'read') await api(`/notifications/${n.id}/read`, { method: 'PATCH' }).catch(() => {});
    setOpen(false);
    load();
    if (n.invoice_id) navigate(`/invoices/${n.invoice_id}`);
  };

  return (
    <div className="bell" ref={box}>
      <button className="btn btn-ghost bell-btn" onClick={() => setOpen(!open)} aria-label={`Thông báo, ${data.unread} chưa đọc`}>
        🔔{data.unread > 0 && <span className="bell-dot">{data.unread > 9 ? '9+' : data.unread}</span>}
      </button>
      {open && (
        <div className="bell-panel">
          <div className="row-between bell-head">
            <b>Thông báo</b>
            {data.unread > 0 && <button className="link-btn" onClick={readAll}>Đánh dấu đã đọc hết</button>}
          </div>
          {data.items.map((n) => (
            <button key={n.id} className={`bell-item ${n.status !== 'read' ? 'unread' : ''}`} onClick={() => openItem(n)}>
              <b>{n.title}</b>
              {n.body && <span>{n.body}</span>}
              <small className="muted">{String(n.created_at).slice(11, 16)} {formatDate(n.created_at)}</small>
            </button>
          ))}
          {!data.items.length && <p className="muted bell-empty">Chưa có thông báo.</p>}
        </div>
      )}
    </div>
  );
}
