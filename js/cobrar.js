// ══════════════════════════════════════════════════════
// cobrar.js — Cuentas por Cobrar
// ══════════════════════════════════════════════════════
 
// ══════════════════════════════════════════════════════
// Límites de crédito — helpers
// ══════════════════════════════════════════════════════
 
// Calcula el saldo total activo de un cliente por NIT
function saldoActivoPorNit(nit) {
  return DB.cobrar
    .filter(r => r.nit === nit && getStatusCob(r) !== 'pagado')
    .reduce((s, r) => s + (Number(r.saldo) || 0), 0);
}
 
// Devuelve el tercero cliente por NIT
function terceroPorNit(nit) {
  return DB.terceros.find(t => t.nit === nit &&
    (t.tipo === 'cliente' || t.tipo === 'ambos'));
}
 
// Indicador de cupo para la tabla
function indicadorCupo(nit) {
  const t = terceroPorNit(nit);
  if (!t || !t.limiteCredito) return ''; // sin límite definido
 
  const usado  = saldoActivoPorNit(nit);
  const limite = Number(t.limiteCredito);
  const pct    = Math.round(usado / limite * 100);
 
  if (usado >= limite) {
    return `<div style="font-size:10px;font-weight:700;color:var(--err);
      background:var(--err-dim);border-radius:4px;padding:1px 5px;
      margin-top:2px;display:inline-block;">⛔ Cupo agotado</div>`;
  }
  if (pct >= 80) {
    return `<div style="font-size:10px;font-weight:700;color:var(--warn);
      background:var(--warn-dim);border-radius:4px;padding:1px 5px;
      margin-top:2px;display:inline-block;">⚠️ ${pct}% del cupo</div>`;
  }
  return ''; // dentro del cupo normal, sin indicador
}
 
