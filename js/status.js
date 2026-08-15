// ══════════════════════════════════════════════════════
// status.js — Lógica de estado de facturas (semáforo)
// Centraliza getStatusCob y getStatusPag en una sola
// función genérica más helpers de badge.
// ══════════════════════════════════════════════════════

// ── Estado de una factura por cobrar ──────────────────
const getStatusCob = r => {
  const saldo = Number(r.saldo) || 0;

  if ((r.fpago && saldo <= 0) || (r.estado === 'pagado' && saldo <= 0))
    return 'pagado';
  if (r.fanticipo && !r.fpago || r.estado === 'anticipo')
    return 'anticipo';
  if (!r.venc)
    return 'sin-fecha';

  const d = daysDiff(r.venc);
  if (d < 0)               return 'vencido';
  if (d <= (CFG.alerta || 7)) return 'por-vencer';
  return 'al-dia';
};

// ── Estado de una factura por pagar ───────────────────
const getStatusPag = r => {
  const saldo = Number(r.saldo) || 0;

  if (saldo <= 0 || r.estado === 'pagado') return 'pagado';
  if (!r.venc)                             return 'sin-fecha';

  const d = daysDiff(r.venc);
  if (d < 0)               return 'vencido';
  if (d <= (CFG.alerta || 7)) return 'por-vencer';
  return 'al-dia';
};

// ── Mapas de badge ────────────────────────────────────
const COB_BADGE_MAP = {
  pagado:      ['b-pay',  'Pagado ✓'],
  anticipo:    ['b-blue', 'Con anticipo 🔵'],
  vencido:     ['b-err',  'Vencido 🔴'],
  'por-vencer':['b-warn', 'Por vencer 🟡'],
  'al-dia':    ['b-ok',   'Al día 🟢'],
  'sin-fecha': ['b-neu',  'Sin fecha'],
};

const PAG_BADGE_MAP = {
  pagado:      ['b-pay',  'Pagado ✓'],
  vencido:     ['b-err',  'Vencido 🔴'],
  'por-vencer':['b-warn', 'Por vencer 🟡'],
  'al-dia':    ['b-ok',   'Al día 🟢'],
  'sin-fecha': ['b-neu',  'Sin fecha'],
};

// ── Badge HTML ────────────────────────────────────────
const badgeCob = st => {
  const [cls, lbl] = COB_BADGE_MAP[st] || ['b-neu', '—'];
  return `<span class="badge ${cls}">${lbl}</span>`;
};

const badgePag = st => {
  const [cls, lbl] = PAG_BADGE_MAP[st] || ['b-neu', '—'];
  return `<span class="badge ${cls}">${lbl}</span>`;
};
