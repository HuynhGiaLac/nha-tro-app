import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatMoney, ROOM_STATUS } from '../api';
import { Alert, Badge } from '../components/ui';

export default function RoomDetailPage() {
  const { id } = useParams();
  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api(`/rooms/${id}`).then(setRoom).catch((e) => setError(e.message)); }, [id]);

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
      <p className="muted small">Hợp đồng, chỉ số điện nước và hóa đơn của phòng sẽ hiển thị ở đây từ Sprint 4.</p>
    </>
  );
}
