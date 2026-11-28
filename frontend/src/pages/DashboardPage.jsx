import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Alert } from '../components/ui';

export default function DashboardPage() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api('/rooms/summary').then(setS).catch((e) => setError(e.message)); }, []);

  return (
    <>
      <h2>Tổng quan</h2>
      <Alert>{error}</Alert>
      {s && (
        <div className="stats">
          <Link to="/rooms" className="stat"><span>Tổng số phòng</span><b>{s.total}</b></Link>
          <Link to="/rooms?status=occupied" className="stat"><span>Đang thuê</span><b>{s.occupied}</b></Link>
          <Link to="/rooms?status=vacant" className="stat stat-accent"><span>Phòng trống</span><b>{s.vacant}</b></Link>
          <div className="stat"><span>Tỷ lệ lấp đầy</span><b>{s.occupancy_rate}%</b></div>
          <Link to="/tenants" className="stat"><span>Người đang ở</span><b>{s.tenants}</b></Link>
        </div>
      )}
      <p className="muted">Hóa đơn, công nợ và doanh thu sẽ hiển thị ở đây từ Sprint 4 – 7.</p>
    </>
  );
}
