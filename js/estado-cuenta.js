// ══════════════════════════════════════════════════════
// estado-cuenta.js — Estado de Cuenta por Tercero
// ══════════════════════════════════════════════════════

let _ecTercero   = null;  // tercero activo
let _ecTabActiva = 'cobrar';

// ── Abrir estado de cuenta ────────────────────────────
async function verEstadoCuenta(terceroId) {
  const t = DB.terceros.find(r => r.id === terceroId);
  if (!t) return;
  _ecTercero   = t;
  _ecTabActiva = t.tipo === 'proveedor' ? 'pagar' : 'cobrar';

  document.getElementById('ecTitle').textContent =
    `Estado de Cuenta — ${t.razonSocial}`;
  document.getElementById('ecFecha').textContent =
    `Generado el ${new Date().toLocaleDateString('es-CO', {
      day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    })}`;

  _renderEcHeader(t);
  _renderEcKpis(t);
  switchEcTab(_ecTabActiva);

  openM('mEstadoCuenta');
}

// ── Cabecera del tercero ──────────────────────────────
function _renderEcHeader(t) {
  const tipoBadge = t.tipo === 'cliente'
    ? `<span class="badge b-ok">Cliente</span>`
    : t.tipo === 'proveedor'
    ? `<span class="badge b-err">Proveedor</span>`
    : `<span class="badge b-blue">Cliente + Proveedor</span>`;

  document.getElementById('ecHeader').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;">
      <div>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
          <div style="font-size:18px;font-weight:800;color:var(--t0);
            font-family:'Outfit',sans-serif;">${t.razonSocial}</div>
          ${tipoBadge}
          ${t.regimen ? `<span class="badge b-blue" style="font-size:10px;">${t.regimen}</span>` : ''}
        </div>
        <div style="display:flex;gap:16px;flex-wrap:wrap;">
          <span style="font-size:12px;color:var(--t3);">🔑 NIT: <strong style="color:var(--t2);">${t.nit || '—'}</strong></span>
          ${t.ciudad ? `<span style="font-size:12px;color:var(--t3);">📍 ${t.ciudad}</span>` : ''}
          ${t.contacto ? `<span style="font-size:12px;color:var(--t3);">👤 ${t.contacto}</span>` : ''}
          ${t.email ? `<span style="font-size:12px;color:var(--t3);">✉ ${t.email}</span>` : ''}
          ${t.telefono ? `<span style="font-size:12px;color:var(--t3);">📞 ${t.telefono}</span>` : ''}
          ${t.plazoCredito ? `<span style="font-size:12px;color:var(--t3);">⏱ Plazo: ${t.plazoCredito} días</span>` : ''}
        </div>
      </div>
      ${t.limiteCredito ? `
      <div style="text-align:right;">
        <div style="font-size:10px;color:var(--t3);">Límite de crédito</div>
        <div style="font-size:16px;font-weight:800;font-family:'Outfit',sans-serif;color:var(--blue);">
          ${fmt(t.limiteCredito)}</div>
      </div>` : ''}
    </div>`;
}

// ── KPIs consolidados ─────────────────────────────────
function _renderEcKpis(t) {
  const nit = t.nit;

  const factCob   = DB.cobrar.filter(r => r.nit === nit || r.cli === t.razonSocial);
  const factPag   = DB.pagar.filter(r => r.nit === nit || r.prov === t.razonSocial);

  const saldoCob  = factCob.filter(r => r.estado !== 'pagado')
    .reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const saldoPag  = factPag.filter(r => r.estado !== 'pagado')
    .reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const totalCob  = factCob.reduce((s, r) => s + (Number(r.total) || 0), 0);
  const totalPag  = factPag.reduce((s, r) => s + (Number(r.total) || 0), 0);
  const vencCob   = factCob.filter(r => getStatusCob(r) === 'vencido')
    .reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const balance   = saldoCob - saldoPag;

  const kpis = [];

  if (t.tipo !== 'proveedor') {
    kpis.push({ label: 'Saldo por cobrar', val: fmt(saldoCob), color: saldoCob > 0 ? 'var(--ok)' : 'var(--t3)' });
    kpis.push({ label: 'Facturado total',  val: fmt(totalCob), color: 'var(--blue)' });
    if (vencCob > 0)
      kpis.push({ label: 'Cartera vencida', val: fmt(vencCob), color: 'var(--err)' });
  }
  if (t.tipo !== 'cliente') {
    kpis.push({ label: 'Saldo por pagar',  val: fmt(saldoPag), color: saldoPag > 0 ? 'var(--err)' : 'var(--t3)' });
    kpis.push({ label: 'Compras total',    val: fmt(totalPag), color: 'var(--warn)' });
  }
  if (t.tipo === 'ambos') {
    kpis.push({ label: 'Balance neto', val: fmt(Math.abs(balance)),
      color: balance >= 0 ? 'var(--ok)' : 'var(--err)',
      sub: balance >= 0 ? 'A favor nuestro' : 'A favor del tercero' });
  }

  document.getElementById('ecKpis').innerHTML = kpis.map(k => `
    <div style="background:var(--bg3);border-radius:var(--r2);padding:10px 14px;text-align:center;">
      <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.4px;
        margin-bottom:4px;">${k.label}</div>
      <div style="font-size:16px;font-weight:800;font-family:'Outfit',sans-serif;
        color:${k.color};">${k.val}</div>
      ${k.sub ? `<div style="font-size:10px;color:var(--t3);margin-top:2px;">${k.sub}</div>` : ''}
    </div>`).join('');
}

// ── Cambiar tab interna ───────────────────────────────
function switchEcTab(tab) {
  _ecTabActiva = tab;
  document.querySelectorAll('.ec-tab').forEach(b => {
    b.classList.toggle('active', b.dataset.ectab === tab);
  });
  const t = _ecTercero;
  if (!t) return;

  const el = document.getElementById('ecContent');

  if (tab === 'cobrar')      _renderEcCobrar(el, t);
  else if (tab === 'pagar')  _renderEcPagar(el, t);
  else                       _renderEcMovimientos(el, t);
}

// ── Tab Por Cobrar ────────────────────────────────────
function _renderEcCobrar(el, t) {
  const rows = DB.cobrar
    .filter(r => r.nit === t.nit || r.cli === t.razonSocial)
    .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));

  if (rows.length === 0) {
    el.innerHTML = `<div style="text-align:center;color:var(--t3);padding:40px;font-size:13px;">
      Sin facturas por cobrar registradas para este tercero.</div>`;
    return;
  }

  const totSaldo = rows.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const totTotal = rows.reduce((s, r) => s + (Number(r.total) || 0), 0);

  el.innerHTML = `
    <div class="ec-section-title">📄 Facturas (${rows.length})</div>
    <div style="overflow-x:auto;">
      <table class="ec-table">
        <thead><tr>
          <th>Estado</th>
          <th>Folio</th>
          <th>Fecha</th>
          <th>Vencimiento</th>
          <th>Días</th>
          <th class="td-r">Total</th>
          <th class="td-r">Abonado</th>
          <th class="td-r">Saldo</th>
          <th>Acciones</th>
        </tr></thead>
        <tbody>
          ${rows.map(r => {
            const st = getStatusCob(r);
            const d  = daysDiff(r.venc);
            const abonado = (Number(r.total) || 0) - (Number(r.saldo) || 0);
            return `<tr>
              <td>${badgeCob(st)}</td>
              <td><span class="td-folio">${r.pre || 'OPP'}-${r.folio}</span></td>
              <td style="font-size:11px;color:var(--t3);">${fmtD(r.fecha)}</td>
              <td style="font-size:11px;color:var(--t3);">${fmtD(r.venc)}</td>
              <td>${diasBadge(d)}</td>
              <td class="td-r">${fmt(r.total)}</td>
              <td class="td-r" style="color:var(--ok);">${abonado > 0 ? fmt(abonado) : '—'}</td>
              <td class="td-r" style="color:${Number(r.saldo) > 0 ? 'var(--err)' : 'var(--ok)'};">
                ${fmt(r.saldo)}</td>
              <td>
                <button onclick="verResumenFactura('${r.id}','cobrar')"
                  style="background:var(--bg4);border:1px solid var(--border);color:var(--t2);
                  padding:3px 8px;border-radius:5px;cursor:pointer;font-size:10px;">
                  📊 Resumen
                </button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
        <tfoot>
          <tr style="background:var(--bg3);">
            <td colspan="5" style="padding:8px 10px;font-size:11px;font-weight:700;color:var(--t2);">
              Totales</td>
            <td class="td-r" style="font-weight:800;font-family:'Outfit',sans-serif;">${fmt(totTotal)}</td>
            <td class="td-r" style="color:var(--ok);font-weight:800;font-family:'Outfit',sans-serif;">
              ${fmt(totTotal - totSaldo)}</td>
            <td class="td-r" style="color:var(--err);font-weight:800;font-family:'Outfit',sans-serif;">
              ${fmt(totSaldo)}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- Barra de progreso de recaudo -->
    ${totTotal > 0 ? (() => {
      const pct = Math.round((totTotal - totSaldo) / totTotal * 100);
      return `<div style="margin-top:16px;padding:12px 14px;background:var(--bg3);border-radius:var(--r2);">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
          <span style="font-size:11px;color:var(--t2);">Progreso de recaudo</span>
          <span style="font-size:11px;font-weight:700;color:${pct >= 80 ? 'var(--ok)' : pct >= 50 ? 'var(--warn)' : 'var(--err)'};">
            ${pct}% recaudado</span>
        </div>
        <div style="height:8px;background:var(--bg4);border-radius:4px;overflow:hidden;">
          <div style="height:100%;width:${pct}%;border-radius:4px;
            background:${pct >= 80 ? 'var(--ok)' : pct >= 50 ? 'var(--warn)' : 'var(--err)'};
            transition:.4s;"></div>
        </div>
      </div>`;
    })() : ''}`;
}

// ── Tab Por Pagar ─────────────────────────────────────
function _renderEcPagar(el, t) {
  const rows = DB.pagar
    .filter(r => r.nit === t.nit || r.prov === t.razonSocial)
    .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));

  if (rows.length === 0) {
    el.innerHTML = `<div style="text-align:center;color:var(--t3);padding:40px;font-size:13px;">
      Sin obligaciones por pagar registradas para este tercero.</div>`;
    return;
  }

  const totSaldo = rows.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const totTotal = rows.reduce((s, r) => s + (Number(r.total) || 0), 0);

  el.innerHTML = `
    <div class="ec-section-title">📄 Obligaciones (${rows.length})</div>
    <div style="overflow-x:auto;">
      <table class="ec-table">
        <thead><tr>
          <th>Estado</th>
          <th>Referencia</th>
          <th>Categoría</th>
          <th>Fecha</th>
          <th>Vencimiento</th>
          <th class="td-r">Total</th>
          <th class="td-r">Pagado</th>
          <th class="td-r">Saldo</th>
        </tr></thead>
        <tbody>
          ${rows.map(r => {
            const st = getStatusPag(r);
            const pagado = (Number(r.total) || 0) - (Number(r.saldo) || 0);
            const stColor = st === 'pagado' ? 'var(--ok)' : st === 'vencido' ? 'var(--err)' : 'var(--warn)';
            return `<tr>
              <td><span class="badge" style="background:${stColor}18;color:${stColor};">
                ${st === 'pagado' ? '✅' : st === 'vencido' ? '⚠️' : '⏳'} ${st}</span></td>
              <td><span class="td-folio">${r.tipo || 'SERV'}-${r.ref || '—'}</span></td>
              <td style="font-size:11px;color:var(--t3);">${r.categoria || '—'}</td>
              <td style="font-size:11px;color:var(--t3);">${fmtD(r.fecha)}</td>
              <td style="font-size:11px;color:var(--t3);">${fmtD(r.venc)}</td>
              <td class="td-r">${fmt(r.total)}</td>
              <td class="td-r" style="color:var(--ok);">${pagado > 0 ? fmt(pagado) : '—'}</td>
              <td class="td-r" style="color:${Number(r.saldo) > 0 ? 'var(--err)' : 'var(--ok)'};">
                ${fmt(r.saldo)}</td>
            </tr>`;
          }).join('')}
        </tbody>
        <tfoot>
          <tr style="background:var(--bg3);">
            <td colspan="5" style="padding:8px 10px;font-size:11px;font-weight:700;color:var(--t2);">Totales</td>
            <td class="td-r" style="font-weight:800;font-family:'Outfit',sans-serif;">${fmt(totTotal)}</td>
            <td class="td-r" style="color:var(--ok);font-weight:800;font-family:'Outfit',sans-serif;">
              ${fmt(totTotal - totSaldo)}</td>
            <td class="td-r" style="color:var(--err);font-weight:800;font-family:'Outfit',sans-serif;">
              ${fmt(totSaldo)}</td>
          </tr>
        </tfoot>
      </table>
    </div>`;
}

// ── Tab Movimientos consolidados ──────────────────────
async function _renderEcMovimientos(el, t) {
  el.innerHTML = `<div style="text-align:center;color:var(--t3);padding:24px;font-size:12px;">
    <span class="spinner" style="width:14px;height:14px;"></span>
    <div style="margin-top:8px;">Cargando movimientos…</div></div>`;

  try {
    const movimientos = [];

    // Facturas cobrar como cabecera
    const factsCob = DB.cobrar.filter(r => r.nit === t.nit || r.cli === t.razonSocial);
    for (const r of factsCob) {
      movimientos.push({
        fecha: r.fecha, tipo: 'factura_cobrar',
        desc:  `Factura ${r.pre || 'OPP'}-${r.folio}`,
        debe:  Number(r.total) || 0, haber: 0,
        ref: r.id,
      });

      // Abonos de esa factura
      try {
        const snapA = await col('cobrar').doc(r.id)
          .collection('abonos').orderBy('fecha', 'asc').get();
        snapA.docs.forEach(d => {
          const a = d.data();
          movimientos.push({
            fecha: a.fecha, tipo: 'abono',
            desc:  `Abono — ${r.pre || 'OPP'}-${r.folio}`,
            debe: 0, haber: Number(a.monto) || 0,
            ref: r.id,
          });
        });

        // Notas NC/ND
        const snapN = await col('cobrar').doc(r.id)
          .collection('notas').orderBy('creadoEn', 'asc').get();
        snapN.docs.forEach(d => {
          const n = d.data();
          movimientos.push({
            fecha: n.fecha, tipo: n.tipo === 'NC' ? 'nota_nc' : 'nota_nd',
            desc:  `${n.tipo} ${n.numero} — ${n.motivo || ''}`,
            debe:  n.tipo === 'ND' ? Number(n.valor) || 0 : 0,
            haber: n.tipo === 'NC' ? Number(n.valor) || 0 : 0,
            ref: r.id,
          });
        });
      } catch (_) {}
    }

    // Ordenar cronológicamente
    movimientos.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));

    if (movimientos.length === 0) {
      el.innerHTML = `<div style="text-align:center;color:var(--t3);padding:40px;font-size:13px;">
        Sin movimientos registrados para este tercero.</div>`;
      return;
    }

    const iconos = {
      factura_cobrar: { icon: '📄', color: 'var(--blue)' },
      abono:          { icon: '💵', color: 'var(--ok)'   },
      nota_nc:        { icon: '📝', color: 'var(--ok)'   },
      nota_nd:        { icon: '📝', color: 'var(--warn)' },
    };

    let saldoAcum = 0;

    el.innerHTML = `
      <div class="ec-section-title">📋 Historial de movimientos (${movimientos.length})</div>
      <div style="overflow-x:auto;">
        <table class="ec-table">
          <thead><tr>
            <th>Fecha</th>
            <th>Movimiento</th>
            <th class="td-r">Cargo (Debe)</th>
            <th class="td-r">Abono (Haber)</th>
            <th class="td-r">Saldo</th>
          </tr></thead>
          <tbody>
            ${movimientos.map(m => {
              saldoAcum += m.debe - m.haber;
              const cfg = iconos[m.tipo] || { icon: '•', color: 'var(--t2)' };
              return `<tr>
                <td style="font-size:11px;color:var(--t3);white-space:nowrap;">${fmtD(m.fecha)}</td>
                <td>
                  <span style="font-size:13px;margin-right:5px;">${cfg.icon}</span>
                  <span style="font-size:12px;color:var(--t1);">${m.desc}</span>
                </td>
                <td class="td-r" style="color:var(--err);">
                  ${m.debe > 0 ? fmt(m.debe) : '<span style="color:var(--t3);">—</span>'}</td>
                <td class="td-r" style="color:var(--ok);">
                  ${m.haber > 0 ? fmt(m.haber) : '<span style="color:var(--t3);">—</span>'}</td>
                <td class="td-r" style="color:${saldoAcum > 0 ? 'var(--err)' : 'var(--ok)'};">
                  ${fmt(Math.abs(saldoAcum))}
                  <span style="font-size:9px;color:var(--t3);"> ${saldoAcum > 0 ? 'x cobrar' : saldoAcum < 0 ? 'a favor' : ''}</span>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;

  } catch (e) {
    el.innerHTML = `<div style="color:var(--err);font-size:12px;padding:12px;">
      Error: ${e.message}</div>`;
  }
}

