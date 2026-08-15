// ══════════════════════════════════════════════════════
// importar-exportar.js
// Importación desde Excel y exportación a Excel
// para los módulos: Terceros, Por Cobrar, Por Pagar
// ══════════════════════════════════════════════════════
 
const MAX_FILAS = 500;
 
// ── Estado del modal de importación ──────────────────
let _impModulo   = '';       // 'terceros' | 'cobrar' | 'pagar'
let _impFilas    = [];       // filas parseadas con estado
let _impPagina   = 0;
const _IMP_PG    = 20;       // filas por página en la vista previa
 
// ══════════════════════════════════════════════════════
// ABRIR MODAL DE IMPORTACIÓN
// ══════════════════════════════════════════════════════
function abrirImportar(modulo) {
  _impModulo = modulo;
  _impFilas  = [];
  _impPagina = 0;
 
  const titulos = { terceros: 'Terceros', cobrar: 'Por Cobrar', pagar: 'Por Pagar' };
  document.getElementById('imp-titulo').textContent = `Importar ${titulos[modulo]}`;
  document.getElementById('imp-instruccion').textContent =
    `Descarga la plantilla, llénala y súbela. Máximo ${MAX_FILAS} filas por archivo.`;
 
  // Limpiar estado
  document.getElementById('imp-file-input').value = '';
  document.getElementById('imp-preview-area').style.display = 'none';
  document.getElementById('imp-btn-confirmar').style.display = 'none';
  document.getElementById('imp-resumen').textContent = '';
  document.getElementById('imp-progress').style.display = 'none';
 
  openM('mImportar');
}
 
// ══════════════════════════════════════════════════════
// DESCARGAR PLANTILLA
// ══════════════════════════════════════════════════════
function descargarPlantilla() {
  if (!_impModulo) return;
  const wb = XLSX.utils.book_new();
 
  const esquemas = {
    terceros: {
      headers: [
        'Razón Social *', 'NIT *', 'Tipo *', 'Régimen IVA', 'Tipo Contribuyente',
        'Responsabilidad', 'Ciudad', 'Dirección', 'Contacto', 'Teléfono', 'Email',
        'Límite Crédito', 'Plazo Crédito (días)',
        'Rte. Fuente %', 'Rte. IVA %', 'Rte. ICA %',
      ],
      ejemplo: [
        'Empresa Ejemplo S.A.S.', '900123456', 'cliente', 'Responsable de IVA', 'Gran contribuyente',
        'Responsable de IVA', 'Bogotá', 'Cra 7 # 32-15', 'Juan Pérez', '3001234567', 'contacto@empresa.com',
        '5000000', '30', '3.5', '15', '0.5',
      ],
      notas: [
        ['* Campos obligatorios'],
        ['Tipo: cliente | proveedor | ambos'],
      ],
    },
    cobrar: {
      headers: [
        'Tipo Doc *', 'Prefijo', 'No. Factura *', 'Fecha Factura *', 'Fecha Vencimiento',
        'Cliente *', 'NIT Cliente *', 'Moneda', 'Total Bruto *',
        'Rte. Fuente %', 'Rte. IVA %', 'Rte. ICA %',
        'Valor Anticipo', 'Valor Pago Total', 'Observaciones',
      ],
      ejemplo: [
        'FC', 'OPP', '001', '01-05-2026', '01-06-2026',
        'Cliente Ejemplo S.A.S.', '900123456', 'COP', '1000000',
        '3.5', '15', '0.5', '0', '0', 'Factura de servicios',
      ],
      notas: [
        ['* Campos obligatorios'],
        ['Tipo Doc: FC | FV | NC | ND'],
        ['Moneda: COP | USD | EUR'],
        ['Fechas en formato DD-MM-AAAA (ej: 25-01-2026)'],
      ],
    },
    pagar: {
      headers: [
        'Tipo Doc *', 'Referencia *', 'Fecha Factura *', 'Fecha Vencimiento',
        'Proveedor *', 'NIT Proveedor *', 'Moneda', 'Total Bruto *',
        'Rte. Fuente %', 'Rte. IVA %', 'Rte. ICA %',
        'Pagado', 'Categoría', 'Observaciones',
      ],
      ejemplo: [
        'FC', 'SERV-001', '01-05-2026', '01-06-2026',
        'Proveedor Ejemplo S.A.S.', '800987654', 'COP', '500000',
        '3.5', '0', '0', '0', 'Servicios', 'Factura de mantenimiento',
      ],
      notas: [
        ['* Campos obligatorios'],
        ['Tipo Doc: FC | FV | NC | ND'],
        ['Moneda: COP | USD | EUR'],
        ['Categoría: Servicios | Arriendo | Nómina | Impuestos | Tecnología | Otros'],
      ],
    },
  };
 
  const esq = esquemas[_impModulo];
  const data = [esq.headers, esq.ejemplo, [], ...esq.notas];
  const ws   = XLSX.utils.aoa_to_sheet(data);
 
  // Anchos de columna
  ws['!cols'] = esq.headers.map(() => ({ wch: 22 }));
 
  XLSX.utils.book_append_sheet(wb, ws, 'Plantilla');
  XLSX.writeFile(wb, `Plantilla_${_impModulo}_OppCartera.xlsx`);
  toast('Plantilla descargada ✓', 'ok');
}
 
