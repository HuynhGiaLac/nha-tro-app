const pool = require('../config/db');

// Cập nhật trạng thái phòng theo số người thuê đang ở.
// Sprint 4: thay bằng trạng thái theo hợp đồng đang hiệu lực.
async function refreshRoomStatus(roomId, conn = pool) {
  if (!roomId) return;
  await conn.query(
    `UPDATE rooms SET status = IF(
       (SELECT COUNT(*) FROM tenants t WHERE t.room_id = ? AND t.is_active = 1) > 0, 'occupied', 'vacant')
     WHERE id = ?`,
    [roomId, roomId]
  );
}

module.exports = { refreshRoomStatus };
