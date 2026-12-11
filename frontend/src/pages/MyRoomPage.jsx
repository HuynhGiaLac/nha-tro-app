import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, formatMoney } from '../api';
import { Alert } from '../components/ui';

// Trang chính của người thuê. Sprint 4: thông tin hợp đồng, liên kết hóa đơn. Sprint 5–6: chatbot AI, báo đã thanh toán.
export default function MyRoomPage() {
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api('/tenants/me').then(setMe).catch((e) => setError(e.message)); }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!me) return <p>Đang tải...</p>;

  return (
    <>
      <h2>Xin chào, {me.full_name}</h2>
      <div className="card">
        {me.room_id ? (
          <dl className="info">
            <dt>Nhà trọ</dt><dd>{me.house_name}</dd>
            <dt>Địa chỉ</dt><dd>{me.house_address || '—'}</dd>
            <dt>Phòng</dt><dd><b>{me.room_code}</b> · tầng {me.floor}{me.area_m2 ? ` · ${Number(me.area_m2)} m²` : ''}</dd>
            <dt>Giá thuê</dt><dd>{formatMoney(me.base_rent)}/tháng</dd>
            <dt>Ở cùng</dt><dd>{me.roommates.length ? me.roommates.join(', ') : 'Không'}</dd>
            <dt>Chủ trọ</dt><dd>{me.landlord_name}{me.landlord_phone ? ` · ${me.landlord_phone}` : ''}</dd>
          </dl>
        ) : <p>Bạn chưa được xếp phòng. Vui lòng liên hệ chủ trọ.</p>}
      </div>
      {me.contract && (
        <>
          <h3>Hợp đồng thuê</h3>
          <div className="card">
            <dl className="info">
              <dt>Thời hạn</dt><dd>{formatDate(me.contract.start_date)} – {formatDate(me.contract.end_date)}{Number(me.contract.days_left) <= 30 && <b className="text-danger"> (còn {me.contract.days_left} ngày)</b>}</dd>
              <dt>Giá thuê</dt><dd>{formatMoney(me.contract.rent)}/tháng</dd>
              <dt>Tiền cọc</dt><dd>{formatMoney(me.contract.deposit)}</dd>
              <dt>Hạn đóng tiền</dt><dd>Trước ngày {me.contract.billing_day} hằng tháng</dd>
            </dl>
          </div>
        </>
      )}
      <p><Link to="/my-invoices" className="btn btn-primary">Xem hóa đơn hằng tháng</Link></p>
      <p className="muted small">Trợ lý chatbot sẽ có ở đây từ Sprint 5.</p>
    </>
  );
}