// ══════════════════════════════════════════════════════
// LEER ARCHIVO EXCEL
// ══════════════════════════════════════════════════════
function impLeerArchivo(input) {
  const file = input.files[0];
  if (!file) return;
 
  if (!file.name.match(/\.(xlsx|xls)$/i)) {
    toast('Solo se aceptan archivos .xlsx o .xls', 'warn');
    return;
  }
 
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const wb   = XLSX.read(e.target.result, { type: 'binary', cellDates: true });
      const ws   = wb.Sheets[wb.SheetNames[0]];
      const raw  = XLSX.utils.sheet_to_json(ws, { defval: '', raw: true });
 
      if (raw.length === 0) {
        toast('El archivo no contiene datos', 'warn'); return;
      }
      if (raw.length > MAX_FILAS) {
        toast(`Máximo ${MAX_FILAS} filas por archivo. Este archivo tiene ${raw.length}.`, 'err'); return;
      }
 
      _impPagina = 0;
      _impFilas  = raw.map((row, i) => _validarFila(row, i));
      _renderPreview();
 
    } catch (err) {
      toast('Error al leer el archivo: ' + err.message, 'err');
    }
  };
  reader.readAsBinaryString(file);
}
 
// ══════════════════════════════════════════════════════
// VALIDACIÓN POR MÓDULO
// ══════════════════════════════════════════════════════
function _validarFila(row, idx) {
  const errores = [];
  const avisos  = [];
  let datos     = {};
  let accionDefault = 'importar'; // cambia a 'omitir' si hay duplicado
 
  const v  = (k) => (row[k] || '').toString().trim();
  const n  = (k) => parseFloat((row[k] || '0').toString().replace(/[^0-9.\-]/g, '')) || 0;
  const fecha = (k) => {
    const raw = row[k];
    if (raw === null || raw === undefined || raw === '') return null;

    // Caso 1: SheetJS entregó un objeto Date (con cellDates:true)
    if (raw instanceof Date && !isNaN(raw)) {
      const a = raw.getFullYear();
      const m = String(raw.getMonth() + 1).padStart(2, '0');
      const d = String(raw.getDate()).padStart(2, '0');
      return `${a}-${m}-${d}`;
    }

    // Caso 2: llegó como string — normalizar
    const s = raw.toString().trim();
    if (!s) return null;

    // Formato DD-MM-AAAA o D-M-AAAA
    if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(s)) {
      const [d, m, a] = s.split('-');
      return `${a}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
    }

    // Formato DD/MM/AAAA o D/M/AAAA
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
      const [d, m, a] = s.split('/');
      return `${a}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
    }

    // Compatibilidad: AAAA-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

    return null;
  };
 
  if (_impModulo === 'terceros') {
    const razon = v('Razón Social *') || v('Razón Social') || v('razonSocial');
    const nit   = v('NIT *') || v('NIT') || v('nit');
    const tipo  = (v('Tipo *') || v('Tipo') || v('tipo') || 'cliente').toLowerCase();
 
    if (!razon) errores.push('Razón Social requerida');
    if (!nit)   errores.push('NIT requerido');
    if (!['cliente','proveedor','ambos'].includes(tipo)) avisos.push('Tipo inválido — se usará "cliente"');
 
    const existe = DB.terceros.find(t => t.nit === nit);
    if (existe) avisos.push(`NIT ${nit} ya existe como "${existe.razonSocial}" — se preguntará si actualizar`);
 
    datos = {
      razonSocial:       razon,
      nit,
      tipo:              ['cliente','proveedor','ambos'].includes(tipo) ? tipo : 'cliente',
      regimenIva:        v('Régimen IVA') || v('Regimen IVA') || null,
      tipoContribuyente: v('Tipo Contribuyente') || null,
      responsabilidad:   v('Responsabilidad') || null,
      ciudad:            v('Ciudad') || null,
      direccion:         v('Dirección') || v('Direccion') || null,
      contacto:          v('Contacto') || null,
      telefono:          v('Teléfono') || v('Telefono') || null,
      email:             v('Email') || null,
      limiteCredito:     n('Límite Crédito') || n('Limite Credito') || null,
      plazoCredito:      n('Plazo Crédito (días)') || n('Plazo Credito (dias)') || null,
      retefuente:        n('Rte. Fuente %') || null,
      reteiva:           n('Rte. IVA %') || null,
      reteica:           n('Rte. ICA %') || null,
      activo:            true,
    };
 
  } else if (_impModulo === 'cobrar') {
    const cli   = v('Cliente *') || v('Cliente') || v('cli');
    const nit   = v('NIT Cliente *') || v('NIT Cliente') || v('nit');
    const total = n('Total Bruto *') || n('Total Bruto') || n('total');
    const folio = v('No. Factura *') || v('No. Factura') || v('folio');
    const fDate = fecha('Fecha Factura *') || fecha('Fecha Factura') || fecha('fecha');
 
    if (!cli)   errores.push('Cliente requerido');
    if (!nit)   errores.push('NIT Cliente requerido');
    if (!total) errores.push('Total Bruto requerido');
    if (!folio) errores.push('No. Factura requerido');
    if (!fDate) errores.push('Fecha Factura requerida');

    // ── Validar duplicado: folio + NIT ya existe en esta empresa ──
    if (folio && nit) {
      const duplicado = DB.cobrar.find(r =>
        r.folio === folio && r.nit === nit
      );
      if (duplicado) {
        avisos.push(`Factura ${folio} ya existe para NIT ${nit} — elige Reemplazar u Omitir`);
        accionDefault = 'omitir';
      }
    }
 
    const tercCliente = DB.terceros.find(t =>
      (t.nit === nit || t.razonSocial === cli) &&
      (t.tipo === 'cliente' || t.tipo === 'ambos')
    );
    if (!tercCliente && nit) avisos.push(`NIT ${nit} no está en Terceros — se creará automáticamente`);
 
    const pctRF = n('Rte. Fuente %');
    const pctRI = n('Rte. IVA %');
    const pctRC = n('Rte. ICA %');
    const ant   = n('Valor Anticipo');
    const pag   = n('Valor Pago Total');
    const valRF = Math.round(total * pctRF / 100);
    const valRI = Math.round(total * pctRI / 100);
    const valRC = Math.round(total * pctRC / 100);
    const neto  = total - valRF - valRI - valRC;
    const saldo = Math.max(0, neto - ant - pag);
 
    datos = {
      tipo:            v('Tipo Doc *') || v('Tipo Doc') || 'FC',
      pre:             v('Prefijo') || '',
      folio,
      fecha:           fDate,
      venc:            fecha('Fecha Vencimiento') || fecha('Vencimiento') || null,
      cli,
      nit,
      mon:             v('Moneda') || 'COP',
      total,
      vanticipo:       ant || null,
      vpago:           pag || null,
      retefuentePct:   pctRF || null,
      retefuenteVal:   valRF || null,
      reteivaP:        pctRI || null,
      retivaVal:       valRI || null,
      reteicaPct:      pctRC || null,
      reteicaVal:      valRC || null,
      neto,
      saldo,
      estado:          pag >= neto ? 'pagado' : ant > 0 ? 'anticipo' : 'pendiente',
      notas:           v('Observaciones') || '',
      enAcuerdo:       false,
    };
 
  } else if (_impModulo === 'pagar') {
    const prov  = v('Proveedor *') || v('Proveedor') || v('prov');
    const nit   = v('NIT Proveedor *') || v('NIT Proveedor') || v('nit');
    const total = n('Total Bruto *') || n('Total Bruto') || n('total');
    const ref   = v('Referencia *') || v('Referencia') || v('ref');
    const fDate = fecha('Fecha Factura *') || fecha('Fecha Factura') || fecha('fecha');
 
    if (!prov)  errores.push('Proveedor requerido');
    if (!nit)   errores.push('NIT Proveedor requerido');
    if (!total) errores.push('Total Bruto requerido');
    if (!ref)   errores.push('Referencia requerida');
    if (!fDate) errores.push('Fecha Factura requerida');

    // ── Validar duplicado: ref + NIT ya existe en esta empresa ──
    if (ref && nit) {
      const duplicado = DB.pagar.find(r =>
        r.ref === ref && r.nit === nit
      );
      if (duplicado) {
        avisos.push(`Obligación ${ref} ya existe para NIT ${nit} — elige Reemplazar u Omitir`);
        accionDefault = 'omitir';
      }
    }
 
    const tercProv = DB.terceros.find(t =>
      (t.nit === nit || t.razonSocial === prov) &&
      (t.tipo === 'proveedor' || t.tipo === 'ambos')
    );
    if (!tercProv && nit) avisos.push(`NIT ${nit} no está en Terceros — se creará automáticamente`);
 
    const pctRF = n('Rte. Fuente %');
    const pctRI = n('Rte. IVA %');
    const pctRC = n('Rte. ICA %');
    const pagado = n('Pagado');
    const valRF = Math.round(total * pctRF / 100);
    const valRI = Math.round(total * pctRI / 100);
    const valRC = Math.round(total * pctRC / 100);
    const neto  = total - valRF - valRI - valRC;
 
    datos = {
      tipo:          v('Tipo Doc *') || v('Tipo Doc') || 'FC',
      ref,
      fecha:         fDate,
      venc:          fecha('Fecha Vencimiento') || fecha('Vencimiento') || null,
      prov,
      nit,
      mon:           v('Moneda') || 'COP',
      total,
      pagado,
      retefuentePct: pctRF || null,
      retefuenteVal: valRF || null,
      reteivaP:      pctRI || null,
      retivaVal:     valRI || null,
      reteicaPct:    pctRC || null,
      reteicaVal:    valRC || null,
      neto,
      saldo:         Math.max(0, neto - pagado),
      estado:        pagado >= neto ? 'pagado' : 'pendiente',
      categoria:     v('Categoría') || v('Categoria') || '',
      notas:         v('Observaciones') || '',
      enAcuerdo:     false,
    };
  }
  
  return {
    idx:     idx + 2, // nro de fila en Excel (1=header, 2=primera fila)
    datos,
    errores,
    avisos,
    estado:  errores.length > 0 ? 'error' : avisos.length > 0 ? 'aviso' : 'ok',
    accion:  accionDefault, // 'importar' | 'omitir' | 'actualizar'
  };
}
 
