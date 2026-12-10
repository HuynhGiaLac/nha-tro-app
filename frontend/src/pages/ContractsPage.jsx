// [1.4.3.1] Màn hình hợp đồng: danh sách hợp đồng đang hiệu lực, tạo, gia hạn, kết thúc
import { useCallback, useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { api, addMonths, formatDate, formatMoney, todayStr } from '../api';
import { useHouses } from '../hooks';
import { Alert, Badge, Field, Modal, Pagination } from '../components/ui';

export function ContractTabs() {
  return (
    <div className="tabs">
      <NavLink end to="/contracts" className="tab">Đang hiệu lực</NavLink>
      <NavLink to="/contracts/expiring" className="tab">Sắp hết hạn & lịch sử</NavLink>
    </div>
  );
}

export function DaysLeft({ days }) {
  const d = Number(days);
  if (d < 0) return <Badge tone="red">Quá hạn {-d} ngày</Badge>;
  if (d <= 30) return <Badge tone="orange">Còn {d} ngày</Badge>;
  return <span className="muted small">Còn {d} ngày</span>;
}

export default function ContractsPage() {
  const houses = useHouses();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], total: 0, page: 1, limit: 20 });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [extending, setExtending] = useState(null);
  const [ending, setEnding] = useState(null);

  const load = useCallback(() => {
    api('/contracts', { params: { status: 'active', q, page, limit: 20 } }).then(setResult).catch((e) => setError(e.message));
  }, [q, page]);
  useEffect(() => { load(); }, [load]);

  const done = (msg) => { setCreating(false); setExtending(null); setEnding(null); setMessage(msg); setError(''); load(); };

  return (
    <>
      <div className="page-head">
        <h2>Hợp đồng <small className="muted">({result.total} đang hiệu lực)</small></h2>
        <button className="btn btn-primary" onClick={() => setCreating(true)} disabled={!houses.length}>+ Tạo hợp đồng</button>
      </div>
      <ContractTabs />
      <Alert>{error}</Alert>
      <Alert type="success">{message}</Alert>
      <div className="filters">
        <input placeholder="Tìm mã phòng, tên, SĐT người thuê..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      </div>

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr><th>Phòng</th><th>Người đứng tên</th><th>Thời hạn</th><th>Giá thuê</th><th>Tiền cọc</th><th>Hạn đóng</th><th></th></tr>
          </thead>
          <tbody>
            {result.data.map((c) => (
              <tr key={c.id}>
                <td data-label="Phòng"><Badge tone="blue">{c.room_code}</Badge></td>
                <td data-label="Người đứng tên"><b>{c.tenant_name}</b>{c.tenant_phone && <div className="muted small">{c.tenant_phone}</div>}</td>
                <td data-label="Thời hạn">{formatDate(c.start_date)} – {formatDate(c.end_date)}<div><DaysLeft days={c.days_left} /></div></td>
                <td data-label="Giá thuê">{formatMoney(c.rent)}</td>
                <td data-label="Tiền cọc">{formatMoney(c.deposit)}</td>
                <td data-label="Hạn đóng">Ngày {c.billing_day}</td>
                <td className="actions">
                  <button className="btn btn-ghost" onClick={() => setExtending(c)}>Gia hạn</button>
                  <button className="btn btn-ghost" onClick={() => setEnding(c)}>Kết thúc</button>
                </td>
              </tr>
            ))}
            {!result.data.length && <tr><td colSpan="7" className="muted">Chưa có hợp đồng đang hiệu lực.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={result.page} limit={result.limit} total={result.total} onChange={setPage} />

      {creating && <CreateContract houses={houses} onClose={() => setCreating(false)} onSaved={() => done('Đã tạo hợp đồng')} />}
      {extending && <ExtendContract contract={extending} onClose={() => setExtending(null)} onSaved={() => done('Đã gia hạn hợp đồng')} />}
      {ending && <EndContract contract={ending} onClose={() => setEnding(null)} onSaved={(msg) => done(msg)} />}
    </>
  );
}

