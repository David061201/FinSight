// ══════════════════════════════════════════════════════
// claude-proxy.js — Llamadas directas a la API de
// Anthropic desde el frontend (localStorage key).
// ══════════════════════════════════════════════════════

function getApiKey() {
  return localStorage.getItem('opp_anthropic_key') || null;
}

async function callClaudeProxy({ prompt, systemPrompt, maxTokens, messages } = {}) {
  const apiKey = getApiKey();
  if (!apiKey) {
    toast('Configura la API Key de Claude en ⚙️ Configuración', 'warn');
    throw new Error('Sin API Key configurada');
  }

  const body = {
    model:      'claude-sonnet-4-20250514',
    max_tokens: Math.min(Number(maxTokens) || 1000, 4096),
    messages:   messages || [{ role: 'user', content: prompt }],
  };
  if (systemPrompt) body.system = systemPrompt;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method:  'POST',
    headers: {
      'Content-Type':       'application/json',
      'x-api-key':          apiKey,
      'anthropic-version':  '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = err.error?.message || `Error ${response.status}`;
    if (response.status === 401) toast('API Key inválida. Verifica en ⚙️ Configuración', 'err');
    else if (response.status === 429) toast('Límite de IA alcanzado, intenta en unos segundos', 'warn');
    else if (response.status === 529) toast('Anthropic está sobrecargado, intenta de nuevo', 'warn');
    throw new Error(msg);
  }

  const data = await response.json();
  return data.content.filter(b => b.type === 'text').map(b => b.text).join('');
}

// Compatibilidad con ia-asistente.js
async function llamarClaude(systemPrompt, prompt, maxTokens = 800) {
  return callClaudeProxy({ prompt, systemPrompt, maxTokens });
}
