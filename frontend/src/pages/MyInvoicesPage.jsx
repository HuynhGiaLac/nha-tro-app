// [1.4.3.2] Người thuê xem danh sách hóa đơn của phòng mình (xem chi tiết, in, xuất PDF)
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, formatMoney, formatPeriod, INVOICE_STATUS, INVOICE_TONE } from '../api';
import { Alert, Badge } from '../components/ui';

export default function MyInvoicesPage() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api('/invoices/me').then(setList).catch((e) => setError(e.message)); }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!list) return <p>Đang tải...</p>;

  const unpaid = list.filter((i) => i.status !== 'paid');
  return (
    <>
      <h2>Hóa đơn của tôi</h2>
      {unpaid.length > 0 && (
        <div className="alert alert-error">
          Bạn còn {unpaid.length} hóa đơn chưa thanh toán, tổng <b>{formatMoney(unpaid.reduce((s, i) => s + i.total, 0))}</b>.
        </div>
      )}
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Tháng</th><th>Phòng</th><th>Tổng tiền</th><th>Hạn thanh toán</th><th>Trạng thái</th><th></th></tr></thead>
          <tbody>
            {list.map((i) => (
              <tr key={i.id}>
                <td data-label="Tháng">{formatPeriod(i.period)}</td>
                <td data-label="Phòng">{i.room_code}</td>
                <td data-label="Tổng tiền"><b>{formatMoney(i.total)}</b></td>
                <td data-label="Hạn thanh toán">{formatDate(i.due_date)}</td>
                <td data-label="Trạng thái"><Badge tone={INVOICE_TONE[i.status]}>{INVOICE_STATUS[i.status]}</Badge></td>
                <td className="actions"><Link className="btn btn-ghost" to={`/invoices/${i.id}`}>Xem chi tiết</Link></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan="6" className="muted">Chưa có hóa đơn nào.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="muted small">Thanh toán trực tuyến bằng mã QR sẽ có ở Sprint 6. Hiện tại vui lòng chuyển khoản hoặc đóng tiền mặt cho chủ trọ.</p>
    </>
  );
}
