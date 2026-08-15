// ══════════════════════════════════════════════════════
// ai.js — Extracción IA (Claude API) + Firebase Storage
// ══════════════════════════════════════════════════════

// ── Drag & Drop handlers ──────────────────────────────
function dragOver(e, zoneId) {
  e.preventDefault();
  document.getElementById(zoneId).classList.add('drag');
}

function dragLeave(zoneId) {
  document.getElementById(zoneId).classList.remove('drag');
}

function dropFile(e, tipo) {
  e.preventDefault();
  const zoneId = tipo === 'cob' ? 'uploadZoneCob' : 'uploadZonePag';
  document.getElementById(zoneId).classList.remove('drag');
  const file = e.dataTransfer?.files[0];
  if (file) processFile(file, tipo);
}

function handleFile(input, tipo) {
  const file = input.files[0];
  if (file) processFile(file, tipo);
}

// ── Procesar archivo seleccionado ─────────────────────
async function processFile(file, tipo) {
  const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
  if (!validTypes.includes(file.type)) {
    toast('Formato no válido. Usa PDF, PNG, JPG o WEBP', 'err');
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    toast('El archivo es muy grande (máx 10MB)', 'err');
    return;
  }

  pendingFile[tipo] = file;
  showDocPreview(file, tipo);

  await extractWithAI(file, tipo);
}

// ── Vista previa del documento ────────────────────────
function showDocPreview(file, tipo) {
  const suffix    = tipo === 'cob' ? 'Cob' : 'Pag';
  const container = document.getElementById(`docPreview${suffix}`);
  const isPDF     = file.type === 'application/pdf';
  const url       = URL.createObjectURL(file);
  const sizeKB    = (file.size / 1024).toFixed(0);

  container.innerHTML = `
    <div class="doc-preview">
      <div class="doc-preview-hd">
        <div class="doc-thumb">${isPDF ? '📄' : '🖼️'}</div>
        <div class="doc-info">
          <div class="doc-name">${file.name}</div>
          <div class="doc-size">${sizeKB} KB · ${file.type.split('/')[1].toUpperCase()}</div>
        </div>
        <div class="doc-actions">
          <button class="btn btn-sm btn-ghost"
            onclick="previewDoc('${url}','${file.type}','${file.name}')">👁 Ver</button>
          <button class="btn btn-sm btn-del"
            onclick="clearDoc('${tipo}')">✕</button>
        </div>
      </div>
      ${!isPDF
        ? `<img src="${url}" style="width:100%;max-height:180px;object-fit:contain;border-radius:8px;background:var(--bg1);">`
        : `<div style="background:var(--bg1);border-radius:8px;padding:20px;text-align:center;color:var(--t3);font-size:12px;">
             📄 PDF adjunto — listo para subir
           </div>`
      }
    </div>`;
}

// ── Limpiar documento seleccionado ────────────────────
function clearDoc(tipo) {
  const suffix = tipo === 'cob' ? 'Cob' : 'Pag';
  pendingFile[tipo] = null;
  aiData[tipo]      = null;
  document.getElementById(`docPreview${suffix}`).innerHTML  = '';
  document.getElementById(`aiPanel${suffix}`).style.display = 'none';
  document.getElementById(tipo === 'cob' ? 'fileCob' : 'filePag').value = '';
}

// ── Vista previa en modal ─────────────────────────────
function previewDoc(url, mimeType, name) {
  const isPDF = mimeType === 'application/pdf';
  document.getElementById('mDocTitle').textContent = name;
  document.getElementById('docViewerContent').innerHTML = isPDF
    ? `<iframe src="${url}" style="width:100%;height:55vh;border:none;border-radius:8px;"></iframe>`
    : `<img src="${url}" style="max-width:100%;max-height:60vh;object-fit:contain;border-radius:8px;">`;
  document.getElementById('docDownloadLink').href     = url;
  document.getElementById('docDownloadLink').download = name;
  openM('mDocViewer');
}

