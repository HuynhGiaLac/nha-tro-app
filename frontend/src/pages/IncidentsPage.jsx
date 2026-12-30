// [1.6.3.2] Màn hình báo sự cố và theo dõi xử lý
// - Người thuê (/my-incidents): gửi sự cố, xem trạng thái và ghi chú của chủ trọ
// - Chủ trọ (/incidents): lọc theo trạng thái, cập nhật Mới → Đang xử lý → Đã xong, ghi chú
import { useCallback, useEffect, useState } from 'react';
import { api, formatDate } from '../api';
import { Alert, Badge, Field } from '../components/ui';

export const CATEGORY = { electric: 'Điện', water: 'Nước', equipment: 'Thiết bị', other: 'Khác' };
const STATUS = { new: 'Mới', in_progress: 'Đang xử lý', done: 'Đã xong' };
const TONE = { new: 'red', in_progress: 'orange', done: 'green' };
const time = (s) => (s ? `${String(s).slice(11, 16)} ${formatDate(s)}` : '');

export function MyIncidentsPage() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState({ category: 'water', description: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api('/incidents/me').then(setList).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const r = await api('/incidents', { method: 'POST', body: form });
      setMessage(r.message);
      setForm({ ...form, description: '' });
      load();
    } catch (err) { setError(err.message); }
    setBusy(false);
  };

  return (
    <>
      <h2>Báo sự cố</h2>
      <Alert>{error}</Alert>
      <Alert type="success">{message}</Alert>
      <form className="card" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Loại sự cố">
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {Object.entries(CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Mô tả" hint="Ví dụ: vòi nước nhà tắm bị rỉ từ sáng. Nguy hiểm (cháy, chập điện): ngắt cầu dao, gọi chủ trọ hoặc 114.">
            <textarea rows={3} required minLength={5} maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Đang gửi...' : 'Gửi cho chủ trọ'}</button>
      </form>

      <div className="incident-list">
        {list.map((i) => (
          <div key={i.id} className="card incident">
            <div className="row-between">
              <b>{CATEGORY[i.category]} · phòng {i.room_code}</b>
              <Badge tone={TONE[i.status]}>{STATUS[i.status]}</Badge>
            </div>
            <p>{i.description}</p>
            {i.landlord_note && <p className="incident-note"><b>Chủ trọ:</b> {i.landlord_note}</p>}
            <span className="muted small">Gửi lúc {time(i.created_at)}{i.status !== 'new' ? ` · cập nhật ${time(i.updated_at)}` : ''}</span>
          </div>
        ))}
        {!list.length && <p className="muted">Chưa có sự cố nào.</p>}
      </div>
    </>
  );
}

export default function IncidentsPage() {
  const [status, setStatus] = useState('');
  const [list, setList] = useState([]);
  const [notes, setNotes] = useState({});
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api('/incidents', { params: status ? { status } : {} }).then((rows) => {
      setList(rows);
      setNotes(Object.fromEntries(rows.map((r) => [r.id, r.landlord_note || ''])));
    }).catch((e) => setError(e.message));
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const update = async (i, next) => {
    try {
      await api(`/incidents/${i.id}`, { method: 'PATCH', body: { status: next, landlord_note: notes[i.id] } });
      setError('');
      load();
    } catch (e) { setError(e.message); }
  };

  const counts = list.reduce((m, i) => ({ ...m, [i.status]: (m[i.status] || 0) + 1 }), {});
  return (
    <>
      <div className="page-head">
        <h2>Sự cố {counts.new ? <Badge tone="red">{counts.new} mới</Badge> : null}</h2>
        <select className="select-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Lọc trạng thái">
          <option value="">Mọi trạng thái</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <Alert>{error}</Alert>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Phòng</th><th>Loại</th><th>Mô tả</th><th>Gửi lúc</th><th>Trạng thái</th><th>Ghi chú xử lý</th><th></th></tr></thead>
          <tbody>
            {list.map((i) => (
              <tr key={i.id} className={i.status === 'done' ? 'row-muted' : ''}>
                <td data-label="Phòng"><Badge tone="blue">{i.room_code}</Badge><div className="muted small">{i.reporter_name}</div></td>
                <td data-label="Loại">{CATEGORY[i.category]}</td>
                <td data-label="Mô tả" className="rule-content">{i.description}</td>
                <td data-label="Gửi lúc">{time(i.created_at)}</td>
                <td data-label="Trạng thái"><Badge tone={TONE[i.status]}>{STATUS[i.status]}</Badge></td>
                <td data-label="Ghi chú">
                  <input value={notes[i.id] ?? ''} maxLength={255} placeholder="Ví dụ: chiều mai thợ qua" onChange={(e) => setNotes({ ...notes, [i.id]: e.target.value })} aria-label="Ghi chú xử lý" />
                </td>
                <td className="actions">
                  {i.status === 'new' && <button className="btn btn-primary" onClick={() => update(i, 'in_progress')}>Nhận xử lý</button>}
                  {i.status !== 'done' && <button className="btn btn-ghost" onClick={() => update(i, 'done')}>Đã xong</button>}
                  {i.status === 'done' && <button className="btn btn-ghost" onClick={() => update(i, 'in_progress')}>Mở lại</button>}
                  {(notes[i.id] || '') !== (i.landlord_note || '') && <button className="btn btn-ghost" onClick={() => update(i, i.status)}>Lưu ghi chú</button>}
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan="7" className="muted">Không có sự cố nào.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