// ══════════════════════════════════════════════════════
// RENDER VISTA PREVIA
// ══════════════════════════════════════════════════════
function _renderPreview() {
  const area = document.getElementById('imp-preview-area');
  area.style.display = 'block';
 
  const total = _impFilas.length;
  const ok    = _impFilas.filter(f => f.estado === 'ok').length;
  const aviso = _impFilas.filter(f => f.estado === 'aviso').length;
  const err   = _impFilas.filter(f => f.estado === 'error').length;
  const valid = _impFilas.filter(f => f.estado !== 'error').length;
 
  const duplicados = _impFilas.filter(f =>
    f.avisos.some(a => a.includes('ya existe'))
  ).length;

  document.getElementById('imp-resumen').innerHTML =
    `<span style="color:var(--ok);">🟢 ${ok} listas</span>&nbsp;&nbsp;` +
    `<span style="color:var(--warn);">🟡 ${aviso} con avisos</span>&nbsp;&nbsp;` +
    `<span style="color:var(--err);">🔴 ${err} con errores</span>&nbsp;&nbsp;` +
    `<span style="color:var(--t2);">Total: ${total} filas</span>` +
    (duplicados > 0 ? `&nbsp;&nbsp;<span style="color:var(--warn);">
      ⚠ ${duplicados} factura${duplicados > 1 ? 's' : ''} duplicada${duplicados > 1 ? 's' : ''} detectada${duplicados > 1 ? 's' : ''} — pre-seleccionadas en Omitir
    </span>` : '');

  document.getElementById('imp-btn-confirmar').style.display =
    valid > 0 ? 'inline-flex' : 'none';
  document.getElementById('imp-btn-confirmar').textContent =
    `✅ Importar ${valid} filas válidas`;
 
  _renderTablaPreview();
}
 
