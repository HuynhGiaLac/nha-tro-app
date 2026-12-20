// [1.9.1.2.1] Gọi dịch vụ LLM; khóa API và giới hạn chi phí cấu hình trong .env
//   LLM_PROVIDER   gemini | openai | none   (để trống: có LLM_API_KEY thì dùng gemini, không có thì none)
//   LLM_API_KEY    khóa API (KHÔNG commit lên GitHub)
//   LLM_MODEL      tên model, ví dụ gemini-2.5-flash hoặc gpt-4o-mini
//   LLM_BASE_URL   chỉ cho openai hoặc dịch vụ tương thích OpenAI
//   LLM_MAX_TOKENS độ dài tối đa câu trả lời (mặc định 300) -> giới hạn chi phí mỗi câu
//   LLM_TIMEOUT_MS quá thời gian thì bỏ LLM, trả lời bằng quy tắc (mặc định 8000)
// Khi provider = none hoặc LLM lỗi, chatbot vẫn trả lời bằng dữ liệu và quy tắc (engine.js), không bị dừng.

function llmConfig(env = process.env) {
  const provider = (env.LLM_PROVIDER || (env.LLM_API_KEY ? 'gemini' : 'none')).toLowerCase();
  return {
    provider: env.LLM_API_KEY ? provider : 'none',
    apiKey: env.LLM_API_KEY || '',
    model: env.LLM_MODEL || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash'),
    baseUrl: (env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    maxTokens: Number(env.LLM_MAX_TOKENS || 300),
    timeoutMs: Number(env.LLM_TIMEOUT_MS || 8000),
  };
}

// Trả về hàm ({ system, user }) => Promise<string>, hoặc null nếu không dùng LLM
function createLLM(env = process.env, fetchImpl = globalThis.fetch) {
  const cfg = llmConfig(env);
  if (cfg.provider === 'none') return null;

  return async function ask({ system, user }) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    try {
      let res;
      if (cfg.provider === 'openai') {
        res = await fetchImpl(`${cfg.baseUrl}/chat/completions`, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
          body: JSON.stringify({
            model: cfg.model, temperature: 0.2, max_tokens: cfg.maxTokens,
            messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
          }),
        });
      } else {
        res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent`, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: 'user', parts: [{ text: user }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: cfg.maxTokens },
          }),
        });
      }
      if (!res.ok) throw new Error(`LLM trả về mã ${res.status}`);
      const data = await res.json();
      const text = cfg.provider === 'openai'
        ? data.choices?.[0]?.message?.content
        : data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('');
      if (!text || !text.trim()) throw new Error('LLM không trả về nội dung');
      return text.trim();
    } finally {
      clearTimeout(timer);
    }
  };
}

module.exports = { createLLM, llmConfig };
