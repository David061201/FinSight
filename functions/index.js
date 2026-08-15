// ══════════════════════════════════════════════════════
// functions/index.js — Proxy seguro hacia la API de
// Anthropic. La API Key nunca sale del servidor.
// ══════════════════════════════════════════════════════

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { setGlobalOptions }   = require('firebase-functions/v2');
const { initializeApp }      = require('firebase-admin/app');
const { getAuth }            = require('firebase-admin/auth');
const Anthropic              = require('@anthropic-ai/sdk');

initializeApp();

// ── Región más cercana a Colombia ─────────────────────
setGlobalOptions({ region: 'us-east1' });

// ── Cliente de Anthropic (key desde variable de entorno)
// La key NUNCA toca el frontend.
// Se configura con: firebase functions:secrets:set ANTHROPIC_API_KEY
// ─────────────────────────────────────────────────────
function getAnthropicClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new HttpsError(
      'failed-precondition',
      'ANTHROPIC_API_KEY no está configurada en el servidor. ' +
      'Ejecuta: firebase functions:secrets:set ANTHROPIC_API_KEY'
    );
  }
  return new Anthropic({ apiKey });
}

// ══════════════════════════════════════════════════════
// callClaude — Función principal proxy
// Recibe: { prompt, systemPrompt, maxTokens }
// Devuelve: { text }
// ══════════════════════════════════════════════════════
exports.callClaude = onCall(
  {
    // Secrets de Firebase para la API Key
    secrets: ['ANTHROPIC_API_KEY'],
    // Solo usuarios autenticados pueden llamar esta función
    enforceAppCheck: false, // activar cuando tengas App Check configurado
    timeoutSeconds: 60,
    memory: '256MiB',
  },
  async (request) => {
    // ── 1. Verificar autenticación ────────────────────
    if (!request.auth) {
      throw new HttpsError(
        'unauthenticated',
        'Debes iniciar sesión para usar las funciones de IA.'
      );
    }

    // ── 2. Validar parámetros ─────────────────────────
    const { prompt, systemPrompt, maxTokens, messages } = request.data;

    if (!prompt && (!messages || messages.length === 0)) {
      throw new HttpsError(
        'invalid-argument',
        'Se requiere prompt o messages.'
      );
    }

    const maxTok = Math.min(Number(maxTokens) || 1000, 4096);

    // ── 3. Construir mensajes ─────────────────────────
    // Acepta tanto prompt simple como array de mensajes
    // (para soporte de imágenes/PDFs en extracción de facturas)
    const msgs = messages || [{ role: 'user', content: prompt }];

    // ── 4. Llamar a Anthropic ─────────────────────────
    try {
      const anthropic  = getAnthropicClient();
      const response   = await anthropic.messages.create({
        model:      'claude-sonnet-4-20250514',
        max_tokens: maxTok,
        system:     systemPrompt || undefined,
        messages:   msgs,
      });

      const text = response.content
        .filter(b => b.type === 'text')
        .map(b => b.text)
        .join('');

      return { text };

    } catch (err) {
      // Errores de Anthropic → los propagamos con claridad
      console.error('Anthropic API error:', err.message);

      if (err.status === 401) {
        throw new HttpsError('permission-denied', 'API Key de Anthropic inválida o revocada.');
      }
      if (err.status === 429) {
        throw new HttpsError('resource-exhausted', 'Límite de rate de Anthropic alcanzado. Intenta en unos segundos.');
      }
      if (err.status === 529 || err.message?.includes('overloaded')) {
        throw new HttpsError('unavailable', 'Anthropic está sobrecargado. Intenta en un momento.');
      }

      throw new HttpsError('internal', `Error de IA: ${err.message}`);
    }
  }
);