function _renderTablaPreview() {
  const inicio = _impPagina * _IMP_PG;
  const paginas = Math.ceil(_impFilas.length / _IMP_PG);
  const filasPag = _impFilas.slice(inicio, inicio + _IMP_PG);
 
  const cols = _columnasPrevisualizacion();
  let html = `<div style="overflow-x:auto;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <span style="font-size:11px;color:var(--t3);">
        Filas ${inicio + 1}–${Math.min(inicio + _IMP_PG, _impFilas.length)} de ${_impFilas.length}
      </span>
      <div style="display:flex;gap:6px;">
        <button class="btn btn-ghost" style="font-size:11px;padding:3px 10px;"
          onclick="_impPagAnt()" ${_impPagina === 0 ? 'disabled' : ''}>← Ant</button>
        <span style="font-size:11px;color:var(--t3);padding:0 4px;">
          Pág ${_impPagina + 1} / ${paginas || 1}
        </span>
        <button class="btn btn-ghost" style="font-size:11px;padding:3px 10px;"
          onclick="_impPagSig()" ${_impPagina >= paginas - 1 ? 'disabled' : ''}>Sig →</button>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:11px;">
      <thead>
        <tr style="background:var(--bg3);">
          <th style="padding:6px 8px;text-align:left;border-bottom:1px solid var(--border);">Fila</th>
          <th style="padding:6px 8px;text-align:left;border-bottom:1px solid var(--border);">Estado</th>
          ${cols.map(c => `<th style="padding:6px 8px;text-align:left;border-bottom:1px solid var(--border);">${c.label}</th>`).join('')}
          <th style="padding:6px 8px;text-align:left;border-bottom:1px solid var(--border);">Acción</th>
          <th style="padding:6px 8px;text-align:left;border-bottom:1px solid var(--border);">Notas</th>
        </tr>
      </thead>
      <tbody>`;
 
  filasPag.forEach((f, ri) => {
    const bg = f.estado === 'error' ? 'rgba(240,79,79,.06)' :
               f.estado === 'aviso' ? 'rgba(246,173,85,.06)' : '';
    const badge = f.estado === 'error'
      ? `<span style="color:var(--err);font-weight:600;">🔴 Error</span>`
      : f.estado === 'aviso'
      ? `<span style="color:var(--warn);font-weight:600;">🟡 Aviso</span>`
      : `<span style="color:var(--ok);font-weight:600;">🟢 OK</span>`;
 
    const notas = [...f.errores.map(e => `<span style="color:var(--err);">✘ ${e}</span>`),
                   ...f.avisos.map(a => `<span style="color:var(--warn);">⚠ ${a}</span>`)].join('<br>');
 
    const accionSel = f.estado === 'error' ? '' : `
      <select style="font-size:10px;background:var(--bg3);color:var(--t1);
        border:1px solid var(--border);border-radius:4px;padding:2px 4px;"
        onchange="_impCambiarAccion(${inicio + ri}, this.value)">
        <option value="importar" ${f.accion==='importar'?'selected':''}>Importar</option>
        ${f.avisos.some(a => a.includes('ya existe')) ? `
          <option value="actualizar" ${f.accion==='actualizar'?'selected':''}>🔄 Reemplazar</option>
        ` : ''}
        <option value="omitir" ${f.accion==='omitir'?'selected':''}>Omitir</option>
      </select>`;
 
    html += `<tr style="background:${bg};border-bottom:1px solid var(--border);">
      <td style="padding:5px 8px;color:var(--t3);">${f.idx}</td>
      <td style="padding:5px 8px;">${badge}</td>
      ${cols.map(c => `<td style="padding:5px 8px;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${f.datos[c.key] || ''}">${f.datos[c.key] || '—'}</td>`).join('')}
      <td style="padding:5px 8px;">${accionSel}</td>
      <td style="padding:5px 8px;max-width:180px;line-height:16px;">${notas || '<span style="color:var(--t3);">—</span>'}</td>
    </tr>`;
  });
 
  html += `</tbody></table></div>`;
  document.getElementById('imp-tabla-preview').innerHTML = html;
}
 
