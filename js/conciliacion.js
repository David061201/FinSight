// ══════════════════════════════════════════════════════
// conciliacion.js — Conciliación Bancaria
// ══════════════════════════════════════════════════════

let movimientosBanco = [];

function renderConciliacion() {
  if (movimientosBanco.length === 0) {
    document.getElementById('concil-resultado').style.display = 'none';
    document.getElementById('concil-resumen').style.display   = 'none';
  }
  cargarHistorialConciliaciones();
}

// ── Descargar plantilla CSV ───────────────────────────
function descargarPlantillaCSV() {
  const wb = XLSX.utils.book_new();
  const hoy = todayD();

  // ── Hoja 1: Extracto Bancario ──────────────────────
  const empresa = empresaActual || { nombre: 'Opportuna Consultorías SAS', nit: '901827595-9' };

  // Datos de encabezado
  const encabezado = [
    ['EXTRACTO BANCARIO'],
    [],
    ['INFORMACIÓN DE LA EMPRESA'],
    ['Nombre de la empresa:', empresa.nombre],
    ['NIT:',                  empresa.nit || '901827595-9'],
    ['Dirección:',            ''],
    ['Ciudad:',               ''],
    [],
    ['INFORMACIÓN GENERAL'],
    ['Fecha desde:',  '', 'Fecha hasta:',  ''],
    ['Tipo de cuenta:', '', 'Número de cuenta:', ''],
    ['Sucursal banco:', '', '', ''],
    [],
    ['RESUMEN'],
    ['Saldo anterior:',  '', 'Total abonos:',   ''],
    ['Total cargos:',    '', 'Saldo actual:',   ''],
    ['Saldo promedio:',  '', 'Cupo sugerido:',  ''],
    [],
    ['MOVIMIENTOS'],
    ['Fecha', 'Descripción', 'Sucursal', 'Documento', 'Valor', 'Saldo'],
    // Filas de ejemplo
    [hoy.toISOString().split('T')[0], 'PAGO FACTURA CLIENTE ABC', 'Principal', 'TRF-001', 5000000, 0],
    [hoy.toISOString().split('T')[0], 'PAGO PROVEEDOR XYZ',       'Principal', 'TRF-002', -2500000, 0],
    ['', '', '', '', '', ''],
    ['', '', '', '', '', ''],
    ['', '', '', '', '', ''],
  ];

  const ws = XLSX.utils.aoa_to_sheet(encabezado);

  // ── Estilos de ancho de columnas ──────────────────
  ws['!cols'] = [
    { wch: 22 }, // A
    { wch: 35 }, // B
    { wch: 20 }, // C
    { wch: 20 }, // D
    { wch: 18 }, // E
    { wch: 18 }, // F
  ];

  // ── Rangos combinados para títulos ────────────────
  ws['!merges'] = [
    { s: { r: 0,  c: 0 }, e: { r: 0,  c: 5 } }, // Título principal
    { s: { r: 2,  c: 0 }, e: { r: 2,  c: 5 } }, // INFORMACIÓN DE LA EMPRESA
    { s: { r: 8,  c: 0 }, e: { r: 8,  c: 5 } }, // INFORMACIÓN GENERAL
    { s: { r: 13, c: 0 }, e: { r: 13, c: 5 } }, // RESUMEN
    { s: { r: 17, c: 0 }, e: { r: 17, c: 5 } }, // MOVIMIENTOS
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Extracto Bancario');

  // ── Hoja 2: Instrucciones ─────────────────────────
  const instrucciones = [
    ['INSTRUCCIONES DE USO'],
    [],
    ['1.', 'Completa los datos de la empresa en las celdas en blanco (Dirección, Ciudad)'],
    ['2.', 'Ingresa la Fecha desde y Fecha hasta del período del extracto'],
    ['3.', 'Completa el Tipo de cuenta, Número de cuenta y Sucursal banco'],
    ['4.', 'En RESUMEN ingresa los valores del extracto bancario'],
    ['5.', 'En MOVIMIENTOS ingresa cada transacción del período:'],
    ['',   '  - Fecha: formato YYYY-MM-DD (ej: 2026-04-01)'],
    ['',   '  - Descripción: concepto de la transacción'],
    ['',   '  - Sucursal: nombre de la sucursal bancaria'],
    ['',   '  - Documento: número de referencia o transferencia'],
    ['',   '  - Valor: positivo para abonos, negativo para cargos'],
    ['',   '  - Saldo: saldo acumulado después de cada movimiento'],
    ['6.', 'Guarda el archivo y súbelo en OppCartera → Conciliación → Importar extracto'],
    [],
    ['NOTAS IMPORTANTES'],
    ['- No modifiques los títulos de las columnas de MOVIMIENTOS'],
    ['- No elimines las filas de encabezado'],
    ['- Los valores deben ser numéricos (sin puntos ni comas de miles)'],
    ['- Las fechas deben estar en formato YYYY-MM-DD'],
  ];

  const wsInstr = XLSX.utils.aoa_to_sheet(instrucciones);
  wsInstr['!cols'] = [{ wch: 5 }, { wch: 70 }];
  XLSX.utils.book_append_sheet(wb, wsInstr, 'Instrucciones');

  // ── Descargar ─────────────────────────────────────
  XLSX.writeFile(wb, `Plantilla_Extracto_${empresa.nombre.replace(/\s+/g, '_')}.xlsx`);
  toast('Plantilla Excel descargada ✓', 'ok');
}

// ── Importar extracto CSV ─────────────────────────────
function importarExtracto(input) {
  const file = input.files[0];
  if (!file) return;

  // Aceptar xlsx y xls
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['xlsx', 'xls'].includes(ext)) {
    toast('Solo se aceptan archivos Excel (.xlsx o .xls)', 'err');
    return;
  }

  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = new Uint8Array(e.target.result);
      const wb   = XLSX.read(data, { type: 'array', cellDates: true });

      // Leer la hoja "Extracto Bancario"
      const wsName = wb.SheetNames.includes('Extracto Bancario')
        ? 'Extracto Bancario'
        : wb.SheetNames[0];
      const ws   = wb.Sheets[wsName];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

      // Encontrar la fila de encabezados de MOVIMIENTOS
      let headerRow = -1;
      rows.forEach((row, idx) => {
        if (row[0] === 'Fecha' && row[1] === 'Descripción') headerRow = idx;
      });

      if (headerRow === -1) {
        toast('No se encontró la sección MOVIMIENTOS en el archivo', 'err');
        return;
      }

      // Extraer datos de encabezado del extracto
      const infoEmpresa = {
        nombre:   rows[3]?.[1] || '',
        nit:      rows[4]?.[1] || '',
        dir:      rows[5]?.[1] || '',
        ciudad:   rows[6]?.[1] || '',
      };
      const infoGeneral = {
        fechaDesde:  rows[9]?.[1]  || '',
        fechaHasta:  rows[9]?.[3]  || '',
        tipoCuenta:  rows[10]?.[1] || '',
        numCuenta:   rows[10]?.[3] || '',
        sucursal:    rows[11]?.[1] || '',
      };
      const resumen = {
        saldoAnterior: rows[14]?.[1] || 0,
        totalAbonos:   rows[14]?.[3] || 0,
        totalCargos:   rows[15]?.[1] || 0,
        saldoActual:   rows[15]?.[3] || 0,
        saldoPromedio: rows[16]?.[1] || 0,
        cupoSugerido:  rows[16]?.[3] || 0,
      };

      // Parsear movimientos
      const movimientos = [];
      for (let i = headerRow + 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row[0] && !row[4]) continue; // fila vacía

        const fechaRaw = row[0];
        let fechaStr   = '';

        if (fechaRaw instanceof Date) {
          fechaStr = fechaRaw.toISOString().split('T')[0];
        } else if (typeof fechaRaw === 'string' && fechaRaw.trim()) {
          fechaStr = fechaRaw.trim();
        } else if (typeof fechaRaw === 'number') {
          // Excel serial date
          const d = XLSX.SSF.parse_date_code(fechaRaw);
          fechaStr = `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`;
        }

        const valor = parseFloat(String(row[4] || '0').replace(/[^0-9.\-]/g, '')) || 0;
        if (!fechaStr || valor === 0) continue;

        movimientos.push({
          id:          `mov-${i}`,
          fecha:       fechaStr,
          descripcion: String(row[1] || '').trim(),
          sucursal:    String(row[2] || '').trim(),
          documento:   String(row[3] || '').trim(),
          valor,
          saldo:       parseFloat(String(row[5] || '0').replace(/[^0-9.\-]/g, '')) || 0,
          conciliado:  false,
        });
      }

      if (movimientos.length === 0) {
        toast('No se encontraron movimientos en el archivo', 'warn');
        return;
      }

      movimientosBanco = movimientos;

      // Mostrar resumen del extracto importado
      document.getElementById('concil-instrucciones').style.display = 'none';
      toast(`${movimientos.length} movimientos importados ✓`, 'ok');

      // Mostrar info del extracto
      const infoEl = document.getElementById('concil-info-extracto');
      if (infoEl) {
        infoEl.style.display = 'block';
        infoEl.innerHTML = `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;">
            <div>
              <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">Empresa</div>
              <div style="font-size:13px;font-weight:600;color:var(--t0);">${infoEmpresa.nombre || empresa?.nombre || '—'}</div>
              <div style="font-size:11px;color:var(--t3);">NIT ${infoEmpresa.nit || '—'} · ${infoEmpresa.ciudad || '—'}</div>
            </div>
            <div>
              <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">Período</div>
              <div style="font-size:13px;font-weight:600;color:var(--t0);">${fmtD(infoGeneral.fechaDesde)} → ${fmtD(infoGeneral.fechaHasta)}</div>
              <div style="font-size:11px;color:var(--t3);">${infoGeneral.tipoCuenta || '—'} · ${infoGeneral.numCuenta || '—'}</div>
            </div>
            <div>
              <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">Saldo actual</div>
              <div style="font-size:15px;font-weight:800;color:var(--teal);">${fmt(resumen.saldoActual)}</div>
              <div style="font-size:11px;color:var(--t3);">Anterior: ${fmt(resumen.saldoAnterior)}</div>
            </div>
            <div>
              <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">Movimientos</div>
              <div style="font-size:13px;font-weight:600;color:var(--ok);">↑ ${fmt(resumen.totalAbonos)}</div>
              <div style="font-size:12px;color:var(--err);">↓ ${fmt(resumen.totalCargos)}</div>
            </div>
          </div>`;
      }

      cruzarConciliacion();
    } catch (err) {
      toast('Error al leer el archivo: ' + err.message, 'err');
      console.error(err);
    }
  };
  reader.readAsArrayBuffer(file);
  input.value = '';
}

