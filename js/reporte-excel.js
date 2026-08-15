// ══════════════════════════════════════════════════════
// reporte-excel.js — Exportación completa a Excel
// Usa SheetJS (XLSX) ya cargado en index.html
// ══════════════════════════════════════════════════════

async function generarReporteExcel() {
  if (typeof XLSX === 'undefined') {
    toast('SheetJS no disponible', 'err'); return;
  }
  toast('Generando Excel… espera un momento', 'info');

  try {
    const wb  = XLSX.utils.book_new();
    const hoy = new Date();
    const fechaStr = hoy.toLocaleDateString('es-CO',
      { day: '2-digit', month: '2-digit', year: 'numeric' });

    // ── Helpers ───────────────────────────────────────
    const n = v => Number(v) || 0;
    const addSheet = (name, rows) => {
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, name);
      return ws;
    };

    // Ajustar anchos de columna automáticamente
    const autoWidth = (ws, rows) => {
      if (!rows.length) return;
      const cols = rows[0].length;
      ws['!cols'] = Array.from({ length: cols }, (_, ci) => ({
        wch: Math.min(50, Math.max(10,
          ...rows.map(r => String(r[ci] ?? '').length)
        ))
      }));
    };

    // ── 1. RESUMEN EJECUTIVO ──────────────────────────
    const cobPend  = DB.cobrar.filter(r => getStatusCob(r) !== 'pagado');
    const pagPend  = DB.pagar.filter(r => getStatusPag(r) !== 'pagado');
    const totalCob = cobPend.reduce((s, r) => s + n(r.saldo), 0);
    const totalPag = pagPend.reduce((s, r) => s + n(r.saldo), 0);
    const vencidos = DB.cobrar.filter(r => getStatusCob(r) === 'vencido');
    const totVenc  = vencidos.reduce((s, r) => s + n(r.saldo), 0);
    const castigadas = DB.cobrar.filter(r => esCastigada(r));
    const totCast  = castigadas.reduce((s, r) => s + n(r.saldo), 0);
    const balance  = totalCob - totalPag;

    const resumenRows = [
      [`REPORTE DE CARTERA — ${(empresaActual?.nombre || 'Empresa').toUpperCase()}`],
      [`NIT: ${empresaActual?.nit || '—'}   Generado: ${fechaStr}`],
      [],
      ['INDICADOR', 'VALOR', 'DETALLE'],
      ['Por Cobrar (saldo activo)', totalCob, `${cobPend.length} facturas activas`],
      ['Por Pagar (saldo activo)',  totalPag, `${pagPend.length} obligaciones activas`],
      ['Balance Neto',              balance,   balance >= 0 ? 'Favorable' : 'Deficit'],
      ['Cartera Vencida',           totVenc,   `${vencidos.length} facturas vencidas`],
      ['Cartera Castigada (+90d)',   totCast,   `${castigadas.length} facturas castigadas`],
      [],
    ];
    const wsRes = addSheet('Resumen', resumenRows);
    autoWidth(wsRes, resumenRows);

    // ── 2. POR COBRAR ─────────────────────────────────
    const cobHead = ['Folio', 'Cliente', 'NIT', 'F. Factura', 'Vencimiento',
                     'Dias', 'Estado', 'Total', 'Anticipo', 'Neto', 'Abonado', 'Saldo',
                     'Rte.Fuente %', 'Rte.Fuente $', 'Rte.IVA %', 'Rte.IVA $',
                     'Rte.ICA %', 'Rte.ICA $', 'Categoria'];

    const cobRows = [cobHead, ...DB.cobrar
      .sort((a, b) => (daysDiff(a.venc) ?? 999) - (daysDiff(b.venc) ?? 999))
      .map(r => {
        const d       = daysDiff(r.venc);
        const st      = getStatusCob(r);
        const abonado = n(r.total) - n(r.saldo);
        return [
          `${r.pre || 'OPP'}-${r.folio}`,
          r.cli || '—',
          r.nit || '—',
          r.fecha || '—',
          r.venc  || '—',
          d !== null ? (d < 0 ? -Math.abs(d) : d) : '',
          st,
          n(r.total),
          n(r.vanticipo),
          n(r.neto),
          abonado > 0 ? abonado : 0,
          n(r.saldo),
          n(r.retefuentePct),
          n(r.retefuenteVal),
          n(r.reteivaP),
          n(r.retivaVal),
          n(r.reteicaPct),
          n(r.reteicaVal),
          r.categoria || '',
        ];
      })
    ];
    const wsCob = addSheet('Por Cobrar', cobRows);
    autoWidth(wsCob, cobRows);

    // ── 3. POR PAGAR ──────────────────────────────────
    const pagHead = ['Referencia', 'Proveedor', 'NIT', 'Categoria', 'F. Factura',
                     'Vencimiento', 'Dias', 'Estado', 'Total', 'Neto',
                     'Pagado', 'Saldo',
                     'Rte.Fuente %', 'Rte.Fuente $', 'Rte.IVA %', 'Rte.IVA $',
                     'Rte.ICA %', 'Rte.ICA $'];

    const pagRows = [pagHead, ...DB.pagar
      .sort((a, b) => (daysDiff(a.venc) ?? 999) - (daysDiff(b.venc) ?? 999))
      .map(r => {
        const d  = daysDiff(r.venc);
        const st = getStatusPag(r);
        return [
          `${r.tipo || 'SERV'}-${r.ref || '—'}`,
          r.prov || '—',
          r.nit  || '—',
          r.categoria || '—',
          r.fecha || '—',
          r.venc  || '—',
          d !== null ? (d < 0 ? -Math.abs(d) : d) : '',
          st,
          n(r.total),
          n(r.neto),
          n(r.pagado),
          n(r.saldo),
          n(r.retefuentePct),
          n(r.retefuenteVal),
          n(r.reteivaP),
          n(r.retivaVal),
          n(r.reteicaPct),
          n(r.reteicaVal),
        ];
      })
    ];
    const wsPag = addSheet('Por Pagar', pagRows);
    autoWidth(wsPag, pagRows);

    // ── 4. CARTERA POR EDADES ─────────────────────────
    const tramosXls = [
      { key: 'corriente', label: 'Corriente (no vencida)'    },
      { key: '1-30',      label: '1 - 30 dias vencida'       },
      { key: '31-60',     label: '31 - 60 dias vencida'      },
      { key: '61-90',     label: '61 - 90 dias vencida'      },
      { key: 'castigada', label: 'Castigada (mas de 90 dias)'},
    ];

    const gEdad = { corriente:[], '1-30':[], '31-60':[], '61-90':[], castigada:[] };
    DB.cobrar.forEach(r => {
      if (getStatusCob(r) === 'pagado') return;
      const d = daysDiff(r.venc);
      if (d === null) return;
      const s = n(r.saldo) > 0 ? n(r.saldo) : n(r.neto) > 0 ? n(r.neto) : n(r.total);
      if (!s) return;
      const key = d >= 0 ? 'corriente'
                : Math.abs(d) <= 30 ? '1-30'
                : Math.abs(d) <= 60 ? '31-60'
                : Math.abs(d) <= 90 ? '61-90' : 'castigada';
      gEdad[key].push({ ...r, _s: s, _d: d });
    });

    const edadHead = ['Tramo', 'Folio', 'Cliente', 'NIT',
                      'F. Factura', 'Vencimiento', 'Dias Vencida', 'Total', 'Saldo'];
    const edadRows = [edadHead];

    let grandTotal = 0;
    tramosXls.forEach(tramo => {
      const filas = gEdad[tramo.key];
      const totTramo = filas.reduce((s, r) => s + r._s, 0);
      grandTotal += totTramo;

      if (filas.length === 0) {
        edadRows.push([tramo.label, '(sin facturas)', '', '', '', '', '', 0, 0]);
        return;
      }

      filas.sort((a, b) => a._d - b._d).forEach(r => {
        edadRows.push([
          tramo.label,
          `${r.pre || 'OPP'}-${r.folio}`,
          r.cli || '—',
          r.nit || '—',
          r.fecha || '—',
          r.venc  || '—',
          r._d < 0 ? Math.abs(r._d) : 0,
          n(r.total),
          r._s,
        ]);
      });
      // Subtotal del tramo
      edadRows.push(['', '', `SUBTOTAL ${tramo.label}`, '', '', '', '', '', totTramo]);
      edadRows.push([]); // espacio
    });

    edadRows.push(['', '', 'TOTAL CARTERA ACTIVA', '', '', '', '', '', grandTotal]);
    const wsEdad = addSheet('Cartera por Edades', edadRows);
    autoWidth(wsEdad, edadRows);

    // ── 5. RETENCIONES ────────────────────────────────
    const reteHead = ['Tipo', 'Tercero', 'NIT', 'Folio/Ref',
                      'Fecha', 'Total Factura', 'Neto',
                      'Rte.Fuente %', 'Rte.Fuente $',
                      'Rte.IVA %',    'Rte.IVA $',
                      'Rte.ICA %',    'Rte.ICA $',
                      'Total Retenciones'];

    const reteRows = [reteHead];

    // Cobrar
    DB.cobrar.forEach(r => {
      const rf = n(r.retefuenteVal);
      const ri = n(r.retivaVal);
      const rc = n(r.reteicaVal);
      if (rf + ri + rc === 0) return;
      reteRows.push([
        'Cliente',
        r.cli || '—',
        r.nit || '—',
        `${r.pre || 'OPP'}-${r.folio}`,
        r.fecha || '—',
        n(r.total),
        n(r.neto),
        n(r.retefuentePct), rf,
        n(r.reteivaP),      ri,
        n(r.reteicaPct),    rc,
        rf + ri + rc,
      ]);
    });

    // Pagar
    DB.pagar.forEach(r => {
      const rf = n(r.retefuenteVal);
      const ri = n(r.retivaVal);
      const rc = n(r.reteicaVal);
      if (rf + ri + rc === 0) return;
      reteRows.push([
        'Proveedor',
        r.prov || '—',
        r.nit  || '—',
        `${r.tipo || 'SERV'}-${r.ref || '—'}`,
        r.fecha || '—',
        n(r.total),
        n(r.neto),
        n(r.retefuentePct), rf,
        n(r.reteivaP),      ri,
        n(r.reteicaPct),    rc,
        rf + ri + rc,
      ]);
    });

    // Totales de retenciones
    const totRF = reteRows.slice(1).reduce((s, r) => s + (n(r[8])), 0);
    const totRI = reteRows.slice(1).reduce((s, r) => s + (n(r[10])), 0);
    const totRC = reteRows.slice(1).reduce((s, r) => s + (n(r[12])), 0);
    reteRows.push([]);
    reteRows.push(['TOTALES', '', '', '', '', '', '',
                   '', totRF, '', totRI, '', totRC, totRF + totRI + totRC]);

    const wsRete = addSheet('Retenciones', reteRows);
    autoWidth(wsRete, reteRows);

    // ── 6. TERCEROS ───────────────────────────────────
    const tercHead = ['Tipo', 'Razon Social', 'NIT', 'Ciudad', 'Contacto',
                      'Email', 'Telefono', 'Regimen', 'Plazo Credito',
                      'Limite Credito', 'Rte.Fuente %', 'Rte.IVA %', 'Rte.ICA %'];
    const tercRows = [tercHead, ...DB.terceros.map(t => [
      t.tipo || '—',
      t.razonSocial || '—',
      t.nit     || '—',
      t.ciudad  || '—',
      t.contacto || '—',
      t.email   || '—',
      t.telefono || '—',
      t.regimen || '—',
      n(t.plazoCredito),
      n(t.limiteCredito),
      n(t.retefuente),
      n(t.reteiva),
      n(t.reteica),
    ])];
    const wsTer = addSheet('Terceros', tercRows);
    autoWidth(wsTer, tercRows);

    // ── Guardar archivo ───────────────────────────────
    const mes = hoy.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
      .replace(/ /g, '_');
    const fileName = `Reporte_Cartera_${mes}.xlsx`;
    XLSX.writeFile(wb, fileName);

    toast('Excel generado correctamente ✓', 'ok');
    await logAudit('crear', 'cobrar', {
      descripcion: `Reporte Excel exportado — ${fechaStr}`,
    });

  } catch (e) {
    console.error('Error generando Excel:', e);
    toast('Error al generar Excel: ' + e.message, 'err');
  }
}