// ── Renderizar tabla ──────────────────────────────────
function renderCobrar() {
  const q  = (document.getElementById('schCob').value || '').toLowerCase();
  const fe = document.getElementById('flCobEst').value;
  const fa = document.getElementById('flCobAno').value;
 
  let rows = DB.cobrar.filter(r => {
    if (q && !(r.cli || '').toLowerCase().includes(q) &&
        !String(r.folio || '').includes(q) &&
        !(r.nit || '').includes(q)) return false;
    if (fa && r.fecha && !r.fecha.startsWith(fa)) return false;
    const st = getStatusCob(r);
    if (fe && st !== fe) return false;
    return true;
  });
 
  rows.sort((a, b) => {
    const ord = { vencido: 0, anticipo: 1, 'por-vencer': 2, 'al-dia': 3, 'sin-fecha': 4, pagado: 5 };
    return (ord[getStatusCob(a)] || 9) - (ord[getStatusCob(b)] || 9);
  });
 
  const canEdit = puedeHacer('cobrar','editar');
  const rowsPag = pgSlice('cobrar', rows);

  document.getElementById('tbCob').innerHTML = rows.length === 0
    ? `<tr><td colspan="12"><div style="text-align:center;color:var(--t3);padding:30px;">Sin registros</div></td></tr>`
    : rowsPag.map(r => {
        const st = getStatusCob(r);
        const d  = daysDiff(r.venc);
        const hl = st === 'vencido' ? 'hl-err' : st === 'por-vencer' ? 'hl-warn' : '';
        return `<tr class="${hl}">
          <td>${badgeCob(st)}</td>
          <td><span style="cursor:${r.docUrl ? 'pointer' : 'default'}"
            ${r.docUrl ? `onclick="viewDoc('${r.docUrl}','${r.docType || ''}','${r.docName || 'Documento'}')"` : ''}>
            ${docInd(r.docUrl)}</span></td>
          <td><span class="td-folio">${r.pre || 'OPP'}-${r.folio}</span></td>
          <td>
            <div class="td-client">${r.cli}</div>
            <div class="td-nit">${r.nit || '—'}</div>
            ${r.enAcuerdo ? '<div class="badge-acuerdo">🤝 En acuerdo</div>' : ''}
            ${esCastigada(r) ? '<div class="badge-castigada">⚠ Castigada</div>' : ''}
            ${indicadorCupo(r.nit)}
          </td>
          <td>${fmtD(r.fecha)}</td>
          <td>${fmtD(r.venc)}</td>
          <td>${diasBadge(d)}</td>
          <td class="td-m">${fmt(r.total)}</td>
          <td style="min-width:80px;">${payTimeline(r)}</td>
          <td style="min-width:80px;">
            ${r.fpago
              ? `<div style="font-size:11px;color:var(--ok);font-weight:600;">
                  ✓ Pagado<br>${fmtD(r.fpago)}</div>`
              : r.fanticipo
              ? `<div style="font-size:11px;color:var(--blue);">
                  Anticipo<br>${fmt(r.vanticipo)}</div>`
              : `<span style="font-size:10px;color:var(--t3);">Sin pagos</span>`
            }
          </td>
          <td class="td-m" style="color:${Number(r.saldo) > 0 ? 'var(--err)' : 'var(--ok)'}">${fmt(r.saldo)}</td>
          <td><div class="td-acts">
            <div class="act-dropdown" id="dd-cob-${r.id}">
              <button class="act-trigger" onclick="toggleActMenu('dd-cob-${r.id}')">
                ⚡ Acciones <span class="act-chevron">▼</span>
              </button>
              <div class="act-menu">
                <button class="act-menu-item" onclick="closeActMenus();verResumenFactura('${r.id}','cobrar')">📊 Ver resumen factura</button>
                ${r.docUrl ? `<button class="act-menu-item" onclick="closeActMenus();viewDoc('${r.docUrl}','${r.docType || ''}','${r.docName || 'Documento'}')">📎 Ver documento</button>` : ''}
                ${canEdit ? `<button class="act-menu-item" onclick="closeActMenus();editCob('${r.id}')">✏️ Editar</button>` : ''}
                ${puedeHacer('cobrar','abonos') ? `<button class="act-menu-item" onclick="closeActMenus();openAbono('${r.id}')">＋$ Registrar abono</button>` : ''}
                ${getStatusCob(r) !== 'pagado' ? `<button class="act-menu-item" onclick="closeActMenus();openAcuerdo('${r.id}')">🤝 Acuerdo de pago</button>` : ''}
                <button class="act-menu-item" onclick="closeActMenus();verAbonosCobrar('${r.id}')">📋 Ver abonos</button>
                <button class="act-menu-item" onclick="closeActMenus();notificarFactura('${r.id}')">📧 Enviar recordatorio</button>
                ${canEdit && getStatusCob(r) !== 'pagado' ? `<button class="act-menu-item" onclick="closeActMenus();openNota('${r.id}')">± Nota crédito/débito</button>` : ''}
                ${r.tipo === 'NC' || r.tipo === 'ND' ? `<button class="act-menu-item" onclick="closeActMenus();verHistorialNotas('${r.id}')">📋 Historial notas</button>` : ''}
                ${puedeHacer('cobrar','eliminar') ? `<div class="act-menu-sep"></div><button class="act-menu-item act-del" onclick="closeActMenus();delCob('${r.id}')">🗑 Eliminar</button>` : ''}
              </div>
            </div>
          </div></td>
        </tr>`;
      }).join('');
 
  const totSaldo = rows.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const totTotal = rows.reduce((s, r) => s + (Number(r.total) || 0), 0);
  document.getElementById('cob-cnt').textContent = `${rows.length} de ${DB.cobrar.length}`;
  document.getElementById('cob-totals').innerHTML =
    `<span style="color:var(--t3);">Facturado: <strong style="color:var(--t0);font-family:'Outfit',sans-serif;">${fmt(totTotal)}</strong></span>
     <span style="color:var(--t3);">Saldo: <strong style="color:${totSaldo > 0 ? 'var(--err)' : 'var(--ok)'};font-family:'Outfit',sans-serif;">${fmt(totSaldo)}</strong></span>`;
 
  // Controles de paginación
  pgRender('cob-pagination', 'cobrar', rows.length, 'renderCobrar');
 
  // Autocompletar clientes
  const clients = [...new Set(DB.cobrar.map(r => r.cli))];
  document.getElementById('dClientes').innerHTML = clients.map(c => `<option value="${c}">`).join('');
 
  // Refrescar kanban si está activo
  if (_cobView === 'kanban') renderKanbanCobrar();
}
 
