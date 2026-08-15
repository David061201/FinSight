// ══════════════════════════════════════════════════════
// pagar.js — Cuentas por Pagar
// ══════════════════════════════════════════════════════
 
// ── Renderizar tabla ──────────────────────────────────
function renderPagar() {
  const q  = (document.getElementById('schPag').value || '').toLowerCase();
  const fe = document.getElementById('flPagEst').value;
 
  let rows = DB.pagar.filter(r => {
    if (q && !(r.prov || '').toLowerCase().includes(q) &&
        !(r.ref || '').includes(q) &&
        !(r.nit || '').includes(q)) return false;
    const st = getStatusPag(r);
    if (fe && st !== fe) return false;
    return true;
  });
 
  rows.sort((a, b) => {
    const ord = { vencido: 0, 'por-vencer': 1, 'al-dia': 2, 'sin-fecha': 3, pagado: 4 };
    return (ord[getStatusPag(a)] || 9) - (ord[getStatusPag(b)] || 9);
  });
 
  const canEdit = puedeHacer('pagar','editar');
 
 
  // Paginar: mostrar solo la página actual
  const rowsPag = pgSlice('pagar', rows);
 
  document.getElementById('tbPag').innerHTML = rowsPag.length === 0
    ? `<tr><td colspan="11"><div style="text-align:center;color:var(--t3);padding:30px;">Sin registros</div></td></tr>`
    : rowsPag.map(r => {
        const st = getStatusPag(r);
        const d  = daysDiff(r.venc);
        const hl = st === 'vencido' ? 'hl-err' : st === 'por-vencer' ? 'hl-warn' : '';
        return `<tr class="${hl}">
          <td>${badgePag(st)}</td>
          <td><span style="cursor:${r.docUrl ? 'pointer' : 'default'}"
            ${r.docUrl ? `onclick="viewDoc('${r.docUrl}','${r.docType || ''}','${r.docName || 'Documento'}')"` : ''}>
            ${docInd(r.docUrl)}</span></td>
          <td><span class="td-folio pagar">${r.tipo || 'SERV'}-${r.ref || '—'}</span></td>
          <td><div class="td-client">${r.prov}</div><div class="td-nit">${r.nit || '—'}</div>${r.enAcuerdo ? '<div class="badge-acuerdo">🤝 En acuerdo</div>' : ''}</td>
          <td>${fmtD(r.fecha)}</td>
          <td>${fmtD(r.venc)}</td>
          <td>${diasBadge(d)}</td>
          <td class="td-m">${fmt(r.total)}</td>
          <td class="td-m" style="color:var(--ok)">${fmt(r.pagado)}</td>
          <td class="td-m" style="color:${Number(r.saldo) > 0 ? 'var(--err)' : 'var(--ok)'}">${fmt(r.saldo)}</td>
          <td><div class="td-acts">
            <div class="act-dropdown" id="dd-pag-${r.id}">
              <button class="act-trigger" onclick="toggleActMenu('dd-pag-${r.id}')">
                ⚡ Acciones <span class="act-chevron">▼</span>
              </button>
              <div class="act-menu">
                <button class="act-menu-item" onclick="closeActMenus();verResumenFactura('${r.id}','pagar')">📊 Ver resumen factura</button>
                ${r.docUrl ? `<button class="act-menu-item" onclick="closeActMenus();viewDoc('${r.docUrl}','${r.docType || ''}','${r.docName || 'Documento'}')">📎 Ver documento</button>` : ''}
                ${canEdit ? `<button class="act-menu-item" onclick="closeActMenus();editPag('${r.id}')">✏️ Editar</button>` : ''}
                ${puedeHacer('pagar','pagos') ? `<button class="act-menu-item" onclick="closeActMenus();openPagoReg('${r.id}')">✓$ Registrar pago</button>` : ''}
                ${getStatusPag(r) !== 'pagado' ? `<button class="act-menu-item" onclick="closeActMenus();openAcuerdoPag('${r.id}')">🤝 Acuerdo de pago</button>` : ''}
                <button class="act-menu-item" onclick="closeActMenus();verAbonosPagar('${r.id}')">📋 Ver pagos</button>
                ${puedeHacer('pagar','eliminar') ? `<div class="act-menu-sep"></div><button class="act-menu-item act-del" onclick="closeActMenus();delPag('${r.id}')">🗑 Eliminar</button>` : ''}
              </div>
            </div>
          </div></td>
        </tr>`;
      }).join('');
 
  const totSaldo = rows.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const totTotal = rows.reduce((s, r) => s + (Number(r.total) || 0), 0);
  document.getElementById('pag-cnt').textContent = `${rows.length} de ${DB.pagar.length}`;
  document.getElementById('pag-totals').innerHTML =
    `<span style="color:var(--t3);">Total: <strong style="color:var(--t0);font-family:'Outfit',sans-serif;">${fmt(totTotal)}</strong></span>
     <span style="color:var(--t3);">Pendiente: <strong style="color:${totSaldo > 0 ? 'var(--err)' : 'var(--ok)'};font-family:'Outfit',sans-serif;">${fmt(totSaldo)}</strong></span>`;
 
  // Controles de paginación
  pgRender('pag-pagination', 'pagar', rows.length, 'renderPagar');

  if (_pagView === 'kanban') renderKanbanPagar();
}
 