// ── Algoritmo de cruce ────────────────────────────────
function cruzarConciliacion() {
  // Construir lista de transacciones del sistema
  const transacciones = [];

  // Cobros pagados
  DB.cobrar.forEach(r => {
    if (r.fpago && Number(r.vpago) > 0) {
      transacciones.push({
        id:     r.id,
        tipo:   'cobro',
        fecha:  r.fpago,
        valor:  Number(r.vpago),
        ref:    `${r.pre || 'OPP'}-${r.folio}`,
        nombre: r.cli,
        conciliado: false,
      });
    }
    // Anticipos
    if (r.fanticipo && Number(r.vanticipo) > 0) {
      transacciones.push({
        id:     r.id + '-ant',
        tipo:   'anticipo',
        fecha:  r.fanticipo,
        valor:  Number(r.vanticipo),
        ref:    `ANT-${r.pre || 'OPP'}-${r.folio}`,
        nombre: r.cli,
        conciliado: false,
      });
    }
  });

  // Pagos a proveedores
  DB.pagar.forEach(r => {
    if (Number(r.pagado) > 0) {
      transacciones.push({
        id:     r.id,
        tipo:   'pago',
        fecha:  r.updatedAt?.split('T')[0] || r.venc,
        valor:  Number(r.pagado),
        ref:    `${r.tipo || 'SERV'}-${r.ref || '—'}`,
        nombre: r.prov,
        conciliado: false,
      });
    }
  });

  // Algoritmo: cruce por valor exacto ± 1 día de diferencia
  const movsCopia  = movimientosBanco.map(m => ({ ...m, conciliado: false }));
  const transCopia = transacciones.map(t => ({ ...t, conciliado: false }));

  movsCopia.forEach(mov => {
    if (mov.conciliado) return;
    const valorBanco = Math.abs(mov.valor);

    // Buscar transacción con valor exacto y fecha cercana (±3 días)
    const match = transCopia.find(t => {
      if (t.conciliado) return false;
      const diffValor = Math.abs(t.valor - valorBanco);
      if (diffValor > 1) return false; // tolerancia de $1 por redondeos
      const diffDias  = Math.abs(
        (new Date(mov.fecha + 'T12:00:00') -
         new Date((t.fecha || '') + 'T12:00:00')) / 864e5
      );
      return diffDias <= 3;
    });

    if (match) {
      mov.conciliado   = true;
      mov.matchId      = match.id;
      mov.matchTipo    = match.tipo;
      mov.matchNombre  = match.nombre;
      match.conciliado = true;
    }
  });

  // Calcular resumen
  const conciliados   = movsCopia.filter(m => m.conciliado).length;
  const sinConciliar  = movsCopia.filter(m => !m.conciliado).length;
  const totalEntradas = movsCopia.filter(m => m.valor > 0).reduce((s, m) => s + m.valor, 0);
  const totalSalidas  = movsCopia.filter(m => m.valor < 0).reduce((s, m) => s + Math.abs(m.valor), 0);
  const pctConcil     = Math.round(conciliados / movsCopia.length * 100);

  // Renderizar resumen
  document.getElementById('concil-resumen').style.display  = 'block';
  document.getElementById('concil-resultado').style.display = 'block';
  document.getElementById('concil-instrucciones').style.display = 'none';

  document.getElementById('concil-resumen').innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;">
      <div class="kpi" style="--kc:var(--ok)">
        <div class="kpi-label">Conciliados</div>
        <div class="kpi-val" style="color:var(--ok)">${conciliados}</div>
        <div class="kpi-sub">${pctConcil}% del extracto</div>
      </div>
      <div class="kpi" style="--kc:var(--warn)">
        <div class="kpi-label">Sin conciliar</div>
        <div class="kpi-val" style="color:var(--warn)">${sinConciliar}</div>
        <div class="kpi-sub">Requieren revisión</div>
      </div>
      <div class="kpi" style="--kc:var(--blue)">
        <div class="kpi-label">Entradas banco</div>
        <div class="kpi-val" style="color:var(--blue)">${fmtK(totalEntradas)}</div>
        <div class="kpi-sub">Total ingresos CSV</div>
      </div>
      <div class="kpi" style="--kc:var(--err)">
        <div class="kpi-label">Salidas banco</div>
        <div class="kpi-val" style="color:var(--err)">${fmtK(totalSalidas)}</div>
        <div class="kpi-sub">Total egresos CSV</div>
      </div>
    </div>`;

  // Tabla de movimientos del banco
  document.getElementById('concil-bank-cnt').textContent =
    `${movsCopia.length} movimientos`;

  document.getElementById('tbBanco').innerHTML = movsCopia.map(m => {
    const esEntrada = m.valor > 0;
    const estadoBadge = m.conciliado
      ? `<span class="badge b-ok">✓ Conciliado</span>`
      : `<span class="badge b-warn">Sin cruzar</span>`;
    return `<tr>
      <td style="font-size:12px;">${fmtD(m.fecha)}</td>
      <td style="font-size:12px;">${m.descripcion}
        ${m.conciliado
          ? `<div style="font-size:10px;color:var(--ok);">
               → ${m.matchNombre || m.matchTipo}</div>` : ''}
      </td>
      <td class="td-m" style="color:${esEntrada ? 'var(--ok)' : 'var(--err)'};">
        ${esEntrada ? '+' : '-'}${fmt(Math.abs(m.valor))}
      </td>
      <td>${estadoBadge}</td>
    </tr>`;
  }).join('');

  // Tabla sin conciliar del sistema
  const sinCruzar = transCopia.filter(t => !t.conciliado);
  document.getElementById('concil-sys-cnt').textContent =
    `${sinCruzar.length} sin cruzar`;

  document.getElementById('tbSinConciliar').innerHTML = sinCruzar.length === 0
    ? `<tr><td colspan="5" style="text-align:center;color:var(--t3);padding:20px;">
         ✅ Todos los registros del sistema están conciliados</td></tr>`
    : sinCruzar.map(t => {
        const colorTipo = t.tipo === 'cobro' || t.tipo === 'anticipo'
          ? 'var(--ok)' : 'var(--err)';
        const labelTipo = { cobro: 'Cobro', anticipo: 'Anticipo', pago: 'Pago prov.' }[t.tipo] || t.tipo;
        return `<tr>
          <td><span class="badge ${t.tipo === 'cobro' || t.tipo === 'anticipo'
            ? 'b-ok' : 'b-err'}">${labelTipo}</span></td>
          <td style="font-size:12px;font-family:'Outfit',sans-serif;
            font-weight:700;color:var(--teal);">${t.ref}</td>
          <td style="font-size:12px;">${t.nombre}</td>
          <td style="font-size:12px;">${fmtD(t.fecha)}</td>
          <td class="td-m" style="color:${colorTipo};">${fmt(t.valor)}</td>
        </tr>`;
      }).join('');
  
  // Mostrar botón de guardar
  const btnGuardar = document.getElementById('btn-guardar-concil');
  if (btnGuardar) btnGuardar.style.display = 'inline-flex';

  // Mostrar card IA si hay movimientos sin conciliar
  const iaCard = document.getElementById('ia-concil-card');
  if (iaCard) {
    iaCard.style.display = sinConciliar > 0 ? 'block' : 'none';
    // Reset panel
    const iaPanel = document.getElementById('ia-concil-panel');
    if (iaPanel) iaPanel.innerHTML = `
      <div style="padding:12px 16px;font-size:12px;color:var(--t3);">
        ${sinConciliar} movimiento(s) del banco no se cruzaron automáticamente.
        Haz clic en <strong style="color:var(--teal);">🤖 Analizar con IA</strong>
        para que la IA sugiera a qué factura o pago pertenece cada uno.
      </div>`;
  }
}

// ── Guardar conciliación en Firestore ─────────────────
async function guardarConciliacion() {
  if (movimientosBanco.length === 0) {
    toast('No hay conciliación para guardar', 'warn');
    return;
  }

  const btn = document.getElementById('btn-guardar-concil');
  if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }

  try {
    const hoy    = todayD();
    const datos  = {
      fecha:        hoy.toISOString().split('T')[0],
      fechaHora:    new Date().toISOString(),
      empresa:      empresaActual?.nombre || '—',
      empresaId:    empresaActual?.id     || 'default',
      movimientos:  movimientosBanco,
      totalMov:     movimientosBanco.length,
      conciliados:  movimientosBanco.filter(m => m.conciliado).length,
      sinConciliar: movimientosBanco.filter(m => !m.conciliado).length,
      totalEntradas: movimientosBanco.filter(m => m.valor > 0)
        .reduce((s, m) => s + m.valor, 0),
      totalSalidas: movimientosBanco.filter(m => m.valor < 0)
        .reduce((s, m) => s + Math.abs(m.valor), 0),
      creadoPor:    USER.email,
    };

    await col('conciliaciones').add(datos);
    toast('Conciliación guardada en Firestore ✓', 'ok');
    await logAudit('conciliacion_crear', 'conciliacion', {
      descripcion: `${datos.totalMov} movimientos · ${datos.conciliados} conciliados · Entradas: ${fmt(datos.totalEntradas)} · Salidas: ${fmt(datos.totalSalidas)}`,
    });
    cargarHistorialConciliaciones();

  } catch (e) {
    toast('Error al guardar: ' + e.message, 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '💾 Guardar'; }
  }
}

// ── Cargar historial de conciliaciones ────────────────
async function cargarHistorialConciliaciones() {
  const el = document.getElementById('concil-historial');
  if (!el) return;

  try {
    const snap = await col('conciliaciones')
      .orderBy('fechaHora', 'desc')
      .limit(10)
      .get();

    if (snap.empty) {
      el.innerHTML = `<div style="color:var(--t3);font-size:12px;
        font-style:italic;padding:12px;">Sin conciliaciones guardadas.</div>`;
      return;
    }

    el.innerHTML = snap.docs.map(d => {
      const c   = d.data();
      const pct = Math.round(c.conciliados / c.totalMov * 100);
      return `
        <div style="padding:10px 14px;border-bottom:1px solid var(--border);transition:.15s;"
          onmouseover="this.style.background='rgba(13,29,53,.4)'"
          onmouseout="this.style.background='transparent'">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div style="cursor:pointer;flex:1;" onclick="restaurarConciliacion('${d.id}')">
              <div style="font-size:12px;font-weight:600;color:var(--t0);">
                ${fmtD(c.fecha)} — ${c.empresa}
              </div>
              <div style="font-size:11px;color:var(--t3);margin-top:2px;">
                ${c.totalMov} movimientos · ${pct}% conciliados
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <div style="text-align:right;">
                <div style="font-size:11px;color:var(--ok);">↑ ${fmtK(c.totalEntradas)}</div>
                <div style="font-size:11px;color:var(--err);">↓ ${fmtK(c.totalSalidas)}</div>
              </div>
              <button onclick="eliminarConciliacion('${d.id}',event)"
                style="background:var(--err-dim);color:var(--err);border:1px solid rgba(240,79,79,.2);
                  padding:4px 8px;border-radius:6px;cursor:pointer;font-size:11px;white-space:nowrap;
                  flex-shrink:0;" title="Eliminar conciliación">🗑</button>
            </div>
          </div>
          <div class="pbar" style="margin-top:6px;">
            <div class="pfill" style="width:${pct}%;"></div>
          </div>
        </div>`;
    }).join('');

  } catch (e) {
    el.innerHTML = `<div style="color:var(--err);font-size:12px;padding:12px;">
      Error cargando historial: ${e.message}</div>`;
  }
}


