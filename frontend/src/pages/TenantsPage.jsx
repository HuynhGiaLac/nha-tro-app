import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useHouses } from '../hooks';
import { Alert, Badge, Field, Modal, Pagination } from '../components/ui';

const EMPTY = {
  full_name: '', phone: '', email: '', id_number: '', date_of_birth: '', hometown: '',
  temp_residence_registered: false, room_id: '', create_account: false, password: '',
};

export default function TenantsPage() {
  const houses = useHouses();
  const [filters, setFilters] = useState({ q: '', has_room: '', include_inactive: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], total: 0, page: 1, limit: 20 });
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [moving, setMoving] = useState(null);
  const [granting, setGranting] = useState(null);

  const load = useCallback(() => {
    api('/tenants', { params: { ...filters, page, limit: 20 } }).then(setResult).catch((e) => setError(e.message));
  }, [filters, page]);
  useEffect(() => { load(); }, [load]);

  const setFilter = (k) => (e) => {
    setFilters({ ...filters, [k]: e.target.type === 'checkbox' ? (e.target.checked ? '1' : '') : e.target.value });
    setPage(1);
  };

  const toggleActive = async (t) => {
    const msg = t.is_active ? `Ngưng hồ sơ ${t.full_name}? Người thuê sẽ rời phòng và tài khoản bị khóa.` : `Kích hoạt lại ${t.full_name}?`;
    if (!window.confirm(msg)) return;
    try { await api(`/tenants/${t.id}/status`, { method: 'PATCH', body: { is_active: !t.is_active } }); load(); }
    catch (e) { setError(e.message); }
  };

  return (
    <>
      <div className="page-head">
        <h2>Người thuê <small className="muted">({result.total})</small></h2>
        <button className="btn btn-primary" onClick={() => setEditing({ ...EMPTY, house_id: houses[0]?.id })}>+ Thêm người thuê</button>
      </div>
      <Alert>{error}</Alert>
      <div className="filters">
        <input placeholder="Tìm họ tên, SĐT, email..." value={filters.q} onChange={setFilter('q')} />
        <select value={filters.has_room} onChange={setFilter('has_room')}>
          <option value="">Tất cả</option>
          <option value="1">Đang ở</option>
          <option value="0">Chưa xếp phòng</option>
        </select>
        <label className="check"><input type="checkbox" checked={filters.include_inactive === '1'} onChange={setFilter('include_inactive')} /> Gồm hồ sơ đã ngưng</label>
      </div>

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr><th>Họ tên</th><th>Phòng</th><th>Điện thoại</th><th>Tạm trú</th><th>Tài khoản</th><th></th></tr>
          </thead>
          <tbody>
            {result.data.map((t) => (
              <tr key={t.id} className={t.is_active ? '' : 'row-muted'}>
                <td data-label="Họ tên"><b>{t.full_name}</b>{t.hometown && <div className="muted small">{t.hometown}</div>}</td>
                <td data-label="Phòng">{t.room_code ? <Badge tone="blue">{t.room_code}</Badge> : <Badge>Chưa xếp</Badge>}</td>
                <td data-label="Điện thoại">{t.phone || '—'}</td>
                <td data-label="Tạm trú">{t.temp_residence_registered ? <Badge tone="green">Đã ĐK</Badge> : <Badge tone="orange">Chưa ĐK</Badge>}</td>
                <td data-label="Tài khoản">{t.account_email || <button className="link-btn" onClick={() => setGranting(t)}>Cấp tài khoản</button>}</td>
                <td className="actions">
                  <button className="btn btn-ghost" onClick={() => setEditing({ ...t, date_of_birth: t.date_of_birth || '' })}>Sửa</button>
                  {t.is_active ? <button className="btn btn-ghost" onClick={() => setMoving(t)}>{t.room_id ? 'Chuyển/Trả phòng' : 'Xếp phòng'}</button> : null}
                  <button className="btn btn-ghost" onClick={() => toggleActive(t)}>{t.is_active ? 'Ngưng' : 'Kích hoạt'}</button>
                </td>
              </tr>
            ))}
            {!result.data.length && <tr><td colSpan="6" className="muted">Không có người thuê phù hợp.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={result.page} limit={result.limit} total={result.total} onChange={setPage} />

      {editing && <TenantForm tenant={editing} houses={houses} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {moving && <MoveRoom tenant={moving} onClose={() => setMoving(null)} onSaved={() => { setMoving(null); load(); }} />}
      {granting && <GrantAccount tenant={granting} onClose={() => setGranting(null)} onSaved={() => { setGranting(null); load(); }} />}
    </>
  );
}

// Danh sách phòng còn chỗ của một nhà trọ
function useAvailableRooms(houseId) {
  const [rooms, setRooms] = useState([]);
  useEffect(() => {
    if (!houseId) return;
    api('/rooms', { params: { house_id: houseId, limit: 100 } })
      .then((r) => setRooms(r.data.filter((x) => x.tenant_count < x.max_occupants)))
      .catch(() => setRooms([]));
  }, [houseId]);
  return rooms;
}

function TenantForm({ tenant, houses, onClose, onSaved }) {
  const [form, setForm] = useState({ ...EMPTY, ...tenant, house_id: tenant.house_id || houses[0]?.id });
  const [error, setError] = useState('');
  const rooms = useAvailableRooms(!tenant.id ? form.house_id : null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const body = {
      house_id: Number(form.house_id), full_name: form.full_name, phone: form.phone, email: form.email, id_number: form.id_number,
      date_of_birth: form.date_of_birth || null, hometown: form.hometown, temp_residence_registered: !!form.temp_residence_registered,
    };
    try {
      if (tenant.id) await api(`/tenants/${tenant.id}`, { method: 'PUT', body });
      else await api('/tenants', { method: 'POST', body: { ...body, room_id: form.room_id ? Number(form.room_id) : null, create_account: form.create_account, password: form.password } });
      onSaved();
    } catch (err) { setError(err.message); }
  };

  return (
    <Modal title={tenant.id ? `Sửa hồ sơ: ${tenant.full_name}` : 'Thêm người thuê'} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        {!tenant.id && houses.length > 1 && (
          <Field label="Nhà trọ">
            <select value={form.house_id} onChange={set('house_id')}>{houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>
          </Field>
        )}
        <Field label="Họ tên *"><input required value={form.full_name} onChange={set('full_name')} /></Field>
        <div className="grid-2">
          <Field label="Số điện thoại"><input value={form.phone || ''} onChange={set('phone')} /></Field>
          <Field label="Email"><input type="email" value={form.email || ''} onChange={set('email')} /></Field>
        </div>
        <div className="grid-2">
          <Field label="Số CCCD"><input value={form.id_number || ''} onChange={set('id_number')} /></Field>
          <Field label="Ngày sinh"><input type="date" value={form.date_of_birth || ''} onChange={set('date_of_birth')} /></Field>
        </div>
        <Field label="Quê quán"><input value={form.hometown || ''} onChange={set('hometown')} /></Field>
        <label className="check"><input type="checkbox" checked={!!form.temp_residence_registered} onChange={set('temp_residence_registered')} /> Đã đăng ký tạm trú</label>

        {!tenant.id && (
          <>
            <Field label="Xếp vào phòng">
              <select value={form.room_id} onChange={set('room_id')}>
                <option value="">— Chưa xếp phòng —</option>
                {rooms.map((r) => <option key={r.id} value={r.id}>{r.code} ({r.tenant_count}/{r.max_occupants} người)</option>)}
              </select>
            </Field>
            <label className="check"><input type="checkbox" checked={form.create_account} onChange={set('create_account')} /> Cấp tài khoản đăng nhập (dùng email ở trên)</label>
            {form.create_account && (
              <Field label="Mật khẩu ban đầu" hint="≥ 8 ký tự, có chữ và số. Báo người thuê đổi sau khi đăng nhập.">
                <input type="text" required value={form.password} onChange={set('password')} />
              </Field>
            )}
          </>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary">Lưu</button>
        </div>
      </form>
    </Modal>
  );
}

function MoveRoom({ tenant, onClose, onSaved }) {
  const rooms = useAvailableRooms(tenant.house_id).filter((r) => r.id !== tenant.room_id);
  const [roomId, setRoomId] = useState('');
  const [error, setError] = useState('');

  const save = async (value) => {
    try { await api(`/tenants/${tenant.id}/room`, { method: 'PATCH', body: { room_id: value } }); onSaved(); }
    catch (e) { setError(e.message); }
  };

  return (
    <Modal title={`Phòng của ${tenant.full_name}`} onClose={onClose}>
      <Alert>{error}</Alert>
      <p>Phòng hiện tại: <b>{tenant.room_code || 'chưa xếp'}</b></p>
      <Field label="Chuyển sang phòng">
        <select value={roomId} onChange={(e) => setRoomId(e.target.value)}>
          <option value="">— Chọn phòng còn chỗ —</option>
          {rooms.map((r) => <option key={r.id} value={r.id}>{r.code} ({r.tenant_count}/{r.max_occupants} người)</option>)}
        </select>
      </Field>
      <div className="modal-actions">
        {tenant.room_id && <button className="btn btn-danger" onClick={() => window.confirm('Xác nhận trả phòng?') && save(null)}>Trả phòng</button>}
        <button className="btn btn-primary" disabled={!roomId} onClick={() => save(Number(roomId))}>Lưu</button>
      </div>
    </Modal>
  );
}

function GrantAccount({ tenant, onClose, onSaved }) {
  const [email, setEmail] = useState(tenant.email || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    try { await api(`/tenants/${tenant.id}/account`, { method: 'POST', body: { email, password } }); onSaved(); }
    catch (err) { setError(err.message); }
  };

  return (
    <Modal title={`Cấp tài khoản: ${tenant.full_name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        <Field label="Email đăng nhập"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Mật khẩu ban đầu" hint="≥ 8 ký tự, có chữ và số"><input required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <div className="modal-actions"><button className="btn btn-primary">Cấp tài khoản</button></div>
      </form>
    </Modal>
  );
}
