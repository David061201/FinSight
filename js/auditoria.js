// ══════════════════════════════════════════════════════
// auditoria.js — Log de Auditoría
// ══════════════════════════════════════════════════════

// ── Registrar evento en Firestore ─────────────────────
// accion   : 'crear' | 'editar' | 'eliminar' | 'abono' | 'pago' | 'nota_crear' | 'nota_eliminar' | 'conciliacion_crear' | 'conciliacion_eliminar'
// modulo   : 'cobrar' | 'pagar' | 'terceros' | 'notas' | 'abonos' | 'conciliacion'
// detalle  : objeto plano con los datos relevantes del evento
async function logAudit(accion, modulo, detalle = {}) {
  try {
    if (!empresaActual?.id) return;
    const entrada = {
      accion,
      modulo,
      usuario:    USER?.email  || 'desconocido',
      rol:        USER?.role   || '—',
      empresa:    empresaActual.nombre || '—',
      empresaId:  empresaActual.id,
      fecha:      new Date().toISOString().split('T')[0],
      hora:       new Date().toLocaleTimeString('es-CO', { hour12: false }),
      timestamp:  new Date().toISOString(),
      ...detalle,
    };
    await col('auditoria').add(entrada);
  } catch (_) {
    // El log nunca debe interrumpir el flujo principal
  }
}

// ── Etiquetas legibles ─────────────────────────────────
const AUDIT_LABELS = {
  accion: {
    crear:                  { label: 'Creación',         color: 'var(--ok)',   icon: '➕' },
    editar:                 { label: 'Edición',          color: 'var(--blue)', icon: '✏️' },
    eliminar:               { label: 'Eliminación',      color: 'var(--err)',  icon: '🗑' },
    abono:                  { label: 'Abono registrado', color: 'var(--ok)',   icon: '💵' },
    pago:                   { label: 'Pago registrado',  color: 'var(--ok)',   icon: '✅' },
    nota_crear:             { label: 'Nota aplicada',    color: 'var(--warn)', icon: '📝' },
    nota_eliminar:          { label: 'Nota eliminada',   color: 'var(--err)',  icon: '🗑' },
    conciliacion_crear:     { label: 'Conciliación guardada',   color: 'var(--teal)', icon: '🏦' },
    conciliacion_eliminar:  { label: 'Conciliación eliminada',  color: 'var(--err)',  icon: '🗑' },
  },
  modulo: {
    cobrar:        '💰 Por Cobrar',
    pagar:         '📤 Por Pagar',
    terceros:      '🏢 Terceros',
    notas:         '📝 Notas NC/ND',
    abonos:        '💵 Abonos',
    conciliacion:  '🏦 Conciliación',
  },
};

// ── Renderizar tab de auditoría ────────────────────────
let _auditFiltros = { modulo: '', accion: '', usuario: '', desde: '', hasta: '' };
let _auditDocs    = [];
let _auditPage    = 0;
const AUDIT_PAGE_SIZE = 25;

async function renderAuditoria() {
  const el = document.getElementById('audit-tabla');
  if (!el) return;
  el.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--t3);padding:24px;">Cargando…</td></tr>`;

  try {
    let q = col('auditoria').orderBy('timestamp', 'desc').limit(200);

    const snap = await q.get();
    _auditDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    _auditPage = 0;
    _renderAuditPagina();
    _renderAuditStats();

    // Poblar filtro de usuarios únicos
    const usuarios = [...new Set(_auditDocs.map(d => d.usuario))].filter(Boolean);
    const uSelect  = document.getElementById('audit-fl-usuario');
    if (uSelect) {
      uSelect.innerHTML = `<option value="">Todos los usuarios</option>` +
        usuarios.map(u => `<option value="${u}">${u}</option>`).join('');
    }

  } catch (e) {
    if (el) el.innerHTML = `<tr><td colspan="6" style="color:var(--err);padding:16px;">
      Error: ${e.message}</td></tr>`;
  }
}

function _auditFiltrar() {
  _auditFiltros = {
    modulo:   document.getElementById('audit-fl-modulo')?.value  || '',
    accion:   document.getElementById('audit-fl-accion')?.value  || '',
    usuario:  document.getElementById('audit-fl-usuario')?.value || '',
    desde:    document.getElementById('audit-fl-desde')?.value   || '',
    hasta:    document.getElementById('audit-fl-hasta')?.value   || '',
  };
  _auditPage = 0;
  _renderAuditPagina();
}

function _auditDocsFiltrados() {
  const { modulo, accion, usuario, desde, hasta } = _auditFiltros;
  return _auditDocs.filter(d => {
    if (modulo  && d.modulo  !== modulo)  return false;
    if (accion  && d.accion  !== accion)  return false;
    if (usuario && d.usuario !== usuario) return false;
    if (desde   && d.fecha   <  desde)   return false;
    if (hasta   && d.fecha   >  hasta)   return false;
    return true;
  });
}

