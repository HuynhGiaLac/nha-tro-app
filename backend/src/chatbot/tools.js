// [1.9.1.2.2] Công cụ tra cứu hóa đơn, chỉ số, hạn thanh toán của người thuê đang đăng nhập.
// Back-end chọn công cụ theo ý định câu hỏi rồi tự truy vấn CSDL, luôn lọc theo phòng/hợp đồng của chính người thuê.
// LLM không truy cập CSDL và không tự chọn câu SQL -> người thuê không thể hỏi dữ liệu của phòng khác.
const { normalize, money, date, period } = require('./text');

const INTENTS = {
  invoices: /hoa don|tien (dien|nuoc|phong)( thang (nay|truoc|\d+))?.{0,12}(bao nhieu|het|mat)|bao nhieu tien|phai (dong|tra|nop)|(dong|tra|nop) bao nhieu|tong (tien|cong)|tien (thang|phong thang)|con no|no bao nhieu|da (dong|thanh toan|tra).{0,10}chua|han (dong|thanh toan|nop|chot)|ngay (dong|nop) tien|khi nao (phai )?dong|thang nay (het|mat)/,
  readings: /chi so|so dien|so nuoc|kwh|so khoi|m3|(xai|dung|tieu thu|ton) (het )?(bao nhieu|may)|bao nhieu (so|khoi)/,
  contract: /hop dong|gia thue|tien thue|het han|gia han hop dong|tien coc|dat coc|\bcoc\b|thue den (khi nao|ngay)|tra phong|chuyen di/,
  pricing: /gia dien|gia nuoc|don gia|(1|mot) (so|kwh|khoi)|phi (dich vu|rac|wifi|mang|xe|gui xe)|wifi|tien rac|gui xe|tinh (tien )?(dien|nuoc) (the nao|sao|ra sao)|cach tinh/,
};

// Trả về danh sách công cụ cần dùng cho câu hỏi; luôn có 'rules' (nội quy) để tra cứu thêm
function detectIntents(text) {
  const t = normalize(text);
  const list = Object.keys(INTENTS).filter((k) => INTENTS[k].test(t));
  return [...list, 'rules'];
}

// Hồ sơ người thuê của tài khoản đang đăng nhập
async function loadTenantContext(db, userId) {
  const [rows] = await db.query(
    `SELECT t.id AS tenant_id, t.house_id, t.room_id, t.full_name, r.code AS room_code,
       h.name AS house_name, u.full_name AS landlord_name, h.owner_id
     FROM tenants t
     JOIN houses h ON h.id = t.house_id
     JOIN users u ON u.id = h.owner_id
     LEFT JOIN rooms r ON r.id = t.room_id
     WHERE t.user_id = ?`,
    [userId]
  );
  const t = rows[0];
  if (!t) return null;
  const [mates] = t.room_id
    ? await db.query('SELECT full_name FROM tenants WHERE room_id = ? AND is_active = 1 AND id <> ?', [t.room_id, t.tenant_id])
    : [[]];
  return {
    tenantId: t.tenant_id, houseId: t.house_id, roomId: t.room_id, roomCode: t.room_code,
    houseName: t.house_name, ownerId: t.owner_id,
    names: [t.full_name, t.landlord_name, ...mates.map((m) => m.full_name)], // để che trước khi gửi LLM
  };
}

// Các hàm truy vấn, mỗi hàm chỉ đọc dữ liệu của phòng/hợp đồng/nhà trọ của người thuê
function makeFetchers(db, ctx) {
  return {
    async invoices() {
      const [list] = await db.query(
        `SELECT i.id, i.period, i.total, i.due_date, i.status, r.code AS room_code
         FROM invoices i JOIN rooms r ON r.id = i.room_id LEFT JOIN contracts c ON c.id = i.contract_id
         WHERE i.status <> 'cancelled' AND (i.room_id = ? OR c.tenant_id = ?)
         ORDER BY i.period DESC LIMIT 3`,
        [ctx.roomId || 0, ctx.tenantId]
      );
      for (const inv of list) {
        const [items] = await db.query('SELECT type, description, quantity, unit_price, amount FROM invoice_items WHERE invoice_id = ? ORDER BY id', [inv.id]);
        inv.items = items;
      }
      return list;
    },
    async readings() {
      if (!ctx.roomId) return [];
      const [rows] = await db.query(
        'SELECT period, electric_old, electric_new, water_old, water_new FROM meter_readings WHERE room_id = ? ORDER BY period DESC LIMIT 2',
        [ctx.roomId]
      );
      return rows;
    },
    async contract() {
      if (!ctx.roomId) return null;
      const [rows] = await db.query(
        `SELECT start_date, end_date, rent, deposit, billing_day, DATEDIFF(end_date, CURDATE()) AS days_left
         FROM contracts WHERE room_id = ? AND status = 'active' LIMIT 1`,
        [ctx.roomId]
      );
      return rows[0] || null;
    },
    async pricing() {
      const [prices] = await db.query(
        'SELECT electricity_price, water_price, water_mode, effective_from FROM utility_prices WHERE house_id = ? AND effective_from <= CURDATE() ORDER BY effective_from DESC, id DESC LIMIT 1',
        [ctx.houseId]
      );
      const [fees] = await db.query('SELECT name, amount, unit FROM service_fees WHERE house_id = ? AND is_active = 1 ORDER BY id', [ctx.houseId]);
      return { price: prices[0] || null, fees };
    },
    async rules() {
      const [rows] = await db.query('SELECT title, content FROM house_rules WHERE house_id = ? AND is_approved = 1 ORDER BY id', [ctx.houseId]);
      return rows;
    },
  };
}