function viewDoc(url, type, name) {
  if (!url) return;
  document.getElementById('mDocTitle').textContent = name || 'Documento';
  const isPDF = type.includes('pdf') || url.includes('.pdf');
  document.getElementById('docViewerContent').innerHTML = isPDF
    ? `<iframe src="${url}" style="width:100%;height:55vh;border:none;border-radius:8px;"></iframe>`
    : `<img src="${url}" style="max-width:100%;max-height:60vh;object-fit:contain;border-radius:8px;">`;
  document.getElementById('docDownloadLink').href = url;
  document.getElementById('docDownloadLink').style.display = 'inline-flex'; // mostrar solo aquí
  openM('mDocViewer');
}

// ── Extracción con IA (Claude API) ────────────────────
async function extractWithAI(file, tipo) {
  const suffix   = tipo === 'cob' ? 'Cob' : 'Pag';
  const panelEl  = document.getElementById(`aiPanel${suffix}`);
  const statusEl = document.getElementById(`aiStatus${suffix}`);
  const fieldsEl = document.getElementById(`aiFields${suffix}`);

  panelEl.style.display = 'block';
  statusEl.innerHTML    = `<span class="spinner"></span> Leyendo documento con IA…`;
  fieldsEl.innerHTML    = '';

  try {
    const base64   = await fileToBase64(file);
    const isPDF    = file.type === 'application/pdf';
    const content  = isPDF
      ? [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: base64 } },
         { type: 'text', text: buildPrompt(tipo) }]
      : [{ type: 'image',    source: { type: 'base64', media_type: file.type, data: base64 } },
         { type: 'text', text: buildPrompt(tipo) }];

    const text = await callClaudeProxy({ messages: content });
    const match = text.match(/\{[\s\S]+\}/);
    if (!match) throw new Error('No se pudo parsear la respuesta');

    const extracted = JSON.parse(match[0]);
    aiData[tipo]    = extracted;

    statusEl.innerHTML = `<span style="color:var(--ok);">✓ Datos extraídos exitosamente</span>`;
    renderAIFields(extracted, `aiFields${suffix}`, tipo);
    toast('IA extrajo los datos de la factura ✓', 'ok');

  } catch (e) {
    statusEl.innerHTML = `<span style="color:var(--err);">Error: ${e.message}</span>`;
    toast('No se pudo leer el documento: ' + e.message, 'err');
  }
}

// ── Prompt para Claude ────────────────────────────────
function buildPrompt(tipo) {
  const isCobrar = tipo === 'cob';
  return `Analiza esta factura y extrae los datos en formato JSON. Responde SOLO con el JSON, sin texto adicional ni markdown.

El JSON debe tener exactamente estos campos:
{
  "numero_factura": "número o folio de la factura",
  "fecha_factura": "fecha en formato YYYY-MM-DD o null",
  "fecha_vencimiento": "fecha de vencimiento en formato YYYY-MM-DD o null",
  "nit": "NIT del ${isCobrar ? 'cliente (quien debe pagar)' : 'proveedor (quien emite la factura)'} sin guión ni dígito de verificación",
  "razon_social": "nombre completo del ${isCobrar ? 'cliente' : 'proveedor'}",
  "total": número total de la factura en pesos sin puntos ni comas,
  "subtotal": subtotal sin IVA o null,
  "iva": valor del IVA o null,
  "moneda": "COP o USD",
  "notas": "cualquier observación relevante o null"
}

Si no encuentras un dato, usa null. Para fechas usa siempre YYYY-MM-DD.`;
}

// ── Renderizar campos extraídos por IA ────────────────
function renderAIFields(data, containerId, tipo) {
  const fields = [
    { key: 'numero_factura', label: 'No. Factura' },
    { key: 'razon_social',   label: 'Razón Social' },
    { key: 'nit',            label: 'NIT' },
    { key: 'fecha_factura',  label: 'Fecha Factura' },
    { key: 'fecha_vencimiento', label: 'Vencimiento' },
    { key: 'total',    label: 'Total',    isMoney: true },
    { key: 'subtotal', label: 'Subtotal', isMoney: true },
    { key: 'iva',      label: 'IVA',      isMoney: true },
  ];

  document.getElementById(containerId).innerHTML = fields
    .filter(f => data[f.key] != null)
    .map(f => {
      const val = f.isMoney
        ? fmt(data[f.key])
        : f.key.includes('fecha') ? fmtD(data[f.key]) : data[f.key];
      return `<div class="ai-field">
        <div class="ai-field-lbl">${f.label}</div>
        <div class="ai-field-val">${val || '—'}</div>
      </div>`;
    })
    .join('');
}

