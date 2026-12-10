import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatMoney, formatPeriod, monthPeriod } from '../api';
import { Alert } from '../components/ui';

export default function DashboardPage() {
  const [s, setS] = useState(null);
  const [inv, setInv] = useState(null);
  const [expiring, setExpiring] = useState(null);
  const [error, setError] = useState('');
  const period = monthPeriod(-1); // hóa đơn kỳ tháng trước (lập vào đầu tháng này)

  useEffect(() => {
    api('/rooms/summary').then(setS).catch((e) => setError(e.message));
    api('/invoices/summary', { params: { period } }).then(setInv).catch(() => setInv(null));
    api('/contracts', { params: { expiring_days: 30, limit: 1 } }).then((r) => setExpiring(r.total)).catch(() => setExpiring(null));
  }, [period]);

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
      {inv && (
        <>
          <h3>Hóa đơn kỳ {formatPeriod(period)}</h3>
          <div className="stats">
            <Link to={`/invoices?period=${period}`} className="stat"><span>Số hóa đơn</span><b>{inv.count}</b></Link>
            <div className="stat"><span>Tổng phải thu</span><b className="money">{formatMoney(inv.total)}</b></div>
            <div className="stat"><span>Đã thu</span><b className="money">{formatMoney(inv.paid)}</b></div>
            <Link to={`/invoices?period=${period}`} className="stat stat-accent"><span>Chưa thu ({inv.unpaid_count})</span><b className="money">{formatMoney(inv.unpaid)}</b></Link>
          </div>
          {inv.count === 0 && <p className="muted">Chưa lập hóa đơn kỳ này. Vào <Link to="/readings">Điện nước</Link> để nhập chỉ số rồi lập hóa đơn.</p>}
        </>
      )}
      {expiring > 0 && (
        <div className="alert alert-error">
          Có <b>{expiring}</b> hợp đồng hết hạn trong 30 ngày tới. <Link to="/contracts/expiring">Xem danh sách</Link>
        </div>
      )}
      <p className="muted">Công nợ và báo cáo doanh thu sẽ hiển thị ở đây từ Sprint 6 – 7.</p>
    </>
  );
}
