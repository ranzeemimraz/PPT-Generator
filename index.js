// Cloudflare Worker: serves the page from ./public and answers /api/generate.
// Keeps the Gemini API key on the server.
//
// Settings (Cloudflare dashboard -> Workers & Pages -> ppt-generator -> Settings -> Variables and Secrets):
//   GEMINI_API_KEY     (secret, required)  key from https://aistudio.google.com/apikey
//   ACCESS_CODE        (secret, optional)  if set, faculty must type this code on the page
//   GEMINI_MODEL       (optional)          model for "Thorough", default gemini-flash-latest
//   GEMINI_MODEL_FAST  (optional)          model for "Fast",     default gemini-flash-lite-latest

const MAX_PROMPT_CHARS = 60000;

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra },
  });

// GET /api/generate -> tells the page whether AI is set up and whether a code is needed
async function onRequestGet({ env }) {
  return json({ ready: !!env.GEMINI_API_KEY, needsCode: !!env.ACCESS_CODE });
}

async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return json({ code: 'server_not_configured' }, 500);

  if (env.ACCESS_CODE && request.headers.get('x-access-code') !== env.ACCESS_CODE) {
    return json({ code: 'unauthorized' }, 401);
  }

  let body;
  try { body = await request.json(); } catch { return json({ code: 'bad_request', message: 'Body must be JSON.' }, 400); }

  const prompt = typeof body.prompt === 'string' ? body.prompt : '';
  if (!prompt.trim()) return json({ code: 'bad_request', message: 'Empty prompt.' }, 400);
  if (prompt.length > MAX_PROMPT_CHARS) return json({ code: 'prompt_too_large' }, 413);

  const model = body.tier === 'default'
    ? (env.GEMINI_MODEL || 'gemini-flash-latest')
    : (env.GEMINI_MODEL_FAST || env.GEMINI_MODEL || 'gemini-flash-lite-latest');

  let res, data;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2, maxOutputTokens: 32768 },
        }),
      }
    );
    data = await res.json().catch(() => null);
  } catch (e) {
    return json({ code: 'upstream_error', message: 'Gemini could not be reached.' }, 502);
  }

  if (res.status === 429) {
    const msg = (data && data.error && data.error.message) || '';
    const daily = /per ?day|PerDay|daily/i.test(msg);
    const m = msg.match(/retry in ([\d.]+)s/i);
    return json({ code: daily ? 'daily_limit' : 'rate_limited', retryAfter: m ? Math.ceil(+m[1]) : null }, 429);
  }
  if (!res.ok) {
    const msg = (data && data.error && data.error.message) || `Gemini returned ${res.status}`;
    return json({ code: 'upstream_error', message: msg.slice(0, 300) }, 502);
  }

  const cand = data && data.candidates && data.candidates[0];
  const text = ((cand && cand.content && cand.content.parts) || []).map(p => p.text || '').join('');
  if (!text) {
    const reason = (cand && cand.finishReason) || (data && data.promptFeedback && data.promptFeedback.blockReason) || 'empty';
    return json({ code: 'upstream_error', message: 'Gemini gave no answer (' + reason + ').' }, 502);
  }
  return json({ text, finishReason: cand.finishReason, model });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/generate') {
      if (request.method === 'GET') return onRequestGet({ env });
      if (request.method === 'POST') return onRequestPost({ request, env });
      return json({ code: 'method_not_allowed' }, 405);
    }
    return env.ASSETS.fetch(request);
  },
};
