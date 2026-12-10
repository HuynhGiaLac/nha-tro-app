// [1.4.3.3] Trang cấu hình đơn giá điện nước và phí dịch vụ
import { useCallback, useEffect, useState } from 'react';
import { api, formatDate, formatMoney, todayStr } from '../api';
import { useHouses } from '../hooks';
import { Alert, Badge, Field, Modal } from '../components/ui';

const WATER_MODE = { meter: 'Theo đồng hồ (VNĐ/m³)', per_person: 'Theo đầu người (VNĐ/người/tháng)' };
const FEE_UNIT = { room: 'Theo phòng', person: 'Theo người' };

export default function PricingPage() {
  const houses = useHouses();
  const [houseId, setHouseId] = useState('');
  const [data, setData] = useState({ current: null, history: [], fees: [] });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editingFee, setEditingFee] = useState(null);

  useEffect(() => { if (!houseId && houses[0]) setHouseId(houses[0].id); }, [houses, houseId]);

  const load = useCallback(() => {
    if (!houseId) return;
    api('/pricing', { params: { house_id: houseId } }).then(setData).catch((e) => setError(e.message));
  }, [houseId]);
  useEffect(() => { load(); }, [load]);

  const done = (msg) => { setMessage(msg); setError(''); setEditingFee(null); load(); };

  const toggleFee = async (fee) => {
    try { await api(`/pricing/fees/${fee.id}/active`, { method: 'PATCH', body: { is_active: !fee.is_active } }); done(fee.is_active ? `Đã ngưng phí "${fee.name}"` : `Đã áp dụng lại phí "${fee.name}"`); }
    catch (e) { setError(e.message); }
  };

  const c = data.current;
  return (
    <>
      <div className="page-head">
        <h2>Đơn giá & phí dịch vụ</h2>
        {houses.length > 1 && (
          <select value={houseId} onChange={(e) => setHouseId(e.target.value)}>
            {houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        )}
      </div>
      <Alert>{error}</Alert>
      <Alert type="success">{message}</Alert>

      <div className="grid-2 align-start">
        <div className="card">
          <h3>Đơn giá đang áp dụng</h3>
          {c ? (
            <dl className="info">
              <dt>Giá điện</dt><dd><b>{formatMoney(c.electricity_price)}</b>/kWh</dd>
              <dt>Giá nước</dt><dd><b>{formatMoney(c.water_price)}</b>{c.water_mode === 'per_person' ? '/người/tháng' : '/m³'}</dd>
              <dt>Cách tính nước</dt><dd>{WATER_MODE[c.water_mode]}</dd>
              <dt>Hiệu lực từ</dt><dd>{formatDate(c.effective_from)}</dd>
            </dl>
          ) : <p className="muted">Chưa cấu hình đơn giá. Hãy nhập đơn giá bên cạnh trước khi lập hóa đơn.</p>}
        </div>
        <PriceForm houseId={houseId} current={c} onSaved={done} />
      </div>

      <h3>Lịch sử đơn giá</h3>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Hiệu lực từ</th><th>Giá điện</th><th>Giá nước</th><th>Cách tính nước</th></tr></thead>
          <tbody>
            {data.history.map((p) => (
              <tr key={p.id}>
                <td data-label="Hiệu lực từ">{formatDate(p.effective_from)} {c && p.id === c.id && <Badge tone="green">Đang áp dụng</Badge>}</td>
                <td data-label="Giá điện">{formatMoney(p.electricity_price)}</td>
                <td data-label="Giá nước">{formatMoney(p.water_price)}</td>
                <td data-label="Cách tính">{WATER_MODE[p.water_mode]}</td>
              </tr>
            ))}
            {!data.history.length && <tr><td colSpan="4" className="muted">Chưa có.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="page-head">
        <h3>Phí dịch vụ</h3>
        <button className="btn btn-primary" onClick={() => setEditingFee({ name: '', amount: '', unit: 'room' })} disabled={!houseId}>+ Thêm phí</button>
      </div>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Tên phí</th><th>Số tiền</th><th>Cách tính</th><th>Trạng thái</th><th></th></tr></thead>
          <tbody>
            {data.fees.map((f) => (
              <tr key={f.id} className={f.is_active ? '' : 'row-muted'}>
                <td data-label="Tên phí"><b>{f.name}</b></td>
                <td data-label="Số tiền">{formatMoney(f.amount)}{f.unit === 'person' ? '/người' : '/phòng'}</td>
                <td data-label="Cách tính">{FEE_UNIT[f.unit]}</td>
                <td data-label="Trạng thái">{f.is_active ? <Badge tone="green">Đang áp dụng</Badge> : <Badge>Đã ngưng</Badge>}</td>
                <td className="actions">
                  <button className="btn btn-ghost" onClick={() => setEditingFee(f)}>Sửa</button>
                  <button className="btn btn-ghost" onClick={() => toggleFee(f)}>{f.is_active ? 'Ngưng' : 'Áp dụng lại'}</button>
                </td>
              </tr>
            ))}
            {!data.fees.length && <tr><td colSpan="5" className="muted">Chưa có phí dịch vụ (rác, wifi, gửi xe...).</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="muted small">Thay đổi đơn giá và phí chỉ áp dụng cho hóa đơn lập sau đó; hóa đơn đã lập giữ nguyên.</p>

      {editingFee && <FeeForm houseId={houseId} fee={editingFee} onClose={() => setEditingFee(null)} onSaved={done} />}
    </>
  );
}

function PriceForm({ houseId, current, onSaved }) {
  const [form, setForm] = useState({ electricity_price: '', water_price: '', water_mode: 'meter', effective_from: todayStr() });
  const [error, setError] = useState('');
  useEffect(() => {
    if (current) setForm((f) => ({ ...f, electricity_price: current.electricity_price, water_price: current.water_price, water_mode: current.water_mode }));
  }, [current]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      const r = await api('/pricing/utility', {
        method: 'POST',
        body: { ...form, house_id: Number(houseId), electricity_price: Number(form.electricity_price), water_price: Number(form.water_price) },
      });
      setError('');
      onSaved(r.message);
    } catch (err) { setError(err.message); }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h3>Đổi đơn giá</h3>
      <Alert>{error}</Alert>
      <div className="grid-2">
        <Field label="Giá điện (VNĐ/kWh) *"><input type="number" min="1" step="1" required value={form.electricity_price} onChange={set('electricity_price')} /></Field>
        <Field label="Giá nước (VNĐ) *"><input type="number" min="1" step="1" required value={form.water_price} onChange={set('water_price')} /></Field>
      </div>
      <Field label="Cách tính nước">
        <select value={form.water_mode} onChange={set('water_mode')}>
          {Object.entries(WATER_MODE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="Hiệu lực từ ngày *" hint="Hóa đơn của kỳ có ngày cuối tháng ≥ ngày này sẽ dùng đơn giá mới">
        <input type="date" required value={form.effective_from} onChange={set('effective_from')} />
      </Field>
      <div className="modal-actions"><button className="btn btn-primary" disabled={!houseId}>Lưu đơn giá</button></div>
    </form>
  );
}

function FeeForm({ houseId, fee, onClose, onSaved }) {
  const [form, setForm] = useState({ name: fee.name, amount: fee.amount, unit: fee.unit });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const body = { ...form, amount: Number(form.amount) };
    try {
      if (fee.id) await api(`/pricing/fees/${fee.id}`, { method: 'PUT', body });
      else await api('/pricing/fees', { method: 'POST', body: { ...body, house_id: Number(houseId) } });
      onSaved(fee.id ? 'Đã cập nhật phí dịch vụ' : 'Đã thêm phí dịch vụ');
    } catch (err) { setError(err.message); }
  };

  return (
    <Modal title={fee.id ? `Sửa phí: ${fee.name}` : 'Thêm phí dịch vụ'} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        <Field label="Tên phí *"><input required value={form.name} onChange={set('name')} placeholder="Ví dụ: Wifi, Rác, Gửi xe máy" maxLength={100} /></Field>
        <div className="grid-2">
          <Field label="Số tiền (VNĐ) *"><input type="number" min="1" step="1" required value={form.amount} onChange={set('amount')} /></Field>
          <Field label="Cách tính">
            <select value={form.unit} onChange={set('unit')}>
              {Object.entries(FEE_UNIT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary">Lưu</button>
        </div>
      </form>
    </Modal>
  );
}