// ── Copiar estado de cuenta como texto ────────────────
function _ecCopiarTexto() {
  const t = _ecTercero;
  if (!t) return;

  const hoy = new Date().toLocaleDateString('es-CO',
    { day: 'numeric', month: 'long', year: 'numeric' });

  const factsCob = DB.cobrar.filter(r => r.nit === t.nit || r.cli === t.razonSocial);
  const factsPag = DB.pagar.filter(r => r.nit === t.nit || r.prov === t.razonSocial);
  const saldoCob = factsCob.filter(r => r.estado !== 'pagado')
    .reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const saldoPag = factsPag.filter(r => r.estado !== 'pagado')
    .reduce((s, r) => s + (Number(r.saldo) || 0), 0);

  let txt = `ESTADO DE CUENTA\n`;
  txt += `${'═'.repeat(50)}\n`;
  txt += `Tercero:  ${t.razonSocial}\n`;
  txt += `NIT:      ${t.nit || '—'}\n`;
  txt += `Fecha:    ${hoy}\n`;
  txt += `${'─'.repeat(50)}\n\n`;

  if (factsCob.length > 0) {
    txt += `POR COBRAR (${factsCob.length} facturas)\n`;
    txt += `${'─'.repeat(40)}\n`;
    factsCob.forEach(r => {
      txt += `  ${r.pre || 'OPP'}-${r.folio}  |  ${fmtD(r.fecha)}  |  Saldo: ${fmt(r.saldo)}\n`;
    });
    txt += `  TOTAL POR COBRAR: ${fmt(saldoCob)}\n\n`;
  }

  if (factsPag.length > 0) {
    txt += `POR PAGAR (${factsPag.length} obligaciones)\n`;
    txt += `${'─'.repeat(40)}\n`;
    factsPag.forEach(r => {
      txt += `  ${r.tipo || 'SERV'}-${r.ref || '—'}  |  ${fmtD(r.fecha)}  |  Saldo: ${fmt(r.saldo)}\n`;
    });
    txt += `  TOTAL POR PAGAR: ${fmt(saldoPag)}\n\n`;
  }

  const balance = saldoCob - saldoPag;
  txt += `BALANCE NETO: ${balance >= 0 ? '+' : ''}${fmt(balance)}\n`;
  txt += `${'═'.repeat(50)}\n`;
  txt += `Generado por OppCartera\n`;

  navigator.clipboard.writeText(txt)
    .then(() => toast('Estado de cuenta copiado ✓', 'ok'))
    .catch(() => toast('No se pudo copiar', 'err'));
}

