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
  if (!res.ok) throw new Error(data.message || `Lỗi ${res.status}`);
  return data;
}

export const formatMoney = (v) => (v === null || v === undefined ? '' : Number(v).toLocaleString('vi-VN') + ' đ');

export const ROLE_LABEL = { admin: 'Quản trị viên', landlord: 'Chủ trọ', tenant: 'Người thuê' };
export const ROOM_STATUS = { vacant: 'Trống', occupied: 'Đang thuê' };
