import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, formatMoney, ROOM_STATUS } from '../api';
import { useHouses } from '../hooks';
import { Alert, Badge, Field, Modal, Pagination } from '../components/ui';

const EMPTY = { code: '', floor: 1, area_m2: '', base_rent: '', max_occupants: 2, note: '' };

export default function RoomsPage() {
  const houses = useHouses();
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState({ q: '', status: params.get('status') || '', floor: '', house_id: '', include_hidden: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], total: 0, page: 1, limit: 20 });
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | {} (thêm) | room (sửa)

  const load = useCallback(() => {
    api('/rooms', { params: { ...filters, page, limit: 20 } })
      .then(setResult)
      .catch((e) => setError(e.message));
  }, [filters, page]);

  useEffect(() => { load(); }, [load]);

  const setFilter = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? (e.target.checked ? '1' : '') : e.target.value;
    setFilters({ ...filters, [k]: v });
    setPage(1);
    if (k === 'status') setParams(v ? { status: v } : {});
  };

  const toggleHidden = async (room) => {
    try {
      await api(`/rooms/${room.id}/visibility`, { method: 'PATCH', body: { is_hidden: !room.is_hidden } });
      load();
    } catch (e) { setError(e.message); }
  };

  return (
    <>
      <div className="page-head">
        <h2>Phòng <small className="muted">({result.total})</small></h2>
        <button className="btn btn-primary" onClick={() => setEditing({ ...EMPTY, house_id: houses[0]?.id })}>+ Thêm phòng</button>
      </div>
      <Alert>{error}</Alert>

      <div className="filters">
        <input placeholder="Tìm mã phòng, ghi chú..." value={filters.q} onChange={setFilter('q')} />
        <select value={filters.status} onChange={setFilter('status')}>
          <option value="">Mọi trạng thái</option>
          <option value="vacant">Trống</option>
          <option value="occupied">Đang thuê</option>
        </select>
        <select value={filters.floor} onChange={setFilter('floor')}>
          <option value="">Mọi tầng</option>
          {[1, 2, 3, 4, 5].map((f) => <option key={f} value={f}>Tầng {f}</option>)}
        </select>
        {houses.length > 1 && (
          <select value={filters.house_id} onChange={setFilter('house_id')}>
            <option value="">Mọi nhà trọ</option>
            {houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        )}
        <label className="check"><input type="checkbox" checked={filters.include_hidden === '1'} onChange={setFilter('include_hidden')} /> Hiện phòng đã ẩn</label>
      </div>

      <div className="room-grid">
        {result.data.map((r) => (
          <div key={r.id} className={`room-card ${r.status} ${r.is_hidden ? 'hidden-room' : ''}`}>
            <div className="room-card-head">
              <Link to={`/rooms/${r.id}`} className="room-code">{r.code}</Link>
              {r.is_hidden ? <Badge>Đã ẩn</Badge> : <Badge tone={r.status === 'vacant' ? 'green' : 'blue'}>{ROOM_STATUS[r.status]}</Badge>}
            </div>
            <div className="room-meta">
              <span>Tầng {r.floor}</span>
              {r.area_m2 && <span>{Number(r.area_m2)} m²</span>}
              <span>{r.tenant_count}/{r.max_occupants} người</span>
            </div>
            <div className="room-price">{formatMoney(r.base_rent)}<small>/tháng</small></div>
            {r.note && <div className="muted small">{r.note}</div>}
            <div className="room-actions">
              <button className="btn btn-ghost" onClick={() => setEditing(r)}>Sửa</button>
              <button className="btn btn-ghost" onClick={() => toggleHidden(r)}>{r.is_hidden ? 'Hiện' : 'Ẩn'}</button>
            </div>
          </div>
        ))}
        {!result.data.length && <p className="muted">Không có phòng phù hợp.</p>}
      </div>
      <Pagination page={result.page} limit={result.limit} total={result.total} onChange={setPage} />

      {editing && (
        <RoomForm room={editing} houses={houses} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
    </>
  );
}

function RoomForm({ room, houses, onClose, onSaved }) {
  const [form, setForm] = useState({ ...room, area_m2: room.area_m2 ?? '', note: room.note ?? '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const body = {
      house_id: Number(form.house_id || houses[0]?.id), code: form.code, floor: Number(form.floor), area_m2: form.area_m2 === '' ? null : Number(form.area_m2),
      base_rent: Number(form.base_rent), max_occupants: Number(form.max_occupants), note: form.note || null,
    };
    try {
      if (room.id) await api(`/rooms/${room.id}`, { method: 'PUT', body });
      else await api('/rooms', { method: 'POST', body });
      onSaved();
    } catch (err) { setError(err.message); }
  };

  return (
    <Modal title={room.id ? `Sửa phòng ${room.code}` : 'Thêm phòng'} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        {!room.id && houses.length > 1 && (
          <Field label="Nhà trọ">
            <select value={form.house_id} onChange={set('house_id')}>{houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>
          </Field>
        )}
        <div className="grid-2">
          <Field label="Mã phòng *"><input required value={form.code} onChange={set('code')} placeholder="P101" /></Field>
          <Field label="Tầng"><input type="number" min="0" value={form.floor} onChange={set('floor')} /></Field>
        </div>
        <div className="grid-2">
          <Field label="Giá thuê (VNĐ/tháng) *"><input type="number" min="1" step="1000" required value={form.base_rent} onChange={set('base_rent')} /></Field>
          <Field label="Diện tích (m²)"><input type="number" min="0" step="0.1" value={form.area_m2} onChange={set('area_m2')} /></Field>
        </div>
        <Field label="Số người tối đa"><input type="number" min="1" value={form.max_occupants} onChange={set('max_occupants')} /></Field>
        <Field label="Ghi chú"><input value={form.note} onChange={set('note')} /></Field>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary">Lưu</button>
        </div>
      </form>
    </Modal>
  );
}
