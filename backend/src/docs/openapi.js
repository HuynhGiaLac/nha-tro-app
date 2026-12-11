// Tài liệu OpenAPI 3 (Swagger) - mở tại http://localhost:4000/api-docs
// Mỗi Sprint thêm nhóm API mới vào đây (Definition of Done: tài liệu API đã cập nhật).
const bearer = [{ bearerAuth: [] }];
const json = (schema) => ({ content: { 'application/json': { schema } } });
const ok = (description = 'Thành công') => ({ description });
const errors = { 400: ok('Dữ liệu không hợp lệ'), 401: ok('Chưa đăng nhập'), 403: ok('Không có quyền'), 404: ok('Không tìm thấy') };
const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'integer' } };
const q = (name, type = 'string', description) => ({ name, in: 'query', schema: { type }, description });

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'API Ứng dụng quản lý nhà trọ tích hợp chatbot AI',
    version: '0.2.0',
    description: 'Sprint 3 (v0.1): tài khoản, phân quyền 3 vai trò, nhà trọ, phòng, người thuê. Sprint 4 (v0.2): hợp đồng, đơn giá điện nước và phí dịch vụ, chỉ số điện nước, hóa đơn tháng. Đăng nhập lấy token rồi bấm Authorize.',
  },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      User: { type: 'object', properties: { id: { type: 'integer' }, full_name: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' }, role: { type: 'string', enum: ['admin', 'landlord', 'tenant'] } } },
      AuthResult: { type: 'object', properties: { token: { type: 'string' }, user: { $ref: '#/components/schemas/User' } } },
      Room: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, house_id: { type: 'integer' }, code: { type: 'string', example: 'P101' }, floor: { type: 'integer' },
          area_m2: { type: 'number' }, base_rent: { type: 'integer', example: 2500000 }, max_occupants: { type: 'integer' },
          status: { type: 'string', enum: ['vacant', 'occupied'] }, is_hidden: { type: 'integer' }, note: { type: 'string' },
        },
      },
      RoomInput: {
        type: 'object', required: ['house_id', 'code', 'base_rent'],
        properties: { house_id: { type: 'integer' }, code: { type: 'string' }, floor: { type: 'integer' }, area_m2: { type: 'number' }, base_rent: { type: 'integer' }, max_occupants: { type: 'integer' }, note: { type: 'string' } },
      },
      TenantInput: {
        type: 'object', required: ['house_id', 'full_name'],
        properties: {
          house_id: { type: 'integer' }, room_id: { type: 'integer', nullable: true }, full_name: { type: 'string' }, phone: { type: 'string' },
          email: { type: 'string' }, id_number: { type: 'string' }, date_of_birth: { type: 'string', format: 'date' }, hometown: { type: 'string' },
          temp_residence_registered: { type: 'boolean' }, create_account: { type: 'boolean' }, password: { type: 'string' },
        },
      },
      ContractInput: {
        type: 'object', required: ['room_id', 'tenant_id', 'start_date', 'end_date'],
        properties: {
          room_id: { type: 'integer' }, tenant_id: { type: 'integer', description: 'Người đứng tên hợp đồng' },
          start_date: { type: 'string', format: 'date' }, end_date: { type: 'string', format: 'date' },
          rent: { type: 'integer', description: 'Bỏ trống = giá thuê của phòng' }, deposit: { type: 'integer', description: 'Bỏ trống = 1 tháng tiền phòng' },
          billing_day: { type: 'integer', minimum: 1, maximum: 28, example: 5 }, note: { type: 'string' },
        },
      },
      ReadingInput: {
        type: 'object', required: ['house_id', 'period', 'readings'],
        properties: {
          house_id: { type: 'integer' }, period: { type: 'string', example: '2026-11' },
          readings: { type: 'array', items: { type: 'object', properties: { room_id: { type: 'integer' }, electric_old: { type: 'integer' }, electric_new: { type: 'integer' }, water_old: { type: 'integer' }, water_new: { type: 'integer' } } } },
        },
      },
      Page: { type: 'object', properties: { data: { type: 'array', items: {} }, page: { type: 'integer' }, limit: { type: 'integer' }, total: { type: 'integer' } } },
    },
  },
  tags: [
    { name: 'Auth', description: 'YC01 - Tài khoản' },
    { name: 'Users', description: 'YC01 - Quản trị tài khoản (admin)' },
    { name: 'Houses', description: 'Nhà trọ' },
    { name: 'Rooms', description: 'YC02 - Phòng' },
    { name: 'Tenants', description: 'YC02 - Người thuê' },
    { name: 'Contracts', description: 'YC03 - Hợp đồng thuê (Sprint 4)' },
    { name: 'Pricing', description: 'YC04 - Đơn giá điện nước, phí dịch vụ (Sprint 4)' },
    { name: 'Readings', description: 'YC04 - Chỉ số điện nước (Sprint 4)' },
    { name: 'Invoices', description: 'YC05 - Hóa đơn tháng (Sprint 4)' },
  ],
  paths: {
    '/auth/register': { post: { tags: ['Auth'], summary: 'Đăng ký tài khoản chủ trọ + nhà trọ đầu tiên', requestBody: json({ type: 'object', required: ['full_name', 'email', 'password', 'house_name'], properties: { full_name: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' }, password: { type: 'string' }, house_name: { type: 'string' }, house_address: { type: 'string' } } }), responses: { 201: { description: 'Đã tạo', ...json({ $ref: '#/components/schemas/AuthResult' }) }, 409: ok('Email đã dùng'), ...errors } } },
    '/auth/login': { post: { tags: ['Auth'], summary: 'Đăng nhập', requestBody: json({ type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', example: 'chutro@nhatro.local' }, password: { type: 'string', example: 'Chutro@123' } } }), responses: { 200: { description: 'Thành công', ...json({ $ref: '#/components/schemas/AuthResult' }) }, 401: ok('Sai email hoặc mật khẩu') } } },
    '/auth/me': {
      get: { tags: ['Auth'], summary: 'Thông tin người đang đăng nhập', security: bearer, responses: { 200: ok(), 401: errors[401] } },
      put: { tags: ['Auth'], summary: 'Cập nhật họ tên, số điện thoại', security: bearer, requestBody: json({ type: 'object', properties: { full_name: { type: 'string' }, phone: { type: 'string' } } }), responses: { 200: ok() } },
    },
    '/auth/change-password': { put: { tags: ['Auth'], summary: 'Đổi mật khẩu', security: bearer, requestBody: json({ type: 'object', properties: { current_password: { type: 'string' }, new_password: { type: 'string' } } }), responses: { 200: ok(), 400: errors[400] } } },
    '/auth/forgot-password': { post: { tags: ['Auth'], summary: 'Gửi email đặt lại mật khẩu', requestBody: json({ type: 'object', properties: { email: { type: 'string' } } }), responses: { 200: ok() } } },
    '/auth/reset-password': { post: { tags: ['Auth'], summary: 'Đặt lại mật khẩu bằng token trong email', requestBody: json({ type: 'object', properties: { token: { type: 'string' }, password: { type: 'string' } } }), responses: { 200: ok(), 400: errors[400] } } },

    '/users': {
      get: { tags: ['Users'], summary: 'Danh sách tài khoản', security: bearer, parameters: [q('q'), q('role'), q('is_active'), q('page', 'integer'), q('limit', 'integer')], responses: { 200: { description: 'OK', ...json({ $ref: '#/components/schemas/Page' }) }, ...errors } },
      post: { tags: ['Users'], summary: 'Tạo tài khoản', security: bearer, requestBody: json({ type: 'object', properties: { full_name: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' }, password: { type: 'string' }, role: { type: 'string' } } }), responses: { 201: ok('Đã tạo'), ...errors } },
    },
    '/users/{id}': { put: { tags: ['Users'], summary: 'Sửa vai trò, khóa/mở tài khoản', security: bearer, parameters: [idParam], requestBody: json({ type: 'object', properties: { full_name: { type: 'string' }, phone: { type: 'string' }, role: { type: 'string' }, is_active: { type: 'boolean' } } }), responses: { 200: ok(), ...errors } } },
    '/users/{id}/password': { put: { tags: ['Users'], summary: 'Quản trị đặt lại mật khẩu', security: bearer, parameters: [idParam], requestBody: json({ type: 'object', properties: { password: { type: 'string' } } }), responses: { 200: ok(), ...errors } } },

    '/houses': {
      get: { tags: ['Houses'], summary: 'Nhà trọ tôi quản lý (admin: tất cả)', security: bearer, responses: { 200: ok() } },
      post: { tags: ['Houses'], summary: 'Thêm nhà trọ (chủ trọ)', security: bearer, requestBody: json({ type: 'object', properties: { name: { type: 'string' }, address: { type: 'string' } } }), responses: { 201: ok('Đã tạo') } },
    },
    '/houses/{id}': { put: { tags: ['Houses'], summary: 'Sửa nhà trọ, tài khoản ngân hàng (VietQR)', security: bearer, parameters: [idParam], responses: { 200: ok(), ...errors } } },

    '/rooms': {
      get: { tags: ['Rooms'], summary: 'Danh sách phòng, tìm kiếm, lọc', security: bearer, parameters: [q('q', 'string', 'Mã phòng/ghi chú'), q('status', 'string', 'vacant | occupied'), q('floor', 'integer'), q('house_id', 'integer'), q('max_rent', 'integer'), q('include_hidden', 'string', '1 = gồm phòng ẩn'), q('page', 'integer'), q('limit', 'integer')], responses: { 200: { description: 'OK', ...json({ $ref: '#/components/schemas/Page' }) }, ...errors } },
      post: { tags: ['Rooms'], summary: 'Thêm phòng', security: bearer, requestBody: json({ $ref: '#/components/schemas/RoomInput' }), responses: { 201: { description: 'Đã tạo', ...json({ $ref: '#/components/schemas/Room' }) }, 409: ok('Trùng mã phòng'), ...errors } },
    },
    '/rooms/summary': { get: { tags: ['Rooms'], summary: 'Tổng số phòng, phòng trống, tỷ lệ lấp đầy', security: bearer, responses: { 200: ok() } } },
    '/rooms/{id}': {
      get: { tags: ['Rooms'], summary: 'Chi tiết phòng + người đang ở', security: bearer, parameters: [idParam], responses: { 200: ok(), ...errors } },
      put: { tags: ['Rooms'], summary: 'Sửa phòng', security: bearer, parameters: [idParam], requestBody: json({ $ref: '#/components/schemas/RoomInput' }), responses: { 200: ok(), ...errors } },
    },
    '/rooms/{id}/visibility': { patch: { tags: ['Rooms'], summary: 'Ẩn/hiện phòng', security: bearer, parameters: [idParam], requestBody: json({ type: 'object', properties: { is_hidden: { type: 'boolean' } } }), responses: { 200: ok(), ...errors } } },

    '/tenants': {
      get: { tags: ['Tenants'], summary: 'Danh sách người thuê', security: bearer, parameters: [q('q'), q('house_id', 'integer'), q('room_id', 'integer'), q('has_room', 'string', '1 | 0'), q('include_inactive', 'string'), q('page', 'integer'), q('limit', 'integer')], responses: { 200: { description: 'OK', ...json({ $ref: '#/components/schemas/Page' }) }, ...errors } },
      post: { tags: ['Tenants'], summary: 'Thêm người thuê (tùy chọn cấp tài khoản)', security: bearer, requestBody: json({ $ref: '#/components/schemas/TenantInput' }), responses: { 201: ok('Đã tạo'), ...errors } },
    },
    '/tenants/me': { get: { tags: ['Tenants'], summary: 'Người thuê xem hồ sơ và phòng của mình', security: bearer, responses: { 200: ok(), ...errors } } },
    '/tenants/{id}': {
      get: { tags: ['Tenants'], summary: 'Chi tiết người thuê', security: bearer, parameters: [idParam], responses: { 200: ok(), ...errors } },
      put: { tags: ['Tenants'], summary: 'Sửa hồ sơ người thuê', security: bearer, parameters: [idParam], requestBody: json({ $ref: '#/components/schemas/TenantInput' }), responses: { 200: ok(), ...errors } },
    },
    '/tenants/{id}/room': { patch: { tags: ['Tenants'], summary: 'Xếp/chuyển phòng hoặc trả phòng (room_id = null)', security: bearer, parameters: [idParam], requestBody: json({ type: 'object', properties: { room_id: { type: 'integer', nullable: true } } }), responses: { 200: ok(), ...errors } } },
    '/tenants/{id}/status': { patch: { tags: ['Tenants'], summary: 'Ngưng/kích hoạt hồ sơ người thuê', security: bearer, parameters: [idParam], requestBody: json({ type: 'object', properties: { is_active: { type: 'boolean' } } }), responses: { 200: ok(), ...errors } } },
    '/contracts': {
      get: { tags: ['Contracts'], summary: 'Danh sách hợp đồng', security: bearer, parameters: [q('status', 'string', 'active | ended | terminated | history | all'), q('house_id', 'integer'), q('room_id', 'integer'), q('expiring_days', 'integer', 'Sắp hết hạn trong N ngày'), q('q', 'string', 'Mã phòng, tên, SĐT'), q('page', 'integer'), q('limit', 'integer')], responses: { 200: { description: 'OK', ...json({ $ref: '#/components/schemas/Page' }) }, ...errors } },
      post: { tags: ['Contracts'], summary: 'Tạo hợp đồng (mỗi phòng 1 hợp đồng hiệu lực)', security: bearer, requestBody: json({ $ref: '#/components/schemas/ContractInput' }), responses: { 201: ok('Đã tạo'), 409: ok('Phòng đang có hợp đồng'), ...errors } },
    },
    '/contracts/remind-expiring': { post: { tags: ['Contracts'], summary: 'Gửi email nhắc chủ trọ về hợp đồng sắp hết hạn', security: bearer, requestBody: json({ type: 'object', properties: { days: { type: 'integer', example: 30 } } }), responses: { 200: ok() } } },
    '/contracts/{id}': { get: { tags: ['Contracts'], summary: 'Chi tiết hợp đồng', security: bearer, parameters: [idParam], responses: { 200: ok(), ...errors } } },
    '/contracts/{id}/extend': { patch: { tags: ['Contracts'], summary: 'Gia hạn hợp đồng (có thể đổi giá thuê)', security: bearer, parameters: [idParam], requestBody: json({ type: 'object', required: ['end_date'], properties: { end_date: { type: 'string', format: 'date' }, rent: { type: 'integer' } } }), responses: { 200: ok(), ...errors } } },
    '/contracts/{id}/terminate': { patch: { tags: ['Contracts'], summary: 'Kết thúc (ended) hoặc chấm dứt trước hạn (terminated)', security: bearer, parameters: [idParam], requestBody: json({ type: 'object', properties: { status: { type: 'string', enum: ['ended', 'terminated'] }, terminated_at: { type: 'string', format: 'date' }, note: { type: 'string' }, move_out: { type: 'boolean', description: 'Trả phòng cho mọi người đang ở' } } }), responses: { 200: ok(), ...errors } } },

    '/pricing': { get: { tags: ['Pricing'], summary: 'Đơn giá hiện hành, lịch sử đơn giá, phí dịch vụ', security: bearer, parameters: [{ ...q('house_id', 'integer'), required: true }], responses: { 200: ok(), ...errors } } },
    '/pricing/utility': { post: { tags: ['Pricing'], summary: 'Thêm đơn giá điện nước có hiệu lực từ ngày', security: bearer, requestBody: json({ type: 'object', required: ['house_id', 'electricity_price', 'water_price', 'effective_from'], properties: { house_id: { type: 'integer' }, electricity_price: { type: 'integer', example: 3500 }, water_price: { type: 'integer', example: 20000 }, water_mode: { type: 'string', enum: ['meter', 'per_person'] }, effective_from: { type: 'string', format: 'date' } } }), responses: { 201: ok('Đã thêm'), ...errors } } },
    '/pricing/fees': { post: { tags: ['Pricing'], summary: 'Thêm phí dịch vụ', security: bearer, requestBody: json({ type: 'object', required: ['house_id', 'name', 'amount'], properties: { house_id: { type: 'integer' }, name: { type: 'string', example: 'Wifi' }, amount: { type: 'integer' }, unit: { type: 'string', enum: ['room', 'person'] } } }), responses: { 201: ok('Đã thêm'), ...errors } } },
    '/pricing/fees/{id}': { put: { tags: ['Pricing'], summary: 'Sửa phí dịch vụ', security: bearer, parameters: [idParam], responses: { 200: ok(), ...errors } } },
    '/pricing/fees/{id}/active': { patch: { tags: ['Pricing'], summary: 'Ngưng/áp dụng lại phí dịch vụ', security: bearer, parameters: [idParam], requestBody: json({ type: 'object', properties: { is_active: { type: 'boolean' } } }), responses: { 200: ok(), ...errors } } },

    '/readings': {
      get: { tags: ['Readings'], summary: 'Bảng chỉ số của một kỳ (kèm chỉ số kỳ trước)', security: bearer, parameters: [{ ...q('house_id', 'integer'), required: true }, { ...q('period', 'string', 'YYYY-MM'), required: true }], responses: { 200: ok(), ...errors } },
      put: { tags: ['Readings'], summary: 'Lưu chỉ số nhiều phòng; chỉ số mới < cũ trả lỗi 400 kèm danh sách', security: bearer, requestBody: json({ $ref: '#/components/schemas/ReadingInput' }), responses: { 200: ok(), ...errors } },
    },
    '/readings/room/{roomId}': { get: { tags: ['Readings'], summary: 'Lịch sử chỉ số của phòng (12 kỳ)', security: bearer, parameters: [{ name: 'roomId', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: ok(), ...errors } } },

    '/invoices': { get: { tags: ['Invoices'], summary: 'Danh sách hóa đơn', security: bearer, parameters: [q('period', 'string', 'YYYY-MM'), q('status', 'string', 'unpaid | tenant_reported | paid | cancelled'), q('house_id', 'integer'), q('room_id', 'integer'), q('q'), q('page', 'integer'), q('limit', 'integer')], responses: { 200: { description: 'OK', ...json({ $ref: '#/components/schemas/Page' }) }, ...errors } } },
    '/invoices/generate': { post: { tags: ['Invoices'], summary: 'Lập hóa đơn hàng loạt cho mọi phòng có hợp đồng', security: bearer, requestBody: json({ type: 'object', required: ['house_id', 'period'], properties: { house_id: { type: 'integer' }, period: { type: 'string', example: '2026-11' }, due_date: { type: 'string', format: 'date' }, room_id: { type: 'integer', description: 'Chỉ lập cho 1 phòng' } } }), responses: { 201: ok('Kết quả: created, skipped'), ...errors } } },
    '/invoices/summary': { get: { tags: ['Invoices'], summary: 'Tổng hợp hóa đơn một kỳ', security: bearer, parameters: [{ ...q('period', 'string', 'YYYY-MM'), required: true }, q('house_id', 'integer')], responses: { 200: ok(), ...errors } } },
    '/invoices/me': { get: { tags: ['Invoices'], summary: 'Người thuê xem hóa đơn của mình', security: bearer, responses: { 200: ok(), ...errors } } },
    '/invoices/{id}': { get: { tags: ['Invoices'], summary: 'Chi tiết hóa đơn (in, xuất PDF)', security: bearer, parameters: [idParam], responses: { 200: ok(), ...errors } } },
    '/invoices/{id}/cancel': { patch: { tags: ['Invoices'], summary: 'Hủy hóa đơn chưa thanh toán', security: bearer, parameters: [idParam], responses: { 200: ok(), ...errors } } },
    '/tenants/{id}/account': { post: { tags: ['Tenants'], summary: 'Cấp tài khoản đăng nhập cho người thuê', security: bearer, parameters: [idParam], requestBody: json({ type: 'object', properties: { email: { type: 'string' }, password: { type: 'string' } } }), responses: { 201: ok('Đã tạo'), ...errors } } },
  },
};
