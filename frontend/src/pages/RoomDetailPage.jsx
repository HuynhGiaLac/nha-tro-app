import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, CONTRACT_STATUS, formatDate, formatMoney, formatPeriod, INVOICE_STATUS, INVOICE_TONE, ROOM_STATUS } from '../api';
import { Alert, Badge } from '../components/ui';

export default function RoomDetailPage() {
  const { id } = useParams();
  const [room, setRoom] = useState(null);
  const [contracts, setContracts] = useState([]);
  const [readings, setReadings] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/rooms/${id}`).then(setRoom).catch((e) => setError(e.message));
    // Sprint 4: hợp đồng, chỉ số điện nước, hóa đơn của phòng
    api('/contracts', { params: { room_id: id, status: 'all', limit: 20 } }).then((r) => setContracts(r.data)).catch(() => {});
    api(`/readings/room/${id}`).then(setReadings).catch(() => {});
    api('/invoices', { params: { room_id: id, limit: 12 } }).then((r) => setInvoices(r.data)).catch(() => {});
  }, [id]);

  if (error) return <Alert>{error}</Alert>;
  if (!room) return <p>Đang tải...</p>;

  return (
    <>
      <Link to="/rooms" className="muted">‹ Danh sách phòng</Link>
      <div className="page-head">
        <h2>Phòng {room.code}</h2>
        <Badge tone={room.status === 'vacant' ? 'green' : 'blue'}>{ROOM_STATUS[room.status]}</Badge>
      </div>
      <div className="card">
        <dl className="info">
          <dt>Tầng</dt><dd>{room.floor}</dd>
          <dt>Diện tích</dt><dd>{room.area_m2 ? `${Number(room.area_m2)} m²` : '—'}</dd>
          <dt>Giá thuê</dt><dd>{formatMoney(room.base_rent)}/tháng</dd>
          <dt>Số người tối đa</dt><dd>{room.max_occupants}</dd>
          <dt>Ghi chú</dt><dd>{room.note || '—'}</dd>
        </dl>
      </div>
      <h3>Người đang ở ({room.tenants.length})</h3>
      <div className="card">
        {room.tenants.length ? (
          <table className="table">
            <thead><tr><th>Họ tên</th><th>Điện thoại</th><th>Tạm trú</th></tr></thead>
            <tbody>
              {room.tenants.map((t) => (
                <tr key={t.id}>
                  <td>{t.full_name}</td><td>{t.phone || '—'}</td>
                  <td>{t.temp_residence_registered ? <Badge tone="green">Đã đăng ký</Badge> : <Badge tone="orange">Chưa</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted">Phòng đang trống. Vào mục Người thuê để xếp phòng.</p>}
      </div>

      <h3>Hợp đồng ({contracts.length})</h3>
      <div className="card table-wrap">
        {contracts.length ? (
          <table className="table">
            <thead><tr><th>Người đứng tên</th><th>Thời hạn</th><th>Giá thuê</th><th>Tiền cọc</th><th>Trạng thái</th></tr></thead>
            <tbody>
              {contracts.map((c) => (
                <tr key={c.id}>
                  <td>{c.tenant_name}</td>
                  <td>{formatDate(c.start_date)} – {formatDate(c.end_date)}</td>
                  <td>{formatMoney(c.rent)}</td>
                  <td>{formatMoney(c.deposit)}</td>
                  <td><Badge tone={c.status === 'active' ? 'green' : 'gray'}>{CONTRACT_STATUS[c.status]}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted pad">Chưa có hợp đồng. Vào mục <Link to="/contracts">Hợp đồng</Link> để tạo.</p>}
      </div>

      <h3>Chỉ số điện nước gần đây</h3>
      <div className="card table-wrap">
        {readings.length ? (
          <table className="table">
            <thead><tr><th>Kỳ</th><th>Điện (cũ → mới)</th><th>kWh</th><th>Nước (cũ → mới)</th><th>m³</th></tr></thead>
            <tbody>
              {readings.map((m) => (
                <tr key={m.id}>
                  <td>{formatPeriod(m.period)}</td>
                  <td>{m.electric_old} → {m.electric_new}</td><td>{m.electric_used}</td>
                  <td>{m.water_old} → {m.water_new}</td><td>{m.water_used}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted pad">Chưa có chỉ số. Nhập ở mục <Link to="/readings">Điện nước</Link>.</p>}
      </div>

      <h3>Hóa đơn</h3>
      <div className="card table-wrap">
        {invoices.length ? (
          <table className="table">
            <thead><tr><th>Kỳ</th><th>Tổng tiền</th><th>Hạn đóng</th><th>Trạng thái</th><th></th></tr></thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id}>
                  <td>{formatPeriod(i.period)}</td><td><b>{formatMoney(i.total)}</b></td><td>{formatDate(i.due_date)}</td>
                  <td><Badge tone={INVOICE_TONE[i.status]}>{INVOICE_STATUS[i.status]}</Badge></td>
                  <td className="actions"><Link className="btn btn-ghost" to={`/invoices/${i.id}`}>Xem</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted pad">Chưa có hóa đơn.</p>}
      </div>
    </>
  );
}
