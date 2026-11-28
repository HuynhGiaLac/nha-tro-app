const nodemailer = require('nodemailer');

let transporter = null;
if (process.env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

// Gửi email; nếu chưa cấu hình SMTP thì in ra console (môi trường phát triển)
async function sendMail({ to, subject, html, text }) {
  if (!transporter) {
    console.log('\n[MAIL - chưa cấu hình SMTP, in ra console]');
    console.log(`To: ${to}\nSubject: ${subject}\n${text || html}\n`);
    return { simulated: true };
  }
  return transporter.sendMail({ from: process.env.MAIL_FROM, to, subject, html, text });
}

module.exports = { sendMail };
