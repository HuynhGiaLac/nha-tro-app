const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./docs/openapi');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

// Ghi log ngắn mỗi request (PF04 - ghi log chung)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/api')) console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
});

app.get('/api/health', (req, res) => res.json({ status: 'ok', version: openapi.info.version }));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'API Nhà trọ' }));
app.get('/api-docs.json', (req, res) => res.json(openapi));

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/users.routes'));
app.use('/api/houses', require('./routes/houses.routes'));
app.use('/api/rooms', require('./routes/rooms.routes'));
app.use('/api/tenants', require('./routes/tenants.routes'));
// Sprint 4: hợp đồng, đơn giá, chỉ số điện nước, hóa đơn
app.use('/api/contracts', require('./routes/contracts.routes'));
app.use('/api/pricing', require('./routes/pricing.routes'));
app.use('/api/readings', require('./routes/readings.routes'));
app.use('/api/invoices', require('./routes/invoices.routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