function _columnasPrevisualizacion() {
  if (_impModulo === 'terceros') return [
    { key: 'razonSocial', label: 'Razón Social' },
    { key: 'nit',         label: 'NIT' },
    { key: 'tipo',        label: 'Tipo' },
    { key: 'ciudad',      label: 'Ciudad' },
    { key: 'retefuente',  label: 'Rte.F%' },
  ];
  if (_impModulo === 'cobrar') return [
    { key: 'folio',  label: 'No. Factura' },
    { key: 'cli',    label: 'Cliente' },
    { key: 'nit',    label: 'NIT' },
    { key: 'fecha',  label: 'Fecha' },
    { key: 'total',  label: 'Total' },
    { key: 'saldo',  label: 'Saldo' },
  ];
  return [
    { key: 'ref',   label: 'Referencia' },
    { key: 'prov',  label: 'Proveedor' },
    { key: 'nit',   label: 'NIT' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'total', label: 'Total' },
    { key: 'saldo', label: 'Saldo' },
  ];
}
 
function _impCambiarAccion(idx, valor) {
  _impFilas[idx].accion = valor;
}
function _impPagAnt() { if (_impPagina > 0) { _impPagina--; _renderTablaPreview(); } }
function _impPagSig() {
  if (_impPagina < Math.ceil(_impFilas.length / _IMP_PG) - 1) {
    _impPagina++; _renderTablaPreview();
  }
}
 
