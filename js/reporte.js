// ══════════════════════════════════════════════════════
// reporte.js — Reporte PDF mensual con abonos reales
// ══════════════════════════════════════════════════════
 
async function generarReportePDF() {
  const { jsPDF } = window.jspdf;
  if (!jsPDF) { toast('jsPDF no disponible', 'err'); return; }
 
  toast('Generando reporte PDF… espera un momento', 'info');
 
  // ── Cargar abonos de Firestore en paralelo ────────
  const abonosPorFactura = {};
  const factActivas = DB.cobrar.filter(r => getStatusCob(r) !== 'pagado');
 
  try {
    await Promise.all(factActivas.map(async r => {
      const snap = await col('cobrar').doc(r.id)
        .collection('abonos').orderBy('fecha', 'asc').get();
      if (!snap.empty) {
        abonosPorFactura[r.id] = snap.docs.map(d => d.data());
      }
    }));
  } catch (e) {
    console.warn('Error cargando abonos:', e.message);
  }
 
  // ── Cargar pagos parciales de pagar ───────────────
  const pagosParcialesPorObl = {};
  const oblActivas = DB.pagar.filter(r =>
    getStatusPag(r) !== 'pagado' && Number(r.pagado) > 0
  );
  // Los pagos de pagar se guardan en el campo 'pagado' del documento
  // No tienen subcolección propia — usamos el campo directamente
 
  const doc  = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const hoy  = todayD();
  const mes  = hoy.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  const W    = 210;
  const mg   = 14;
  let   y    = 0;
 
  // ── Colores ───────────────────────────────────────
  const C = {
    dark:  [27,  58,  92],
    teal:  [0,   176, 186],
    ok:    [14,  203, 129],
    err:   [240, 79,  79],
    warn:  [246, 165, 0],
    gray:  [242, 244, 247],
    muted: [107, 114, 128],
    white: [255, 255, 255],
    blue:  [79,  142, 247],
  };
 
  const hrLine = (yPos, color = C.teal, thickness = 0.5) => {
    doc.setDrawColor(...color);
    doc.setLineWidth(thickness);
    doc.line(mg, yPos, W - mg, yPos);
  };
 
  const text = (txt, x, yPos, opts = {}) => {
    doc.setFontSize(opts.size || 10);
    doc.setTextColor(...(opts.color || [50, 50, 50]));
    doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    doc.text(String(txt), x, yPos, { align: opts.align || 'left' });
  };
 
  const rect = (x, yPos, w, h, color) => {
    doc.setFillColor(...color);
    doc.rect(x, yPos, w, h, 'F');
  };
 
  // ══ CABECERA ══════════════════════════════════════
  const empNombre = empresaActual?.razon || empresaActual?.nombre || 'Mi Empresa';
  const empNit    = empresaActual?.nit   || CFG.nit || '—';
  const empNitStr = empresaActual?.dv    ? `${empNit}-${empresaActual.dv}` : empNit;
 
  rect(0, 0, W, 38, C.dark);
 
  // Logo si existe, si no solo muestra el nombre grande de la empresa
  if (empresaActual?.logoUrl && empresaActual.logoUrl.startsWith('data:image')) {
    try {
      const ext = empresaActual.logoUrl.includes('jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(empresaActual.logoUrl, ext, mg, 4, 40, 14);
      text(empNombre, mg, 23, { color: [160,189,212], size: 8 });
      text(`NIT ${empNitStr}`, mg, 28, { color: [90,136,153], size: 7 });
    } catch (_) {
      // Si el logo falla, mostrar solo nombre
      doc.setFontSize(14); doc.setTextColor(...C.white); doc.setFont('helvetica', 'bold');
      doc.text(empNombre, mg, 16);
      text(`NIT ${empNitStr}`, mg, 23, { color: [160,189,212], size: 8 });
    }
  } else {
    // Sin logo: nombre de empresa en grande
    doc.setFontSize(16); doc.setTextColor(...C.white); doc.setFont('helvetica', 'bold');
    doc.text(empNombre, mg, 16);
    text(`NIT ${empNitStr}`, mg, 23, { color: [160,189,212], size: 8 });
  }
  doc.setFontSize(14);
  doc.setTextColor(...C.white);
  doc.setFont('helvetica', 'bold');
  doc.text('REPORTE MENSUAL DE CARTERA', W - mg, 16, { align: 'right' });
  text(mes.toUpperCase(), W - mg, 23, { color: C.teal, size: 9, align: 'right' });
  text('Generado: ' + hoy.toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' }),
    W - mg, 28, { color: [160,189,212], size: 7, align: 'right' });
  y = 46;
 
  // ══ KPIs ══════════════════════════════════════════
  const cobPend  = DB.cobrar.filter(r => getStatusCob(r) !== 'pagado');
  const pagPend  = DB.pagar.filter(r => getStatusPag(r) !== 'pagado');
  const totalCob = cobPend.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const totalPag = pagPend.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const vencidos = DB.cobrar.filter(r => getStatusCob(r) === 'vencido');
  const totVenc  = vencidos.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const balance  = totalCob - totalPag;
 
  text('RESUMEN EJECUTIVO', mg, y, { bold: true, size: 10, color: C.dark });
  hrLine(y + 2, C.teal, 0.8);
  y += 8;
 
  const kpis = [
    { label: 'Por Cobrar',     valor: fmt(totalCob), color: C.ok,   sub: `${cobPend.length} facturas` },
    { label: 'Por Pagar',      valor: fmt(totalPag), color: C.err,  sub: `${pagPend.length} obligaciones` },
    { label: 'Cartera Vencida',valor: fmt(totVenc),  color: C.err,  sub: `${vencidos.length} morosas` },
    { label: 'Balance Neto',   valor: fmt(Math.abs(balance)),
      color: balance >= 0 ? C.ok : C.err,
      sub: balance >= 0 ? 'Favorable' : 'Deficit' },
  ];
  const kW = (W - mg * 2 - 9) / 4;
  kpis.forEach((k, i) => {
    const kx = mg + i * (kW + 3);
    doc.setFillColor(...C.gray);
    doc.rect(kx, y, kW, 22, 'F');
    doc.setDrawColor(...k.color);
    doc.setLineWidth(1);
    doc.line(kx, y, kx, y + 22);
    text(k.label, kx + 3, y + 6,  { size: 7, color: C.muted });
    text(k.valor, kx + 3, y + 13, { size: 8, bold: true, color: k.color });
    text(k.sub,   kx + 3, y + 18, { size: 6, color: C.muted });
  });
  y += 28;
 
  // ══ TABLA CUENTAS POR COBRAR ══════════════════════
  text('CUENTAS POR COBRAR — SALDOS ACTIVOS', mg, y, { bold: true, size: 10, color: C.dark });
  hrLine(y + 2, C.teal, 0.8);
  y += 6;
 
  const cobRows = cobPend
    .sort((a, b) => (daysDiff(a.venc) ?? 999) - (daysDiff(b.venc) ?? 999))
    .map(r => {
      const st     = getStatusCob(r);
      const d      = daysDiff(r.venc);
      const estado = st === 'vencido' ? 'Vencida'
        : st === 'anticipo' ? 'Anticipo'
        : st === 'por-vencer' ? 'Por vencer'
        : 'Al dia';
      return [
        `${r.pre || 'OPP'}-${r.folio}`,
        r.cli?.length > 22 ? r.cli.slice(0, 21) + '…' : (r.cli || '—'),
        fmtD(r.fecha),
        fmtD(r.venc),
        d !== null ? (d < 0 ? `${Math.abs(d)}d venc.` : `${d}d`) : '—',
        estado,
        fmt(r.total),
        fmt(r.saldo),
      ];
    });
 
  doc.autoTable({
    startY: y,
    head: [['Folio', 'Cliente', 'F. Factura', 'Vencimiento', 'Dias', 'Estado', 'Total', 'Saldo']],
    body: cobRows.length > 0 ? cobRows : [['', 'Sin facturas activas', '', '', '', '', '', '']],
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 2, textColor: [50,50,50] },
    headStyles: { fillColor: C.dark, textColor: C.white, fontSize: 7, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 18 }, 1: { cellWidth: 40 }, 2: { cellWidth: 20 },
      3: { cellWidth: 20 }, 4: { cellWidth: 14, halign: 'center' },
      5: { cellWidth: 20, halign: 'center' },
      6: { cellWidth: 26, halign: 'right' }, 7: { cellWidth: 24, halign: 'right' },
    },
    alternateRowStyles: { fillColor: C.gray },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        const v = data.cell.text[0];
        if (v === 'Vencida')     data.cell.styles.textColor = C.err;
        if (v === 'Por vencer')  data.cell.styles.textColor = C.warn;
        if (v === 'Al dia')      data.cell.styles.textColor = C.ok;
        if (v === 'Anticipo')    data.cell.styles.textColor = C.blue;
      }
    },
    margin: { left: mg, right: mg },
  });
  y = doc.lastAutoTable.finalY + 8;
 
  // ══ ABONOS POR FACTURA (COBRAR) ═══════════════════
  const facturasConAbonos = factActivas.filter(r => abonosPorFactura[r.id]?.length > 0);
 
  if (facturasConAbonos.length > 0) {
    if (y > 220) { doc.addPage(); y = 20; }
    text('DETALLE DE ABONOS — CUENTAS POR COBRAR', mg, y, { bold: true, size: 10, color: C.dark });
    hrLine(y + 2, C.teal, 0.8);
    y += 6;
 
    const abonosRows = [];
    facturasConAbonos.forEach(r => {
      const abonos = abonosPorFactura[r.id];
      // Fila de factura (cabecera del grupo)
      abonosRows.push([
        { content: `${r.pre || 'OPP'}-${r.folio}`, styles: { fontStyle: 'bold', textColor: C.teal } },
        { content: r.cli, styles: { fontStyle: 'bold', textColor: [27,58,92] } },
        { content: fmt(r.total), styles: { fontStyle: 'bold', halign: 'right' } },
        { content: '', styles: {} },
        { content: '', styles: {} },
        { content: fmt(r.saldo), styles: { fontStyle: 'bold', halign: 'right',
          textColor: Number(r.saldo) > 0 ? C.err : C.ok } },
      ]);
      // Filas de abonos
      abonos.forEach(a => {
        abonosRows.push([
          { content: '  └ ' + (a.tipo === 'total' ? 'Pago total' : 'Abono parcial'),
            styles: { textColor: C.muted, fontSize: 6 } },
          { content: a.registradoPor || '—', styles: { textColor: C.muted, fontSize: 6 } },
          { content: '', styles: {} },
          { content: fmtD(a.fecha), styles: { halign: 'center', textColor: C.muted, fontSize: 6 } },
          { content: a.tipo === 'total' ? 'Pago total' : 'Parcial',
            styles: { halign: 'center', textColor: a.tipo === 'total' ? [124,111,255] : C.blue, fontSize: 6 } },
          { content: fmt(a.monto), styles: { halign: 'right', textColor: C.ok, fontStyle: 'bold', fontSize: 7 } },
        ]);
      });
    });
 
    doc.autoTable({
      startY: y,
      head: [['Folio / Abono', 'Cliente / Usuario', 'Total Factura', 'Fecha Abono', 'Tipo', 'Valor Abono']],
      body: abonosRows,
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: C.dark, textColor: C.white, fontSize: 7, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 32 }, 1: { cellWidth: 40 }, 2: { cellWidth: 28, halign: 'right' },
        3: { cellWidth: 22, halign: 'center' }, 4: { cellWidth: 20, halign: 'center' },
        5: { cellWidth: 24, halign: 'right' },
      },
      alternateRowStyles: { fillColor: C.gray },
      margin: { left: mg, right: mg },
    });
    y = doc.lastAutoTable.finalY + 8;
  }
 
  // ══ TABLA CUENTAS POR PAGAR ════════════════════════
  if (y > 220) { doc.addPage(); y = 20; }
  text('CUENTAS POR PAGAR — OBLIGACIONES ACTIVAS', mg, y, { bold: true, size: 10, color: C.dark });
  hrLine(y + 2, C.teal, 0.8);
  y += 6;
 
  const pagRows = pagPend
    .sort((a, b) => (daysDiff(a.venc) ?? 999) - (daysDiff(b.venc) ?? 999))
    .map(r => {
      const st     = getStatusPag(r);
      const d      = daysDiff(r.venc);
      const estado = st === 'vencido' ? 'Vencida' : st === 'por-vencer' ? 'Por vencer' : 'Al dia';
      return [
        `${r.tipo || 'SERV'}-${r.ref || '—'}`,
        r.prov?.length > 22 ? r.prov.slice(0, 21) + '…' : (r.prov || '—'),
        fmtD(r.fecha),
        fmtD(r.venc),
        d !== null ? (d < 0 ? `${Math.abs(d)}d venc.` : `${d}d`) : '—',
        estado,
        fmt(r.total),
        fmt(r.pagado || 0),
        fmt(r.saldo),
      ];
    });
 
  doc.autoTable({
    startY: y,
    head: [['Ref.', 'Proveedor', 'F. Factura', 'Vencimiento', 'Dias', 'Estado', 'Total', 'Pagado', 'Saldo']],
    body: pagRows.length > 0 ? pagRows : [['', 'Sin obligaciones activas', '', '', '', '', '', '', '']],
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 2, textColor: [50,50,50] },
    headStyles: { fillColor: C.dark, textColor: C.white, fontSize: 7, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 18 }, 1: { cellWidth: 36 }, 2: { cellWidth: 18 },
      3: { cellWidth: 18 }, 4: { cellWidth: 12, halign: 'center' },
      5: { cellWidth: 18, halign: 'center' },
      6: { cellWidth: 22, halign: 'right' },
      7: { cellWidth: 22, halign: 'right' },
      8: { cellWidth: 18, halign: 'right' },
    },
    alternateRowStyles: { fillColor: C.gray },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        const v = data.cell.text[0];
        if (v === 'Vencida')    data.cell.styles.textColor = C.err;
        if (v === 'Por vencer') data.cell.styles.textColor = C.warn;
        if (v === 'Al dia')     data.cell.styles.textColor = C.ok;
      }
      // Colorear columna Pagado
      if (data.section === 'body' && data.column.index === 7) {
        const val = parseFloat(String(data.cell.text[0]).replace(/[^0-9]/g,''));
        if (val > 0) data.cell.styles.textColor = C.ok;
      }
    },
    margin: { left: mg, right: mg },
  });
  y = doc.lastAutoTable.finalY + 8;
 
  // ══ PAGOS PARCIALES EN OBLIGACIONES ═══════════════
  const obligConPagoParcial = pagPend.filter(r =>
    Number(r.pagado) > 0 && getStatusPag(r) !== 'pagado'
  );
 
  if (obligConPagoParcial.length > 0) {
    if (y > 220) { doc.addPage(); y = 20; }
    text('PAGOS PARCIALES — CUENTAS POR PAGAR', mg, y, { bold: true, size: 10, color: C.dark });
    hrLine(y + 2, C.teal, 0.8);
    y += 6;
 
    const parcRows = obligConPagoParcial.map(r => {
      const pct = Math.round((Number(r.pagado) || 0) / (Number(r.total) || 1) * 100);
      return [
        `${r.tipo || 'SERV'}-${r.ref || '—'}`,
        r.prov?.length > 25 ? r.prov.slice(0, 24) + '…' : (r.prov || '—'),
        fmtD(r.venc),
        fmt(r.total),
        fmt(r.pagado),
        `${pct}%`,
        fmt(r.saldo),
      ];
    });
 
    doc.autoTable({
      startY: y,
      head: [['Referencia', 'Proveedor', 'Vencimiento', 'Total', 'Pagado', '% Avance', 'Saldo']],
      body: parcRows,
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: C.dark, textColor: C.white, fontSize: 7, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 22 }, 1: { cellWidth: 42 }, 2: { cellWidth: 20, halign: 'center' },
        3: { cellWidth: 24, halign: 'right' }, 4: { cellWidth: 22, halign: 'right' },
        5: { cellWidth: 16, halign: 'center' }, 6: { cellWidth: 22, halign: 'right' },
      },
      alternateRowStyles: { fillColor: C.gray },
      didParseCell: (data) => {
        if (data.section === 'body') {
          if (data.column.index === 4) data.cell.styles.textColor = C.ok;
          if (data.column.index === 6) data.cell.styles.textColor = C.err;
        }
      },
      margin: { left: mg, right: mg },
    });
    y = doc.lastAutoTable.finalY + 8;
  }
 
  // ══ TOP CLIENTES POR SALDO ════════════════════════
  if (y > 230) { doc.addPage(); y = 20; }
  text('TOP CLIENTES POR SALDO PENDIENTE', mg, y, { bold: true, size: 10, color: C.dark });
  hrLine(y + 2, C.teal, 0.8);
  y += 6;
 
  const mapCli = {};
  DB.cobrar.forEach(r => {
    if (Number(r.saldo) > 0) mapCli[r.cli] = (mapCli[r.cli] || 0) + Number(r.saldo);
  });
  const topCli = Object.entries(mapCli)
    .sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([cli, saldo], i) => [`${i + 1}`, cli, fmt(saldo)]);
 
  doc.autoTable({
    startY: y,
    head: [['#', 'Cliente', 'Saldo Total']],
    body: topCli.length > 0 ? topCli : [['', 'Sin saldos pendientes', '']],
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: C.dark, textColor: C.white, fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 100 },
      2: { cellWidth: 40, halign: 'right', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: C.gray },
    margin: { left: mg, right: mg },
  });
  y = doc.lastAutoTable.finalY + 8;
 
  // ══ CARTERA POR EDADES ════════════════════════════
  if (y > 230) { doc.addPage(); y = 20; }
  text('CARTERA POR EDADES (ANTIGUEDAD)', mg, y, { bold: true, size: 10, color: C.dark });
  hrLine(y + 2, C.teal, 0.8);
  y += 6;
 
  const tramosAge = [
    { key: 'corriente', label: 'Corriente (no vencida)' },
    { key: '1-30',      label: '1 - 30 dias vencida' },
    { key: '31-60',     label: '31 - 60 dias vencida' },
    { key: '61-90',     label: '61 - 90 dias vencida' },
    { key: 'castigada', label: 'Castigada (+90 dias vencida)' },
  ];
  const grupos = {};
  tramosAge.forEach(t => { grupos[t.key] = { count: 0, total: 0 }; });
  DB.cobrar.forEach(r => {
    if (getStatusCob(r) === 'pagado') return;
    const d = daysDiff(r.venc);
    if (d === null) return;
    const s = Number(r.saldo) || 0;
    if (d >= 0)          { grupos['corriente'].count++; grupos['corriente'].total += s; }
    else if (d >= -30)   { grupos['1-30'].count++;      grupos['1-30'].total += s; }
    else if (d >= -60)   { grupos['31-60'].count++;     grupos['31-60'].total += s; }
    else if (d >= -90)   { grupos['61-90'].count++;     grupos['61-90'].total += s; }
    else                 { grupos['castigada'].count++; grupos['castigada'].total += s; }
  });
  const totalCart = Object.values(grupos).reduce((s, g) => s + g.total, 0);
  const edadRows  = tramosAge.map(t => {
    const g   = grupos[t.key];
    const pct = totalCart > 0 ? ((g.total / totalCart) * 100).toFixed(1) + '%' : '0%';
    return [t.label, String(g.count), fmt(g.total), pct];
  });
  edadRows.push(['TOTAL', '', fmt(totalCart), '100%']);
 
  doc.autoTable({
    startY: y,
    head: [['Tramo', 'Facturas', 'Saldo', '% del Total']],
    body: edadRows,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: C.dark, textColor: C.white, fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 70 }, 1: { cellWidth: 20, halign: 'center' },
      2: { cellWidth: 50, halign: 'right' }, 3: { cellWidth: 30, halign: 'right' },
    },
    alternateRowStyles: { fillColor: C.gray },
    didParseCell: (data) => {
      if (data.row.index === edadRows.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [220, 230, 240];
      }
    },
    margin: { left: mg, right: mg },
  });
 
 
  // ══ CARTERA POR EDADES — DETALLE POR FACTURA ══════
  doc.addPage(); y = 20;
  text('CARTERA POR EDADES - DETALLE POR FACTURA', mg, y, { bold: true, size: 10, color: C.dark });
  hrLine(y + 2, C.teal, 0.8);
  y += 6;
 
  const tramosDetalle = [
    { key: 'corriente', label: 'CORRIENTE (no vencida)',     col: C.ok          },
    { key: '1-30',      label: '1 - 30 dias vencida',        col: C.warn        },
    { key: '31-60',     label: '31 - 60 dias vencida',       col: [240,122,79]  },
    { key: '61-90',     label: '61 - 90 dias vencida',       col: C.err         },
    { key: 'castigada', label: 'CASTIGADA - mas de 90 dias', col: [139,26,26]   },
  ];
 
  const gDet = { corriente: [], '1-30': [], '31-60': [], '61-90': [], castigada: [] };
  DB.cobrar.forEach(r => {
    if (getStatusCob(r) === 'pagado') return;
    const d = daysDiff(r.venc);
    if (d === null) return;
    const s = Number(r.saldo) > 0 ? Number(r.saldo)
            : Number(r.neto)  > 0 ? Number(r.neto)
            : Number(r.total) > 0 ? Number(r.total) : 0;
    if (!s) return;
    const key = d >= 0 ? 'corriente'
              : Math.abs(d) <= 30 ? '1-30'
              : Math.abs(d) <= 60 ? '31-60'
              : Math.abs(d) <= 90 ? '61-90' : 'castigada';
    gDet[key].push({ ...r, _s: s, _d: d });
  });
 
  tramosDetalle.forEach(tramo => {
    const filas = gDet[tramo.key];
    if (!filas.length) return;
    if (y > 240) { doc.addPage(); y = 20; }
 
    rect(mg, y - 1, W - mg * 2, 7, [240, 244, 248]);
    doc.setDrawColor(...tramo.col);
    doc.setLineWidth(1.5);
    doc.line(mg, y - 1, mg, y + 6);
    text(tramo.label, mg + 4, y + 4, { bold: true, size: 8, color: tramo.col });
    const tot = filas.reduce((s, r) => s + r._s, 0);
    text(filas.length + ' facturas - Total: ' + fmt(tot), W - mg, y + 4,
      { size: 7, color: C.muted, align: 'right' });
    y += 9;
 
    doc.autoTable({
      startY: y,
      head: [['Folio','Cliente','NIT','F.Factura','Vencimiento','Dias','Total','Saldo']],
      body: filas.sort((a,b)=>a._d-b._d).map(r => [
        (r.pre||'OPP')+'-'+r.folio,
        (r.cli||'?').slice(0,26),
        r.nit||'?',
        fmtD(r.fecha),
        fmtD(r.venc),
        r._d<0 ? Math.abs(r._d)+'d venc.' : r._d+'d',
        fmt(r.total),
        fmt(r._s),
      ]),
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 1.8, textColor: [50,50,50] },
      headStyles: { fillColor: C.dark, textColor: C.white, fontSize: 7, fontStyle: 'bold' },
      columnStyles: {
        0:{cellWidth:20}, 1:{cellWidth:40}, 2:{cellWidth:22},
        3:{cellWidth:18}, 4:{cellWidth:18}, 5:{cellWidth:14,halign:'center'},
        6:{cellWidth:24,halign:'right'}, 7:{cellWidth:26,halign:'right',fontStyle:'bold'},
      },
      alternateRowStyles: { fillColor: [242,244,247] },
      didParseCell: (data) => {
        if (data.section==='body' && data.column.index===7)
          data.cell.styles.textColor = tramo.col;
      },
      margin: { left: mg, right: mg },
    });
    y = doc.lastAutoTable.finalY + 6;
  });
 
  const totEdades = Object.values(gDet).reduce((s,a)=>s+a.reduce((ss,r)=>ss+r._s,0),0);
  if (y > 260) { doc.addPage(); y = 20; }
  rect(mg, y, W-mg*2, 8, C.dark);
  text('TOTAL CARTERA ACTIVA', mg+3, y+5.5, { bold:true, size:8, color:C.white });
  text(fmt(totEdades), W-mg-3, y+5.5, { bold:true, size:9, color:C.teal, align:'right' });
  y += 14;
 
  // ══ RETENCIONES POR TERCERO ════════════════════════
  doc.addPage(); y = 20;
  text('RETENCIONES APLICADAS POR TERCERO', mg, y, { bold:true, size:10, color:C.dark });
  hrLine(y+2, C.teal, 0.8);
  y += 4;
  text('Retenciones calculadas sobre facturas registradas (cobrar y pagar).',
    mg, y+4, { size:7, color:C.muted });
  y += 10;
 
  // Cobrar
  const rCob = DB.cobrar
    .filter(r => (Number(r.retefuenteVal)||0)+(Number(r.retivaVal)||0)+(Number(r.reteicaVal)||0) > 0)
    .map(r => [
      (r.pre||'OPP')+'-'+r.folio,
      (r.cli||'?').slice(0,24), r.nit||'?', fmtD(r.fecha), fmt(r.total),
      r.retefuentePct ? r.retefuentePct+'%' : '-', Number(r.retefuenteVal)>0 ? fmt(r.retefuenteVal) : '-',
      r.reteivaP      ? r.reteivaP+'%'      : '-', Number(r.retivaVal)    >0 ? fmt(r.retivaVal)     : '-',
      r.reteicaPct    ? r.reteicaPct+'%'    : '-', Number(r.reteicaVal)   >0 ? fmt(r.reteicaVal)    : '-',
      fmt((Number(r.retefuenteVal)||0)+(Number(r.retivaVal)||0)+(Number(r.reteicaVal)||0)),
    ]);
 
  if (rCob.length > 0) {
    text('Retencion en facturas por COBRAR (clientes)', mg, y, { bold:true, size:8, color:C.ok });
    y += 4;
    doc.autoTable({
      startY: y,
      head: [['Folio','Cliente','NIT','Fecha','Total','RteFte%','Rte.Fte','RteIVA%','Rte.IVA','RteICA%','Rte.ICA','Tot.Rete']],
      body: rCob, theme:'grid',
      styles:{ fontSize:6.5, cellPadding:1.8, textColor:[50,50,50] },
      headStyles:{ fillColor:C.dark, textColor:C.white, fontSize:6.5, fontStyle:'bold' },
      columnStyles:{
        0:{cellWidth:17},1:{cellWidth:30},2:{cellWidth:19},3:{cellWidth:16},4:{cellWidth:18,halign:'right'},
        5:{cellWidth:11,halign:'center'},6:{cellWidth:17,halign:'right'},
        7:{cellWidth:11,halign:'center'},8:{cellWidth:15,halign:'right'},
        9:{cellWidth:11,halign:'center'},10:{cellWidth:15,halign:'right'},
        11:{cellWidth:17,halign:'right',fontStyle:'bold'},
      },
      alternateRowStyles:{ fillColor:[242,244,247] },
      didParseCell:(d)=>{ if(d.section==='body'&&d.column.index===11) d.cell.styles.textColor=C.err; },
      margin:{ left:mg, right:mg },
    });
    y = doc.lastAutoTable.finalY + 4;
 
    const tfRF = DB.cobrar.reduce((s,r)=>s+(Number(r.retefuenteVal)||0),0);
    const tfRI = DB.cobrar.reduce((s,r)=>s+(Number(r.retivaVal)||0),0);
    const tfRC = DB.cobrar.reduce((s,r)=>s+(Number(r.reteicaVal)||0),0);
    rect(mg, y, W-mg*2, 8, [235,245,235]);
    text('Subtotal clientes - RteFte: '+fmt(tfRF)+'  RteIVA: '+fmt(tfRI)+'  RteICA: '+fmt(tfRC)+'  TOTAL: '+fmt(tfRF+tfRI+tfRC),
      W-mg-3, y+5.5, { bold:true, size:7, color:C.ok, align:'right' });
    y += 12;
  }
 
  // Pagar
  const rPag = DB.pagar
    .filter(r => (Number(r.retefuenteVal)||0)+(Number(r.retivaVal)||0)+(Number(r.reteicaVal)||0) > 0)
    .map(r => [
      (r.tipo||'SERV')+'-'+(r.ref||'?'),
      (r.prov||'?').slice(0,24), r.nit||'?', fmtD(r.fecha), fmt(r.total),
      r.retefuentePct ? r.retefuentePct+'%' : '-', Number(r.retefuenteVal)>0 ? fmt(r.retefuenteVal) : '-',
      r.reteivaP      ? r.reteivaP+'%'      : '-', Number(r.retivaVal)    >0 ? fmt(r.retivaVal)     : '-',
      r.reteicaPct    ? r.reteicaPct+'%'    : '-', Number(r.reteicaVal)   >0 ? fmt(r.reteicaVal)    : '-',
      fmt((Number(r.retefuenteVal)||0)+(Number(r.retivaVal)||0)+(Number(r.reteicaVal)||0)),
    ]);
 
  if (rPag.length > 0) {
    if (y > 220) { doc.addPage(); y = 20; }
    text('Retencion en facturas por PAGAR (proveedores)', mg, y, { bold:true, size:8, color:C.err });
    y += 4;
    doc.autoTable({
      startY: y,
      head: [['Ref.','Proveedor','NIT','Fecha','Total','RteFte%','Rte.Fte','RteIVA%','Rte.IVA','RteICA%','Rte.ICA','Tot.Rete']],
      body: rPag, theme:'grid',
      styles:{ fontSize:6.5, cellPadding:1.8, textColor:[50,50,50] },
      headStyles:{ fillColor:C.dark, textColor:C.white, fontSize:6.5, fontStyle:'bold' },
      columnStyles:{
        0:{cellWidth:17},1:{cellWidth:30},2:{cellWidth:19},3:{cellWidth:16},4:{cellWidth:18,halign:'right'},
        5:{cellWidth:11,halign:'center'},6:{cellWidth:17,halign:'right'},
        7:{cellWidth:11,halign:'center'},8:{cellWidth:15,halign:'right'},
        9:{cellWidth:11,halign:'center'},10:{cellWidth:15,halign:'right'},
        11:{cellWidth:17,halign:'right',fontStyle:'bold'},
      },
      alternateRowStyles:{ fillColor:[242,244,247] },
      didParseCell:(d)=>{ if(d.section==='body'&&d.column.index===11) d.cell.styles.textColor=C.err; },
      margin:{ left:mg, right:mg },
    });
    y = doc.lastAutoTable.finalY + 4;
 
    const tpRF = DB.pagar.reduce((s,r)=>s+(Number(r.retefuenteVal)||0),0);
    const tpRI = DB.pagar.reduce((s,r)=>s+(Number(r.retivaVal)||0),0);
    const tpRC = DB.pagar.reduce((s,r)=>s+(Number(r.reteicaVal)||0),0);
    rect(mg, y, W-mg*2, 8, [245,235,235]);
    text('Subtotal proveedores - RteFte: '+fmt(tpRF)+'  RteIVA: '+fmt(tpRI)+'  RteICA: '+fmt(tpRC)+'  TOTAL: '+fmt(tpRF+tpRI+tpRC),
      W-mg-3, y+5.5, { bold:true, size:7, color:C.err, align:'right' });
    y += 12;
  }
 
  if (!rCob.length && !rPag.length) {
    rect(mg, y, W-mg*2, 14, [242,244,247]);
    text('No se encontraron retenciones registradas en las facturas.',
      W/2, y+9, { size:8, color:C.muted, align:'center' });
    y += 18;
  }
 
 
  // ══ PIE EN TODAS LAS PÁGINAS ══════════════════════
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFillColor(...C.dark);
    doc.rect(0, 284, W, 13, 'F');
    text(`${empNombre} · NIT ${empNitStr} · OppCartera`,
      mg, 291, { color: [160,189,212], size: 7 });
    text(`Pagina ${p} de ${totalPages}`,
      W - mg, 291, { color: [160,189,212], size: 7, align: 'right' });
    text('Documento generado automaticamente',
      W / 2, 291, { color: [90,136,153], size: 6, align: 'center' });
  }
 
  const nombreArchivo = `Reporte_Cartera_${hoy.getFullYear()}_${String(hoy.getMonth()+1).padStart(2,'0')}.pdf`;
  doc.save(nombreArchivo);
  toast('Reporte PDF generado ✓', 'ok');
}