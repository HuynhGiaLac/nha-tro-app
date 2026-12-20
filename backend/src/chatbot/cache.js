// [1.9.1.2.5] Lưu tạm câu trả lời để giảm chi phí gọi LLM và thời gian phản hồi.
// Chỉ lưu câu trả lời dùng chung cho cả nhà trọ (nội quy, đơn giá). Câu trả lời có hóa đơn, chỉ số,
// hợp đồng của riêng người thuê KHÔNG được lưu để tránh trả nhầm dữ liệu của người khác.
const { normalize } = require('./text');

class AnswerCache {
  constructor({ ttlMs = 10 * 60 * 1000, max = 500, now = () => Date.now() } = {}) {
    this.ttlMs = ttlMs;
    this.max = max;
    this.now = now;
    this.map = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  key(houseId, question) {
    return `${houseId}|${normalize(question).replace(/[?.!,]+/g, '').trim()}`;
  }

  get(houseId, question) {
    const k = this.key(houseId, question);
    const e = this.map.get(k);
    if (!e || e.expires < this.now()) {
      if (e) this.map.delete(k);
      this.misses++;
      return null;
    }
    this.hits++;
    return e.value;
  }

  set(houseId, question, value) {
    if (this.map.size >= this.max) this.map.delete(this.map.keys().next().value); // bỏ mục cũ nhất
    this.map.set(this.key(houseId, question), { value, expires: this.now() + this.ttlMs });
  }

  // Gọi khi chủ trọ sửa nội quy hoặc đơn giá
  clearHouse(houseId) {
    for (const k of this.map.keys()) if (k.startsWith(`${houseId}|`)) this.map.delete(k);
  }

  clearAll() {
    this.map.clear();
  }
}

// Chỉ những câu hỏi chỉ cần dữ liệu chung của nhà trọ mới được lưu tạm
const SHARED_INTENTS = new Set(['pricing', 'rules']);
const isCacheable = (intents) => intents.every((i) => SHARED_INTENTS.has(i));

module.exports = { AnswerCache, isCacheable, answerCache: new AnswerCache() };
