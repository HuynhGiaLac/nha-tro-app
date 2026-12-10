// Mọi truy cập dữ liệu của front-end đi qua REST API (PF04)
const BASE = import.meta.env.VITE_API_URL || '/api';

export function getToken() {
  return localStorage.getItem('token');
}

export async function api(path, { method = 'GET', body, params } = {}) {
  let url = BASE + path;
  if (params) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null));
    if ([...qs].length) url += `?${qs}`;
  }
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && token) {
    localStorage.removeItem('token');
    window.location.href = '/login';
  }
  if (!res.ok) {
    const err = new Error(data.message || `Lỗi ${res.status}`);
    err.details = data.details; // danh sách lỗi chi tiết (ví dụ: chỉ số mới < chỉ số cũ)
    throw err;
  }
  return data;
}

export const formatMoney = (v) => (v === null || v === undefined ? '' : Number(v).toLocaleString('vi-VN') + ' đ');

export const ROLE_LABEL = { admin: 'Quản trị viên', landlord: 'Chủ trọ', tenant: 'Người thuê' };
export const ROOM_STATUS = { vacant: 'Trống', occupied: 'Đang thuê' };

// --- Sprint 4 ---
export const CONTRACT_STATUS = { active: 'Đang hiệu lực', ended: 'Đã kết thúc', terminated: 'Chấm dứt trước hạn' };
export const INVOICE_STATUS = { unpaid: 'Chưa thanh toán', tenant_reported: 'Chờ xác nhận', paid: 'Đã thanh toán', cancelled: 'Đã hủy' };
export const INVOICE_TONE = { unpaid: 'orange', tenant_reported: 'blue', paid: 'green', cancelled: 'gray' };

const pad = (n) => String(n).padStart(2, '0');
// Kỳ 'YYYY-MM' tính từ tháng hiện tại (offset = -1: tháng trước)
export function monthPeriod(offset = 0) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const addMonths = (dateStr, months) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1 + months, d);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};
export const formatPeriod = (p) => (p ? `${p.slice(5, 7)}/${p.slice(0, 4)}` : '');
export const formatDate = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '—');
