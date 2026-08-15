// ══════════════════════════════════════════════════════
// acuerdos.js — Acuerdos de Pago
// Permite negociar un plan de cuotas para facturas
// en mora o con saldo pendiente.
// ══════════════════════════════════════════════════════

let _acFactura = null; // factura activa en el modal
//--//

// ── Abrir modal ───────────────────────────────────────
async function openAcuerdo(facturaId) {
  const r = DB.cobrar.find(f => f.id === facturaId);
  if (!r) return;
  _acFactura = r;

  // Resetear form
  document.getElementById('ac-facturaId').value  = facturaId;
  document.getElementById('ac-facturaId').dataset.origen = 'cobrar';
  document.getElementById('ac-monto').value       = r.saldo || '';
  document.getElementById('ac-cuotas').value      = '';
  document.getElementById('ac-frecuencia').value  = 'mensual';
  document.getElementById('ac-obs').value         = '';
  document.getElementById('ac-fechaInicio').value = new Date().toISOString().split('T')[0];
  document.getElementById('ac-preview').style.display = 'none';
  document.getElementById('ac-form').style.display    = '';
  document.getElementById('ac-historial-wrap').style.display = 'none';
  document.getElementById('ac-btn-save').style.display = '';

  // Info de la factura
  document.getElementById('ac-info').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;">
      <div>
        <div style="font-size:14px;font-weight:700;color:var(--t0);">${r.cli}</div>
        <div style="font-size:11px;color:var(--t3);margin-top:2px;">
          ${r.pre || 'OPP'}-${r.folio} · NIT ${r.nit || '—'} · Vence: ${fmtD(r.venc)}
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:10px;color:var(--t3);">Saldo pendiente</div>
        <div style="font-size:18px;font-weight:800;font-family:'Outfit',sans-serif;
          color:var(--err);">${fmt(r.saldo)}</div>
      </div>
    </div>`;

  openM('mAcuerdo');

  // Cargar acuerdos existentes
  await _cargarHistorialAcuerdos(facturaId);
}

// ── Preview del plan de cuotas ────────────────────────
function previewAcuerdo() {
  const monto      = Number(document.getElementById('ac-monto').value) || 0;
  const numCuotas  = parseInt(document.getElementById('ac-cuotas').value) || 0;
  const frecuencia = document.getElementById('ac-frecuencia').value;
  const fechaIni   = document.getElementById('ac-fechaInicio').value;

  const previewEl  = document.getElementById('ac-preview');
  const cuotasEl   = document.getElementById('ac-cuotas-preview');

  if (!monto || !numCuotas || !fechaIni || numCuotas < 1) {
    previewEl.style.display = 'none';
    return;
  }

  const cuotas = _generarCuotas(monto, numCuotas, frecuencia, fechaIni);
  previewEl.style.display = '';

  cuotasEl.innerHTML = `
    <div style="background:var(--bg3);border-radius:var(--r2);overflow:hidden;">
      ${cuotas.map((c, i) => `
        <div style="display:flex;align-items:center;gap:10px;padding:9px 14px;
          ${i < cuotas.length - 1 ? 'border-bottom:1px solid var(--border);' : ''}">
          <div style="width:24px;height:24px;border-radius:50%;background:rgba(79,142,247,.15);
            color:var(--blue);font-size:11px;font-weight:700;display:flex;
            align-items:center;justify-content:center;flex-shrink:0;">${i + 1}</div>
          <div style="flex:1;">
            <div style="font-size:12px;color:var(--t1);">Cuota ${i + 1}</div>
            <div style="font-size:11px;color:var(--t3);">📅 ${fmtD(c.fecha)}</div>
          </div>
          <div style="font-size:14px;font-weight:700;font-family:'Outfit',sans-serif;
            color:var(--ok);">${fmt(c.monto)}</div>
        </div>`).join('')}
      <div style="display:flex;justify-content:space-between;padding:10px 14px;
        background:rgba(79,142,247,.06);border-top:1px solid var(--border);">
        <span style="font-size:12px;font-weight:700;color:var(--t2);">
          ${numCuotas} cuota${numCuotas > 1 ? 's' : ''} · ${frecuencia}</span>
        <span style="font-size:13px;font-weight:800;font-family:'Outfit',sans-serif;
          color:var(--blue);">Total: ${fmt(monto)}</span>
      </div>
    </div>`;
}

// ── Generar array de cuotas ───────────────────────────
function _generarCuotas(monto, numCuotas, frecuencia, fechaIni) {
  const montoCuota = monto / numCuotas;
  const cuotas     = [];
  let fecha        = new Date(fechaIni + 'T12:00:00');

  for (let i = 0; i < numCuotas; i++) {
    cuotas.push({
      numero: i + 1,
      fecha:  fecha.toISOString().split('T')[0],
      monto:  i < numCuotas - 1
        ? Math.round(montoCuota)
        : monto - Math.round(montoCuota) * (numCuotas - 1), // última cuota ajusta redondeo
      pagada: false,
    });

    // Avanzar fecha según frecuencia
    const d = new Date(fecha);
    if      (frecuencia === 'mensual')    d.setMonth(d.getMonth() + 1);
    else if (frecuencia === 'quincenal')  d.setDate(d.getDate() + 15);
    else if (frecuencia === 'semanal')    d.setDate(d.getDate() + 7);
    else                                  d.setMonth(d.getMonth() + 1); // personalizado = mensual
    fecha = d;
  }
  return cuotas;
}

// ── Guardar acuerdo en Firestore ──────────────────────
async function saveAcuerdo() {
  const facturaId  = document.getElementById('ac-facturaId').value;
  const monto      = Number(document.getElementById('ac-monto').value);
  const numCuotas  = parseInt(document.getElementById('ac-cuotas').value);
  const frecuencia = document.getElementById('ac-frecuencia').value;
  const fechaIni   = document.getElementById('ac-fechaInicio').value;
  const obs        = document.getElementById('ac-obs').value.trim();

  // Validaciones
  if (!monto || monto <= 0) {
    toast('Ingresa el monto acordado', 'warn'); return;
  }
  if (!numCuotas || numCuotas < 1) {
    toast('Ingresa el número de cuotas', 'warn'); return;
  }
  if (!fechaIni) {
    toast('Ingresa la fecha de la primera cuota', 'warn'); return;
  }
  const _factActiva = (document.getElementById('ac-facturaId').dataset.origen === 'pagar') ? _acPagFactura : _acFactura;
  if (monto > Number(_factActiva?.saldo || 0) * 1.01) {
    toast('El monto acordado no puede superar el saldo pendiente', 'warn'); return;
  }

  const btn = document.getElementById('ac-btn-save');
  btn.disabled  = true;
  btn.innerHTML = '<span class="spinner" style="width:12px;height:12px;border-width:2px;"></span> Guardando…';

  // Detectar si el acuerdo es de cobrar o pagar
  const origen = document.getElementById('ac-facturaId').dataset.origen || 'cobrar';
  const colName = origen === 'pagar' ? 'pagar' : 'cobrar';
  const facturaActiva = origen === 'pagar' ? _acPagFactura : _acFactura;

  try {
    const cuotas = _generarCuotas(monto, numCuotas, frecuencia, fechaIni);
    const acuerdo = {
      facturaId,
      folio:      origen === 'pagar'
        ? `${facturaActiva?.tipo || 'SERV'}-${facturaActiva?.ref || '—'}`
        : `${facturaActiva?.pre || 'OPP'}-${facturaActiva?.folio}`,
      cliente:    facturaActiva?.cli || facturaActiva?.prov,
      nit:        facturaActiva?.nit,
      monto,
      numCuotas,
      frecuencia,
      fechaInicio: fechaIni,
      obs,
      cuotas,
      estado:     'vigente',
      creadoPor:  USER.email,
      creadoEn:   new Date().toISOString(),
    };

    await col(colName).doc(facturaId)
      .collection('acuerdos').add(acuerdo);

    // Marcar factura como "en acuerdo"
    await col(colName).doc(facturaId).update({
      enAcuerdo:  true,
      updatedBy:  USER.email,
      updatedAt:  new Date().toISOString(),
    });

    await logAudit('crear', colName, {
      folio:       acuerdo.folio,
      cliente:     acuerdo.cliente,
      descripcion: `Acuerdo de pago: ${numCuotas} cuotas de ${fmt(monto / numCuotas)} · ${frecuencia}`,
    });

    toast('Acuerdo de pago guardado ✓', 'ok');
    if (origen === 'pagar') renderPagar(); else renderCobrar();

    // Mostrar historial actualizado
    if (origen === 'pagar') await _cargarHistorialAcuerdosPag(facturaId);
    else                    await _cargarHistorialAcuerdos(facturaId);
    document.getElementById('ac-form').style.display = 'none';

  } catch (e) {
    toast('Error: ' + e.message, 'err');
  } finally {
    btn.disabled  = false;
    btn.innerHTML = '💾 Guardar acuerdo';
  }
}

// ── Cargar historial de acuerdos de una factura ───────
async function _cargarHistorialAcuerdos(facturaId) {
  try {
    const snap = await col('cobrar').doc(facturaId)
      .collection('acuerdos').orderBy('creadoEn', 'desc').get();

    if (snap.empty) return;

    const histWrap = document.getElementById('ac-historial-wrap');
    const histEl   = document.getElementById('ac-historial');
    histWrap.style.display = '';
    document.getElementById('ac-btn-save').style.display = 'none';
    document.getElementById('ac-form').style.display     = 'none';

    histEl.innerHTML = snap.docs.map(d => {
      const a = d.data();
      const cumplidas = (a.cuotas || []).filter(c => c.pagada).length;
      const total     = (a.cuotas || []).length;
      const pct       = total > 0 ? Math.round(cumplidas / total * 100) : 0;
      const stColor   = a.estado === 'cumplido'   ? 'var(--ok)' :
                        a.estado === 'incumplido'  ? 'var(--err)' : 'var(--blue)';

      return `
        <div style="background:var(--bg3);border-radius:var(--r2);padding:14px;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;
            margin-bottom:10px;flex-wrap:wrap;gap:6px;">
            <div>
              <div style="font-size:13px;font-weight:700;color:var(--t0);">
                ${a.numCuotas} cuotas · ${a.frecuencia} · ${fmt(a.monto)}
              </div>
              <div style="font-size:11px;color:var(--t3);margin-top:2px;">
                Desde ${fmtD(a.fechaInicio)} · Creado por ${a.creadoPor}
              </div>
              ${a.obs ? `<div style="font-size:11px;color:var(--t2);margin-top:4px;
                font-style:italic;">"${a.obs}"</div>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="font-size:11px;font-weight:700;color:${stColor};
                background:${stColor}18;border-radius:5px;padding:2px 8px;">
                ${a.estado}</span>
              ${a.estado === 'vigente' ? `
              <button onclick="_eliminarAcuerdo('${facturaId}','${d.id}')"
                style="background:var(--err-dim);color:var(--err);border:1px solid rgba(240,79,79,.2);
                padding:3px 8px;border-radius:5px;cursor:pointer;font-size:11px;">🗑</button>` : ''}
            </div>
          </div>

          <!-- Progreso -->
          <div style="margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:5px;">
              <span style="font-size:11px;color:var(--t3);">${cumplidas}/${total} cuotas pagadas</span>
              <span style="font-size:11px;font-weight:700;
                color:${pct >= 100 ? 'var(--ok)' : pct >= 50 ? 'var(--blue)' : 'var(--warn)'};">
                ${pct}%</span>
            </div>
            <div style="height:6px;background:var(--bg4);border-radius:3px;overflow:hidden;">
              <div style="height:100%;width:${pct}%;background:var(--ok);border-radius:3px;
                transition:.4s;"></div>
            </div>
          </div>

          <!-- Lista de cuotas -->
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${(a.cuotas || []).map((c, i) => {
              const hoy     = new Date().toISOString().split('T')[0];
              const vencida = !c.pagada && c.fecha < hoy;
              return `
                <div style="display:flex;align-items:center;gap:8px;padding:7px 10px;
                  background:${c.pagada ? 'rgba(14,203,129,.06)' : vencida ? 'rgba(240,79,79,.06)' : 'var(--bg2)'};
                  border-radius:7px;border:1px solid ${c.pagada ? 'rgba(14,203,129,.15)' : vencida ? 'rgba(240,79,79,.15)' : 'var(--border)'};">
                  <div style="width:22px;height:22px;border-radius:50%;flex-shrink:0;
                    display:flex;align-items:center;justify-content:center;font-size:11px;
                    background:${c.pagada ? 'var(--ok)' : vencida ? 'var(--err)' : 'var(--bg4)'};
                    color:${c.pagada || vencida ? '#fff' : 'var(--t3)'};">
                    ${c.pagada ? '✓' : vencida ? '!' : i + 1}
                  </div>
                  <div style="flex:1;">
                    <div style="font-size:11px;color:var(--t2);">Cuota ${i + 1}</div>
                    <div style="font-size:10px;color:var(--t3);">📅 ${fmtD(c.fecha)}
                      ${vencida ? '<span style="color:var(--err);font-weight:600;"> · Vencida</span>' : ''}
                      ${c.pagada ? `<span style="color:var(--ok);"> · Pagada ${c.fechaPago ? fmtD(c.fechaPago) : ''}</span>` : ''}
                    </div>
                  </div>
                  <div style="font-size:13px;font-weight:700;font-family:'Outfit',sans-serif;
                    color:${c.pagada ? 'var(--ok)' : vencida ? 'var(--err)' : 'var(--t1)'};">
                    ${fmt(c.monto)}</div>
                  ${!c.pagada ? `
                  <button onclick="_marcarCuotaPagada('${facturaId}','${d.id}',${i})"
                    style="background:rgba(14,203,129,.1);color:var(--ok);
                    border:1px solid rgba(14,203,129,.25);padding:3px 8px;
                    border-radius:5px;cursor:pointer;font-size:10px;font-weight:600;
                    white-space:nowrap;">✓ Pagar</button>` : ''}
                </div>`;
            }).join('')}
          </div>
        </div>`;
    }).join('');

  } catch (e) {
    console.error('Error cargando acuerdos:', e);
  }
}

// ── Marcar cuota como pagada ──────────────────────────
async function _marcarCuotaPagada(facturaId, acuerdoId, cuotaIdx) {
  try {
    const snap = await col('cobrar').doc(facturaId)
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

    // Determinar nuevo estado del acuerdo
    const todasPagadas = cuotas.every(c => c.pagada);
    const nuevoEstado  = todasPagadas ? 'cumplido' : 'vigente';

    await col('cobrar').doc(facturaId)
      .collection('acuerdos').doc(acuerdoId)
      .update({ cuotas, estado: nuevoEstado });

    // Registrar abono automático en la factura
    const montoCuota = cuotas[cuotaIdx].monto;
    const factura    = DB.cobrar.find(r => r.id === facturaId);
    if (factura) {
      const nuevoPagado = (Number(factura.vpago) || 0) + montoCuota;
      const nuevoSaldo  = Math.max(0, (Number(factura.neto || factura.total) || 0) - nuevoPagado);
      await col('cobrar').doc(facturaId).update({
        vpago:  nuevoPagado,
        saldo:  nuevoSaldo,
        estado: nuevoSaldo <= 0 ? 'pagado' : 'parcial',
        updatedBy: USER.email,
        updatedAt: new Date().toISOString(),
      });

      // También registrar en subcolección abonos
      await col('cobrar').doc(facturaId).collection('abonos').add({
        monto:        montoCuota,
        fecha:        cuotas[cuotaIdx].fechaPago,
        tipo:         'parcial',
        origen:       'acuerdo',
        acuerdoId,
        cuotaNumero:  cuotaIdx + 1,
        registradoPor: USER.email,
        creadoEn:     new Date().toISOString(),
      });
    }

    await logAudit('abono', 'cobrar', {
      folio:       `${factura?.pre || 'OPP'}-${factura?.folio}`,
      cliente:     factura?.cli,
      monto:       montoCuota,
      descripcion: `Cuota ${cuotaIdx + 1} de acuerdo de pago`,
    });

    toast(`Cuota ${cuotaIdx + 1} marcada como pagada ✓`, 'ok');
    renderCobrar();
    await _cargarHistorialAcuerdos(facturaId);

  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}

// ── Eliminar acuerdo ──────────────────────────────────
function _eliminarAcuerdo(facturaId, acuerdoId) {
  confirmarEliminacion({
    titulo:      '¿Eliminar acuerdo de pago?',
    descripcion: 'Se eliminará el plan de cuotas. Los pagos ya registrados no se revierten.',
    advertencia: 'Esta acción no se puede deshacer.',
    onConfirm:   async () => {
      await col('cobrar').doc(facturaId)
        .collection('acuerdos').doc(acuerdoId).delete();

      // Quitar flag enAcuerdo si no quedan más acuerdos vigentes
      const restantes = await col('cobrar').doc(facturaId)
        .collection('acuerdos').where('estado', '==', 'vigente').get();
      if (restantes.empty) {
        await col('cobrar').doc(facturaId).update({ enAcuerdo: false });
      }

      toast('Acuerdo eliminado', 'info');
      renderCobrar();
      await _cargarHistorialAcuerdos(facturaId);
      document.getElementById('ac-form').style.display = '';
    },
  });
}

// ── Alertas de cuotas vencidas en el dashboard ────────
// Se llama desde renderDash() para mostrar cuotas vencidas
async function verificarCuotasVencidas() {
  try {
    const hoy      = new Date().toISOString().split('T')[0];
    const alertas  = [];

    for (const r of DB.cobrar.filter(r => r.enAcuerdo)) {
      const snap = await col('cobrar').doc(r.id)
        .collection('acuerdos')
        .where('estado', '==', 'vigente').get();

      snap.docs.forEach(d => {
        const a = d.data();
        (a.cuotas || []).forEach((c, i) => {
          if (!c.pagada && c.fecha < hoy) {
            alertas.push({
              cliente:     r.cli,
              folio:       `${r.pre || 'OPP'}-${r.folio}`,
              cuota:       i + 1,
              fecha:       c.fecha,
              monto:       c.monto,
              facturaId:   r.id,
              acuerdoId:   d.id,
            });
          }
        });
      });
    }

    return alertas;
  } catch (_) {
    return [];
  }
}
