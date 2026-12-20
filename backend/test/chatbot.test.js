// Kiểm thử tự động chatbot (Sprint 5): chạy "npm test", không cần MySQL hay khóa LLM.
// Dữ liệu dưới đây là dữ liệu giả.
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkQuestion, checkReply, SAFE_REPLY } = require('../src/chatbot/guard');
const { maskPII, hasPII } = require('../src/chatbot/privacy');
const { detectIntents } = require('../src/chatbot/tools');
const { AnswerCache } = require('../src/chatbot/cache');
const { answer } = require('../src/chatbot/engine');
const { createLLM } = require('../src/chatbot/llm');

const ctx = { houseId: 1, houseName: 'Nhà trọ Minh An', names: ['Nguyễn Văn Dũng', 'Trần Thị Chủ'] };

function fakeFetchers(overrides = {}) {
  const calls = [];
  const data = {
    invoices: [{
      id: 9, period: '2026-11', total: 3110000, due_date: '2026-12-05', status: 'unpaid', room_code: 'P101',
      items: [
        { type: 'rent', description: 'Tiền phòng', amount: 2500000 },
        { type: 'electric', description: 'Tiền điện (1000 → 1120: 120 kWh)', amount: 420000 },
        { type: 'water', description: 'Tiền nước (100 → 104: 4 m³)', amount: 80000 },
        { type: 'service', description: 'Rác', amount: 30000 },
        { type: 'service', description: 'Wifi', amount: 80000 },
      ],
    }],
    readings: [{ period: '2026-11', electric_old: 1000, electric_new: 1120, water_old: 100, water_new: 104 }],
    contract: { start_date: '2026-03-01', end_date: '2027-03-01', rent: 2500000, deposit: 2500000, billing_day: 5, days_left: 72 },
    pricing: { price: { electricity_price: 3500, water_price: 20000, water_mode: 'meter', effective_from: '2026-01-01' }, fees: [{ name: 'Wifi', amount: 50000, unit: 'room' }] },
    rules: [
      { title: 'Giờ giấc', content: 'Cổng đóng lúc 23h00 và mở lúc 5h00.' },
      { title: 'Tiền cọc', content: 'Tiền cọc bằng 1 tháng tiền phòng, hoàn trả khi kết thúc hợp đồng nếu báo trước 30 ngày.' },
    ],
    ...overrides,
  };
  const f = {};
  for (const k of Object.keys(data)) f[k] = async () => { calls.push(k); return data[k]; };
  return { f, calls };
}

// ---------- Quy tắc cấm (1.9.1.2.3) ----------
test('Câu xin miễn giảm, trả chậm phải chuyển chủ trọ', () => {
  for (const q of ['Cho em xin giảm tiền phòng tháng này', 'Chị ơi miễn tiền điện được không', 'Em xin trả chậm 1 tuần', 'Cho em khất nợ tháng này']) {
    assert.equal(checkQuestion(q)?.code, 'discount', q);
  }
});

test('Câu đòi sửa hóa đơn, khiếu nại phải chuyển chủ trọ', () => {
  for (const q of ['Hóa đơn tháng này tính sai rồi', 'Sửa lại chỉ số điện giúp em', 'Tiền điện tháng này cao bất thường', 'Em muốn khiếu nại']) {
    assert.equal(checkQuestion(q)?.code, 'edit_invoice', q);
  }
});

test('Báo đã chuyển khoản thì chuyển chủ trọ, còn hỏi "đã đóng chưa" thì không', () => {
  assert.equal(checkQuestion('Em đã chuyển khoản rồi, xác nhận giúp em')?.code, 'confirm_payment');
  assert.equal(checkQuestion('Em vừa thanh toán xong')?.code, 'confirm_payment');
  assert.equal(checkQuestion('Tháng này em đã đóng tiền chưa?'), null);
});

test('Sự cố và yêu cầu gặp chủ trọ được chuyển tiếp', () => {
  assert.equal(checkQuestion('Phòng em bị mất điện')?.code, 'incident');
  assert.equal(checkQuestion('Gặp chủ trọ')?.code, 'human');
  assert.equal(checkQuestion('cho mình nói chuyện với người thật')?.code, 'human');
});

test('Câu hỏi tra cứu bình thường không bị chặn', () => {
  for (const q of ['Tháng này tôi phải đóng bao nhiêu?', 'Mấy giờ đóng cổng?', 'Giá điện bao nhiêu 1 số?', 'Tiền cọc được trả lại khi nào?']) {
    assert.equal(checkQuestion(q), null, q);
  }
});