// ── Abrir modal nueva / editar ────────────────────────
function openCobModal(r = null) {
  if (!puedeHacer('cobrar','crear')) { toast('Sin permiso', 'warn'); return; }
 
  document.getElementById('mCobTitle').textContent = r ? 'Editar Factura' : 'Nueva Factura';
  const t = toStr(todayD());
  const v = new Date(todayD());
  v.setDate(v.getDate() + (CFG.plazo || 30));
 
  // Reset upload state
  pendingFile.cob = null;
  aiData.cob      = null;
  document.getElementById('docPreviewCob').innerHTML    = '';
  document.getElementById('aiPanelCob').style.display   = 'none';
  document.getElementById('fileCob').value              = '';
 
  document.getElementById('cob-id').value        = r?.id || '';
  document.getElementById('cob-tipo').value      = r?.tipo || 'FC';
  document.getElementById('cob-pre').value       = r?.pre || 'OPP';
  document.getElementById('cob-folio').value     = r?.folio || (Math.max(0, ...DB.cobrar.map(x => Number(x.folio) || 0)) + 1) || '';
  document.getElementById('cob-mon').value       = r?.mon || 'COP';
  document.getElementById('cob-nit').value       = r?.nit || '';
  document.getElementById('cob-cli').value       = r?.cli || '';
  document.getElementById('cob-fecha').value     = r?.fecha || t;
  document.getElementById('cob-venc').value      = r?.venc || toStr(v);
  document.getElementById('cob-total').value     = r?.total || '';
  // Retenciones — cargar desde el registro o desde el maestro
  const tercero = DB.terceros.find(t => t.nit === (r?.nit || '') &&
    (t.tipo === 'cliente' || t.tipo === 'ambos'));
 
  document.getElementById('cob-retefuente-pct').value =
    r?.retefuentePct ?? tercero?.retefuente ?? '';
  document.getElementById('cob-reteiva-pct').value =
    r?.reteivaP ?? tercero?.reteiva ?? '';
  document.getElementById('cob-reteica-pct').value =
    r?.reteicaPct ?? tercero?.reteica ?? '';
  document.getElementById('cob-saldo').value     = r?.saldo || '';
  document.getElementById('cob-fanticipo').value = r?.fanticipo || '';
  document.getElementById('cob-vanticipo').value = r?.vanticipo || '';
  document.getElementById('cob-fpago').value     = r?.fpago || '';
  document.getElementById('cob-vpago').value     = r?.vpago || '';
  document.getElementById('cob-est').value       = r?.estado || 'pendiente';
  document.getElementById('cob-notas').value     = r?.notas || '';
 
  // Mostrar doc existente si está editando
  if (r?.docUrl) {
    document.getElementById('docPreviewCob').innerHTML = `
      <div class="doc-preview">
        <div class="doc-preview-hd">
          <div class="doc-thumb">${r.docType?.includes('pdf') ? '📄' : '🖼️'}</div>
          <div class="doc-info">
            <div class="doc-name">${r.docName || 'Documento adjunto'}</div>
            <div class="doc-size">Documento guardado</div>
          </div>
          <div class="doc-actions">
            <button class="btn btn-sm btn-ghost"
              onclick="viewDoc('${r.docUrl}','${r.docType || ''}','${r.docName || ''}')">👁 Ver</button>
          </div>
        </div>
      </div>`;
  }
 
  // ── Verificar límite de crédito al abrir el modal ────
  const nitActual = r?.nit || document.getElementById('cob-nit').value;
  verificarLimiteModal(nitActual);
 
  calcCob();
 
  // ── Bloquear campos no editables en modo edición ──────
  const camposBloqueadosCob = [
    'cob-total', 'cob-retefuente-pct', 'cob-reteiva-pct', 'cob-reteica-pct',
    'cob-vanticipo', 'cob-vpago'
  ];
  camposBloqueadosCob.forEach(id => {
    const inp = document.getElementById(id);
    if (!inp) return;
    if (r) {
      inp.readOnly = true;
      inp.style.opacity      = '0.5';
      inp.style.cursor       = 'not-allowed';
      inp.style.pointerEvents = 'none';
    } else {
      inp.readOnly = false;
      inp.style.opacity      = '';
      inp.style.cursor       = '';
      inp.style.pointerEvents = '';
    }
  });
 
  openM('mCob');
}
 
function verificarLimiteModal(nit) {
  if (!nit) return;
  const t = terceroPorNit(nit);
  if (!t || !t.limiteCredito) return;
 
  const usado  = saldoActivoPorNit(nit);
  const limite = Number(t.limiteCredito);
  const pct    = Math.round(usado / limite * 100);
  const aviso  = document.getElementById('cob-aviso-cupo');
 
  if (!aviso) return;
 
  if (usado >= limite) {
    aviso.innerHTML = `
      <div style="background:var(--err-dim);border:1px solid rgba(240,79,79,.3);
        border-radius:var(--r);padding:10px 14px;font-size:13px;color:var(--err);margin-bottom:14px;">
        ⛔ <strong>${t.razonSocial}</strong> tiene el cupo agotado.<br>
        <span style="font-size:12px;">Usado: ${fmt(usado)} de ${fmt(limite)} (${pct}%)</span>
      </div>`;
  } else if (pct >= 80) {
    aviso.innerHTML = `
      <div style="background:var(--warn-dim);border:1px solid rgba(246,165,0,.3);
        border-radius:var(--r);padding:10px 14px;font-size:13px;color:var(--warn);margin-bottom:14px;">
        ⚠️ <strong>${t.razonSocial}</strong> ha usado el ${pct}% de su cupo.<br>
        <span style="font-size:12px;">Disponible: ${fmt(limite - usado)} de ${fmt(limite)}</span>
      </div>`;
  } else {
    aviso.innerHTML = '';
  }
}
 
function editCob(id) {
  const r = DB.cobrar.find(x => x.id === id);
  if (r) openCobModal(r);
}
 