// ── Eliminar una conciliación guardada ────────────────
async function eliminarConciliacion(docId, e) {
  if (e) e.stopPropagation();
  confirmarEliminacion({
    titulo:      '¿Eliminar conciliación?',
    descripcion: 'Se eliminará este registro del historial de conciliaciones.',
    advertencia: 'Esta acción no se puede deshacer.',
    onConfirm:   async () => {
      try {
        await col('conciliaciones').doc(docId).delete();
        toast('Conciliación eliminada ✓', 'ok');
        await logAudit('conciliacion_eliminar', 'conciliacion', {
          descripcion: `ID: ${docId}`,
        });
        cargarHistorialConciliaciones();
      } catch (e) {
        toast('Error al eliminar: ' + e.message, 'err');
      }
    }
  });
}
// ── Restaurar una conciliación guardada ───────────────
async function restaurarConciliacion(docId) {
  try {
    const snap = await col('conciliaciones').doc(docId).get();
    if (!snap.exists) return;

    const data = snap.data();
    movimientosBanco = data.movimientos || [];
    toast(`Conciliación del ${fmtD(data.fecha)} restaurada ✓`, 'ok');
    cruzarConciliacion();
    document.getElementById('concil-instrucciones').style.display = 'none';

  } catch (e) {
    toast('Error al restaurar: ' + e.message, 'err');
  }
}
// ══════════════════════════════════════════════════════
// CONCILIACIÓN ASISTIDA POR IA
// ══════════════════════════════════════════════════════

