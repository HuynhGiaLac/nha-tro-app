import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { Alert, Field } from '../components/ui';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirm) return setError('Mật khẩu nhập lại không khớp');
    setError('');
    try {
      const r = await api('/auth/reset-password', { method: 'POST', body: { token: params.get('token'), password } });
      setMsg(r.message);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <h1>Đặt lại mật khẩu</h1>
        <Alert>{error}</Alert>
        <Alert type="success">{msg}</Alert>
        {!msg && <>
          <Field label="Mật khẩu mới" hint="≥ 8 ký tự, có chữ và số"><input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Field label="Nhập lại"><input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          <button className="btn btn-primary btn-block">Đặt lại</button>
        </>}
        <div className="auth-links"><Link to="/login">Đăng nhập</Link></div>
      </form>
    </div>
  );
}
