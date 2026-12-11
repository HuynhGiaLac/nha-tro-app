require('dotenv').config();
const app = require('./app');
const pool = require('./config/db');
const { startContractReminderJob } = require('./utils/contractReminder');

if (!process.env.JWT_SECRET) {
  console.error('Thiếu JWT_SECRET trong file .env (xem .env.example)');
  process.exit(1);
}

const PORT = process.env.PORT || 4000;

pool.query('SELECT 1')
  .then(() => {
    app.listen(PORT, () => {
      console.log(`API chạy tại http://localhost:${PORT}`);
      console.log(`Swagger:      http://localhost:${PORT}/api-docs`);
      startContractReminderJob(); // [1.4.2.5] nhắc hợp đồng sắp hết hạn mỗi ngày
    });
  })
  .catch((err) => {
    console.error('Không kết nối được MySQL. Kiểm tra DB_* trong .env và đã chạy "npm run db:init" chưa.');
    console.error(err.message);
    process.exit(1);
  });
