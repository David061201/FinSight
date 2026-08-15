// ══════════════════════════════════════════════════════
// cartera-edades.js — Análisis de cartera por antigüedad
// ══════════════════════════════════════════════════════

// ── Clasificar una factura en su tramo de edad ────────
function getEdad(r) {
  if (getStatusCob(r) === 'pagado') return null;
  const d = daysDiff(r.venc);
  if (d === null) return 'sin-fecha';
  if (d >= 0)    return 'corriente';
  const v = Math.abs(d);
  if (v <= 30)   return '1-30';
  if (v <= 60)   return '31-60';
  if (v <= 90)   return '61-90';
  return 'castigada';
}

// ── Configuración de tramos ───────────────────────────
const TRAMOS = [
  { key: 'corriente', label: 'Corriente',   color: 'var(--ok)',   badge: 'b-ok'   },
  { key: '1-30',      label: '1 – 30 días', color: 'var(--warn)', badge: 'b-warn' },
  { key: '31-60',     label: '31 – 60 días',color: '#f08040',     badge: 'b-warn' },
  { key: '61-90',     label: '61 – 90 días',color: '#e05030',     badge: 'b-err'  },
  { key: 'castigada', label: 'Castigada',   color: '#8B1A1A',     badge: 'b-castigada' },
  { key: 'sin-fecha', label: 'Sin fecha',   color: 'var(--t3)',    badge: 'b-neu'  },
];

// ── Render principal ──────────────────────────────────
function renderCarteraEdades() {
  const q  = (document.getElementById('schEdad').value || '').toLowerCase();
  const ft = document.getElementById('flEdadTramo').value;

  // Agrupar por tramo
  const grupos = {};
  TRAMOS.forEach(t => { grupos[t.key] = []; });

  DB.cobrar.forEach(r => {
    const edad = getEdad(r);
    if (!edad) return; // pagados fuera
    if (q && !(r.cli || '').toLowerCase().includes(q) &&
        !(r.nit || '').includes(q) && !String(r.folio || '').includes(q)) return;
    if (ft && edad !== ft) return;
    grupos[edad].push(r);
  });

  // ── Tarjetas de resumen ───────────────────────────
  const totalGeneral = Object.values(grupos)
    .flat().reduce((s, r) => s + (Number(r.saldo) || 0), 0);

  document.getElementById('edadResumen').innerHTML = TRAMOS.map(t => {
    const rows  = grupos[t.key] || [];
    const total = rows.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
    const pct   = totalGeneral > 0 ? Math.round(total / totalGeneral * 100) : 0;
    return `
      <div class="edad-card" onclick="filtrarTramo('${t.key}')"
        style="border-top:3px solid ${t.color};">
        <div class="edad-label">${t.label}</div>
        <div class="edad-val" style="color:${t.color};">${fmtK(total)}</div>
        <div class="edad-cnt">${rows.length} factura${rows.length !== 1 ? 's' : ''}</div>
        <div class="pbar" style="margin-top:6px;">
          <div class="pfill" style="width:${pct}%;background:${t.color};"></div>
        </div>
        <div style="font-size:10px;color:var(--t3);margin-top:3px;">${pct}% del total</div>
      </div>`;
  }).join('');

  // ── Barra total ───────────────────────────────────
  document.getElementById('edadTotal').innerHTML =
    `<span style="color:var(--t3);">Total cartera activa:</span>
     <strong style="color:var(--t0);font-family:'Outfit',sans-serif;font-size:16px;margin-left:8px;">${fmt(totalGeneral)}</strong>`;

  // ── Tabla detalle ─────────────────────────────────
  const allRows = ft
    ? (grupos[ft] || [])
    : Object.values(grupos).flat();

  allRows.sort((a, b) => {
    const da = daysDiff(a.venc) ?? 9999;
    const db2 = daysDiff(b.venc) ?? 9999;
    return da - db2; // más vencidos primero
  });

  document.getElementById('tbEdad').innerHTML = allRows.length === 0
    ? `<tr><td colspan="7"><div style="text-align:center;color:var(--t3);padding:30px;">Sin registros para este filtro</div></td></tr>`
    : allRows.map(r => {
        const edad  = getEdad(r);
        const tramo = TRAMOS.find(t => t.key === edad);
        const d     = daysDiff(r.venc);
        const diasStr = d === null ? '—'
          : d >= 0 ? `${d}d al vencer`
          : `${Math.abs(d)}d vencida`;
        const diasColor = d === null ? 'var(--t3)'
          : d >= 0 ? 'var(--ok)'
          : d >= -30 ? 'var(--warn)'
          : 'var(--err)';

        return `<tr>
          <td><span class="badge ${tramo?.badge || 'b-neu'}">${tramo?.label || '—'}</span></td>
          <td>
            <div class="td-client">${r.cli}</div>
            <div class="td-nit">${r.nit || '—'}</div>
          </td>
          <td><span class="td-folio">${r.pre || 'OPP'}-${r.folio}</span></td>
          <td>${fmtD(r.fecha)}</td>
          <td>${fmtD(r.venc)}</td>
          <td style="font-size:12px;font-weight:600;color:${diasColor};">${diasStr}</td>
          <td class="td-m" style="color:${Number(r.saldo) > 0 ? 'var(--err)' : 'var(--ok)'};">
            ${fmt(r.saldo)}
          </td>
        </tr>`;
      }).join('');

  document.getElementById('edad-cnt').textContent =
    `${allRows.length} facturas · ${fmt(allRows.reduce((s, r) => s + (Number(r.saldo) || 0), 0))}`;
}

// ── Filtrar al hacer click en una tarjeta ─────────────
function filtrarTramo(key) {
  const sel = document.getElementById('flEdadTramo');
  sel.value = sel.value === key ? '' : key; // toggle
  renderCarteraEdades();
}