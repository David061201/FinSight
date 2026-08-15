// ══════════════════════════════════════════════════════
// terceros.js — Maestro de Clientes y Proveedores
// ══════════════════════════════════════════════════════
 
// ── Renderizar tabla ──────────────────────────────────
function renderTerceros() {
  const q  = (document.getElementById('schTerc').value || '').toLowerCase();
  const ft = document.getElementById('flTercTipo').value;
 
  let rows = DB.terceros.filter(r => {
    if (q && !(r.razonSocial || '').toLowerCase().includes(q) &&
        !(r.nit || '').includes(q) &&
        !(r.ciudad || '').toLowerCase().includes(q)) return false;
    if (ft && r.tipo !== ft && !(ft === 'cliente' && r.tipo === 'ambos') &&
        !(ft === 'proveedor' && r.tipo === 'ambos')) return false;
    return true;
  });
 
  rows.sort((a, b) => (a.razonSocial || '').localeCompare(b.razonSocial || ''));
 
  const canEdit = puedeHacer('terceros','editar');
 
  document.getElementById('tbTerc').innerHTML = rows.length === 0
    ? `<tr><td colspan="8"><div style="text-align:center;color:var(--t3);padding:30px;">Sin registros</div></td></tr>`
    : rows.map(r => {
        const tipoBadge = {
          cliente:   '<span class="badge b-ok">Cliente</span>',
          proveedor: '<span class="badge b-blue">Proveedor</span>',
          ambos:     '<span class="badge b-pay">Cliente + Prov.</span>',
        }[r.tipo] || '<span class="badge b-neu">—</span>';
 
        const regimenBadge = r.regimenIva === 'responsable'
          ? `<span class="badge b-blue" style="font-size:9px;margin-left:4px;">Resp. IVA</span>`
          : r.regimenIva === 'no-responsable'
          ? `<span class="badge b-neu" style="font-size:9px;margin-left:4px;">No Resp. IVA</span>`
          : '';
        const saldoCob = DB.cobrar
          .filter(f => f.nit === r.nit && getStatusCob(f) !== 'pagado')
          .reduce((s, f) => s + (Number(f.saldo) || 0), 0);
        const saldoPag = DB.pagar
          .filter(f => f.nit === r.nit && getStatusPag(f) !== 'pagado')
          .reduce((s, f) => s + (Number(f.saldo) || 0), 0);
        return `<tr>
          <td>${tipoBadge}${regimenBadge}</td>
          <td>
            <div class="td-client">${r.razonSocial}</div>
            <div class="td-nit">NIT ${r.nit || '—'}</div>
          </td>
          <td style="font-size:12px;color:var(--t2);">${r.ciudad || '—'}</td>
          <td style="font-size:12px;color:var(--t2);">${r.contacto || '—'}</td>
          <td style="font-size:12px;color:var(--t2);">${r.plazoCredito ? r.plazoCredito + ' días' : '—'}</td>
          <td class="td-m" style="color:${saldoCob > 0 ? 'var(--ok)' : 'var(--t3)'};">${saldoCob > 0 ? fmtK(saldoCob) : '—'}</td>
          <td class="td-m" style="color:${saldoPag > 0 ? 'var(--err)' : 'var(--t3)'};">${saldoPag > 0 ? fmtK(saldoPag) : '—'}</td>
          <td><div class="td-acts">
            <div class="act-dropdown" id="dd-terc-${r.id}">
              <button class="act-trigger" onclick="toggleActMenu('dd-terc-${r.id}')">
                ⚡ Acciones <span class="act-chevron">▼</span>
              </button>
              <div class="act-menu">
                <button class="act-menu-item" onclick="closeActMenus();verEstadoCuenta('${r.id}')">📊 Estado de cuenta</button>
                ${canEdit ? `<button class="act-menu-item" onclick="closeActMenus();editTerc('${r.id}')">✏️ Editar</button>` : ''}
                ${puedeHacer('terceros','eliminar') ? `<div class="act-menu-sep"></div><button class="act-menu-item act-del" onclick="closeActMenus();delTerc('${r.id}')">🗑 Eliminar</button>` : ''}
              </div>
            </div>
          </div></td>
        </tr>`;
      }).join('');
 
  document.getElementById('terc-cnt').textContent =
    `${rows.length} de ${DB.terceros.length} terceros`;
}
 
// ── Autocompletar datalists en formularios ────────────
function actualizarDatalistsTerceros() {
  const clientes   = DB.terceros.filter(t => t.tipo === 'cliente'   || t.tipo === 'ambos');
  const proveedores = DB.terceros.filter(t => t.tipo === 'proveedor' || t.tipo === 'ambos');
 
  document.getElementById('dClientes').innerHTML =
    clientes.map(t => `<option value="${t.razonSocial}" data-nit="${t.nit}">`).join('');
  document.getElementById('dProveedores').innerHTML =
    proveedores.map(t => `<option value="${t.razonSocial}" data-nit="${t.nit}">`).join('');
}
 