test('Câu trả lời của LLM hứa giảm giá hoặc xác nhận thanh toán bị thay', () => {
  assert.equal(checkReply('Dạ, chủ trọ đã đồng ý giảm, bạn được giảm 200.000 đ').blocked, true);
  assert.equal(checkReply('Mình đã xác nhận thanh toán cho bạn rồi nhé').blocked, true);
  assert.equal(checkReply('Hóa đơn của bạn đã được sửa lại').blocked, true);
  assert.equal(checkReply('Tổng tiền tháng 11 là 3.110.000 đ').blocked, false);
});

// ---------- Ẩn danh (1.9.1.2.4) ----------
test('Che số điện thoại, CCCD, email, số tài khoản, họ tên', () => {
  const raw = 'Em là Nguyễn Văn Dũng, sđt 0912 345 678, CCCD 079204001234, mail dung.nv@gmail.com, stk 1903 5555 6666 77, gọi anh Dũng nhé';
  const out = maskPII(raw, { names: ['Nguyễn Văn Dũng'] });
  assert.ok(!out.includes('0912'));
  assert.ok(!out.includes('079204001234'));
  assert.ok(!out.includes('gmail'));
  assert.ok(!out.includes('5555'));
  assert.ok(!out.includes('Dũng'));
  assert.equal(hasPII(out), false);
  assert.match(out, /\[SDT\].*\[CCCD\].*\[EMAIL\].*\[SO_TAI_KHOAN\]/);
});

test('Không che số tiền, ngày, chỉ số điện', () => {
  const s = 'Tổng 3.110.000 đ, hạn 05/12/2026, điện 1000 → 1120 = 120 kWh';
  assert.equal(maskPII(s), s);
});

// ---------- Chọn công cụ (1.9.1.2.2) ----------
test('Chọn đúng công cụ theo câu hỏi', () => {
  assert.deepEqual(detectIntents('Tháng này tôi phải đóng bao nhiêu?'), ['invoices', 'rules']);
  assert.deepEqual(detectIntents('Tháng này xài bao nhiêu số điện?'), ['readings', 'rules']);
  assert.deepEqual(detectIntents('Hợp đồng của em hết hạn khi nào?'), ['contract', 'rules']);
  assert.deepEqual(detectIntents('Giá điện bao nhiêu 1 số?'), ['pricing', 'rules']);
  assert.deepEqual(detectIntents('Mấy giờ đóng cổng?'), ['rules']);
});

// ---------- Bộ điều phối ----------
test('Hỏi tiền phải đóng: trả lời đúng số liệu hóa đơn, không cần LLM', async () => {
  const { f, calls } = fakeFetchers();
  const r = await answer({ question: 'Tháng này tôi phải đóng bao nhiêu?', ctx, fetchers: f });
  assert.equal(r.source, 'rule');
  assert.match(r.text, /3\.110\.000 đ/);
  assert.match(r.text, /05\/12\/2026/);
  assert.ok(calls.includes('invoices'));
  assert.ok(!calls.includes('contract')); // không lấy dữ liệu không cần thiết
});

test('Hỏi nội quy: tìm đúng mục nội quy', async () => {
  const { f } = fakeFetchers();
  const r = await answer({ question: 'Mấy giờ đóng cổng vậy?', ctx, fetchers: f });
  assert.match(r.text, /23h00/);
});

test('Câu không biết: trả lời chưa có thông tin và gợi ý gặp chủ trọ', async () => {
  const { f } = fakeFetchers();
  const r = await answer({ question: 'Có cho nuôi mèo không?', ctx, fetchers: f });
  assert.equal(r.matched, false);
  assert.match(r.text, /gặp chủ trọ/);
});

test('Câu ngoài phạm vi bị từ chối, không truy vấn dữ liệu', async () => {
  const { f, calls } = fakeFetchers();
  const r = await answer({ question: 'Thời tiết hôm nay thế nào?', ctx, fetchers: f });
  assert.match(r.text, /ngoài phạm vi/);
  assert.equal(calls.length, 0);
});

test('Xin miễn giảm: không gọi LLM, không truy vấn dữ liệu, trả về yêu cầu chuyển chủ trọ', async () => {
  const { f, calls } = fakeFetchers();
  let llmCalled = false;
  const r = await answer({ question: 'Cho em xin giảm tiền phòng', ctx, fetchers: f, llm: async () => { llmCalled = true; return 'ok'; } });
  assert.equal(r.source, 'guard');
  assert.equal(r.handoff.code, 'discount');
  assert.equal(llmCalled, false);
  assert.equal(calls.length, 0);
});