// ── Aplicar datos de IA al formulario ─────────────────
function applyAIData(tipo) {
  const data = aiData[tipo];
  if (!data) return;

  if (tipo === 'cob') {
    if (data.numero_factura)    document.getElementById('cob-folio').value    = data.numero_factura;
    if (data.nit)               document.getElementById('cob-nit').value      = data.nit;
    if (data.razon_social)      document.getElementById('cob-cli').value      = data.razon_social;
    if (data.fecha_factura)     document.getElementById('cob-fecha').value    = data.fecha_factura;
    if (data.fecha_vencimiento) document.getElementById('cob-venc').value     = data.fecha_vencimiento;
    if (data.total)             document.getElementById('cob-total').value    = data.total;
    if (data.moneda)            document.getElementById('cob-mon').value      = data.moneda || 'COP';
    if (data.notas)             document.getElementById('cob-notas').value    = data.notas;
    calcCob();
  } else {
    if (data.numero_factura)    document.getElementById('pag-ref').value      = data.numero_factura;
    if (data.nit)               document.getElementById('pag-nit').value      = data.nit;
    if (data.razon_social)      document.getElementById('pag-prov').value     = data.razon_social;
    if (data.fecha_factura)     document.getElementById('pag-fecha').value    = data.fecha_factura;
    if (data.fecha_vencimiento) document.getElementById('pag-venc').value     = data.fecha_vencimiento;
    if (data.total)             document.getElementById('pag-total').value    = data.total;
    if (data.notas)             document.getElementById('pag-notas').value    = data.notas;
    calcPag();
  }

  toast('Datos aplicados al formulario ✓', 'ok');
  document.getElementById(`aiPanel${tipo === 'cob' ? 'Cob' : 'Pag'}`).style.display = 'none';
}

function hideAI(tipo) {
  document.getElementById(`aiPanel${tipo === 'cob' ? 'Cob' : 'Pag'}`).style.display = 'none';
}

// ── File → base64 ─────────────────────────────────────
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ── Subir archivo a Firebase Storage ─────────────────
async function uploadDocToStorage(file, collection, docId) {
  try {
    const ext  = file.name.split('.').pop();
    const path = `documentos/${collection}/${docId}.${ext}`;
    const ref  = storage.ref(path);
    await ref.put(file);
    const url = await ref.getDownloadURL();
    return { url, path, name: file.name, type: file.type, size: file.size };
  } catch (e) {
    console.error('Storage error:', e);
    toast('No se pudo subir el archivo a Storage', 'err');
    return null;
  }
}


// ══════════════════════════════════════════════════════
// IA AVANZADA — Detección de anomalías, Clasificación
//               de gastos, Sugerencia de fecha de pago
// ══════════════════════════════════════════════════════

// getApiKey() eliminado — la API Key ahora vive en el servidor (Cloud Functions)

// ── callClaude → proxy seguro ────────────────────────
async function callClaude(prompt, maxTokens = 800) {
  return callClaudeProxy({ prompt, maxTokens });
}

// ══════════════════════════════════════════════════════
// 1. DETECCIÓN DE ANOMALÍAS
// ══════════════════════════════════════════════════════
// Se llama justo después de applyAIData('pag') y también
// al subir un archivo en el modal de Por Pagar.

