// [1.4.3.2] Xem, in và xuất PDF hóa đơn
// "Xuất PDF" dùng hộp thoại in của trình duyệt (chọn máy in "Save as PDF" / "Microsoft Print to PDF").
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatDate, formatMoney, formatPeriod, INVOICE_STATUS, INVOICE_TONE } from '../api';
import { useAuth } from '../context/AuthContext';
import { Alert, Badge } from '../components/ui';

const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

// Đọc số có 3 chữ số (full = có đọc "không trăm" khi nằm giữa số)
function readTriple(n, full) {
  const h = Math.floor(n / 100);
  const t = Math.floor((n % 100) / 10);
  const u = n % 10;
  const out = [];
  if (h > 0 || full) out.push(`${DIGITS[h]} trăm`);
  if (t > 1) out.push(`${DIGITS[t]} mươi`);
  else if (t === 1) out.push('mười');
  else if (u > 0 && (h > 0 || full)) out.push('lẻ');
  if (u > 0) {
    if (u === 1 && t > 1) out.push('mốt');
    else if (u === 5 && t > 0) out.push('lăm');
    else out.push(DIGITS[u]);
  }
  return out.join(' ');
}

// Đọc số tiền bằng chữ, ví dụ 3335000 -> "Ba triệu ba trăm ba mươi lăm nghìn đồng"
export function moneyInWords(value) {
  let n = Math.floor(Number(value) || 0);
  if (n === 0) return 'Không đồng';
  const units = ['', 'nghìn', 'triệu', 'tỷ'];
  const groups = [];
  while (n > 0) { groups.push(n % 1000); n = Math.floor(n / 1000); }
  const parts = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] === 0) continue;
    const text = readTriple(groups[i], i < groups.length - 1);
    parts.push(`${text} ${units[i % 4]}`.trim());
  }
  const s = parts.join(' ');
  return `${s.charAt(0).toUpperCase()}${s.slice(1)} đồng`;
}

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [inv, setInv] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api(`/invoices/${id}`).then(setInv).catch((e) => setError(e.message)); }, [id]);

  // Tên file PDF gợi ý khi lưu: HoaDon_P101_2026-11
  useEffect(() => {
    if (!inv) return undefined;
    const old = document.title;
    document.title = `HoaDon_${inv.room_code}_${inv.period}`;
    return () => { document.title = old; };
  }, [inv]);

  const back = user?.role === 'tenant' ? '/my-invoices' : '/invoices';
  if (error) return <><Link to={back} className="muted">‹ Quay lại</Link><Alert>{error}</Alert></>;
  if (!inv) return <p>Đang tải...</p>;

  return (
    <>
      <div className="page-head no-print">
        <Link to={back} className="muted">‹ Danh sách hóa đơn</Link>
        <div className="row-gap">
          <button className="btn btn-ghost" onClick={() => window.print()}>In hóa đơn</button>
          <button className="btn btn-primary" onClick={() => window.print()} title="Chọn máy in “Save as PDF” hoặc “Microsoft Print to PDF”">Xuất PDF</button>
        </div>
      </div>
      <p className="muted small no-print">Xuất PDF: trong hộp thoại in, chọn máy in “Save as PDF” (Chrome/Edge) hoặc “Microsoft Print to PDF”.</p>

      <div className="card invoice">
        <div className="invoice-head">
          <div>
            <h3>{inv.house_name}</h3>
            <div className="small">{inv.house_address}</div>
            <div className="small">Chủ trọ: {inv.landlord_name}{inv.landlord_phone ? ` · ${inv.landlord_phone}` : ''}</div>
          </div>
          <div className="invoice-title">
            <h2>HÓA ĐƠN TIỀN PHÒNG</h2>
            <div>Tháng {formatPeriod(inv.period)}</div>
            <div className="small">Số: HD-{inv.period.replace('-', '')}-{inv.room_code}</div>
          </div>
        </div>

        <dl className="info invoice-info">
          <dt>Phòng</dt><dd><b>{inv.room_code}</b> (tầng {inv.floor})</dd>
          <dt>Người thuê</dt><dd>{inv.tenant_name || '—'}{inv.tenant_phone ? ` · ${inv.tenant_phone}` : ''}</dd>
          <dt>Ngày lập</dt><dd>{formatDate(inv.issued_at)}</dd>
          <dt>Hạn thanh toán</dt><dd><b>{formatDate(inv.due_date)}</b></dd>
          <dt>Trạng thái</dt><dd><Badge tone={INVOICE_TONE[inv.status]}>{INVOICE_STATUS[inv.status]}</Badge>{inv.paid_at ? ` ngày ${formatDate(inv.paid_at)}` : ''}</dd>
        </dl>

        <table className="table invoice-table">
          <thead><tr><th>#</th><th>Khoản mục</th><th className="num">Số lượng</th><th className="num">Đơn giá</th><th className="num">Thành tiền</th></tr></thead>
          <tbody>
            {inv.items.map((it, idx) => (
              <tr key={it.id}>
                <td>{idx + 1}</td>
                <td>{it.description}</td>
                <td className="num">{Number(it.quantity).toLocaleString('vi-VN')}</td>
                <td className="num">{formatMoney(it.unit_price)}</td>
                <td className="num">{formatMoney(it.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan="4" className="num"><b>TỔNG CỘNG</b></td><td className="num"><b>{formatMoney(inv.total)}</b></td></tr>
          </tfoot>
        </table>
        <p className="small"><i>Bằng chữ: {moneyInWords(inv.total)}.</i></p>

        {inv.bank_account && (
          <div className="invoice-bank">
            <b>Chuyển khoản:</b> STK {inv.bank_account}{inv.bank_account_name ? ` – ${inv.bank_account_name}` : ''}
            <div className="small">Nội dung: {inv.room_code} T{formatPeriod(inv.period)}</div>
          </div>
        )}

        <div className="invoice-sign">
          <div>Người thuê<br /><small>(ký, ghi rõ họ tên)</small></div>
          <div>Chủ trọ<br /><small>(ký, ghi rõ họ tên)</small></div>
        </div>
      </div>
    </>
  );
}
