import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Alert, Field } from '../components/ui';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setMsg('');
    try {
      const r = await api('/auth/forgot-password', { method: 'POST', body: { email } });
      setMsg(r.message);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <h1>Quên mật khẩu</h1>
        <p className="muted">Nhập email, hệ thống sẽ gửi liên kết đặt lại mật khẩu.</p>
        <Alert>{error}</Alert>
        <Alert type="success">{msg}</Alert>
        <Field label="Email"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <button className="btn btn-primary btn-block">Gửi liên kết</button>
        <div className="auth-links"><Link to="/login">Quay lại đăng nhập</Link></div>
      </form>
    </div>
  );
}