// ── Abrir modal nueva / editar ────────────────────────
function openPagModal(r = null) {
  if (!puedeHacer('pagar','crear')) { toast('Sin permiso', 'warn'); return; }
 
  document.getElementById('mPagTitle').textContent = r ? 'Editar Obligación' : 'Nueva Obligación';
  const t   = toStr(todayD());
  const d15 = new Date(todayD());
  if (d15.getDate() > 15) d15.setMonth(d15.getMonth() + 1);
  d15.setDate(CFG.p1 || 15);
 
  pendingFile.pag = null;
  aiData.pag      = null;
  document.getElementById('docPreviewPag').innerHTML    = '';
  document.getElementById('aiPanelPag').style.display   = 'none';
  document.getElementById('filePag').value              = '';
 
  document.getElementById('pag-id').value    = r?.id || '';
  document.getElementById('pag-tipo').value  = r?.tipo || 'SERV';
  document.getElementById('pag-ref').value   = r?.ref || '';
  document.getElementById('pag-nit').value   = r?.nit || '';
  document.getElementById('pag-prov').value  = r?.prov || '';
  document.getElementById('pag-fecha').value = r?.fecha || t;
  document.getElementById('pag-venc').value  = r?.venc || toStr(d15);
  document.getElementById('pag-total').value = r?.total || '';
  const tercero = DB.terceros.find(t => t.nit === (r?.nit || '') &&
  (t.tipo === 'proveedor' || t.tipo === 'ambos'));
 
  document.getElementById('pag-retefuente-pct').value =
    r?.retefuentePct ?? tercero?.retefuente ?? '';
  document.getElementById('pag-reteiva-pct').value =
    r?.reteivaP ?? tercero?.reteiva ?? '';
  document.getElementById('pag-reteica-pct').value =
    r?.reteicaPct ?? tercero?.reteica ?? '';
  document.getElementById('pag-pagado').value = r?.pagado || '0';
  document.getElementById('pag-saldo').value = r?.saldo || '';
  document.getElementById('pag-est').value   = r?.estado || 'pendiente';
  document.getElementById('pag-notas').value = r?.notas || '';
 
  if (r?.docUrl) {
    document.getElementById('docPreviewPag').innerHTML = `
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
 
  // ── Bloquear campos no editables en modo edición ──────
  const camposBloqueadosPag = [
    'pag-total', 'pag-retefuente-pct', 'pag-reteiva-pct', 'pag-reteica-pct',
    'pag-pagado'
  ];
  camposBloqueadosPag.forEach(id => {
    const inp = document.getElementById(id);
    if (!inp) return;
    if (r) {
      inp.readOnly = true;
      inp.style.opacity       = '0.5';
      inp.style.cursor        = 'not-allowed';
      inp.style.pointerEvents = 'none';
    } else {
      inp.readOnly = false;
      inp.style.opacity       = '';
      inp.style.cursor        = '';
      inp.style.pointerEvents = '';
    }
  });
 
  openM('mPag');
}
 
function editPag(id) {
  const r = DB.pagar.find(x => x.id === id);
  if (r) openPagModal(r);
}
 
// ── Calcular saldo ────────────────────────────────────
function calcPag() {
  const total = +document.getElementById('pag-total').value || 0;
  const pctRF = +document.getElementById('pag-retefuente-pct').value || 0;
  const pctRI = +document.getElementById('pag-reteiva-pct').value || 0;
  const pctRC = +document.getElementById('pag-reteica-pct').value || 0;
 
  const valRF = Math.round(total * pctRF / 100);
  const valRI = Math.round(total * pctRI / 100);
  const valRC = Math.round(total * pctRC / 100);
  const neto  = total - valRF - valRI - valRC;
 
  document.getElementById('pag-retefuente-val').value = valRF > 0 ? fmt(valRF) : '';
  document.getElementById('pag-reteiva-val').value    = valRI > 0 ? fmt(valRI) : '';
  document.getElementById('pag-reteica-val').value    = valRC > 0 ? fmt(valRC) : '';
  document.getElementById('pag-neto').value           = fmt(neto);
 
  const pagado = +document.getElementById('pag-pagado').value || 0;
  document.getElementById('pag-saldo').value = Math.max(0, neto - pagado);
}
 
// ── Guardar obligación ────────────────────────────────
async function savePag() {
  if (!document.getElementById('pag-prov').value) {
    toast('El proveedor es requerido', 'err');
    return;
  }
  // ── Validar que el proveedor exista en el maestro de terceros ────────
  const nitPagGuardar  = document.getElementById('pag-nit').value.trim();
  const nomPagGuardar  = document.getElementById('pag-prov').value.trim();
  const tercPagGuardar = DB.terceros.find(t =>
    (t.nit === nitPagGuardar || t.razonSocial === nomPagGuardar) &&
    (t.tipo === 'proveedor' || t.tipo === 'ambos')
  );
  if (!tercPagGuardar) {
    toast(`"${nomPagGuardar}" no está registrado como proveedor en el maestro de Terceros. Regístralo primero.`, 'err');
    return;
  }
  const id     = document.getElementById('pag-id').value;
  const total  = +document.getElementById('pag-total').value || 0;
  const pagado = +document.getElementById('pag-pagado').value || 0;
  const pctRF = +document.getElementById('pag-retefuente-pct').value || 0;
  const pctRI = +document.getElementById('pag-reteiva-pct').value || 0;
  const pctRC = +document.getElementById('pag-reteica-pct').value || 0;
  const valRF = Math.round(total * pctRF / 100);
  const valRI = Math.round(total * pctRI / 100);
  const valRC = Math.round(total * pctRC / 100);
  const neto  = total - valRF - valRI - valRC;
  const docId  = id || uuid();
  let docInfo  = {};
 
  if (pendingFile.pag) {
    toast('Subiendo documento…', 'info');
    const uploaded = await uploadDocToStorage(pendingFile.pag, 'pagar', docId);
    if (uploaded) {
      docInfo = { docUrl: uploaded.url, docPath: uploaded.path, docName: uploaded.name, docType: uploaded.type };
    } else {
      toast('No se pudo subir el archivo. Guarda el registro sin documento.', 'warn');
    }
  }
 
  const obj = {
    tipo:      document.getElementById('pag-tipo').value,
    ref:       document.getElementById('pag-ref').value,
    nit:       document.getElementById('pag-nit').value,
    prov:      document.getElementById('pag-prov').value,
    fecha:     document.getElementById('pag-fecha').value,
    venc:      document.getElementById('pag-venc').value,
    total,
    pagado,
    retefuentePct: pctRF || null,
    retefuenteVal: valRF || null,
    reteivaP:     pctRI || null,
    retivaVal:    valRI || null,
    reteicaPct:   pctRC || null,
    reteicaVal:   valRC || null,
    neto:         neto,
    saldo:     Math.max(0, neto - pagado),
    estado:    document.getElementById('pag-est').value,
    notas:     document.getElementById('pag-notas').value,
    ...docInfo,
    updatedBy: USER.email,
    updatedAt: new Date().toISOString(),
  };
 
  try {
    if (id) {
      await col('pagar').doc(id).update(obj);
      toast('Actualizado ✓', 'ok');
      await logAudit('editar', 'pagar', {
        folio: obj.ref, pre: obj.tipo, proveedor: obj.prov,
        descripcion: `Total: ${fmt(obj.total)} · Saldo: ${fmt(obj.saldo)}`,
      });
    } else {
      await col('pagar').doc(docId).set({ ...obj, createdBy: USER.email, createdAt: new Date().toISOString() });
      toast('Obligación registrada ✓', 'ok');
      await logAudit('crear', 'pagar', {
        folio: obj.ref, pre: obj.tipo, proveedor: obj.prov,
        monto: obj.total,
        descripcion: `Vence: ${obj.venc || '—'}`,
      });
    }
    closeM('mPag');
    pendingFile.pag = null;
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
 
// ── Eliminar obligación ───────────────────────────────
async function delPag(id) {
  if (!puedeHacer('pagar','eliminar')) { toast('Sin permiso', 'warn'); return; }
  const r = DB.pagar.find(x => x.id === id);
  confirmarEliminacion({
    titulo:      '¿Eliminar obligación?',
    descripcion: `${r?.tipo || 'SERV'}-${r?.ref || '—'} · ${r?.prov} · ${fmt(r?.total)}`,
    advertencia: 'Se eliminará el registro del proveedor. Esta acción no se puede deshacer.',
    onConfirm:   async () => {
      await col('pagar').doc(id).delete();
      toast('Obligación eliminada', 'info');
      await logAudit('eliminar', 'pagar', {
        folio: r?.ref, pre: r?.tipo, proveedor: r?.prov,
        monto: r?.total,
        descripcion: `Saldo era: ${fmt(r?.saldo)}`,
      });
    }
  });
}
 
// ══════════════════════════════════════════════════════
// Registro de pago a proveedor
// ══════════════════════════════════════════════════════
let pagoTarget = null;
 
function openPagoReg(id) {
  pagoTarget = DB.pagar.find(x => x.id === id);
  if (!pagoTarget) return;
 
  document.getElementById('pr-id').value    = id;
  document.getElementById('pr-fecha').value = toStr(todayD());
  document.getElementById('pr-monto').value = pagoTarget.saldo || '';
  document.getElementById('pr-ref').value   = '';
  document.getElementById('pr-info').innerHTML =
    `<strong style="color:var(--t0);">${pagoTarget.prov}</strong><br>
     <span style="color:var(--t3);">Ref: ${pagoTarget.ref || '—'} · Total: ${fmt(pagoTarget.total)}</span><br>
     <span style="color:var(--err);">Saldo pendiente: ${fmt(pagoTarget.saldo)}</span>`;
 
  openM('mPagoReg');
}
 
async function savePagoReg() {
  if (!pagoTarget) return;
  const m = +document.getElementById('pr-monto').value || 0;
  if (m <= 0) { toast('Monto inválido', 'err'); return; }
 
  const nuevoPagado = (Number(pagoTarget.pagado) || 0) + m;
  const nuevoSaldo  = Math.max(0, (Number(pagoTarget.total) || 0) - nuevoPagado);
 
  await col('pagar').doc(pagoTarget.id).update({
    pagado:    nuevoPagado,
    saldo:     nuevoSaldo,
    estado:    nuevoSaldo <= 0 ? 'pagado' : 'parcial',
    updatedBy: USER.email,
    updatedAt: new Date().toISOString(),
  });
 
  toast(`Pago de ${fmt(m)} registrado ✓`, 'ok');
  await logAudit('pago', 'pagar', {
    folio:       pagoTarget.ref,
    pre:         pagoTarget.tipo,
    proveedor:   pagoTarget.prov,
    monto:       m,
    descripcion: `Nuevo saldo: ${fmt(nuevoSaldo)}`,
  });
  closeM('mPagoReg');
}
 
// ── Ver historial de pagos a proveedor ────────────────
async function verAbonosPagar(facturaId) {
  const factura = DB.pagar.find(r => r.id === facturaId);
  if (!factura) return;
 
  const html = `
    <div style="margin-bottom:12px;">
      <strong style="color:var(--t0);">${factura.prov}</strong>
      <span style="color:var(--t3);font-size:12px;margin-left:8px;">
        ${factura.tipo || 'SERV'}-${factura.ref || '—'} · Total: ${fmt(factura.total)}
      </span>
    </div>
    <div style="padding:10px;background:var(--bg3);border-radius:var(--r2);">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
        <span style="font-size:12px;color:var(--t3);">Total factura:</span>
        <strong style="font-family:'Outfit',sans-serif;">${fmt(factura.total)}</strong>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
        <span style="font-size:12px;color:var(--t3);">Total pagado:</span>
        <strong style="font-family:'Outfit',sans-serif;color:var(--ok);">
          ${fmt(factura.pagado)}
        </strong>
      </div>
      <div style="border-top:1px solid var(--border);margin-top:8px;padding-top:8px;
        display:flex;justify-content:space-between;">
        <span style="font-size:13px;color:var(--t2);">Saldo pendiente:</span>
        <strong style="font-family:'Outfit',sans-serif;font-size:15px;
          color:${Number(factura.saldo) > 0 ? 'var(--err)' : 'var(--ok)'};">
          ${fmt(factura.saldo)}
        </strong>
      </div>
    </div>
    ${factura.estado === 'pagado'
      ? `<div style="margin-top:10px;text-align:center;color:var(--ok);font-size:13px;">
           ✅ Obligación pagada completamente</div>`
      : factura.estado === 'parcial'
      ? `<div style="margin-top:10px;padding:8px;background:var(--warn-dim);
           border-radius:var(--r);color:var(--warn);font-size:12px;">
           ⚠ Pago parcial — quedan ${fmt(factura.saldo)} pendientes</div>`
      : ''}`;
 
  document.getElementById('mDocTitle').textContent = 'Detalle de pagos';
  document.getElementById('docViewerContent').innerHTML =
    `<div style="padding:16px;">${html}</div>`;
  document.getElementById('docDownloadLink').style.display = 'none';
  openM('mDocViewer');
}
 
// ══════════════════════════════════════════════════════
// VISTA KANBAN — Por Pagar
// ══════════════════════════════════════════════════════
 
let _pagView = 'tabla';
 
function setPagView(view) {
  _pagView = view;
  document.querySelectorAll('#pagViewToggle .tbtn').forEach(b => {
    b.classList.toggle('active', b.dataset.view === view);
  });
  const tableWrap = document.querySelector('#tab-pagar .table-wrap');
  const kanbanWrap = document.getElementById('pagKanban');
  if (tableWrap) tableWrap.style.display = view === 'tabla' ? '' : 'none';
  if (kanbanWrap) kanbanWrap.style.display = view === 'kanban' ? '' : 'none';
  if (view === 'kanban') renderKanbanPagar();
}
 
function renderKanbanPagar() {
  const q  = (document.getElementById('schPag').value || '').toLowerCase();
  const fe = document.getElementById('flPagEst').value;
 
  let rows = DB.pagar.filter(r => {
    if (q && !(r.prov || '').toLowerCase().includes(q) &&
        !(r.ref || '').includes(q) &&
        !(r.nit || '').includes(q)) return false;
    if (fe) { const st = getStatusPag(r); if (st !== fe) return false; }
    return true;
  });
 
  const colMap = {
    'al-dia':     { col: 'pkb-col-aldia',    cnt: 'pkb-cnt-aldia',    color: 'var(--ok)'   },
    'por-vencer': { col: 'pkb-col-porvencer', cnt: 'pkb-cnt-porvencer', color: 'var(--warn)' },
    'vencido':    { col: 'pkb-col-vencido',  cnt: 'pkb-cnt-vencido',  color: 'var(--err)'  },
    'pagado':     { col: 'pkb-col-pagado',   cnt: 'pkb-cnt-pagado',   color: 'var(--teal)' },
    'sin-fecha':  { col: 'pkb-col-aldia',    cnt: 'pkb-cnt-aldia',    color: 'var(--t3)'   },
  };
 
  ['pkb-col-aldia','pkb-col-porvencer','pkb-col-vencido','pkb-col-pagado'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '';
  });
 
  const conteos = { 'pkb-col-aldia': 0, 'pkb-col-porvencer': 0, 'pkb-col-vencido': 0, 'pkb-col-pagado': 0 };
  const saldos  = { 'pkb-col-aldia': 0, 'pkb-col-porvencer': 0, 'pkb-col-vencido': 0, 'pkb-col-pagado': 0 };
 
  const canEdit = puedeHacer('pagar','editar');
 
  rows.forEach(r => {
    const st  = getStatusPag(r);
    const cfg = colMap[st] || colMap['al-dia'];
    const col = document.getElementById(cfg.col);
    if (!col) return;
 
    conteos[cfg.col]++;
    saldos[cfg.col] += Number(r.saldo || 0);
 
    const d         = daysDiff(r.venc);
    const diasLabel = d === null ? '' : d >= 0
      ? `<span class="kb-card-dias" style="background:rgba(14,203,129,.1);color:var(--ok);">Vence en ${d}d</span>`
      : `<span class="kb-card-dias" style="background:var(--err-dim);color:var(--err);">${Math.abs(d)}d vencida</span>`;
 
    const saldoColor = st === 'pagado'     ? 'var(--teal)' :
                       st === 'vencido'    ? 'var(--err)'  :
                       st === 'por-vencer' ? 'var(--warn)' : 'var(--ok)';
 
    const card = document.createElement('div');
    card.className = 'kb-card';
    card.innerHTML = `
      <div class="kb-card-accent" style="background:${cfg.color};"></div>
      <div class="kb-card-cliente" title="${r.prov}">${r.prov}</div>
      <div class="kb-card-folio">${r.tipo || 'SERV'}-${r.ref || '—'} · ${r.nit || '—'}
        ${r.enAcuerdo ? '<span class="badge-acuerdo" style="margin-left:4px;">🤝</span>' : ''}
        ${r.categoria ? `<span style="font-size:9px;color:var(--t3);"> · ${r.categoria}</span>` : ''}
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
          onclick="event.stopPropagation();verResumenFactura('${r.id}','pagar')">
          📊 Resumen
        </button>
        ${canEdit ? `<button class="kb-card-btn" style="background:rgba(14,203,129,.1);color:var(--ok);
          border-color:rgba(14,203,129,.2);"
          onclick="event.stopPropagation();openPagoReg('${r.id}')">
          ✓$ Pagar
        </button>` : ''}
        <button class="kb-card-btn" style="background:rgba(124,111,255,.1);color:var(--pay);
          border-color:rgba(124,111,255,.2);"
          onclick="event.stopPropagation();openAcuerdoPag('${r.id}')">
          🤝 Acuerdo
        </button>
      </div>` : `
      <div class="kb-card-actions">
        <button class="kb-card-btn" style="background:rgba(0,212,222,.08);color:var(--teal);
          border-color:rgba(0,212,222,.2);width:100%;"
          onclick="event.stopPropagation();verResumenFactura('${r.id}','pagar')">
          📊 Ver resumen
        </button>
      </div>`}`;
 
    card.addEventListener('click', () => verResumenFactura(r.id, 'pagar'));
    col.appendChild(card);
  });
 
  // Contadores y totales
  const cntMap = {
    'pkb-col-aldia':     'pkb-cnt-aldia',
    'pkb-col-porvencer': 'pkb-cnt-porvencer',
    'pkb-col-vencido':   'pkb-cnt-vencido',
    'pkb-col-pagado':    'pkb-cnt-pagado',
  };
  Object.entries(conteos).forEach(([colId, cnt]) => {
    const cntEl = document.getElementById(cntMap[colId]);
    if (cntEl) cntEl.textContent = `${cnt} obligación${cnt !== 1 ? 'es' : ''}`;
    const col = document.getElementById(colId);
    if (col && saldos[colId] > 0) {
      const totalEl = document.createElement('div');
      totalEl.className = 'kb-col-total';
      totalEl.textContent = `Total: ${fmt(saldos[colId])}`;
      col.appendChild(totalEl);
    } else if (col && cnt === 0) {
      col.innerHTML = `<div style="text-align:center;color:var(--t3);font-size:11px;
        padding:20px 10px;font-style:italic;">Sin obligaciones</div>`;
    }
  });
}
 
