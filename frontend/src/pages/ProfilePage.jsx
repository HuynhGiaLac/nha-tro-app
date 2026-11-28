import { useState } from 'react';
import { api, ROLE_LABEL } from '../api';
import { useAuth } from '../context/AuthContext';
import { Alert, Field } from '../components/ui';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [info, setInfo] = useState({ full_name: user.full_name, phone: user.phone || '' });
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [msg, setMsg] = useState({ type: 'success', text: '' });

  const saveInfo = async (e) => {
    e.preventDefault();
    try { setUser(await api('/auth/me', { method: 'PUT', body: info })); setMsg({ type: 'success', text: 'Đã lưu thông tin' }); }
    catch (err) { setMsg({ type: 'error', text: err.message }); }
  };

  const savePw = async (e) => {
    e.preventDefault();
    if (pw.new_password !== pw.confirm) return setMsg({ type: 'error', text: 'Mật khẩu nhập lại không khớp' });
    try {
      await api('/auth/change-password', { method: 'PUT', body: { current_password: pw.current_password, new_password: pw.new_password } });
      setPw({ current_password: '', new_password: '', confirm: '' });
      setMsg({ type: 'success', text: 'Đã đổi mật khẩu' });
    } catch (err) { setMsg({ type: 'error', text: err.message }); }
  };

  return (
    <>
      <h2>Hồ sơ cá nhân</h2>
      <Alert type={msg.type}>{msg.text}</Alert>
      <div className="grid-2 align-start">
        <form className="card" onSubmit={saveInfo}>
          <h3>Thông tin</h3>
          <p className="muted">{user.email} · {ROLE_LABEL[user.role]}</p>
          <Field label="Họ tên"><input required value={info.full_name} onChange={(e) => setInfo({ ...info, full_name: e.target.value })} /></Field>
          <Field label="Số điện thoại"><input value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} /></Field>
          <button className="btn btn-primary">Lưu</button>
        </form>
        <form className="card" onSubmit={savePw}>
          <h3>Đổi mật khẩu</h3>
          <Field label="Mật khẩu hiện tại"><input type="password" required value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></Field>
          <Field label="Mật khẩu mới" hint="≥ 8 ký tự, có chữ và số"><input type="password" required value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /></Field>
          <Field label="Nhập lại"><input type="password" required value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
          <button className="btn btn-primary">Đổi mật khẩu</button>
        </form>
      </div>
    </>
  );
}