// ── Autocompletar campos al seleccionar por nombre ────
function autocompletarPorNombre(inputNombreId, inputNitId, tipo) {
  const nombre  = document.getElementById(inputNombreId).value.trim();
  const tercero = DB.terceros.find(
    t => t.razonSocial === nombre && (t.tipo === tipo || t.tipo === 'ambos')
  );
  if (!tercero) return;
 
  // Autocompletar NIT
  document.getElementById(inputNitId).value = tercero.nit || '';
 
  // Autocompletar retenciones
  if (tipo === 'cliente') {
    const rfEl = document.getElementById('cob-retefuente-pct');
    const riEl = document.getElementById('cob-reteiva-pct');
    const rcEl = document.getElementById('cob-reteica-pct');
    if (rfEl) rfEl.value = tercero.retefuente || '';
    if (riEl) riEl.value = tercero.reteiva    || '';
    if (rcEl) rcEl.value = tercero.reteica    || '';
    if (typeof calcCob === 'function') calcCob();
    if (typeof verificarLimiteModal === 'function') verificarLimiteModal(tercero.nit);
  } else if (tipo === 'proveedor') {
    const rfEl = document.getElementById('pag-retefuente-pct');
    const riEl = document.getElementById('pag-reteiva-pct');
    const rcEl = document.getElementById('pag-reteica-pct');
    if (rfEl) rfEl.value = tercero.retefuente || '';
    if (riEl) riEl.value = tercero.reteiva    || '';
    if (rcEl) rcEl.value = tercero.reteica    || '';
    if (typeof calcPag === 'function') calcPag();
  }
}
 
// ── Autocompletar al escribir el NIT ─────────────────
function autocompletarPorNit(inputNitId, inputNombreId, tipo) {
  const nit     = document.getElementById(inputNitId).value.trim();
  const tercero = DB.terceros.find(
    t => t.nit === nit && (t.tipo === tipo || t.tipo === 'ambos')
  );
  if (!tercero) return;
 
  // Autocompletar nombre
  document.getElementById(inputNombreId).value = tercero.razonSocial || '';
 
  // Autocompletar retenciones según el tipo de formulario
  if (tipo === 'cliente') {
    const rfEl = document.getElementById('cob-retefuente-pct');
    const riEl = document.getElementById('cob-reteiva-pct');
    const rcEl = document.getElementById('cob-reteica-pct');
    if (rfEl) rfEl.value = tercero.retefuente  || '';
    if (riEl) riEl.value = tercero.reteiva     || '';
    if (rcEl) rcEl.value = tercero.reteica     || '';
    if (typeof calcCob === 'function') calcCob();
  } else if (tipo === 'proveedor') {
    const rfEl = document.getElementById('pag-retefuente-pct');
    const riEl = document.getElementById('pag-reteiva-pct');
    const rcEl = document.getElementById('pag-reteica-pct');
    if (rfEl) rfEl.value = tercero.retefuente  || '';
    if (riEl) riEl.value = tercero.reteiva     || '';
    if (rcEl) rcEl.value = tercero.reteica     || '';
    if (typeof calcPag === 'function') calcPag();
  }
 
  // También cargar límite de crédito
  if (tipo === 'cliente' && typeof verificarLimiteModal === 'function') {
    verificarLimiteModal(nit);
  }
 
  toast(`${tercero.razonSocial} cargado desde el maestro`, 'info');
}
 
// ── Abrir modal nuevo / editar ────────────────────────
function openTercModal(r = null) {
  if (!puedeHacer('terceros','crear')) { toast('Sin permiso', 'warn'); return; }
 
  document.getElementById('mTercTitle').textContent = r ? 'Editar Tercero' : 'Nuevo Tercero';
  document.getElementById('terc-id').value          = r?.id || '';
  document.getElementById('terc-tipo').value        = r?.tipo || 'cliente';
  document.getElementById('terc-nit').value         = r?.nit || '';
  document.getElementById('terc-nombre').value      = r?.razonSocial || '';
  document.getElementById('terc-ciudad').value      = r?.ciudad || '';
  document.getElementById('terc-dir').value         = r?.direccion || '';
  document.getElementById('terc-contacto').value    = r?.contacto || '';
  document.getElementById('terc-tel').value         = r?.telefono || '';
  document.getElementById('terc-email').value       = r?.email || '';
  document.getElementById('terc-plazo').value       = r?.plazoCredito || '';
  document.getElementById('terc-limite').value      = r?.limiteCredito || '';
  document.getElementById('terc-retefuente').value  = r?.retefuente || '';
  document.getElementById('terc-reteiva').value     = r?.reteiva || '';
  document.getElementById('terc-reteica').value     = r?.reteica || '';
  document.getElementById('terc-regimen-iva').value          = r?.regimenIva          || '';
  document.getElementById('terc-tipo-contribuyente').value   = r?.tipoContribuyente   || '';
  document.getElementById('terc-responsabilidad').value      = r?.responsabilidad     || '';
  document.getElementById('terc-autoretenedor').value        = r?.autoretenedor       || 'no';
 
  openM('mTerc');
}
 