function _renderAuditPagina() {
  const el = document.getElementById('audit-tabla');
  if (!el) return;

  const filtrados = _auditDocsFiltrados();
  const inicio    = _auditPage * AUDIT_PAGE_SIZE;
  const pagina    = filtrados.slice(inicio, inicio + AUDIT_PAGE_SIZE);

  document.getElementById('audit-cnt').textContent =
    `${filtrados.length} registro${filtrados.length !== 1 ? 's' : ''}`;

  // Paginación
  const totalPags = Math.ceil(filtrados.length / AUDIT_PAGE_SIZE);
  const paginEl   = document.getElementById('audit-paginacion');
  if (paginEl) {
    paginEl.innerHTML = totalPags <= 1 ? '' : `
      <button class="btn btn-ghost" style="font-size:12px;padding:4px 10px;"
        onclick="_auditPage=Math.max(0,_auditPage-1);_renderAuditPagina()"
        ${_auditPage === 0 ? 'disabled' : ''}>← Anterior</button>
      <span style="font-size:12px;color:var(--t3);">
        Página ${_auditPage + 1} de ${totalPags}</span>
      <button class="btn btn-ghost" style="font-size:12px;padding:4px 10px;"
        onclick="_auditPage=Math.min(${totalPags-1},_auditPage+1);_renderAuditPagina()"
        ${_auditPage >= totalPags - 1 ? 'disabled' : ''}>Siguiente →</button>`;
  }

  if (pagina.length === 0) {
    el.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--t3);padding:30px;">
      Sin registros con los filtros actuales.</td></tr>`;
    return;
  }

  el.innerHTML = pagina.map(d => {
    const accionInfo = AUDIT_LABELS.accion[d.accion] || { label: d.accion, color: 'var(--t2)', icon: '•' };
    const moduloLabel = AUDIT_LABELS.modulo[d.modulo] || d.modulo || '—';

    // Construir resumen del detalle
    const partes = [];
    if (d.folio)       partes.push(`<strong>${d.pre || ''}${d.pre ? '-' : ''}${d.folio}</strong>`);
    if (d.cliente || d.proveedor) partes.push(d.cliente || d.proveedor);
    if (d.monto  != null) partes.push(`<span style="color:var(--ok);">${fmt(d.monto)}</span>`);
    if (d.valor  != null) partes.push(`<span style="color:var(--warn);">${fmt(d.valor)}</span>`);
    if (d.tipoNota)    partes.push(`<span class="badge ${d.tipoNota === 'NC' ? 'b-ok' : 'b-warn'}">${d.tipoNota} ${d.numNota || ''}</span>`);
    if (d.descripcion) partes.push(`<span style="color:var(--t3);">${d.descripcion}</span>`);
    const resumen = partes.join(' · ') || '<span style="color:var(--t3);">—</span>';

    return `<tr>
      <td style="white-space:nowrap;">
        <div style="font-size:12px;font-weight:600;color:var(--t0);">${d.fecha || '—'}</div>
        <div style="font-size:11px;color:var(--t3);">${d.hora || ''}</div>
      </td>
      <td>
        <div style="font-size:12px;color:var(--t1);">${d.usuario || '—'}</div>
        <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.4px;">${d.rol || ''}</div>
      </td>
      <td style="font-size:12px;color:var(--t2);">${moduloLabel}</td>
      <td>
        <span style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;
          color:${accionInfo.color};background:${accionInfo.color}18;
          border-radius:5px;padding:2px 8px;white-space:nowrap;">
          ${accionInfo.icon} ${accionInfo.label}
        </span>
      </td>
      <td style="font-size:12px;max-width:300px;">${resumen}</td>
    </tr>`;
  }).join('');
}

function _renderAuditStats() {
  const statsEl = document.getElementById('audit-stats');
  if (!statsEl || _auditDocs.length === 0) return;

  const hoy     = new Date().toISOString().split('T')[0];
  const hoy7    = new Date(Date.now() - 7*864e5).toISOString().split('T')[0];
  const recientes = _auditDocs.filter(d => d.fecha >= hoy7);

  const porAccion = {};
  recientes.forEach(d => { porAccion[d.accion] = (porAccion[d.accion] || 0) + 1; });

  const usuarios7 = [...new Set(recientes.map(d => d.usuario))];

  statsEl.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:18px;">
      <div class="kpi" style="--kc:var(--teal)">
        <div class="kpi-label">Total registros</div>
        <div class="kpi-val" style="color:var(--teal)">${_auditDocs.length}</div>
        <div class="kpi-sub">en el historial</div>
      </div>
      <div class="kpi" style="--kc:var(--blue)">
        <div class="kpi-label">Últimos 7 días</div>
        <div class="kpi-val" style="color:var(--blue)">${recientes.length}</div>
        <div class="kpi-sub">eventos recientes</div>
      </div>
      <div class="kpi" style="--kc:var(--ok)">
        <div class="kpi-label">Usuarios activos</div>
        <div class="kpi-val" style="color:var(--ok)">${usuarios7.length}</div>
        <div class="kpi-sub">últimos 7 días</div>
      </div>
      <div class="kpi" style="--kc:var(--err)">
        <div class="kpi-label">Eliminaciones</div>
        <div class="kpi-val" style="color:var(--err)">${_auditDocs.filter(d => d.accion === 'eliminar' || d.accion?.includes('eliminar')).length}</div>
        <div class="kpi-sub">en el historial</div>
      </div>
    </div>`;
}
