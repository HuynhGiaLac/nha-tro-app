// [1.4.3.1] Màn hình nhập chỉ số điện nước hằng tháng (nhập nhanh cả nhà trọ trên một bảng)
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, formatPeriod, INVOICE_STATUS, monthPeriod } from '../api';
import { useHouses } from '../hooks';
import { Alert, Badge } from '../components/ui';

const FIELDS = ['electric_old', 'electric_new', 'water_old', 'water_new'];
const val = (v) => (v === null || v === undefined ? '' : String(v));

export default function ReadingsPage() {
  const houses = useHouses();
  const navigate = useNavigate();
  const [houseId, setHouseId] = useState('');
  const [period, setPeriod] = useState(monthPeriod(-1)); // thường ghi chỉ số tháng trước vào đầu tháng
  const [rows, setRows] = useState([]);
  const [onlyContract, setOnlyContract] = useState(true);
  const [error, setError] = useState('');
  const [details, setDetails] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!houseId && houses[0]) setHouseId(houses[0].id); }, [houses, houseId]);

  const load = useCallback(() => {
    if (!houseId || !period) return;
    api('/readings', { params: { house_id: houseId, period } })
      .then((r) => setRows(r.data.map((x) => ({
        ...x,
        locked: x.invoice_status && x.invoice_status !== 'cancelled',
        dirty: false,
        // Chưa có chỉ số kỳ này thì lấy chỉ số mới của kỳ trước làm chỉ số cũ
        electric_old: val(x.reading_id ? x.electric_old : x.prev_electric),
        water_old: val(x.reading_id ? x.water_old : x.prev_water),
        electric_new: val(x.electric_new),
        water_new: val(x.water_new),
      }))))
      .catch((e) => setError(e.message));
  }, [houseId, period]);
  useEffect(() => { load(); setMessage(''); setError(''); setDetails([]); }, [load]);

  const edit = (roomId, field, value) => {
    setRows((list) => list.map((r) => (r.room_id === roomId ? { ...r, [field]: value.replace(/[^\d]/g, ''), dirty: true } : r)));
  };

  const filled = (r) => FIELDS.every((f) => r[f] !== '');
  const used = (r, kind) => (r[`${kind}_new`] === '' || r[`${kind}_old`] === '' ? null : Number(r[`${kind}_new`]) - Number(r[`${kind}_old`]));
  const visible = rows.filter((r) => !onlyContract || Number(r.has_contract) || r.reading_id);
  const toSave = rows.filter((r) => r.dirty && filled(r) && !r.locked);
  const hasNegative = toSave.some((r) => used(r, 'electric') < 0 || used(r, 'water') < 0);
  const enteredCount = visible.filter((r) => r.reading_id).length;

  const save = async () => {
    setBusy(true); setError(''); setDetails([]); setMessage('');
    try {
      const r = await api('/readings', {
        method: 'PUT',
        body: {
          house_id: Number(houseId), period,
          readings: toSave.map((x) => ({ room_id: x.room_id, ...Object.fromEntries(FIELDS.map((f) => [f, Number(x[f])])) })),
        },
      });
      setMessage(r.message);
      load();
    } catch (e) { setError(e.message); setDetails(e.details || []); }
    setBusy(false);
  };

  const generate = async () => {
    if (!window.confirm(`Lập hóa đơn kỳ ${formatPeriod(period)} cho mọi phòng đã có chỉ số?`)) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const r = await api('/invoices/generate', { method: 'POST', body: { house_id: Number(houseId), period } });
      navigate(`/invoices?period=${period}`, { state: { result: r } });
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  return (
    <>
      <div className="page-head">
        <h2>Chỉ số điện nước</h2>
        <div className="filters" style={{ margin: 0 }}>
          {houses.length > 1 && (
            <select value={houseId} onChange={(e) => setHouseId(e.target.value)}>
              {houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          )}
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ flex: '0 1 170px' }} />
        </div>
      </div>
      <Alert>{error}</Alert>
      {details.length > 0 && <div className="alert alert-error"><ul className="error-list">{details.map((d) => <li key={d}>{d}</li>)}</ul></div>}
      <Alert type="success">{message}</Alert>

      <div className="filters">
        <span className="muted">Kỳ <b>{formatPeriod(period)}</b>: đã nhập {enteredCount}/{visible.length} phòng</span>
        <label className="check" style={{ margin: 0 }}><input type="checkbox" checked={onlyContract} onChange={(e) => setOnlyContract(e.target.checked)} /> Chỉ phòng có hợp đồng</label>
      </div>

      <div className="card table-wrap">
        <table className="table readings-table">
          <thead>
            <tr>
              <th>Phòng</th><th>Điện cũ</th><th>Điện mới</th><th>Dùng (kWh)</th>
              <th>Nước cũ</th><th>Nước mới</th><th>Dùng (m³)</th><th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const e = used(r, 'electric');
              const w = used(r, 'water');
              const input = (f) => (
                <input className={`input-num ${(f.startsWith('electric') && e < 0) || (f.startsWith('water') && w < 0) ? 'input-error' : ''}`}
                  inputMode="numeric" value={r[f]} disabled={r.locked} onChange={(ev) => edit(r.room_id, f, ev.target.value)} />
              );
              return (
                <tr key={r.room_id} className={r.dirty ? 'row-dirty' : ''}>
                  <td data-label="Phòng"><b>{r.room_code}</b>{!Number(r.has_contract) && <div className="muted small">Không có HĐ</div>}</td>
                  <td data-label="Điện cũ">{input('electric_old')}</td>
                  <td data-label="Điện mới">{input('electric_new')}</td>
                  <td data-label="Dùng (kWh)" className={e < 0 ? 'text-danger' : ''}>{e === null ? '—' : e}</td>
                  <td data-label="Nước cũ">{input('water_old')}</td>
                  <td data-label="Nước mới">{input('water_new')}</td>
                  <td data-label="Dùng (m³)" className={w < 0 ? 'text-danger' : ''}>{w === null ? '—' : w}</td>
                  <td data-label="Trạng thái">
                    {r.locked ? <Badge tone="green">Đã lập HĐ ({INVOICE_STATUS[r.invoice_status]})</Badge>
                      : r.reading_id ? <Badge tone="blue">Đã nhập</Badge> : <Badge>Chưa nhập</Badge>}
                  </td>
                </tr>
              );
            })}
            {!visible.length && <tr><td colSpan="8" className="muted">Không có phòng nào.</td></tr>}
          </tbody>
        </table>
      </div>
      {hasNegative && <Alert>Có phòng chỉ số mới nhỏ hơn chỉ số cũ (ô màu đỏ). Kiểm tra lại trước khi lưu.</Alert>}

      <div className="sticky-actions">
        <button className="btn btn-primary" onClick={save} disabled={busy || !toSave.length || hasNegative}>
          Lưu chỉ số {toSave.length ? `(${toSave.length} phòng)` : ''}
        </button>
        <button className="btn btn-ghost" onClick={generate} disabled={busy || !enteredCount || toSave.length > 0}
          title={toSave.length ? 'Lưu chỉ số trước khi lập hóa đơn' : ''}>
          Lập hóa đơn kỳ {formatPeriod(period)}
        </button>
      </div>
      <p className="muted small">Chỉ số cũ tự lấy từ chỉ số mới của kỳ trước. Phòng đã lập hóa đơn bị khóa; muốn sửa thì hủy hóa đơn ở mục Hóa đơn.</p>
    </>
  );
}