// ══════════════════════════════════════════════════════
// CONFIRMAR IMPORTACIÓN
// ══════════════════════════════════════════════════════
async function confirmarImportacion() {
  const aImportar  = _impFilas.filter(f => f.accion === 'importar'  && f.estado !== 'error');
  const aActualizar = _impFilas.filter(f => f.accion === 'actualizar' && f.estado !== 'error');
 
  if (aImportar.length === 0 && aActualizar.length === 0) {
    toast('No hay filas válidas para importar', 'warn'); return;
  }
 
  const btn = document.getElementById('imp-btn-confirmar');
  btn.disabled = true;
  btn.textContent = 'Importando…';
 
  const progress = document.getElementById('imp-progress');
  progress.style.display = 'block';
 
  let ok = 0, fail = 0;
  const total = aImportar.length + aActualizar.length;
 
  try {
    // ── Crear terceros faltantes automáticamente ──────
    if (_impModulo === 'cobrar' || _impModulo === 'pagar') {
      const todos = [...aImportar, ...aActualizar];
      const nitsNuevos = new Set();
      for (const f of todos) {
        const nit  = f.datos.nit;
        const nom  = f.datos.cli || f.datos.prov;
        const tipo = _impModulo === 'cobrar' ? 'cliente' : 'proveedor';
        if (!nit) continue;
        const existe = DB.terceros.find(t => t.nit === nit) || nitsNuevos.has(nit);
        if (!existe) {
          nitsNuevos.add(nit);
          await col('terceros').add({
            nit, razonSocial: nom, tipo, activo: true,
            creadoPor: USER.email, creadoEn: new Date().toISOString(),
            updatedBy: USER.email, updatedAt: new Date().toISOString(),
          });
        }
      }
    }
 
    // ── Importar filas nuevas ────────────────────────
    for (let i = 0; i < aImportar.length; i++) {
      const f = aImportar[i];
      try {
        const obj = {
          ...f.datos,
          createdBy: USER.email,
          createdAt: new Date().toISOString(),
          updatedBy: USER.email,
          updatedAt: new Date().toISOString(),
        };
        if (_impModulo === 'terceros') {
          await col('terceros').add(obj);
        } else {
          await col(_impModulo).add(obj);
        }
        ok++;
      } catch { fail++; }
 
      // Actualizar barra de progreso
      const pct = Math.round(((i + 1) / total) * 100);
      document.getElementById('imp-progress-bar').style.width = pct + '%';
      document.getElementById('imp-progress-lbl').textContent = `${i + 1} / ${total}`;
    }
 
    // ── Actualizar filas existentes ──────────────────
    for (let i = 0; i < aActualizar.length; i++) {
      const f = aActualizar[i];
      try {
        const nit = f.datos.nit || f.datos.razonSocial;
        let docRef;
        if (_impModulo === 'terceros') {
          docRef = DB.terceros.find(t => t.nit === f.datos.nit);
        } else if (_impModulo === 'cobrar') {
          docRef = DB.cobrar.find(r => r.nit === f.datos.nit && r.folio === f.datos.folio);
        } else {
          docRef = DB.pagar.find(r => r.nit === f.datos.nit && r.ref === f.datos.ref);
        }
        if (docRef?.id) {
          await col(_impModulo === 'terceros' ? 'terceros' : _impModulo)
            .doc(docRef.id).update({
              ...f.datos,
              updatedBy: USER.email,
              updatedAt: new Date().toISOString(),
            });
          ok++;
        } else { fail++; }
      } catch { fail++; }
 
      const pct = Math.round(((aImportar.length + i + 1) / total) * 100);
      document.getElementById('imp-progress-bar').style.width = pct + '%';
      document.getElementById('imp-progress-lbl').textContent =
        `${aImportar.length + i + 1} / ${total}`;
    }
 
    // ── Auditoría ────────────────────────────────────
    await logAudit('crear', _impModulo, {
      descripcion: `Importación masiva: ${ok} registros importados desde Excel`,
    });
 
    toast(`Importación completa: ${ok} registros ✓${fail > 0 ? ` · ${fail} fallaron` : ''}`, ok > 0 ? 'ok' : 'warn');
    closeM('mImportar');
 
  } catch (e) {
    toast('Error en la importación: ' + e.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = `✅ Importar filas válidas`;
    progress.style.display = 'none';
  }
}
 
// Convierte AAAA-MM-DD → DD-MM-AAAA para mostrar al usuario
const _fmtFecha = (f) => {
  if (!f) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(f)) {
    const [a, m, d] = f.split('-');
    return `${d}-${m}-${a}`;
  }
  return f;
};
// ══════════════════════════════════════════════════════
// EXPORTAR EXCEL — por módulo
// ══════════════════════════════════════════════════════
function exportarExcelCobrar() {
  if (typeof XLSX === 'undefined') { toast('SheetJS no disponible', 'err'); return; }
  const wb  = XLSX.utils.book_new();
  const hoy = new Date().toISOString().split('T')[0];
 
  const headers = [
    'Tipo Doc', 'Prefijo', 'No. Factura', 'Fecha Factura', 'Fecha Vencimiento',
    'Cliente', 'NIT Cliente', 'Moneda', 'Total Bruto',
    'Rte. Fuente %', 'Rte. IVA %', 'Rte. ICA %',
    'Valor Anticipo', 'Valor Pago Total', 'Saldo', 'Estado', 'Observaciones',
  ];
 
  const filas = DB.cobrar.map(r => [
    r.tipo || '', r.pre || '', r.folio || '',
    _fmtFecha(r.fecha), _fmtFecha(r.venc),
    r.cli || '', r.nit || '', r.mon || 'COP',
    r.total || 0,
    r.retefuentePct || 0, r.reteivaP || 0, r.reteicaPct || 0,
    r.vanticipo || 0, r.vpago || 0, r.saldo || 0,
    r.estado || '', r.notas || '',
  ]);
 
  const ws = XLSX.utils.aoa_to_sheet([headers, ...filas]);
  ws['!cols'] = headers.map(() => ({ wch: 20 }));
  XLSX.utils.book_append_sheet(wb, ws, 'Por Cobrar');
  XLSX.writeFile(wb, `PorCobrar_${hoy}.xlsx`);
  toast('Excel Por Cobrar exportado ✓', 'ok');
  logAudit('exportar', 'cobrar', { descripcion: `Excel exportado — ${filas.length} registros` });
}
 
