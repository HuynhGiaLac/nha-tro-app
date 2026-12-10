// [1.4.3.2] Danh sách hóa đơn tháng, lập hóa đơn hàng loạt, hủy hóa đơn
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { api, formatDate, formatMoney, formatPeriod, INVOICE_STATUS, INVOICE_TONE, monthPeriod } from '../api';
import { useHouses } from '../hooks';
import { Alert, Badge, Field, Modal, Pagination } from '../components/ui';

export default function InvoicesPage() {
  const houses = useHouses();
  const location = useLocation();
  const [params] = useSearchParams();
  const [filters, setFilters] = useState({ period: params.get('period') || monthPeriod(-1), status: '', q: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], total: 0, page: 1, limit: 20 });
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [genResult, setGenResult] = useState(location.state?.result || null);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(() => {
    api('/invoices', { params: { ...filters, page, limit: 20 } }).then(setResult).catch((e) => setError(e.message));
    if (filters.period) api('/invoices/summary', { params: { period: filters.period } }).then(setSummary).catch(() => setSummary(null));
    else setSummary(null);
  }, [filters, page]);
  useEffect(() => { load(); }, [load]);

  const setFilter = (k) => (e) => { setFilters({ ...filters, [k]: e.target.value }); setPage(1); };

  const cancel = async (inv) => {
    if (!window.confirm(`Hủy hóa đơn phòng ${inv.room_code} kỳ ${formatPeriod(inv.period)}? Sau khi hủy có thể sửa chỉ số và lập lại.`)) return;
    try { await api(`/invoices/${inv.id}/cancel`, { method: 'PATCH' }); load(); }
    catch (e) { setError(e.message); }
  };

  return (
    <>
      <div className="page-head">
        <h2>Hóa đơn</h2>
        <button className="btn btn-primary" onClick={() => setGenerating(true)} disabled={!houses.length}>+ Lập hóa đơn tháng</button>
      </div>
      <Alert>{error}</Alert>
      {genResult && <GenerateResult result={genResult} onClose={() => setGenResult(null)} />}

      {summary && (
        <div className="stats">
          <div className="stat"><span>Hóa đơn kỳ {formatPeriod(summary.period)}</span><b>{summary.count}</b></div>
          <div className="stat"><span>Tổng phải thu</span><b className="money">{formatMoney(summary.total)}</b></div>
          <div className="stat"><span>Đã thu</span><b className="money">{formatMoney(summary.paid)}</b></div>
          <div className="stat stat-accent"><span>Chưa thu ({summary.unpaid_count} phòng)</span><b className="money">{formatMoney(summary.unpaid)}</b></div>
        </div>
      )}

      <div className="filters">
        <input type="month" value={filters.period} onChange={setFilter('period')} style={{ flex: '0 1 170px' }} />
        <select value={filters.status} onChange={setFilter('status')}>
          <option value="">Mọi trạng thái</option>
          {Object.entries(INVOICE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input placeholder="Tìm mã phòng, tên người thuê..." value={filters.q} onChange={setFilter('q')} />
      </div>

      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Kỳ</th><th>Phòng</th><th>Người thuê</th><th>Tổng tiền</th><th>Hạn đóng</th><th>Trạng thái</th><th></th></tr></thead>
          <tbody>
            {result.data.map((i) => (
              <tr key={i.id} className={i.status === 'cancelled' ? 'row-muted' : ''}>
                <td data-label="Kỳ">{formatPeriod(i.period)}</td>
                <td data-label="Phòng"><Badge tone="blue">{i.room_code}</Badge></td>
                <td data-label="Người thuê">{i.tenant_name || '—'}</td>
                <td data-label="Tổng tiền"><b>{formatMoney(i.total)}</b></td>
                <td data-label="Hạn đóng">{formatDate(i.due_date)}</td>
                <td data-label="Trạng thái"><Badge tone={INVOICE_TONE[i.status]}>{INVOICE_STATUS[i.status]}</Badge></td>
                <td className="actions">
                  <Link className="btn btn-ghost" to={`/invoices/${i.id}`}>Xem / In</Link>
                  {i.status === 'unpaid' && <button className="btn btn-ghost" onClick={() => cancel(i)}>Hủy</button>}
                </td>
              </tr>
            ))}
            {!result.data.length && (
              <tr><td colSpan="7" className="muted">Chưa có hóa đơn. Nhập chỉ số ở mục Điện nước rồi bấm “Lập hóa đơn tháng”.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={result.page} limit={result.limit} total={result.total} onChange={setPage} />

      {generating && (
        <GenerateModal houses={houses} defaultPeriod={filters.period || monthPeriod(-1)} onClose={() => setGenerating(false)}
          onDone={(r) => { setGenerating(false); setGenResult(r); setFilters({ ...filters, period: r.period }); }} />
      )}
    </>
  );
}

function GenerateModal({ houses, defaultPeriod, onClose, onDone }) {
  const [form, setForm] = useState({ house_id: houses[0]?.id || '', period: defaultPeriod, due_date: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api('/invoices/generate', { method: 'POST', body: { ...form, house_id: Number(form.house_id), due_date: form.due_date || undefined } });
      onDone(r);
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <Modal title="Lập hóa đơn tháng" onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        {houses.length > 1 && (
          <Field label="Nhà trọ">
            <select value={form.house_id} onChange={(e) => setForm({ ...form, house_id: e.target.value })}>
              {houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Kỳ sử dụng (tháng)" hint="Hóa đơn gồm tiền phòng, điện nước theo chỉ số đã nhập và phí dịch vụ">
          <input type="month" required value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} />
        </Field>
        <Field label="Hạn đóng tiền" hint="Bỏ trống = theo ngày hạn đóng trong từng hợp đồng (tháng sau kỳ)">
          <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Đang lập...' : 'Lập hóa đơn'}</button>
        </div>
      </form>
    </Modal>
  );
}

function GenerateResult({ result, onClose }) {
  return (
    <div className={`alert ${result.created.length ? 'alert-success' : 'alert-error'}`}>
      <div className="row-between">
        <b>{result.message}</b>
        <button className="link-btn" onClick={onClose}>Đóng</button>
      </div>
      {result.skipped.length > 0 && (
        <ul className="error-list">
          {result.skipped.map((s) => <li key={s.room_code}>Phòng {s.room_code}: {s.reason}</li>)}
        </ul>
      )}
    </div>
  );
}
