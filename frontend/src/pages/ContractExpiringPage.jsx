// [1.4.3.4] Danh sách hợp đồng sắp hết hạn và lịch sử hợp đồng
import { useCallback, useEffect, useState } from 'react';
import { api, CONTRACT_STATUS, formatDate, formatMoney } from '../api';
import { Alert, Badge, Pagination } from '../components/ui';
import { ContractTabs, DaysLeft } from './ContractsPage';

export default function ContractExpiringPage() {
  const [days, setDays] = useState(30);
  const [expiring, setExpiring] = useState([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState({ data: [], total: 0, page: 1, limit: 20 });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api('/contracts', { params: { expiring_days: days, limit: 100 } }).then((r) => setExpiring(r.data)).catch((e) => setError(e.message));
  }, [days]);

  const loadHistory = useCallback(() => {
    api('/contracts', { params: { status: 'history', q, page, limit: 20 } }).then(setHistory).catch((e) => setError(e.message));
  }, [q, page]);
  useEffect(() => { loadHistory(); }, [loadHistory]);

  const remind = async () => {
    setSending(true);
    try {
      const r = await api('/contracts/remind-expiring', { method: 'POST', body: { days } });
      setMessage(`${r.message}. Email đã gửi tới chủ trọ (chưa cấu hình SMTP thì xem nội dung ở cửa sổ chạy backend).`);
    } catch (e) { setError(e.message); }
    setSending(false);
  };

  return (
    <>
      <div className="page-head"><h2>Hợp đồng</h2></div>
      <ContractTabs />
      <Alert>{error}</Alert>
      <Alert type="success">{message}</Alert>

      <div className="page-head">
        <h3>Sắp hết hạn <small className="muted">({expiring.length})</small></h3>
        <div className="filters" style={{ margin: 0 }}>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[15, 30, 60, 90].map((d) => <option key={d} value={d}>Trong {d} ngày tới</option>)}
          </select>
          <button className="btn btn-primary" onClick={remind} disabled={sending || !expiring.length}>
            {sending ? 'Đang gửi...' : 'Gửi email nhắc'}
          </button>
        </div>
      </div>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Phòng</th><th>Người đứng tên</th><th>Hết hạn</th><th>Còn lại</th><th>Giá thuê</th></tr></thead>
          <tbody>
            {expiring.map((c) => (
              <tr key={c.id}>
                <td data-label="Phòng"><Badge tone="blue">{c.room_code}</Badge></td>
                <td data-label="Người đứng tên">{c.tenant_name}{c.tenant_phone && <div className="muted small">{c.tenant_phone}</div>}</td>
                <td data-label="Hết hạn">{formatDate(c.end_date)}</td>
                <td data-label="Còn lại"><DaysLeft days={c.days_left} /></td>
                <td data-label="Giá thuê">{formatMoney(c.rent)}</td>
              </tr>
            ))}
            {!expiring.length && <tr><td colSpan="5" className="muted">Không có hợp đồng nào hết hạn trong {days} ngày tới.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="muted small">Hệ thống cũng tự gửi email nhắc chủ trọ mỗi ngày một lần khi backend đang chạy. Vào mục Đang hiệu lực để gia hạn hoặc kết thúc.</p>

      <div className="page-head">
        <h3>Lịch sử hợp đồng <small className="muted">({history.total})</small></h3>
        <input placeholder="Tìm mã phòng, tên..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      </div>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Phòng</th><th>Người đứng tên</th><th>Thời hạn</th><th>Kết thúc ngày</th><th>Trạng thái</th><th>Ghi chú</th></tr></thead>
          <tbody>
            {history.data.map((c) => (
              <tr key={c.id}>
                <td data-label="Phòng">{c.room_code}</td>
                <td data-label="Người đứng tên">{c.tenant_name}</td>
                <td data-label="Thời hạn">{formatDate(c.start_date)} – {formatDate(c.end_date)}</td>
                <td data-label="Kết thúc ngày">{formatDate(c.terminated_at)}</td>
                <td data-label="Trạng thái"><Badge tone={c.status === 'ended' ? 'gray' : 'red'}>{CONTRACT_STATUS[c.status]}</Badge></td>
                <td data-label="Ghi chú" className="small">{c.note || '—'}</td>
              </tr>
            ))}
            {!history.data.length && <tr><td colSpan="6" className="muted">Chưa có hợp đồng nào kết thúc.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={history.page} limit={history.limit} total={history.total} onChange={setPage} />
    </>
  );
}