async function detectarAnomalias(datosFactura) {
  const panelEl = document.getElementById('anomaliasPanel');
  if (!panelEl) return;

  const nit      = datosFactura.nit || document.getElementById('pag-nit')?.value || '';
  const proveedor = datosFactura.razon_social || document.getElementById('pag-prov')?.value || '';
  const total    = Number(datosFactura.total || document.getElementById('pag-total')?.value || 0);
  const venc     = datosFactura.fecha_vencimiento || document.getElementById('pag-venc')?.value || '';
  const fecha    = datosFactura.fecha_factura || document.getElementById('pag-fecha')?.value || '';

  if (!proveedor && !nit) return;

  // Construir historial del proveedor desde DB
  const historial = DB.pagar
    .filter(r => r.nit === nit || r.prov === proveedor)
    .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
    .slice(0, 10)
    .map(r => ({
      fecha:    r.fecha,
      total:    r.total,
      estado:   r.estado,
      venc:     r.venc,
    }));

  const totalPromedio = historial.length > 0
    ? historial.reduce((s, r) => s + Number(r.total || 0), 0) / historial.length
    : null;

  panelEl.style.display = 'block';
  panelEl.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
      <span class="spinner" style="width:14px;height:14px;border-width:2px;"></span>
      <span style="font-size:12px;color:var(--t3);">Analizando historial del proveedor…</span>
    </div>`;

  try {
    const prompt = `Eres un auditor financiero. Analiza si esta factura tiene anomalías comparada con el historial del proveedor.

FACTURA ACTUAL:
- Proveedor: ${proveedor}
- NIT: ${nit || 'no disponible'}
- Total: ${fmt(total)} COP
- Fecha: ${fecha || 'no especificada'}
- Vencimiento: ${venc || 'no especificado'}

HISTORIAL DEL PROVEEDOR (últimas ${historial.length} facturas en el sistema):
${historial.length > 0
  ? historial.map((r, i) => `  ${i+1}. ${r.fecha} · Total: ${fmt(r.total)} · Estado: ${r.estado}`).join('\n')
  : '  Sin historial previo en el sistema.'}
${totalPromedio ? `Total promedio histórico: ${fmt(totalPromedio)} COP` : ''}

INSTRUCCIONES:
Responde SOLO con JSON válido, sin markdown ni texto extra:
{
  "tiene_anomalias": true/false,
  "nivel": "alto" | "medio" | "bajo" | "ninguno",
  "alertas": [
    { "tipo": "monto" | "nit" | "plazo" | "frecuencia" | "nuevo_proveedor", "mensaje": "descripción breve y concreta max 80 chars" }
  ],
  "resumen": "Una sola frase de conclusión max 120 chars"
}

Si no hay anomalías, alertas debe ser [] y nivel "ninguno".`;

    const texto = await callClaude(prompt, 600);
    const match = texto.match(/\{[\s\S]+\}/);
    if (!match) throw new Error('Respuesta inválida');
    const result = JSON.parse(match[0]);

    _renderAnomaliasPanel(panelEl, result, totalPromedio, historial.length);

  } catch (e) {
    panelEl.innerHTML = `
      <div style="font-size:11px;color:var(--t3);padding:6px 0;">
        ⚠ No se pudo analizar anomalías: ${e.message}
      </div>`;
  }
}

function _renderAnomaliasPanel(panelEl, result, totalPromedio, numHistorial) {
  const colores = {
    alto:    { bg: 'var(--err-dim)',  border: 'var(--err)',  text: 'var(--err)',  icon: '🚨' },
    medio:   { bg: 'rgba(246,165,0,.1)', border: 'var(--warn)', text: 'var(--warn)', icon: '⚠️' },
    bajo:    { bg: 'rgba(79,142,247,.1)', border: 'var(--blue)', text: 'var(--blue)', icon: 'ℹ️' },
    ninguno: { bg: 'rgba(14,203,129,.08)', border: 'var(--ok)', text: 'var(--ok)', icon: '✅' },
  };
  const c = colores[result.nivel] || colores.ninguno;

  const alertasHtml = result.alertas?.length > 0
    ? result.alertas.map(a => `
        <div style="display:flex;align-items:flex-start;gap:6px;margin-top:6px;">
          <span style="font-size:11px;background:${c.bg};color:${c.text};border-radius:4px;
            padding:1px 6px;white-space:nowrap;flex-shrink:0;font-weight:600;">
            ${_alertaTipoLabel(a.tipo)}
          </span>
          <span style="font-size:11px;color:var(--t2);">${a.mensaje}</span>
        </div>`).join('')
    : '';

  panelEl.innerHTML = `
    <div style="border-left:3px solid ${c.border};padding:10px 14px;
      background:${c.bg};border-radius:0 var(--r2) var(--r2) 0;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div style="display:flex;align-items:center;gap:7px;">
          <span style="font-size:15px;">${c.icon}</span>
          <span style="font-size:12px;font-weight:700;color:${c.text};">
            ${result.tiene_anomalias ? 'Anomalías detectadas' : 'Sin anomalías'}
          </span>
          ${numHistorial > 0 ? `<span style="font-size:10px;color:var(--t3);">(${numHistorial} fact. históricas)</span>` : ''}
        </div>
        <button onclick="document.getElementById('anomaliasPanel').style.display='none'"
          style="background:transparent;border:none;color:var(--t3);cursor:pointer;font-size:14px;line-height:1;">✕</button>
      </div>
      <div style="font-size:11px;color:var(--t2);margin-top:4px;">${result.resumen || ''}</div>
      ${alertasHtml}
      ${totalPromedio ? `<div style="font-size:10px;color:var(--t3);margin-top:8px;">
        Promedio histórico del proveedor: <strong>${fmt(totalPromedio)}</strong></div>` : ''}
    </div>`;
}

function _alertaTipoLabel(tipo) {
  const m = { monto: '$ Monto', nit: '🔑 NIT', plazo: '📅 Plazo',
               frecuencia: '🔄 Frecuencia', nuevo_proveedor: '🆕 Nuevo' };
  return m[tipo] || tipo;
}

// ══════════════════════════════════════════════════════
// 2. CLASIFICACIÓN AUTOMÁTICA DE GASTOS
// ══════════════════════════════════════════════════════

const CATEGORIAS_GASTO = [
  'Honorarios y consultoría',
  'Software y licencias',
  'Arriendo y servicios públicos',
  'Papelería y suministros',
  'Nómina y parafiscales',
  'Publicidad y marketing',
  'Transporte y logística',
  'Mantenimiento y reparaciones',
  'Impuestos y gravámenes',
  'Otro',
];

async function clasificarGasto() {
  const ref       = document.getElementById('pag-ref')?.value  || '';
  const total     = document.getElementById('pag-total')?.value || '';
  const notas     = document.getElementById('pag-notas')?.value || '';
  const tipo      = document.getElementById('pag-tipo')?.value  || '';

  if (!proveedor && !ref) return;

  const btnEl  = document.getElementById('btnClasificarGasto');
  const resEl  = document.getElementById('clasificacionResult');
  if (!resEl) return;

  if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<span class="spinner" style="width:12px;height:12px;border-width:2px;"></span> Clasificando…'; }
  resEl.style.display = 'block';
  resEl.innerHTML = '<span style="font-size:11px;color:var(--t3);">Analizando categoría…</span>';

  try {
    const prompt = `Clasifica este gasto empresarial en una de las categorías disponibles.

DATOS DE LA FACTURA:
- Proveedor: ${proveedor}
- Referencia/Descripción: ${ref}
- Tipo documento: ${tipo}
- Total: ${total ? fmt(Number(total)) : 'no especificado'} COP
- Notas: ${notas || 'sin notas'}

CATEGORÍAS DISPONIBLES:
${CATEGORIAS_GASTO.map((c, i) => `${i+1}. ${c}`).join('\n')}

Responde SOLO con JSON válido sin markdown:
{
  "categoria": "nombre exacto de la categoría",
  "confianza": "alta" | "media" | "baja",
  "razon": "explicación brevísima max 60 chars"
}`;

    const texto   = await callClaude(prompt, 300);
    const match   = texto.match(/\{[\s\S]+\}/);
    if (!match) throw new Error('Respuesta inválida');
    const result  = JSON.parse(match[0]);

    // Aplicar al select si existe
    const selectEl = document.getElementById('pag-categoria');
    if (selectEl) selectEl.value = result.categoria;

    const confColor = { alta: 'var(--ok)', media: 'var(--warn)', baja: 'var(--t3)' }[result.confianza] || 'var(--t2)';

    resEl.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span style="font-size:11px;font-weight:700;color:var(--blue);">🏷 ${result.categoria}</span>
        <span style="font-size:10px;color:${confColor};">confianza ${result.confianza}</span>
        <span style="font-size:10px;color:var(--t3);">${result.razon}</span>
        <button onclick="document.getElementById('clasificacionResult').style.display='none'"
          style="background:transparent;border:none;color:var(--t3);cursor:pointer;font-size:12px;margin-left:auto;">✕</button>
      </div>`;

  } catch (e) {
    resEl.innerHTML = `<span style="font-size:11px;color:var(--err);">Error: ${e.message}</span>`;
  } finally {
    if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = '🏷 Clasificar gasto'; }
  }
}