async function conciliacionAsistidaIA() {

  // Movimientos del banco sin conciliar
  const sinCruzar = movimientosBanco.filter(m => !m.conciliado);
  if (sinCruzar.length === 0) {
    toast('Todos los movimientos ya están conciliados ✓', 'ok');
    return;
  }

  const btn   = document.getElementById('btn-ia-concil');
  const panel = document.getElementById('ia-concil-panel');
  if (!panel) return;

  btn.disabled    = true;
  btn.innerHTML   = '<span class="spinner" style="width:13px;height:13px;border-width:2px;"></span> Analizando…';
  panel.style.display = 'block';
  panel.innerHTML = `<div style="padding:16px;text-align:center;color:var(--t3);font-size:12px;">
    <span class="spinner" style="width:16px;height:16px;"></span>
    <div style="margin-top:8px;">La IA está analizando ${sinCruzar.length} movimiento(s) sin cruzar…</div>
  </div>`;

  try {
    // Candidatos del sistema (facturas y pagos disponibles)
    const candidatosCobrar = DB.cobrar
      .filter(r => r.estado !== 'pagado')
      .map(r => ({
        id:     r.id,
        tipo:   'cobro',
        ref:    `${r.pre || 'OPP'}-${r.folio}`,
        nombre: r.cli,
        nit:    r.nit,
        total:  Number(r.neto || r.total || 0),
        saldo:  Number(r.saldo || 0),
        venc:   r.venc,
        fecha:  r.fecha,
      }));

    const candidatosPagar = DB.pagar
      .filter(r => r.estado !== 'pagado')
      .map(r => ({
        id:     r.id,
        tipo:   'pago_proveedor',
        ref:    `${r.tipo || 'SERV'}-${r.ref || ''}`,
        nombre: r.prov,
        nit:    r.nit,
        total:  Number(r.neto || r.total || 0),
        saldo:  Number(r.saldo || 0),
        venc:   r.venc,
        fecha:  r.fecha,
      }));

    const todos = [...candidatosCobrar, ...candidatosPagar];

    const prompt = `Eres un auditor de conciliación bancaria. Analiza los movimientos del banco sin conciliar y sugiere a cuál factura o pago del sistema pertenece cada uno.

MOVIMIENTOS DEL BANCO SIN CONCILIAR (${sinCruzar.length}):
${sinCruzar.map((m, i) => `${i+1}. ID:${m.id} | Fecha:${m.fecha} | Valor:${m.valor > 0 ? '+' : ''}${m.valor} | Desc:"${m.descripcion}" | Doc:${m.documento || '—'}`).join('\n')}

FACTURAS Y PAGOS PENDIENTES EN EL SISTEMA (${todos.length}):
${todos.slice(0, 40).map((t, i) => `${i+1}. ID:${t.id} | Tipo:${t.tipo} | Ref:${t.ref} | Nombre:"${t.nombre}" | Monto:${t.total} | Saldo:${t.saldo} | Venc:${t.venc || '—'}`).join('\n')}

INSTRUCCIONES:
- Para cada movimiento del banco, sugiere la mejor coincidencia del sistema
- Considera: similitud de montos (tolerancia ±5%), fechas cercanas (±10 días), descripción del banco vs nombre del cliente/proveedor
- Si un movimiento no tiene coincidencia clara, indícalo
- Sé conciso y específico

Responde SOLO con JSON válido sin markdown:
{
  "sugerencias": [
    {
      "movId": "id del movimiento banco",
      "movDesc": "descripción corta del movimiento",
      "movValor": número,
      "tieneMatch": true/false,
      "matchId": "id del registro del sistema o null",
      "matchRef": "referencia del registro o null",
      "matchNombre": "nombre cliente/proveedor o null",
      "matchMonto": número o null,
      "confianza": "alta" | "media" | "baja",
      "razon": "explicación brevísima max 80 chars",
      "diferenciaMonto": número o null
    }
  ],
  "resumen": "Una frase con el resultado general del análisis"
}`;

    const texto = await callClaudeProxy({ prompt, maxTokens: 2000 });
    const match = texto.match(/\{[\s\S]+\}/);
    if (!match) throw new Error('Respuesta inválida de la IA');

    const result = JSON.parse(match[0]);
    _renderSugerenciasIA(panel, result, sinCruzar);

  } catch (e) {
    panel.innerHTML = `<div style="padding:12px;color:var(--err);font-size:12px;">
      Error: ${e.message}</div>`;
  } finally {
    btn.disabled  = false;
    btn.innerHTML = '🤖 Analizar con IA';
  }
}