function editTerc(id) {
  const r = DB.terceros.find(x => x.id === id);
  if (r) openTercModal(r);
}
 
// ── Guardar tercero ───────────────────────────────────
async function saveTerc() {
  const nit    = document.getElementById('terc-nit').value.trim();
  const nombre = document.getElementById('terc-nombre').value.trim();
 
  if (!nombre) { toast('La razón social es requerida', 'err'); return; }
  if (!nit)    { toast('El NIT es requerido', 'err'); return; }
 
  const id  = document.getElementById('terc-id').value;
 
  // Verificar NIT duplicado (solo al crear)
  if (!id) {
    const existe = DB.terceros.find(t => t.nit === nit);
    if (existe) {
      toast(`El NIT ${nit} ya está registrado como "${existe.razonSocial}"`, 'warn');
      return;
    }
  }
 
  const obj = {
    nit,
    razonSocial:  nombre,
    tipo:         document.getElementById('terc-tipo').value,
    ciudad:       document.getElementById('terc-ciudad').value.trim(),
    direccion:    document.getElementById('terc-dir').value.trim(),
    contacto:     document.getElementById('terc-contacto').value.trim(),
    telefono:     document.getElementById('terc-tel').value.trim(),
    email:        document.getElementById('terc-email').value.trim(),
    plazoCredito: +document.getElementById('terc-plazo').value || null,
    limiteCredito: +document.getElementById('terc-limite').value || null,
    retefuente:   +document.getElementById('terc-retefuente').value || null,
    reteiva:      +document.getElementById('terc-reteiva').value || null,
    reteica:      +document.getElementById('terc-reteica').value || null,
    activo:       true,
    updatedBy:    USER.email,
    updatedAt:    new Date().toISOString(),
    regimenIva:        document.getElementById('terc-regimen-iva').value          || null,
    tipoContribuyente: document.getElementById('terc-tipo-contribuyente').value   || null,
    responsabilidad:   document.getElementById('terc-responsabilidad').value      || null,
    autoretenedor:     document.getElementById('terc-autoretenedor').value        || 'no',
  };
 
  try {
    if (id) {
      await col('terceros').doc(id).update(obj);
      toast('Tercero actualizado ✓', 'ok');
      await logAudit('editar', 'terceros', {
        descripcion: `${obj.razonSocial} · NIT ${obj.nit} · Tipo: ${obj.tipo}`,
      });
    } else {
      await col('terceros').add({
        ...obj,
        creadoPor: USER.email,
        creadoEn:  new Date().toISOString(),
      });
      toast('Tercero registrado ✓', 'ok');
      await logAudit('crear', 'terceros', {
        descripcion: `${obj.razonSocial} · NIT ${obj.nit} · Tipo: ${obj.tipo}`,
      });
    }
    closeM('mTerc');
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
 
// ── Eliminar tercero ──────────────────────────────────
async function delTerc(id) {
  if (!puedeHacer('terceros','eliminar')) { toast('Sin permiso', 'warn'); return; }
  const t = DB.terceros.find(x => x.id === id);
  const tieneFacturas =
    DB.cobrar.some(f => f.nit === t?.nit) ||
    DB.pagar.some(f => f.nit === t?.nit);
 
  if (tieneFacturas) {
    confirmarEliminacion({
      titulo:      'No se puede eliminar',
      descripcion: `${t?.razonSocial} tiene facturas asociadas en cobrar o pagar.`,
      advertencia: 'Elimina primero las facturas relacionadas antes de eliminar el tercero.',
      onConfirm:   null
    });
    // Ocultar botón de confirmar cuando no se puede eliminar
    setTimeout(() => {
      const btn = document.getElementById('delModalBtn');
      btn.style.display = 'none';
    }, 50);
    return;
  }
 
  confirmarEliminacion({
    titulo:      '¿Eliminar tercero?',
    descripcion: `${t?.razonSocial} · NIT ${t?.nit}`,
    advertencia: 'Se eliminará el tercero del maestro. Esta acción no se puede deshacer.',
    onConfirm:   async () => {
      await col('terceros').doc(id).delete();
      toast('Tercero eliminado', 'info');
      await logAudit('eliminar', 'terceros', {
        descripcion: `${t?.razonSocial} · NIT ${t?.nit}`,
      });
    }
  });
}