// ── Calcular saldo ────────────────────────────────────
function calcCob() {
  const total = +document.getElementById('cob-total').value || 0;
  const pctRF = +document.getElementById('cob-retefuente-pct').value || 0;
  const pctRI = +document.getElementById('cob-reteiva-pct').value || 0;
  const pctRC = +document.getElementById('cob-reteica-pct').value || 0;
 
  const valRF = Math.round(total * pctRF / 100);
  const valRI = Math.round(total * pctRI / 100);
  const valRC = Math.round(total * pctRC / 100);
  const neto  = total - valRF - valRI - valRC;
 
  document.getElementById('cob-retefuente-val').value = valRF > 0 ? fmt(valRF) : '';
  document.getElementById('cob-reteiva-val').value    = valRI > 0 ? fmt(valRI) : '';
  document.getElementById('cob-reteica-val').value    = valRC > 0 ? fmt(valRC) : '';
  document.getElementById('cob-neto').value           = fmt(neto);
 
  const ant   = +document.getElementById('cob-vanticipo').value || 0;
  const pag   = +document.getElementById('cob-vpago').value || 0;
  const saldo = Math.max(0, neto - ant - pag);
 
  if (ant > neto || pag > neto) {
    toast('El valor ingresado supera el neto a recibir', 'warn');
  }
  document.getElementById('cob-saldo').value = saldo;
}
 
