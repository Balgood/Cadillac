const MAX_MESSAGES = 24;
const MAX_TEXT = 12000;
const PROVIDERS = [
  { id: 'gemini', env: 'GEMINI_API_KEY', model: 'gemini-2.5-flash', endpoint: key => 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(key) },
  { id: 'groq', env: 'GROQ_API_KEY', model: 'llama-3.3-70b-versatile', endpoint: () => 'https://api.groq.com/openai/v1/chat/completions' },
  { id: 'openrouter', env: 'OPENROUTER_API_KEY', model: 'meta-llama/llama-3.3-70b-instruct:free', endpoint: () => 'https://openrouter.ai/api/v1/chat/completions' }
];
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
function fail(message, status = 400) { return Response.json({ error: message }, { status, headers }); }
function normalizeMessages(input) {
  if (!Array.isArray(input) || !input.length || input.length > MAX_MESSAGES) throw new Error('Send between 1 and 24 messages.');
  return input.map(item => {
    const role = item?.role === 'assistant' ? 'assistant' : item?.role === 'system' ? 'system' : 'user';
    const content = typeof item?.content === 'string' ? item.content.trim().slice(0, MAX_TEXT) : '';
    if (!content) throw new Error('Message content cannot be empty.');
    return { role, content };
  });
}
async function callProvider(provider, key, messages) {
  const system = messages.filter(m => m.role === 'system').map(m => m.content).join('\n');
  const chat = messages.filter(m => m.role !== 'system');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    let response;
    if (provider.id === 'gemini') {
      const contents = chat.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
      response = await fetch(provider.endpoint(key), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}), contents, generationConfig: { temperature: 0.7, maxOutputTokens: 1800 } }),
        signal: controller.signal
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error?.message || 'Gemini request failed (' + response.status + ').');
      const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
      if (!text) throw new Error('Gemini returned an empty response.');
      return { text, model: provider.model, provider: provider.id };
    }
    const apiMessages = [...(system ? [{ role: 'system', content: system }] : []), ...chat];
    response = await fetch(provider.endpoint(key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key, ...(provider.id === 'openrouter' ? { 'HTTP-Referer': 'https://clanktune.app', 'X-Title': 'Clanktune AI' } : {}) },
      body: JSON.stringify({ model: provider.model, messages: apiMessages, temperature: 0.7, max_tokens: 1800 }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error?.message || provider.id + ' request failed (' + response.status + ').');
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error(provider.id + ' returned an empty response.');
    return { text, model: provider.model, provider: provider.id };
  } finally { clearTimeout(timer); }
}
export async function onRequestPost({ request, env }) {
  if (request.headers.get('content-length') && Number(request.headers.get('content-length')) > 90000) return fail('Request is too large.', 413);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (env.API_RATE_LIMITER && !(await env.API_RATE_LIMITER.limit({ key: 'ai-chat:' + ip })).success) return fail('Too many messages. Please wait a moment and try again.', 429);
  let body;
  try { body = await request.json(); } catch { return fail('Invalid JSON request.'); }
  let messages;
  try { messages = normalizeMessages(body.messages); } catch (error) { return fail(error.message); }
  const available = PROVIDERS.filter(p => typeof env[p.env] === 'string' && env[p.env].trim());
  if (!available.length) return fail('AI is not configured yet. Add GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY in Cloudflare Pages secrets.', 503);
  const errors = [];
  for (const provider of available) {
    try {
      const result = await callProvider(provider, env[provider.env].trim(), messages);
      return Response.json({ success: true, ...result }, { headers });
    } catch (error) {
      errors.push(provider.id + ': ' + (error?.name === 'AbortError' ? 'request timed out' : String(error?.message || 'request failed').slice(0, 180)));
    }
  }
  return fail('All configured AI providers are temporarily unavailable. ' + errors.join(' | '), 502);
}
export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: { ...headers, 'Allow': 'POST, OPTIONS' } });
}