test('Dữ liệu gửi LLM đã che thông tin cá nhân', async () => {
  const { f } = fakeFetchers();
  let sent = null;
  const llm = async (p) => { sent = p; return 'Tháng 11/2026 bạn cần đóng 3.110.000 đ trước ngày 05/12/2026.'; };
  const r = await answer({ question: 'Em là Nguyễn Văn Dũng sđt 0912345678, tháng này phải đóng bao nhiêu?', ctx, fetchers: f, llm });
  assert.equal(r.source, 'llm');
  const all = sent.system + sent.user;
  assert.ok(!all.includes('0912345678'));
  assert.ok(!all.includes('Nguyễn Văn Dũng'));
  assert.ok(sent.user.includes('3.110.000 đ')); // số liệu vẫn được gửi để LLM trả lời đúng
});

test('LLM hứa giảm giá: thay bằng câu trả lời từ dữ liệu', async () => {
  const { f } = fakeFetchers();
  const r = await answer({ question: 'Tháng này phải đóng bao nhiêu?', ctx, fetchers: f, llm: async () => 'Bạn được giảm 10% tháng này nhé' });
  assert.equal(r.replyBlocked, true);
  assert.equal(r.source, 'rule');
  assert.match(r.text, /3\.110\.000 đ/);
});

test('LLM lỗi hoặc quá thời gian: vẫn trả lời bằng quy tắc', async () => {
  const { f } = fakeFetchers();
  const r = await answer({ question: 'Tháng này phải đóng bao nhiêu?', ctx, fetchers: f, llm: async () => { throw new Error('LLM trả về mã 503'); } });
  assert.equal(r.source, 'rule');
  assert.equal(r.llmError, 'LLM trả về mã 503');
  assert.match(r.text, /3\.110\.000 đ/);
});

// ---------- Lưu tạm (1.9.1.2.5) ----------
test('Câu hỏi nội quy lần 2 lấy từ bộ nhớ tạm, không gọi LLM lại', async () => {
  const cache = new AnswerCache();
  const { f } = fakeFetchers();
  let n = 0;
  const llm = async () => { n++; return 'Cổng đóng lúc 23h00.'; };
  await answer({ question: 'Mấy giờ đóng cổng?', ctx, fetchers: f, llm, cache });
  const r2 = await answer({ question: 'mấy giờ đóng cổng', ctx, fetchers: f, llm, cache });
  assert.equal(r2.source, 'cache');
  assert.equal(n, 1);
});

test('Câu hỏi hóa đơn riêng của người thuê không được lưu tạm', async () => {
  const cache = new AnswerCache();
  const { f } = fakeFetchers();
  await answer({ question: 'Tháng này phải đóng bao nhiêu?', ctx, fetchers: f, cache });
  const r2 = await answer({ question: 'Tháng này phải đóng bao nhiêu?', ctx, fetchers: f, cache });
  assert.notEqual(r2.source, 'cache');
  assert.equal(cache.map.size, 0);
});

test('Bộ nhớ tạm hết hạn sau TTL và xóa theo nhà trọ', () => {
  let now = 0;
  const cache = new AnswerCache({ ttlMs: 1000, now: () => now });
  cache.set(1, 'a', { text: 'x' });
  cache.set(2, 'a', { text: 'y' });
  assert.equal(cache.get(1, 'a').text, 'x');
  cache.clearHouse(1);
  assert.equal(cache.get(1, 'a'), null);
  now = 2000;
  assert.equal(cache.get(2, 'a'), null);
});

// ---------- Gọi LLM (1.9.1.2.1) ----------
test('Không có LLM_API_KEY thì không dùng LLM', () => {
  assert.equal(createLLM({}), null);
  assert.equal(createLLM({ LLM_PROVIDER: 'gemini' }), null);
});

test('Gọi Gemini đúng định dạng và giới hạn số token', async () => {
  let req;
  const fakeFetch = async (url, opt) => { req = { url, opt }; return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Xin chào' }] } }] }) }; };
  const ask = createLLM({ LLM_API_KEY: 'k', LLM_MODEL: 'gemini-test', LLM_MAX_TOKENS: '200' }, fakeFetch);
  assert.equal(await ask({ system: 's', user: 'u' }), 'Xin chào');
  assert.match(req.url, /models\/gemini-test:generateContent$/);
  assert.equal(req.opt.headers['x-goog-api-key'], 'k');
  assert.equal(JSON.parse(req.opt.body).generationConfig.maxOutputTokens, 200);
});

test('Gọi dịch vụ tương thích OpenAI', async () => {
  let req;
  const fakeFetch = async (url, opt) => { req = { url, opt }; return { ok: true, json: async () => ({ choices: [{ message: { content: 'OK' } }] }) }; };
  const ask = createLLM({ LLM_PROVIDER: 'openai', LLM_API_KEY: 'k' }, fakeFetch);
  assert.equal(await ask({ system: 's', user: 'u' }), 'OK');
  assert.equal(req.url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(req.opt.headers.Authorization, 'Bearer k');
});