// ── Guardar factura ───────────────────────────────────
async function saveCob() {
  if (!document.getElementById('cob-cli').value) {
    toast('El cliente es requerido', 'err');
    return;
  }
  // ── Validar que el cliente exista en el maestro de terceros ──────────
  const nitGuardar  = document.getElementById('cob-nit').value.trim();
  const nomGuardar  = document.getElementById('cob-cli').value.trim();
  const tercGuardar = DB.terceros.find(t =>
    (t.nit === nitGuardar || t.razonSocial === nomGuardar) &&
    (t.tipo === 'cliente' || t.tipo === 'ambos')
  );
  if (!tercGuardar) {
    toast(`"${nomGuardar}" no está registrado como cliente en el maestro de Terceros. Regístralo primero.`, 'err');
    return;
  }
  // ── Validar límite de crédito ─────────────────────────
  if (tercGuardar?.limiteCredito) {
    const idActual   = document.getElementById('cob-id').value;
    const usado      = saldoActivoPorNit(nitGuardar);
    // Al editar, excluir el saldo de esta misma factura del cálculo
    const saldoEstaFact = idActual
      ? (Number(DB.cobrar.find(x => x.id === idActual)?.saldo) || 0)
      : 0;
    const usadoReal  = usado - saldoEstaFact;
    const nuevoSaldo = Math.max(0,
      (+document.getElementById('cob-total').value || 0) -
      (+document.getElementById('cob-vanticipo').value || 0) -
      (+document.getElementById('cob-vpago').value || 0)
    );
    const totalFuturo = usadoReal + nuevoSaldo;
    const limite      = Number(tercGuardar.limiteCredito);
 
    if (totalFuturo > limite) {
      const exceso = totalFuturo - limite;
      const seguir = confirm(
        `⚠️ Esta factura supera el límite de crédito de ${tercGuardar.razonSocial}.\n\n` +
        `Límite: ${fmt(limite)}\n` +
        `Usado actual: ${fmt(usadoReal)}\n` +
        `Esta factura agrega: ${fmt(nuevoSaldo)}\n` +
        `Exceso: ${fmt(exceso)}\n\n` +
        `¿Deseas guardar de todas formas?`
      );
      if (!seguir) return;
    }
  }
  const id    = document.getElementById('cob-id').value;
  const total = +document.getElementById('cob-total').value || 0;
  const ant   = +document.getElementById('cob-vanticipo').value || 0;
  const pag   = +document.getElementById('cob-vpago').value || 0;
  const pctRF = +document.getElementById('cob-retefuente-pct').value || 0;
  const pctRI = +document.getElementById('cob-reteiva-pct').value || 0;
  const pctRC = +document.getElementById('cob-reteica-pct').value || 0;
  const valRF = Math.round(total * pctRF / 100);
  const valRI = Math.round(total * pctRI / 100);
  const valRC = Math.round(total * pctRC / 100);
  const neto  = total - valRF - valRI - valRC;
  const docId = id || uuid();
  let docInfo = {};
 
  if (pendingFile.cob) {
    toast('Subiendo documento…', 'info');
    const uploaded = await uploadDocToStorage(pendingFile.cob, 'cobrar', docId);
    if (uploaded) {
      docInfo = { docUrl: uploaded.url, docPath: uploaded.path, docName: uploaded.name, docType: uploaded.type };
    } else {
      toast('No se pudo subir el archivo. Guarda el registro sin documento.', 'warn');
    }
  }
 
  const obj = {
    tipo:       document.getElementById('cob-tipo').value,
    pre:        document.getElementById('cob-pre').value,
    folio:      document.getElementById('cob-folio').value,
    mon:        document.getElementById('cob-mon').value,
    nit:        document.getElementById('cob-nit').value,
    cli:        document.getElementById('cob-cli').value,
    fecha:      document.getElementById('cob-fecha').value,
    venc:       document.getElementById('cob-venc').value,
    total,
    fanticipo:  document.getElementById('cob-fanticipo').value || null,
    vanticipo:  ant || null,
    fpago:      document.getElementById('cob-fpago').value || null,
    vpago:      pag || null,
    retefuentePct: pctRF || null,
    retefuenteVal: valRF || null,
    reteivaP:     pctRI || null,
    retivaVal:    valRI || null,
    reteicaPct:   pctRC || null,
    reteicaVal:   valRC || null,
    neto:         neto,
    saldo:      Math.max(0, neto - ant - pag),
    estado:     document.getElementById('cob-est').value,
    notas:      document.getElementById('cob-notas').value,
    ...docInfo,
    updatedBy:  USER.email,
    updatedAt:  new Date().toISOString(),
  };
 
  try {
    if (id) {
      await col('cobrar').doc(id).update(obj);
      toast('Factura actualizada ✓', 'ok');
      await logAudit('editar', 'cobrar', {
        folio: obj.folio, pre: obj.pre, cliente: obj.cli,
        descripcion: `Total: ${fmt(obj.total)} · Saldo: ${fmt(obj.saldo)}`,
      });
    } else {
      await col('cobrar').doc(docId).set({ ...obj, createdBy: USER.email, createdAt: new Date().toISOString() });
      toast('Factura registrada ✓', 'ok');
      await logAudit('crear', 'cobrar', {
        folio: obj.folio, pre: obj.pre, cliente: obj.cli,
        monto: obj.total,
        descripcion: `Vence: ${obj.venc || '—'}`,
      });
    }
    closeM('mCob');
    pendingFile.cob = null;
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
 
// ── Eliminar factura ──────────────────────────────────
async function delCob(id) {
  if (!puedeHacer('cobrar','eliminar')) { toast('Sin permiso', 'warn'); return; }
  const r = DB.cobrar.find(x => x.id === id);
  confirmarEliminacion({
    titulo:      '¿Eliminar factura?',
    descripcion: `${r?.pre || 'OPP'}-${r?.folio} · ${r?.cli} · ${fmt(r?.total)}`,
    advertencia: 'Se eliminará la factura y todos sus abonos. Esta acción no se puede deshacer.',
    onConfirm:   async () => {
      await col('cobrar').doc(id).delete();
      toast('Factura eliminada', 'info');
      await logAudit('eliminar', 'cobrar', {
        folio: r?.folio, pre: r?.pre, cliente: r?.cli,
        monto: r?.total,
        descripcion: `Saldo era: ${fmt(r?.saldo)}`,
      });
    }
  });
}
 
// ══════════════════════════════════════════════════════
// Módulo de Abonos — historial múltiple
// ══════════════════════════════════════════════════════
let abonoTarget = null;
 
function openAbono(id) {
  abonoTarget = DB.cobrar.find(x => x.id === id);
  if (!abonoTarget) return;
 
  document.getElementById('ab-id').value    = id;
  document.getElementById('ab-fecha').value = toStr(todayD());
  document.getElementById('ab-monto').value = '';
  document.getElementById('ab-preview').textContent = '';
  document.getElementById('ab-info').innerHTML =
    `<strong style="color:var(--t0);">${abonoTarget.cli}</strong><br>
     <span style="color:var(--t3);">Folio: ${abonoTarget.pre || 'OPP'}-${abonoTarget.folio} · Total: ${fmt(abonoTarget.total)}</span><br>
     <span style="color:var(--err);">Saldo pendiente: ${fmt(abonoTarget.saldo)}</span>`;
 
  // Cargar historial de abonos existentes
  cargarHistorialAbonos(id);
  openM('mAbono');
}
 
async function cargarHistorialAbonos(facturaId) {
  const lista = document.getElementById('ab-historial');
  lista.innerHTML = '<div style="color:var(--t3);font-size:12px;">Cargando…</div>';
 
  try {
    const snap = await col('cobrar').doc(facturaId)
      .collection('abonos').orderBy('fecha', 'desc').get();
 
    if (snap.empty) {
      lista.innerHTML = '<div style="color:var(--t3);font-size:12px;font-style:italic;">Sin abonos registrados aún.</div>';
      return;
    }
 
    lista.innerHTML = snap.docs.map(d => {
      const a = d.data();
      return `<div style="display:flex;justify-content:space-between;align-items:center;
                padding:8px 10px;background:var(--bg3);border-radius:var(--r);margin-bottom:6px;">
        <div>
          <div style="font-size:12px;font-weight:600;color:var(--t0);">${fmt(a.monto)}</div>
          <div style="font-size:11px;color:var(--t3);">${fmtD(a.fecha)} · ${a.tipo === 'total' ? 'Pago total' : 'Abono parcial'} · ${a.registradoPor || '—'}</div>
        </div>
        <span class="badge ${a.tipo === 'total' ? 'b-pay' : 'b-blue'}">${a.tipo === 'total' ? 'Total' : 'Parcial'}</span>
      </div>`;
    }).join('');
  } catch (e) {
    lista.innerHTML = `<div style="color:var(--err);font-size:12px;">Error: ${e.message}</div>`;
  }
}
 
function previewAbono() {
  if (!abonoTarget) return;
  const m = +document.getElementById('ab-monto').value || 0;
  const nuevo = Math.max(0, (Number(abonoTarget.saldo) || 0) - m);
  document.getElementById('ab-preview').innerHTML = m > 0
    ? `<span style="color:var(--t3);">Saldo resultante: <strong style="color:${nuevo === 0 ? 'var(--ok)' : 'var(--warn)'};">${fmt(nuevo)}</strong>${nuevo === 0 ? ' ✅' : ''}</span>`
    : '';
}
 
async function saveAbono() {
  if (!abonoTarget) return;
  const m = +document.getElementById('ab-monto').value || 0;
  if (m <= 0) { toast('Monto inválido', 'err'); return; }
  if (m > (Number(abonoTarget.saldo) || 0)) {
    toast('El abono supera el saldo pendiente', 'warn'); return;
  }
 
  const tipo  = document.getElementById('ab-tipo').value;
  const fecha = document.getElementById('ab-fecha').value;
 
  const nuevoSaldo = Math.max(0, (Number(abonoTarget.saldo) || 0) - m);
  const nuevoEstado = nuevoSaldo <= 0 ? 'pagado' : tipo === 'total' ? 'pagado' : 'anticipo';
 
  try {
    // 1. Guardar el abono en la subcolección
    await col('cobrar').doc(abonoTarget.id)
      .collection('abonos').add({
        monto:         m,
        fecha,
        tipo,
        registradoPor: USER.email,
        creadoEn:      new Date().toISOString(),
      });
 
    // 2. Actualizar saldo y estado en el documento principal
    await col('cobrar').doc(abonoTarget.id).update({
      saldo:      nuevoSaldo,
      estado:     nuevoEstado,
      fpago:      tipo === 'total' ? fecha : (abonoTarget.fpago || null),
      updatedBy:  USER.email,
      updatedAt:  new Date().toISOString(),
    });
 
    toast('Abono registrado ✓', 'ok');
    await logAudit('abono', 'abonos', {
      folio:       abonoTarget.folio,
      pre:         abonoTarget.pre,
      cliente:     abonoTarget.cli,
      monto:       m,
      descripcion: `Tipo: ${tipo} · Nuevo saldo: ${fmt(nuevoSaldo)}`,
    });
    closeM('mAbono');
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
 
// ── Ver historial completo de abonos de una factura ───
async function verAbonosCobrar(facturaId) {
  const factura = DB.cobrar.find(r => r.id === facturaId);
  if (!factura) return;
 
  try {
    const snap = await col('cobrar').doc(facturaId)
      .collection('abonos')
      .orderBy('fecha', 'desc')
      .get();
 
    const notas = await col('cobrar').doc(facturaId)
      .collection('notas')
      .orderBy('creadoEn', 'desc')
      .get();
 
    let html = `
      <div style="margin-bottom:12px;">
        <strong style="color:var(--t0);">${factura.cli}</strong>
        <span style="color:var(--t3);font-size:12px;margin-left:8px;">
          ${factura.pre || 'OPP'}-${factura.folio} · Total: ${fmt(factura.total)}
        </span>
      </div>`;
 
    // Abonos
    if (!snap.empty) {
      html += `<div style="font-size:11px;font-weight:700;color:var(--t2);
        text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px;">
        Abonos registrados</div>`;
      snap.docs.forEach(d => {
        const a = d.data();
        html += `
          <div style="display:flex;justify-content:space-between;align-items:center;
            padding:8px 10px;background:var(--bg3);border-radius:var(--r);
            margin-bottom:5px;">
            <div>
              <span class="badge ${a.tipo === 'total' ? 'b-pay' : 'b-blue'}" style="margin-right:6px;">
                ${a.tipo === 'total' ? 'Pago total' : 'Abono parcial'}
              </span>
              <span style="font-size:11px;color:var(--t3);">
                ${fmtD(a.fecha)} · ${a.registradoPor || '—'}
              </span>
            </div>
            <strong style="font-family:'Outfit',sans-serif;color:var(--ok);">
              ${fmt(a.monto)}
            </strong>
          </div>`;
      });
    } else {
      html += `<div style="color:var(--t3);font-size:12px;font-style:italic;
        padding:8px 0;">Sin abonos registrados.</div>`;
    }
 
    // Notas NC/ND
    if (!notas.empty) {
      html += `<div style="font-size:11px;font-weight:700;color:var(--t2);
        text-transform:uppercase;letter-spacing:.5px;margin:12px 0 6px;">
        Notas crédito / débito</div>`;
      notas.docs.forEach(d => {
        const n = d.data();
        html += `
          <div style="display:flex;justify-content:space-between;align-items:center;
            padding:8px 10px;background:var(--bg3);border-radius:var(--r);
            margin-bottom:5px;">
            <div>
              <span class="badge ${n.tipo === 'NC' ? 'b-ok' : 'b-warn'}" style="margin-right:6px;">
                ${n.tipo} ${n.numero}
              </span>
              <span style="font-size:11px;color:var(--t3);">
                ${fmtD(n.fecha)} · ${n.motivo}
              </span>
            </div>
            <strong style="font-family:'Outfit',sans-serif;
              color:${n.tipo === 'NC' ? 'var(--ok)' : 'var(--warn)'};">
              ${n.tipo === 'NC' ? '−' : '+'}${fmt(n.valor)}
            </strong>
          </div>`;
      });
    }
 
    // Total abonado
    const totalAbonado = snap.docs.reduce((s, d) => s + (d.data().monto || 0), 0);
    html += `
      <div style="border-top:1px solid var(--border);margin-top:12px;
        padding-top:10px;display:flex;justify-content:space-between;">
        <span style="font-size:13px;color:var(--t2);">Total abonado:</span>
        <strong style="font-family:'Outfit',sans-serif;font-size:14px;color:var(--ok);">
          ${fmt(totalAbonado)}
        </strong>
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:4px;">
        <span style="font-size:13px;color:var(--t2);">Saldo pendiente:</span>
        <strong style="font-family:'Outfit',sans-serif;font-size:14px;
          color:${Number(factura.saldo) > 0 ? 'var(--err)' : 'var(--ok)'};">
          ${fmt(factura.saldo)}
        </strong>
      </div>`;
 
    document.getElementById('mDocTitle').textContent = 'Historial de pagos';
    document.getElementById('docViewerContent').innerHTML =
      `<div style="padding:16px;overflow-y:auto;max-height:55vh;">${html}</div>`;
    document.getElementById('docDownloadLink').style.display = 'none';
    openM('mDocViewer');
 
  } catch (e) {
    toast('Error cargando abonos: ' + e.message, 'err');
  }
}
 
// ══════════════════════════════════════════════════════
// VISTA KANBAN — Por Cobrar
// ══════════════════════════════════════════════════════
 
let _cobView = 'tabla'; // 'tabla' | 'kanban'
 
function setCobView(view) {
  _cobView = view;
 
  // Toggle botones
  document.querySelectorAll('#cobViewToggle .tbtn').forEach(b => {
    b.classList.toggle('active', b.dataset.view === view);
  });
 
  // Mostrar/ocultar vistas
  const tableWrap = document.querySelector('#tab-cobrar .table-wrap');
  const kanbanWrap = document.getElementById('cobKanban');
  if (tableWrap) tableWrap.style.display = view === 'tabla' ? '' : 'none';
  if (kanbanWrap) kanbanWrap.style.display = view === 'kanban' ? '' : 'none';
 
  if (view === 'kanban') renderKanbanCobrar();
}
 
function renderKanbanCobrar() {
  const q  = (document.getElementById('schCob').value || '').toLowerCase();
  const fa = document.getElementById('flCobAno').value;
 
  // Aplicar mismos filtros que la tabla (excepto estado, kanban muestra todo)
  let rows = DB.cobrar.filter(r => {
    if (q && !(r.cli || '').toLowerCase().includes(q) &&
        !String(r.folio || '').includes(q) &&
        !(r.nit || '').includes(q)) return false;
    if (fa && r.fecha && !r.fecha.startsWith(fa)) return false;
    return true;
  });
 
  // Agrupar por estado
  const columnas = {
    'al-dia':     { col: 'kb-col-aldia',    cnt: 'kb-cnt-aldia',    color: 'var(--ok)',   saldo: 0 },
    'anticipo':   { col: 'kb-col-aldia',    cnt: 'kb-cnt-aldia',    color: 'var(--blue)', saldo: 0 },
    'por-vencer': { col: 'kb-col-porvencer', cnt: 'kb-cnt-porvencer', color: 'var(--warn)', saldo: 0 },
    'vencido':    { col: 'kb-col-vencido',  cnt: 'kb-cnt-vencido',  color: 'var(--err)',  saldo: 0 },
    'pagado':     { col: 'kb-col-pagado',   cnt: 'kb-cnt-pagado',   color: 'var(--teal)', saldo: 0 },
  };
 
  // Limpiar columnas
  ['kb-col-aldia','kb-col-porvencer','kb-col-vencido','kb-col-pagado'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '';
  });
 
  const conteos = { 'kb-col-aldia': 0, 'kb-col-porvencer': 0, 'kb-col-vencido': 0, 'kb-col-pagado': 0 };
  const saldos  = { 'kb-col-aldia': 0, 'kb-col-porvencer': 0, 'kb-col-vencido': 0, 'kb-col-pagado': 0 };
 
  rows.forEach(r => {
    const st  = getStatusCob(r);
    const cfg = columnas[st] || columnas['al-dia'];
    const col = document.getElementById(cfg.col);
    if (!col) return;
 
    conteos[cfg.col]++;
    saldos[cfg.col] += Number(r.saldo || 0);
 
    const d         = daysDiff(r.venc);
    const diasLabel = d === null ? '' : d >= 0
      ? `<span class="kb-card-dias" style="background:rgba(14,203,129,.1);color:var(--ok);">Vence en ${d}d</span>`
      : `<span class="kb-card-dias" style="background:var(--err-dim);color:var(--err);">${Math.abs(d)}d vencida</span>`;
 
    const saldoColor = st === 'pagado' ? 'var(--teal)' : st === 'vencido' ? 'var(--err)' :
                       st === 'por-vencer' ? 'var(--warn)' : 'var(--ok)';
    const canEdit = puedeHacer('cobrar','editar');
 
    const card = document.createElement('div');
    card.className = 'kb-card';
    card.innerHTML = `
      <div class="kb-card-accent" style="background:${cfg.color};"></div>
      <div class="kb-card-cliente" title="${r.cli}">${r.cli}</div>
      <div class="kb-card-folio">${r.pre || 'OPP'}-${r.folio} · ${r.nit || '—'}
        ${esCastigada(r) ? '<span class="badge-castigada" style="margin-left:4px;">⚠ Castigada</span>' : ''}
      </div>
      <div class="kb-card-saldo" style="color:${saldoColor};">${fmt(r.saldo)}</div>
      <div class="kb-card-meta">
        <span class="kb-card-venc">📅 ${fmtD(r.venc) || 'Sin fecha'}</span>
        ${diasLabel}
      </div>
      ${st !== 'pagado' ? `
      <div class="kb-card-actions">
        <button class="kb-card-btn" style="background:rgba(79,142,247,.1);color:var(--blue);
          border-color:rgba(79,142,247,.2);"
          onclick="event.stopPropagation();verResumenFactura('${r.id}','cobrar')">
          📊 Resumen
        </button>
        ${canEdit ? `<button class="kb-card-btn" style="background:rgba(14,203,129,.1);color:var(--ok);
          border-color:rgba(14,203,129,.2);"
          onclick="event.stopPropagation();openAbono('${r.id}')">
          ＋$ Abono
        </button>` : ''}
        <button class="kb-card-btn" style="background:rgba(246,165,0,.1);color:var(--warn);
          border-color:rgba(246,165,0,.2);"
          onclick="event.stopPropagation();notificarFactura('${r.id}')">
          📧 Avisar
        </button>
      </div>` : `
      <div class="kb-card-actions">
        <button class="kb-card-btn" style="background:rgba(0,212,222,.08);color:var(--teal);
          border-color:rgba(0,212,222,.2);width:100%;"
          onclick="event.stopPropagation();verResumenFactura('${r.id}','cobrar')">
          📊 Ver resumen
        </button>
      </div>`}`;
 
    card.addEventListener('click', () => verResumenFactura(r.id, 'cobrar'));
    col.appendChild(card);
  });
 
  // Actualizar contadores y totales por columna
  Object.entries(conteos).forEach(([colId, cnt]) => {
    // Buscar el contador de esa columna
    const cntMap = {
      'kb-col-aldia':     'kb-cnt-aldia',
      'kb-col-porvencer': 'kb-cnt-porvencer',
      'kb-col-vencido':   'kb-cnt-vencido',
      'kb-col-pagado':    'kb-cnt-pagado',
    };
    const cntEl = document.getElementById(cntMap[colId]);
    if (cntEl) cntEl.textContent = `${cnt} factura${cnt !== 1 ? 's' : ''}`;
 
    // Total saldo al pie de cada columna
    const col = document.getElementById(colId);
    if (col && saldos[colId] > 0) {
      const totalEl = document.createElement('div');
      totalEl.className = 'kb-col-total';
      totalEl.textContent = `Total: ${fmt(saldos[colId])}`;
      col.appendChild(totalEl);
    } else if (col && cnt === 0) {
      col.innerHTML = `<div style="text-align:center;color:var(--t3);font-size:11px;
        padding:20px 10px;font-style:italic;">Sin facturas</div>`;
    }
  });
}