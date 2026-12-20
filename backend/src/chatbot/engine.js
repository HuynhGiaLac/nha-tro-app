// Bộ điều phối chatbot: quy tắc cấm -> chọn công cụ -> lấy dữ liệu -> (LLM hoặc quy tắc) -> kiểm tra câu trả lời.
// Hàm answer() không phụ thuộc CSDL hay mạng (nhận fetchers, llm từ ngoài) nên kiểm thử tự động được.
const { checkQuestion, checkReply } = require('./guard');
const { maskPII } = require('./privacy');
const { detectIntents, FORMAT } = require('./tools');
const { FAQ, GREETING, UNKNOWN, OUT_OF_SCOPE, searchKnowledge, isOutOfScope, isGreeting } = require('./knowledge');
const { systemPrompt, userPrompt } = require('./prompt');
const { isCacheable } = require('./cache');

/**
 * @param question  câu hỏi gốc của người thuê
 * @param ctx       { houseId, houseName, names } từ tools.loadTenantContext
 * @param fetchers  { invoices, readings, contract, pricing, rules } từ tools.makeFetchers
 * @param llm       hàm ({system, user}) => Promise<string>, hoặc null để chỉ trả lời bằng quy tắc
 * @param cache     AnswerCache hoặc null
 * @returns { text, source: 'guard'|'rule'|'llm'|'cache', intents, handoff, matched, llmError, sentToLLM }
 */
async function answer({ question, ctx, fetchers, llm = null, cache = null }) {
  const q = String(question || '').trim();

  // 1. Quy tắc cấm và tình huống phải chuyển chủ trọ: không gọi LLM
  const blocked = checkQuestion(q);
  if (blocked) return { text: blocked.reply, source: 'guard', intents: [], handoff: blocked, matched: true };

  if (isGreeting(q)) return { text: GREETING, source: 'rule', intents: [], handoff: null, matched: true };
  if (isOutOfScope(q)) return { text: OUT_OF_SCOPE, source: 'rule', intents: [], handoff: null, matched: true };

  // 2. Chọn công cụ theo ý định câu hỏi
  const intents = detectIntents(q);
  const cacheable = cache && isCacheable(intents);
  if (cacheable) {
    const hit = cache.get(ctx.houseId, q);
    if (hit) return { ...hit, source: 'cache', intents };
  }

  // 3. Lấy dữ liệu, chuyển thành câu văn
  const facts = [];
  for (const intent of intents) {
    if (intent === 'rules') continue;
    facts.push(FORMAT[intent](await fetchers[intent]()));
  }
  const rules = await fetchers.rules();
  const found = searchKnowledge(q, [...rules, ...FAQ]);
  // Đã có dữ liệu từ công cụ thì chỉ thêm tri thức khi khớp rõ, tránh trả lời lan man:
  // nội quy cần >= 3 từ trùng, câu hỏi thường gặp cần trùng cụm từ khóa
  const clear = found && (found.keywords ? found.kw > 0 : found.score >= 3);
  const best = found && (!facts.length || clear) ? found : null;
  if (best) facts.push(`${best.title}: ${best.content}`);
  const matched = facts.length > 0;

  // Câu trả lời không cần LLM (dùng khi không cấu hình LLM, LLM lỗi hoặc vượt giới hạn)
  const ruleText = matched ? facts.join('\n') : UNKNOWN;
  let result = { text: ruleText, source: 'rule', intents, handoff: null, matched };

  // 4. Nhờ LLM diễn đạt lại (đã che thông tin cá nhân)
  if (llm) {
    const llmFacts = [...facts];
    for (const r of rules) if (!best || r.title !== best.title) llmFacts.push(`Nội quy - ${r.title}: ${r.content}`);
    const masked = (s) => maskPII(s, { names: ctx.names || [] });
    const payload = { system: systemPrompt(ctx.houseName), user: userPrompt(masked(q), llmFacts.map(masked)) };
    try {
      const reply = checkReply(await llm(payload));
      result = { ...result, text: reply.blocked ? ruleText : reply.text, source: reply.blocked ? 'rule' : 'llm', replyBlocked: reply.blocked };
    } catch (err) {
      result.llmError = err.name === 'AbortError' ? 'Quá thời gian chờ LLM' : err.message;
    }
    result.sentToLLM = payload; // chỉ để kiểm thử, route không trả trường này về giao diện
  }

  if (cacheable && matched) cache.set(ctx.houseId, q, { text: result.text, handoff: null, matched });
  return result;
}

module.exports = { answer };