// ── Exportar como PDF ─────────────────────────────────
async function _ecExportarPDF() {
  const t = _ecTercero;
  if (!t) return;

  const { jsPDF } = window.jspdf;
  if (!jsPDF) { toast('jsPDF no disponible', 'err'); return; }

  const btnPDF = document.querySelector('#mEstadoCuenta .modal-foot button:nth-child(2)');
  if (btnPDF) { btnPDF.disabled = true; btnPDF.textContent = 'Generando...'; }

  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = 210, ML = 18, TW = W - ML - 18;
    let y = 20;

    const hoy = new Date().toLocaleDateString('es-CO',
      { day: 'numeric', month: 'long', year: 'numeric' });

    // ── Encabezado ──────────────────────────────────────
    doc.setFillColor(9, 21, 40);
    doc.rect(0, 0, W, 38, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(238, 246, 255);
    doc.text('ESTADO DE CUENTA', ML, 16);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(122, 163, 196);
    const headerLine = `${t.razonSocial}  |  NIT ${t.nit || '—'}  |  ${hoy}`;
    doc.text(headerLine.slice(0, 90), ML, 26);
    doc.text('Generado por OppCartera', ML, 33);
    y = 48;

    // ── Datos del tercero ────────────────────────────────
    doc.setFillColor(13, 29, 53);
    doc.roundedRect(ML, y, TW, 22, 2, 2, 'F');
    const datos = [
      ['Ciudad',   t.ciudad       || '—'],
      ['Contacto', t.contacto     || '—'],
      ['Correo',   t.email        || '—'],
      ['Plazo',    t.plazoCredito ? `${t.plazoCredito} dias` : '—'],
    ];
    const cw = TW / datos.length;
    datos.forEach(([label, val], i) => {
      const x = ML + i * cw + 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(63, 102, 133);
      doc.text(label, x, y + 8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(192, 217, 239);
      doc.text(String(val).slice(0, 20), x, y + 16);
    });
    y += 30;

    // ── Tabla Por Cobrar ─────────────────────────────────
    const factsCob = DB.cobrar
      .filter(r => r.nit === t.nit || r.cli === t.razonSocial)
      .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));

    if (factsCob.length > 0) {
      if (y > 240) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(14, 203, 129);
      doc.text('CUENTAS POR COBRAR', ML, y);
      y += 7;

      const hCols   = ['Folio', 'Fecha', 'Vencimiento', 'Estado', 'Total', 'Abonado', 'Saldo'];
      const hWidths = [28, 24, 28, 22, 28, 28, 26];
      doc.setFillColor(17, 36, 64);
      doc.rect(ML, y, TW, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(63, 102, 133);
      let hx = ML + 2;
      hCols.forEach((h, i) => { doc.text(h, hx, y + 5); hx += hWidths[i]; });
      y += 7;

      let totSaldo = 0, totTotal = 0;
      factsCob.forEach((r, idx) => {
        if (y > 260) { doc.addPage(); y = 20; }
        const bgR = idx % 2 === 0 ? [9, 21, 40] : [13, 29, 53];
        doc.setFillColor(bgR[0], bgR[1], bgR[2]);
        doc.rect(ML, y, TW, 7, 'F');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        const st      = getStatusCob(r);
        const abonado = (Number(r.total) || 0) - (Number(r.saldo) || 0);
        const rowData = [
          `${r.pre || 'OPP'}-${r.folio}`,
          fmtD(r.fecha) || '—',
          fmtD(r.venc)  || '—',
          st,
          fmt(r.total),
          abonado > 0 ? fmt(abonado) : '—',
          fmt(r.saldo),
        ];
        let rx = ML + 2;
        rowData.forEach((v, i) => {
          if (i === 3) {
            if      (st === 'vencido') doc.setTextColor(240, 79, 79);
            else if (st === 'pagado')  doc.setTextColor(14, 203, 129);
            else                       doc.setTextColor(246, 165, 0);
          } else {
            doc.setTextColor(192, 217, 239);
          }
          doc.text(String(v).slice(0, 14), rx, y + 5);
          rx += hWidths[i];
        });
        totSaldo += Number(r.saldo) || 0;
        totTotal += Number(r.total) || 0;
        y += 7;
      });

      // Totales cobrar
      doc.setFillColor(17, 36, 64);
      doc.rect(ML, y, TW, 8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(0, 212, 222);
      doc.text('TOTAL POR COBRAR', ML + 2, y + 5.5);
      doc.text(fmt(totTotal),          ML + 2 + 28 + 24 + 28 + 22,           y + 5.5);
      doc.text(fmt(totTotal - totSaldo), ML + 2 + 28 + 24 + 28 + 22 + 28,   y + 5.5);
      doc.setTextColor(240, 79, 79);
      doc.text(fmt(totSaldo),           ML + 2 + 28 + 24 + 28 + 22 + 28 + 28, y + 5.5);
      y += 14;
    }

    // ── Tabla Por Pagar ──────────────────────────────────
    const factsPag = DB.pagar
      .filter(r => r.nit === t.nit || r.prov === t.razonSocial)
      .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));

    if (factsPag.length > 0) {
      if (y > 240) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(240, 79, 79);
      doc.text('CUENTAS POR PAGAR', ML, y);
      y += 7;

      const hCols2   = ['Referencia', 'Categoria', 'Fecha', 'Vencimiento', 'Total', 'Pagado', 'Saldo'];
      const hWidths2 = [30, 30, 22, 26, 26, 22, 22];
      doc.setFillColor(17, 36, 64);
      doc.rect(ML, y, TW, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(63, 102, 133);
      let hx2 = ML + 2;
      hCols2.forEach((h, i) => { doc.text(h, hx2, y + 5); hx2 += hWidths2[i]; });
      y += 7;

      let totSaldoP = 0, totTotalP = 0;
      factsPag.forEach((r, idx) => {
        if (y > 260) { doc.addPage(); y = 20; }
        const bgP = idx % 2 === 0 ? [9, 21, 40] : [13, 29, 53];
        doc.setFillColor(bgP[0], bgP[1], bgP[2]);
        doc.rect(ML, y, TW, 7, 'F');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(192, 217, 239);
        const pagado  = (Number(r.total) || 0) - (Number(r.saldo) || 0);
        const rowData = [
          `${r.tipo || 'SERV'}-${r.ref || '—'}`,
          (r.categoria || '—').slice(0, 14),
          fmtD(r.fecha) || '—',
          fmtD(r.venc)  || '—',
          fmt(r.total),
          pagado > 0 ? fmt(pagado) : '—',
          fmt(r.saldo),
        ];
        let rx2 = ML + 2;
        rowData.forEach((v, i) => {
          doc.text(String(v), rx2, y + 5);
          rx2 += hWidths2[i];
        });
        totSaldoP += Number(r.saldo) || 0;
        totTotalP += Number(r.total) || 0;
        y += 7;
      });

      // Totales pagar
      doc.setFillColor(42, 16, 16);
      doc.rect(ML, y, TW, 8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(240, 79, 79);
      doc.text('TOTAL POR PAGAR', ML + 2, y + 5.5);
      doc.text(fmt(totSaldoP), ML + TW - 26, y + 5.5);
      y += 14;
    }

    // ── Balance neto ─────────────────────────────────────
    if (y > 255) { doc.addPage(); y = 20; }
    const saldoCob = factsCob.filter(r => r.estado !== 'pagado')
      .reduce((s, r) => s + (Number(r.saldo) || 0), 0);
    const saldoPag = factsPag.filter(r => r.estado !== 'pagado')
      .reduce((s, r) => s + (Number(r.saldo) || 0), 0);
    const balance = saldoCob - saldoPag;

    doc.setFillColor(9, 21, 40);
    doc.roundedRect(ML, y, TW, 18, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    if (balance >= 0) doc.setTextColor(14, 203, 129);
    else              doc.setTextColor(240, 79, 79);
    doc.text(`BALANCE NETO: ${balance >= 0 ? '+' : ''}${fmt(balance)}`, ML + 6, y + 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(63, 102, 133);
    doc.text(balance >= 0 ? 'A favor de la empresa' : 'A favor del tercero', ML + 6, y + 16);

    // ── Pie de pagina ────────────────────────────────────
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(63, 102, 133);
      doc.text(
        `OppCartera  |  Estado de Cuenta  |  ${hoy}  |  Pag. ${i}/${pages}`,
        W / 2, 292, { align: 'center' }
      );
    }

    const fileName = `EstadoCuenta_${t.razonSocial.replace(/\s+/g, '_')}_${
      new Date().toISOString().split('T')[0]}.pdf`;
    doc.save(fileName);
    toast('PDF exportado correctamente ✓', 'ok');

    await logAudit('crear', 'terceros', {
      descripcion: `Estado de cuenta PDF — ${t.razonSocial}`,
    });

  } catch (e) {
    console.error('Error generando PDF:', e);
    toast('Error al generar PDF: ' + e.message, 'err');
  } finally {
    if (btnPDF) { btnPDF.disabled = false; btnPDF.innerHTML = '📄 Exportar PDF'; }
  }
}
