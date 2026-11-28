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
    version: '0.1.0',
    description: 'Sprint 3 (v0.1): tài khoản, phân quyền 3 vai trò, nhà trọ, phòng, người thuê. Đăng nhập lấy token rồi bấm Authorize.',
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
      Page: { type: 'object', properties: { data: { type: 'array', items: {} }, page: { type: 'integer' }, limit: { type: 'integer' }, total: { type: 'integer' } } },
    },
  },
  tags: [
    { name: 'Auth', description: 'YC01 - Tài khoản' },
    { name: 'Users', description: 'YC01 - Quản trị tài khoản (admin)' },
    { name: 'Houses', description: 'Nhà trọ' },
    { name: 'Rooms', description: 'YC02 - Phòng' },
    { name: 'Tenants', description: 'YC02 - Người thuê' },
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
    '/tenants/{id}/account': { post: { tags: ['Tenants'], summary: 'Cấp tài khoản đăng nhập cho người thuê', security: bearer, parameters: [idParam], requestBody: json({ type: 'object', properties: { email: { type: 'string' }, password: { type: 'string' } } }), responses: { 201: ok('Đã tạo'), ...errors } } },
  },
};