function _renderSugerenciasIA(panel, result, movsSinCruzar) {
  const confColor = { alta: 'var(--ok)', media: 'var(--warn)', baja: 'var(--err)' };
  const confBg    = { alta: 'rgba(14,203,129,.1)', media: 'rgba(246,165,0,.1)', baja: 'rgba(240,79,79,.08)' };
  const confIcon  = { alta: '✅', media: '⚠️', baja: '❓' };

  const sugerencias = result.sugerencias || [];
  const conMatch    = sugerencias.filter(s => s.tieneMatch);
  const sinMatch    = sugerencias.filter(s => !s.tieneMatch);

  panel.innerHTML = `
    <div style="padding:14px 16px 6px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <div style="font-size:13px;font-weight:700;color:var(--t0);">🤖 Sugerencias de la IA</div>
          <div style="font-size:11px;color:var(--t3);margin-top:2px;">${result.resumen || ''}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <span style="font-size:11px;background:rgba(14,203,129,.1);color:var(--ok);border-radius:5px;padding:2px 8px;">
            ${conMatch.length} con sugerencia</span>
          <span style="font-size:11px;background:rgba(246,165,0,.1);color:var(--warn);border-radius:5px;padding:2px 8px;">
            ${sinMatch.length} sin coincidencia</span>
        </div>
      </div>
    </div>

    <div style="border-top:1px solid var(--border);">
    ${sugerencias.map(s => {
      const mov = movsSinCruzar.find(m => m.id === s.movId);
      const cc  = confColor[s.confianza] || 'var(--t2)';
      const cb  = confBg[s.confianza]   || 'transparent';
      const ci  = confIcon[s.confianza] || '•';

      return `
        <div style="padding:12px 16px;border-bottom:1px solid var(--border);
          background:${s.tieneMatch ? cb : 'transparent'};">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
            <div style="flex:1;min-width:0;">
              <!-- Movimiento banco -->
              <div style="display:flex;align-items:center;gap:6px;margin-bottom:5px;">
                <span style="font-size:10px;background:var(--bg4);color:var(--t3);
                  border-radius:4px;padding:1px 6px;flex-shrink:0;">BANCO</span>
                <span style="font-size:12px;color:var(--t1);font-weight:500;
                  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                  ${s.movDesc || mov?.descripcion || '—'}</span>
                <span style="font-size:12px;font-weight:700;font-family:'Outfit',sans-serif;
                  color:${Number(s.movValor) > 0 ? 'var(--ok)' : 'var(--err)'};flex-shrink:0;">
                  ${Number(s.movValor) > 0 ? '+' : ''}${fmt(Math.abs(Number(s.movValor)))}
                </span>
              </div>

              <!-- Sugerencia sistema -->
              ${s.tieneMatch ? `
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-size:11px;color:var(--t3);">→</span>
                <span style="font-size:10px;background:${cb};color:${cc};
                  border-radius:4px;padding:1px 6px;flex-shrink:0;">
                  ${ci} ${s.confianza.toUpperCase()}</span>
                <span style="font-size:12px;color:var(--t0);font-weight:600;">${s.matchRef || '—'}</span>
                <span style="font-size:11px;color:var(--t3);">${s.matchNombre || ''}</span>
                ${s.matchMonto ? `<span style="font-size:11px;color:var(--t3);">
                  ${fmt(s.matchMonto)}</span>` : ''}
                ${s.diferenciaMonto ? `<span style="font-size:10px;color:var(--warn);">
                  Δ${fmt(Math.abs(s.diferenciaMonto))}</span>` : ''}
              </div>
              <div style="font-size:10px;color:var(--t3);margin-top:3px;margin-left:18px;">
                ${s.razon || ''}</div>
              ` : `
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-size:11px;color:var(--t3);">→</span>
                <span style="font-size:11px;color:var(--t3);font-style:italic;">
                  Sin coincidencia en el sistema · ${s.razon || 'Movimiento desconocido'}</span>
              </div>`}
            </div>

            <!-- Botón aplicar -->
            ${s.tieneMatch ? `
            <button onclick="_aplicarSugerenciaIA('${s.movId}','${s.matchId}','${s.matchRef || ''}','${s.matchNombre || ''}')"
              style="flex-shrink:0;background:var(--teal-dim);color:var(--teal);
                border:1px solid rgba(0,212,222,.2);padding:4px 10px;border-radius:6px;
                cursor:pointer;font-size:11px;font-weight:600;white-space:nowrap;">
              ✓ Aplicar
            </button>` : ''}
          </div>
        </div>`;
    }).join('')}
    </div>`;
}