// ══════════════════════════════════════════════════════
// ACUERDOS DE PAGO — Por Pagar
// Reutiliza el modal mAcuerdo con adaptación para pagar
// ══════════════════════════════════════════════════════
 
let _acPagFactura = null;
 
async function openAcuerdoPag(facturaId) {
  const r = DB.pagar.find(f => f.id === facturaId);
  if (!r) return;
  _acPagFactura = r;
 
  // Reconfigurar el modal genérico para pagar
  document.getElementById('ac-facturaId').value  = facturaId;
  document.getElementById('ac-monto').value       = r.saldo || '';
  document.getElementById('ac-cuotas').value      = '';
  document.getElementById('ac-frecuencia').value  = 'mensual';
  document.getElementById('ac-obs').value         = '';
  document.getElementById('ac-fechaInicio').value = new Date().toISOString().split('T')[0];
  document.getElementById('ac-preview').style.display = 'none';
  document.getElementById('ac-form').style.display    = '';
  document.getElementById('ac-historial-wrap').style.display = 'none';
  document.getElementById('ac-btn-save').style.display = '';
 
  // Marcar que este acuerdo es de PAGAR (para que saveAcuerdo sepa)
  document.getElementById('ac-facturaId').dataset.origen = 'pagar';
 
  document.getElementById('ac-info').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;">
      <div>
        <div style="font-size:14px;font-weight:700;color:var(--t0);">${r.prov}</div>
        <div style="font-size:11px;color:var(--t3);margin-top:2px;">
          ${r.tipo || 'SERV'}-${r.ref || '—'} · NIT ${r.nit || '—'} · Vence: ${fmtD(r.venc)}
          ${r.categoria ? ` · ${r.categoria}` : ''}
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:10px;color:var(--t3);">Saldo pendiente</div>
        <div style="font-size:18px;font-weight:800;font-family:'Outfit',sans-serif;
          color:var(--err);">${fmt(r.saldo)}</div>
      </div>
    </div>`;
 
  openM('mAcuerdo');
  await _cargarHistorialAcuerdosPag(facturaId);
}
 
async function _cargarHistorialAcuerdosPag(facturaId) {
  try {
    const snap = await col('pagar').doc(facturaId)
      .collection('acuerdos').orderBy('creadoEn', 'desc').get();
    if (snap.empty) return;
 
    const histWrap = document.getElementById('ac-historial-wrap');
    const histEl   = document.getElementById('ac-historial');
    histWrap.style.display = '';
    document.getElementById('ac-btn-save').style.display = 'none';
    document.getElementById('ac-form').style.display     = 'none';
 
    histEl.innerHTML = snap.docs.map(d => {
      const a         = d.data();
      const cumplidas = (a.cuotas || []).filter(c => c.pagada).length;
      const total     = (a.cuotas || []).length;
      const pct       = total > 0 ? Math.round(cumplidas / total * 100) : 0;
      const stColor   = a.estado === 'cumplido' ? 'var(--ok)' : a.estado === 'incumplido' ? 'var(--err)' : 'var(--blue)';
 
      return `
        <div style="background:var(--bg3);border-radius:var(--r2);padding:14px;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;
            margin-bottom:10px;flex-wrap:wrap;gap:6px;">
            <div>
              <div style="font-size:13px;font-weight:700;color:var(--t0);">
                ${a.numCuotas} cuotas · ${a.frecuencia} · ${fmt(a.monto)}</div>
              <div style="font-size:11px;color:var(--t3);margin-top:2px;">
                Desde ${fmtD(a.fechaInicio)} · Creado por ${a.creadoPor}</div>
              ${a.obs ? `<div style="font-size:11px;color:var(--t2);margin-top:4px;font-style:italic;">"${a.obs}"</div>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="font-size:11px;font-weight:700;color:${stColor};background:${stColor}18;border-radius:5px;padding:2px 8px;">${a.estado}</span>
              ${a.estado === 'vigente' ? `<button onclick="_eliminarAcuerdoPag('${facturaId}','${d.id}')"
                style="background:var(--err-dim);color:var(--err);border:1px solid rgba(240,79,79,.2);
                padding:3px 8px;border-radius:5px;cursor:pointer;font-size:11px;">🗑</button>` : ''}
            </div>
          </div>
          <div style="margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:5px;">
              <span style="font-size:11px;color:var(--t3);">${cumplidas}/${total} cuotas pagadas</span>
              <span style="font-size:11px;font-weight:700;color:${pct>=100?'var(--ok)':pct>=50?'var(--blue)':'var(--warn)'};">${pct}%</span>
            </div>
            <div style="height:6px;background:var(--bg4);border-radius:3px;overflow:hidden;">
              <div style="height:100%;width:${pct}%;background:var(--ok);border-radius:3px;transition:.4s;"></div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${(a.cuotas || []).map((c, i) => {
              const hoy = new Date().toISOString().split('T')[0];
              const vencida = !c.pagada && c.fecha < hoy;
              return `<div style="display:flex;align-items:center;gap:8px;padding:7px 10px;
                background:${c.pagada?'rgba(14,203,129,.06)':vencida?'rgba(240,79,79,.06)':'var(--bg2)'};
                border-radius:7px;border:1px solid ${c.pagada?'rgba(14,203,129,.15)':vencida?'rgba(240,79,79,.15)':'var(--border)'};">
                <div style="width:22px;height:22px;border-radius:50%;flex-shrink:0;display:flex;
                  align-items:center;justify-content:center;font-size:11px;
                  background:${c.pagada?'var(--ok)':vencida?'var(--err)':'var(--bg4)'};
                  color:${c.pagada||vencida?'#fff':'var(--t3)'};">
                  ${c.pagada?'✓':vencida?'!':i+1}</div>
                <div style="flex:1;">
                  <div style="font-size:11px;color:var(--t2);">Cuota ${i+1}</div>
                  <div style="font-size:10px;color:var(--t3);">📅 ${fmtD(c.fecha)}
                    ${vencida?'<span style="color:var(--err);font-weight:600;"> · Vencida</span>':''}
                    ${c.pagada?`<span style="color:var(--ok);"> · Pagada ${c.fechaPago?fmtD(c.fechaPago):''}</span>`:''}
                  </div>
                </div>
                <div style="font-size:13px;font-weight:700;font-family:'Outfit',sans-serif;
                  color:${c.pagada?'var(--ok)':vencida?'var(--err)':'var(--t1)'};">${fmt(c.monto)}</div>
                ${!c.pagada?`<button onclick="_marcarCuotaPagadaPag('${facturaId}','${d.id}',${i})"
                  style="background:rgba(14,203,129,.1);color:var(--ok);border:1px solid rgba(14,203,129,.25);
                  padding:3px 8px;border-radius:5px;cursor:pointer;font-size:10px;font-weight:600;white-space:nowrap;">
                  ✓ Pagar</button>`:''}
              </div>`;
            }).join('')}
          </div>
        </div>`;
    }).join('');
  } catch (e) { console.error(e); }
}
 
async function _marcarCuotaPagadaPag(facturaId, acuerdoId, cuotaIdx) {
  try {
    const snap = await col('pagar').doc(facturaId)
      .collection('acuerdos').doc(acuerdoId).get();
    if (!snap.exists) return;
 
    const acuerdo = snap.data();
    const cuotas  = [...(acuerdo.cuotas || [])];
    cuotas[cuotaIdx] = {
      ...cuotas[cuotaIdx],
      pagada:    true,
      fechaPago: new Date().toISOString().split('T')[0],
      pagadoPor: USER.email,
    };
    const todasPagadas = cuotas.every(c => c.pagada);
 
    await col('pagar').doc(facturaId)
      .collection('acuerdos').doc(acuerdoId)
      .update({ cuotas, estado: todasPagadas ? 'cumplido' : 'vigente' });
 
    // Actualizar saldo de la obligación
    const montoCuota = cuotas[cuotaIdx].monto;
    const factura    = DB.pagar.find(r => r.id === facturaId);
    if (factura) {
      const nuevoPagado = (Number(factura.pagado) || 0) + montoCuota;
      const nuevoSaldo  = Math.max(0, (Number(factura.neto || factura.total) || 0) - nuevoPagado);
      await col('pagar').doc(facturaId).update({
        pagado:    nuevoPagado,
        saldo:     nuevoSaldo,
        estado:    nuevoSaldo <= 0 ? 'pagado' : 'parcial',
        updatedBy: USER.email,
        updatedAt: new Date().toISOString(),
      });
    }
 
    await logAudit('pago', 'pagar', {
      folio:       `${factura?.tipo || 'SERV'}-${factura?.ref || ''}`,
      proveedor:   factura?.prov,
      monto:       montoCuota,
      descripcion: `Cuota ${cuotaIdx + 1} de acuerdo de pago`,
    });
 
    toast(`Cuota ${cuotaIdx + 1} pagada ✓`, 'ok');
    renderPagar();
    await _cargarHistorialAcuerdosPag(facturaId);
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
 
function _eliminarAcuerdoPag(facturaId, acuerdoId) {
  confirmarEliminacion({
    titulo:      '¿Eliminar acuerdo de pago?',
    descripcion: 'Se eliminará el plan de cuotas. Los pagos ya registrados no se revierten.',
    advertencia: 'Esta acción no se puede deshacer.',
    onConfirm:   async () => {
      await col('pagar').doc(facturaId)
        .collection('acuerdos').doc(acuerdoId).delete();
      const restantes = await col('pagar').doc(facturaId)
        .collection('acuerdos').where('estado', '==', 'vigente').get();
      if (restantes.empty) {
        await col('pagar').doc(facturaId).update({ enAcuerdo: false });
      }
      toast('Acuerdo eliminado', 'info');
      renderPagar();
      await _cargarHistorialAcuerdosPag(facturaId);
      document.getElementById('ac-form').style.display = '';
    },
  });
}