import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Alert, Field } from '../components/ui';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '', confirm: '', house_name: '', house_address: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) return setError('Mật khẩu nhập lại không khớp');
    setError(''); setBusy(true);
    try {
      const { confirm, ...body } = form;
      await register(body);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <h1>Đăng ký chủ trọ</h1>
        <p className="muted">Người thuê không cần đăng ký – chủ trọ sẽ cấp tài khoản.</p>
        <Alert>{error}</Alert>
        <Field label="Họ tên *"><input required value={form.full_name} onChange={set('full_name')} /></Field>
        <div className="grid-2">
          <Field label="Email *"><input type="email" required value={form.email} onChange={set('email')} /></Field>
          <Field label="Số điện thoại"><input value={form.phone} onChange={set('phone')} /></Field>
        </div>
        <div className="grid-2">
          <Field label="Mật khẩu *" hint="≥ 8 ký tự, có chữ và số"><input type="password" required value={form.password} onChange={set('password')} /></Field>
          <Field label="Nhập lại mật khẩu *"><input type="password" required value={form.confirm} onChange={set('confirm')} /></Field>
        </div>
        <Field label="Tên nhà trọ *"><input required value={form.house_name} onChange={set('house_name')} placeholder="VD: Nhà trọ Minh An" /></Field>
        <Field label="Địa chỉ"><input value={form.house_address} onChange={set('house_address')} /></Field>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Đang tạo...' : 'Tạo tài khoản'}</button>
        <div className="auth-links"><Link to="/login">Đã có tài khoản? Đăng nhập</Link></div>
      </form>
    </div>
  );
}