// ---- Chuyển dữ liệu thành câu văn (dùng cho cả trả lời không cần LLM và làm ngữ cảnh cho LLM) ----
const STATUS = { unpaid: 'chưa thanh toán', tenant_reported: 'đã báo chuyển khoản, chờ chủ trọ xác nhận', paid: 'đã thanh toán' };

function describeInvoice(inv) {
  // Mô tả từng khoản đã có sẵn chỉ số, số kWh, số m³ (xem utils/billing.js)
  const parts = (inv.items || []).map((it) => `${it.description}: ${money(it.amount)}`);
  return `Hóa đơn tháng ${period(inv.period)} phòng ${inv.room_code}: tổng ${money(inv.total)}, hạn thanh toán ${date(inv.due_date)}, ${STATUS[inv.status] || inv.status}.`
    + (parts.length ? ` Gồm: ${parts.join('; ')}.` : '');
}

const FORMAT = {
  invoices(list) {
    if (!list || !list.length) return 'Bạn chưa có hóa đơn nào. Chủ trọ thường lập hóa đơn sau khi ghi chỉ số điện nước đầu tháng.';
    const unpaid = list.filter((i) => i.status !== 'paid');
    const shown = unpaid.length ? unpaid : [list[0]];
    let text = shown.map(describeInvoice).join('\n');
    if (unpaid.length > 1) text += `\nTổng cộng ${unpaid.length} hóa đơn chưa thanh toán: ${money(unpaid.reduce((s, i) => s + Number(i.total), 0))}.`;
    if (!unpaid.length) text += '\nHiện bạn không còn hóa đơn nào chưa thanh toán.';
    return text;
  },
  readings(rows) {
    if (!rows || !rows.length) return 'Chưa có chỉ số điện nước của phòng bạn.';
    return rows.map((r) => `Tháng ${period(r.period)}: điện ${r.electric_old} → ${r.electric_new} = ${r.electric_new - r.electric_old} kWh; nước ${r.water_old} → ${r.water_new} = ${r.water_new - r.water_old} m³.`).join('\n');
  },
  contract(c) {
    if (!c) return 'Phòng bạn hiện chưa có hợp đồng đang hiệu lực trên hệ thống.';
    const left = Number(c.days_left);
    return `Hợp đồng từ ${date(c.start_date)} đến ${date(c.end_date)}${left >= 0 ? ` (còn ${left} ngày)` : ' (đã quá hạn)'}. Giá thuê ${money(c.rent)}/tháng, tiền cọc ${money(c.deposit)}, hạn đóng tiền ngày ${c.billing_day} hằng tháng.`;
  },
  pricing(p) {
    if (!p || !p.price) return 'Nhà trọ chưa cập nhật đơn giá điện nước.';
    const w = p.price.water_mode === 'per_person' ? `${money(p.price.water_price)}/người/tháng` : `${money(p.price.water_price)}/m³`;
    const fees = (p.fees || []).map((f) => `${f.name} ${money(f.amount)}/${f.unit === 'person' ? 'người' : 'phòng'}`);
    return `Giá điện ${money(p.price.electricity_price)}/kWh, giá nước ${w} (áp dụng từ ${date(p.price.effective_from)}).`
      + (fees.length ? ` Phí dịch vụ hằng tháng: ${fees.join(', ')}.` : '');
  },
};

module.exports = { detectIntents, loadTenantContext, makeFetchers, FORMAT, describeInvoice };
