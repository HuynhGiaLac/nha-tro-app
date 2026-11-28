import { useEffect, useState } from 'react';
import { api } from './api';

// Danh sách nhà trọ người dùng quản lý (dùng cho bộ chọn nhà trọ)
export function useHouses() {
  const [houses, setHouses] = useState([]);
  useEffect(() => { api('/houses').then(setHouses).catch(() => setHouses([])); }, []);
  return houses;
}