function CreateContract({ houses, onClose, onSaved }) {
  const start = todayStr();
  const [form, setForm] = useState({
    house_id: houses[0]?.id || '', room_id: '', tenant_id: '', start_date: start, end_date: addMonths(start, 12),
    rent: '', deposit: '', billing_day: 5, note: '',
  });
  const [rooms, setRooms] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Phòng chưa có hợp đồng hiệu lực + người thuê của nhà trọ
  useEffect(() => {
    if (!form.house_id) return;
    Promise.all([
      api('/rooms', { params: { house_id: form.house_id, limit: 100 } }),
      api('/contracts', { params: { house_id: form.house_id, status: 'active', limit: 100 } }),
      api('/tenants', { params: { house_id: form.house_id, limit: 100 } }),
    ]).then(([r, c, t]) => {
      const busy = new Set(c.data.map((x) => x.room_id));
      setRooms(r.data.filter((x) => !busy.has(x.id)));
      setTenants(t.data);
    }).catch((e) => setError(e.message));
  }, [form.house_id]);

  const room = rooms.find((r) => r.id === Number(form.room_id));
  const tenantOptions = tenants.filter((t) => !t.room_id || t.room_id === Number(form.room_id));

  const pickRoom = (e) => {
    const r = rooms.find((x) => x.id === Number(e.target.value));
    setForm((f) => ({ ...f, room_id: e.target.value, tenant_id: '', rent: r ? r.base_rent : '', deposit: r ? r.base_rent : '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api('/contracts', {
        method: 'POST',
        body: {
          room_id: Number(form.room_id), tenant_id: Number(form.tenant_id), start_date: form.start_date, end_date: form.end_date,
          rent: Number(form.rent), deposit: Number(form.deposit || 0), billing_day: Number(form.billing_day), note: form.note,
        },
      });
      onSaved();
    } catch (err) { setError(err.message); }
  };

  return (
    <Modal title="Tạo hợp đồng thuê" onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        {houses.length > 1 && (
          <Field label="Nhà trọ">
            <select value={form.house_id} onChange={(e) => setForm({ ...form, house_id: e.target.value, room_id: '', tenant_id: '' })}>
              {houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </Field>
        )}
        <div className="grid-2">
          <Field label="Phòng *" hint="Chỉ hiện phòng chưa có hợp đồng">
            <select required value={form.room_id} onChange={pickRoom}>
              <option value="">— Chọn phòng —</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.code} · {formatMoney(r.base_rent)}</option>)}
            </select>
          </Field>
          <Field label="Người đứng tên *" hint="Người đang ở phòng này hoặc chưa xếp phòng">
            <select required value={form.tenant_id} onChange={set('tenant_id')} disabled={!form.room_id}>
              <option value="">— Chọn người thuê —</option>
              {tenantOptions.map((t) => <option key={t.id} value={t.id}>{t.full_name}{t.room_code ? ` (${t.room_code})` : ' (chưa xếp phòng)'}</option>)}
            </select>
          </Field>
        </div>
        <div className="grid-2">
          <Field label="Ngày bắt đầu *"><input type="date" required value={form.start_date} onChange={set('start_date')} /></Field>
          <Field label="Ngày kết thúc *">
            <input type="date" required value={form.end_date} onChange={set('end_date')} />
          </Field>
        </div>
        <div className="quick-row">
          Thời hạn nhanh:
          {[6, 12, 24].map((m) => (
            <button type="button" key={m} className="btn btn-ghost btn-sm" onClick={() => setForm({ ...form, end_date: addMonths(form.start_date, m) })}>{m} tháng</button>
          ))}
        </div>
        <div className="grid-2">
          <Field label="Giá thuê (VNĐ/tháng) *" hint={room ? `Giá niêm yết: ${formatMoney(room.base_rent)}` : ''}>
            <input type="number" min="1" step="1" required value={form.rent} onChange={set('rent')} />
          </Field>
          <Field label="Tiền cọc (VNĐ)"><input type="number" min="0" step="1" value={form.deposit} onChange={set('deposit')} /></Field>
        </div>
        <Field label="Hạn đóng tiền hằng tháng (ngày)" hint="Từ ngày 1 đến 28">
          <input type="number" min="1" max="28" required value={form.billing_day} onChange={set('billing_day')} />
        </Field>
        <Field label="Ghi chú"><input value={form.note} onChange={set('note')} maxLength={255} /></Field>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary">Tạo hợp đồng</button>
        </div>
      </form>
    </Modal>
  );
}

function ExtendContract({ contract, onClose, onSaved }) {
  const [endDate, setEndDate] = useState(addMonths(contract.end_date, 12));
  const [rent, setRent] = useState(contract.rent);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    try { await api(`/contracts/${contract.id}/extend`, { method: 'PATCH', body: { end_date: endDate, rent: Number(rent) } }); onSaved(); }
    catch (err) { setError(err.message); }
  };

  return (
    <Modal title={`Gia hạn hợp đồng phòng ${contract.room_code}`} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        <p>Hết hạn hiện tại: <b>{formatDate(contract.end_date)}</b></p>
        <Field label="Ngày kết thúc mới"><input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Field>
        <div className="quick-row">
          Gia hạn thêm:
          {[6, 12].map((m) => (
            <button type="button" key={m} className="btn btn-ghost btn-sm" onClick={() => setEndDate(addMonths(contract.end_date, m))}>{m} tháng</button>
          ))}
        </div>
        <Field label="Giá thuê (VNĐ/tháng)" hint="Đổi giá sẽ áp dụng cho các hóa đơn lập sau này">
          <input type="number" min="1" step="1" required value={rent} onChange={(e) => setRent(e.target.value)} />
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary">Gia hạn</button>
        </div>
      </form>
    </Modal>
  );
}

function EndContract({ contract, onClose, onSaved }) {
  const early = Number(contract.days_left) > 0;
  const [form, setForm] = useState({ status: early ? 'terminated' : 'ended', terminated_at: todayStr(), note: '', move_out: true });
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    try {
      const r = await api(`/contracts/${contract.id}/terminate`, { method: 'PATCH', body: form });
      onSaved(r.message);
    } catch (err) { setError(err.message); }
  };

  return (
    <Modal title={`Kết thúc hợp đồng phòng ${contract.room_code}`} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        <p>{contract.tenant_name} · {formatDate(contract.start_date)} – {formatDate(contract.end_date)} · Cọc {formatMoney(contract.deposit)}</p>
        <Field label="Hình thức">
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="ended">Hết hạn, kết thúc bình thường</option>
            <option value="terminated">Chấm dứt trước hạn</option>
          </select>
        </Field>
        <Field label="Ngày kết thúc"><input type="date" required value={form.terminated_at} onChange={(e) => setForm({ ...form, terminated_at: e.target.value })} /></Field>
        <Field label="Ghi chú" hint="Ví dụ: hoàn cọc đủ, trừ tiền hư hỏng..."><input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={200} /></Field>
        <label className="check"><input type="checkbox" checked={form.move_out} onChange={(e) => setForm({ ...form, move_out: e.target.checked })} /> Trả phòng cho mọi người đang ở (phòng chuyển sang trống)</label>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-danger">Xác nhận kết thúc</button>
        </div>
      </form>
    </Modal>
  );
}
