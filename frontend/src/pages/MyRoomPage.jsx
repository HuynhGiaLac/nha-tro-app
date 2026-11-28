import { useEffect, useState } from 'react';
import { api, formatMoney } from '../api';
import { Alert } from '../components/ui';

// Trang chính của người thuê. Sprint 5–6 thêm: hóa đơn, báo đã thanh toán, khung chatbot AI.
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
      <p className="muted small">Hóa đơn hằng tháng và trợ lý chatbot sẽ có ở đây từ Sprint 5.</p>
    </>
  );
}