// ══════════════════════════════════════════════════════
// 3. SUGERENCIA DE FECHA DE PAGO
// ══════════════════════════════════════════════════════

async function sugerirFechaPago() {
  const venc      = document.getElementById('pag-venc')?.value  || '';
  const total     = Number(document.getElementById('pag-total')?.value || 0);
  const nit       = document.getElementById('pag-nit')?.value   || '';

  const btnEl  = document.getElementById('btnSugerirFecha');
  const resEl  = document.getElementById('sugerenciaFechaResult');
  if (!resEl) return;

  if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<span class="spinner" style="width:12px;height:12px;border-width:2px;"></span> Calculando…'; }
  resEl.style.display = 'block';
  resEl.innerHTML = '<span style="font-size:11px;color:var(--t3);">Analizando flujo de caja…</span>';

  try {
    const hoy = new Date().toISOString().split('T')[0];

    // Pagos pendientes en los próximos 45 días
    const pendientes = DB.pagar
      .filter(r => r.estado !== 'pagado' && r.venc >= hoy)
      .sort((a, b) => (a.venc || '').localeCompare(b.venc || ''))
      .slice(0, 15)
      .map(r => ({ venc: r.venc, total: r.total, prov: r.prov, saldo: r.saldo }));

    // Cobros esperados próximos 45 días
    const cobros = DB.cobrar
      .filter(r => r.estado !== 'pagado' && r.venc >= hoy)
      .sort((a, b) => (a.venc || '').localeCompare(b.venc || ''))
      .slice(0, 15)
      .map(r => ({ venc: r.venc, total: r.neto || r.total, cli: r.cli, saldo: r.saldo }));

    const totalPendientePagar  = pendientes.reduce((s, r) => s + Number(r.saldo || r.total || 0), 0);
    const totalEsperadoCobrar  = cobros.reduce((s, r) => s + Number(r.saldo || r.total || 0), 0);

    const prompt = `Eres un asesor de tesorería colombiano. Sugiere la mejor fecha para pagar esta factura.

FACTURA A PAGAR:
- Proveedor: ${proveedor || 'no especificado'}
- Total: ${fmt(total)} COP
- Vencimiento: ${venc || 'no especificado'}
- Fecha hoy: ${hoy}

FLUJO DE CAJA PROYECTADO:
- Total obligaciones pendientes próx. 45 días: ${fmt(totalPendientePagar)} COP (${pendientes.length} facturas)
- Total cobros esperados próx. 45 días: ${fmt(totalEsperadoCobrar)} COP (${cobros.length} facturas)
- Balance proyectado: ${fmt(totalEsperadoCobrar - totalPendientePagar)} COP

PRÓXIMOS VENCIMIENTOS A PAGAR (top 5):
${pendientes.slice(0,5).map(r => `  • ${r.venc} · ${r.prov} · ${fmt(r.saldo || r.total)}`).join('\n') || '  Ninguno'}

PRÓXIMAS ENTRADAS (top 5):
${cobros.slice(0,5).map(r => `  • ${r.venc} · ${r.cli} · ${fmt(r.saldo || r.total)}`).join('\n') || '  Ninguna'}

REGLAS DE PAGO EMPRESA:
- Ciclos de pago: días 15 y 30 de cada mes
- Preferir pagar después de recibir cobros importantes
- No exceder el vencimiento de la factura
- Mantener liquidez mínima razonable

Responde SOLO con JSON válido sin markdown:
{
  "fecha_sugerida": "YYYY-MM-DD",
  "fecha_alternativa": "YYYY-MM-DD",
  "ciclo_pago": "15" | "30",
  "razon": "explicación concisa de por qué esa fecha, max 120 chars",
  "advertencia": "riesgo o nota importante, null si no hay",
  "liquidez": "holgada" | "ajustada" | "critica"
}`;

    const texto  = await callClaude(prompt, 500);
    const match  = texto.match(/\{[\s\S]+\}/);
    if (!match) throw new Error('Respuesta inválida');
    const result = JSON.parse(match[0]);

    // Aplicar fecha sugerida al campo automáticamente
    if (result.fecha_sugerida) {
      document.getElementById('pag-venc').value = result.fecha_sugerida;
    }

    const liqColor = {
      holgada:  'var(--ok)',
      ajustada: 'var(--warn)',
      critica:  'var(--err)',
    }[result.liquidez] || 'var(--t2)';

    resEl.innerHTML = `
      <div style="background:rgba(79,142,247,.07);border:1px solid rgba(79,142,247,.2);
        border-radius:var(--r2);padding:10px 14px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
          <div style="font-size:11px;font-weight:700;color:var(--blue);">📅 Fecha sugerida por IA</div>
          <button onclick="document.getElementById('sugerenciaFechaResult').style.display='none'"
            style="background:transparent;border:none;color:var(--t3);cursor:pointer;font-size:14px;line-height:1;">✕</button>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
          <span style="font-size:18px;font-weight:800;font-family:'Outfit',sans-serif;color:var(--t0);">
            ${fmtD(result.fecha_sugerida)}</span>
          <span style="font-size:11px;background:var(--bg4);border-radius:5px;padding:2px 8px;color:var(--t2);">
            Ciclo día ${result.ciclo_pago}</span>
          <span style="font-size:11px;color:${liqColor};font-weight:600;">
            Liquidez ${result.liquidez}</span>
        </div>
        <div style="font-size:11px;color:var(--t2);margin-bottom:6px;">${result.razon}</div>
        ${result.alternativa || result.fecha_alternativa ? `
          <div style="font-size:11px;color:var(--t3);">
            Alternativa: <button onclick="document.getElementById('pag-venc').value='${result.fecha_alternativa}';this.style.color='var(--ok)';"
              style="background:transparent;border:none;color:var(--blue);cursor:pointer;font-size:11px;text-decoration:underline;">
              ${fmtD(result.fecha_alternativa)}</button>
          </div>` : ''}
        ${result.advertencia ? `
          <div style="margin-top:8px;padding:6px 10px;background:var(--warn-dim);border-radius:5px;
            font-size:11px;color:var(--warn);">⚠ ${result.advertencia}</div>` : ''}
        <div style="margin-top:8px;font-size:10px;color:var(--t3);">
          ✓ Fecha aplicada al campo Vencimiento
        </div>
      </div>`;

  } catch (e) {
    resEl.innerHTML = `<span style="font-size:11px;color:var(--err);">Error: ${e.message}</span>`;
  } finally {
    if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = '📅 Sugerir fecha de pago'; }
  }
}

// ── Integración: llamar detección de anomalías
// después de aplicar datos de IA al formulario pagar ──
const _applyAIDataOriginal = applyAIData;
applyAIData = function(tipo) {
  _applyAIDataOriginal(tipo);
  if (tipo === 'pag' && aiData['pag']) {
    setTimeout(() => detectarAnomalias(aiData['pag']), 400);
    setTimeout(() => clasificarGasto(), 600);
  }
};