function exportarExcelPagar() {
  if (typeof XLSX === 'undefined') { toast('SheetJS no disponible', 'err'); return; }
  const wb  = XLSX.utils.book_new();
  const hoy = new Date().toISOString().split('T')[0];
 
  const headers = [
    'Tipo Doc', 'Referencia', 'Fecha Factura', 'Fecha Vencimiento',
    'Proveedor', 'NIT Proveedor', 'Moneda', 'Total Bruto',
    'Rte. Fuente %', 'Rte. IVA %', 'Rte. ICA %',
    'Pagado', 'Saldo', 'Categoría', 'Estado', 'Observaciones',
  ];
 
  const filas = DB.pagar.map(r => [
    r.tipo || '', r.ref || '',
    _fmtFecha(r.fecha), _fmtFecha(r.venc),
    r.prov || '', r.nit || '', r.mon || 'COP',
    r.total || 0,
    r.retefuentePct || 0, r.reteivaP || 0, r.reteicaPct || 0,
    r.pagado || 0, r.saldo || 0,
    r.categoria || '', r.estado || '', r.notas || '',
  ]);
 
  const ws = XLSX.utils.aoa_to_sheet([headers, ...filas]);
  ws['!cols'] = headers.map(() => ({ wch: 20 }));
  XLSX.utils.book_append_sheet(wb, ws, 'Por Pagar');
  XLSX.writeFile(wb, `PorPagar_${hoy}.xlsx`);
  toast('Excel Por Pagar exportado ✓', 'ok');
  logAudit('exportar', 'pagar', { descripcion: `Excel exportado — ${filas.length} registros` });
}
 