function _aplicarSugerenciaIA(movId, matchId, matchRef, matchNombre) {
  // Marcar el movimiento como conciliado con la sugerencia de la IA
  const mov = movimientosBanco.find(m => m.id === movId);
  if (!mov) return;

  mov.conciliado   = true;
  mov.matchId      = matchId;
  mov.matchNombre  = matchNombre;
  mov.matchRef     = matchRef;
  mov.conciliadoPorIA = true;

  toast(`Movimiento asociado a ${matchRef} ✓`, 'ok');

  // Re-renderizar la tabla del banco
  const tbBanco = document.getElementById('tbBanco');
  if (tbBanco) {
    tbBanco.innerHTML = movimientosBanco.map(m => {
      const esEntrada   = m.valor > 0;
      const estadoBadge = m.conciliado
        ? `<span class="badge b-ok">${m.conciliadoPorIA ? '🤖 IA' : '✓'} Conciliado</span>`
        : `<span class="badge b-warn">Sin cruzar</span>`;
      return `<tr>
        <td style="font-size:12px;">${fmtD(m.fecha)}</td>
        <td style="font-size:12px;">${m.descripcion}
          ${m.conciliado
            ? `<div style="font-size:10px;color:var(--ok);">
               → ${m.matchNombre || m.matchRef || m.matchTipo || ''}</div>` : ''}
        </td>
        <td class="td-m" style="color:${esEntrada ? 'var(--ok)' : 'var(--err)'};">
          ${esEntrada ? '+' : '-'}${fmt(Math.abs(m.valor))}
        </td>
        <td>${estadoBadge}</td>
      </tr>`;
    }).join('');
  }

  // Ocultar la tarjeta de sugerencia aplicada
  const panel = document.getElementById('ia-concil-panel');
  if (panel) {
    const remaining = movimientosBanco.filter(m => !m.conciliado);
    if (remaining.length === 0) {
      panel.innerHTML = `<div style="padding:14px 16px;color:var(--ok);font-size:12px;">
        ✅ Todos los movimientos han sido conciliados.</div>`;
    } else {
      // Actualizar contador
      const contador = panel.querySelector('[data-remaining]');
      if (contador) contador.textContent = remaining.length;
    }
  }

  // Recalcular resumen
  const conciliados  = movimientosBanco.filter(m => m.conciliado).length;
  const pct          = Math.round(conciliados / movimientosBanco.length * 100);
  const resumenEl    = document.getElementById('concil-resumen');
  if (resumenEl) {
    const kpiConcil   = resumenEl.querySelector('.kpi-val');
    if (kpiConcil) kpiConcil.textContent = conciliados;
  }
}
