import { useCallback, useEffect, useState } from 'react';
import { api, ROLE_LABEL } from '../api';
import { useAuth } from '../context/AuthContext';
import { Alert, Badge, Field, Modal, Pagination } from '../components/ui';

export default function UsersPage() {
  const { user: me } = useAuth();
  const [filters, setFilters] = useState({ q: '', role: '', is_active: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], total: 0, page: 1, limit: 20 });
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);

  const load = useCallback(() => {
    api('/users', { params: { ...filters, page } }).then(setResult).catch((e) => setError(e.message));
  }, [filters, page]);
  useEffect(() => { load(); }, [load]);

  const setFilter = (k) => (e) => { setFilters({ ...filters, [k]: e.target.value }); setPage(1); };

  return (
    <>
      <div className="page-head">
        <h2>Tài khoản <small className="muted">({result.total})</small></h2>
        <button className="btn btn-primary" onClick={() => setEditing({ full_name: '', email: '', phone: '', role: 'landlord', is_active: 1, password: '' })}>+ Tạo tài khoản</button>
      </div>
      <Alert>{error}</Alert>
      <div className="filters">
        <input placeholder="Tìm tên, email, SĐT..." value={filters.q} onChange={setFilter('q')} />
        <select value={filters.role} onChange={setFilter('role')}>
          <option value="">Mọi vai trò</option>
          {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={filters.is_active} onChange={setFilter('is_active')}>
          <option value="">Mọi trạng thái</option>
          <option value="1">Đang hoạt động</option>
          <option value="0">Đã khóa</option>
        </select>
      </div>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Trạng thái</th><th></th></tr></thead>
          <tbody>
            {result.data.map((u) => (
              <tr key={u.id}>
                <td data-label="Họ tên">{u.full_name}{u.id === me.id && <small className="muted"> (bạn)</small>}</td>
                <td data-label="Email">{u.email}</td>
                <td data-label="Vai trò"><Badge tone={u.role === 'admin' ? 'orange' : u.role === 'landlord' ? 'blue' : 'gray'}>{ROLE_LABEL[u.role]}</Badge></td>
                <td data-label="Trạng thái">{u.is_active ? <Badge tone="green">Hoạt động</Badge> : <Badge tone="red">Đã khóa</Badge>}</td>
                <td className="actions"><button className="btn btn-ghost" onClick={() => setEditing(u)}>Sửa</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={result.page} limit={result.limit} total={result.total} onChange={setPage} />
      {editing && <UserForm u={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </>
  );
}

function UserForm({ u, onClose, onSaved }) {
  const [form, setForm] = useState({ ...u, phone: u.phone || '', password: '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? (e.target.checked ? 1 : 0) : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      if (u.id) {
        await api(`/users/${u.id}`, { method: 'PUT', body: { full_name: form.full_name, phone: form.phone, role: form.role, is_active: !!form.is_active } });
        if (form.password) await api(`/users/${u.id}/password`, { method: 'PUT', body: { password: form.password } });
      } else {
        await api('/users', { method: 'POST', body: form });
      }
      onSaved();
    } catch (err) { setError(err.message); }
  };

  return (
    <Modal title={u.id ? `Sửa tài khoản: ${u.email}` : 'Tạo tài khoản'} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        <Field label="Họ tên *"><input required value={form.full_name} onChange={set('full_name')} /></Field>
        {!u.id && <Field label="Email *"><input type="email" required value={form.email} onChange={set('email')} /></Field>}
        <Field label="Số điện thoại"><input value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Vai trò">
          <select value={form.role} onChange={set('role')}>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Field>
        <Field label={u.id ? 'Đặt lại mật khẩu (để trống nếu không đổi)' : 'Mật khẩu *'} hint="≥ 8 ký tự, có chữ và số">
          <input type="text" required={!u.id} value={form.password} onChange={set('password')} />
        </Field>
        {u.id && <label className="check"><input type="checkbox" checked={!!form.is_active} onChange={set('is_active')} /> Đang hoạt động</label>}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary">Lưu</button>
        </div>
      </form>
    </Modal>
  );
}