function exportarExcelTerceros() {
  if (typeof XLSX === 'undefined') { toast('SheetJS no disponible', 'err'); return; }
  const wb  = XLSX.utils.book_new();
  const hoy = new Date().toISOString().split('T')[0];
 
  const headers = [
    'Razón Social *', 'NIT *', 'Tipo *', 'Régimen IVA', 'Tipo Contribuyente',
    'Responsabilidad', 'Ciudad', 'Dirección', 'Contacto', 'Teléfono', 'Email',
    'Límite Crédito', 'Plazo Crédito (días)',
    'Rte. Fuente %', 'Rte. IVA %', 'Rte. ICA %',
  ];
 
  const filas = DB.terceros.map(t => [
    t.razonSocial || '', t.nit || '', t.tipo || 'cliente',
    t.regimenIva || '', t.tipoContribuyente || '',
    t.responsabilidad || '', t.ciudad || '', t.direccion || '',
    t.contacto || '', t.telefono || '', t.email || '',
    t.limiteCredito || 0, t.plazoCredito || 0,
    t.retefuente || 0, t.reteiva || 0, t.reteica || 0,
  ]);
 
  const ws = XLSX.utils.aoa_to_sheet([headers, ...filas]);
  ws['!cols'] = headers.map(() => ({ wch: 20 }));
  XLSX.utils.book_append_sheet(wb, ws, 'Terceros');
  XLSX.writeFile(wb, `Terceros_${hoy}.xlsx`);
  toast('Excel Terceros exportado ✓', 'ok');
  logAudit('exportar', 'terceros', { descripcion: `Excel exportado — ${filas.length} registros` });
}