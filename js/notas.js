// ══════════════════════════════════════════════════════
// notas.js — Notas Crédito y Débito
// ══════════════════════════════════════════════════════

let notaTarget = null;

// ── Abrir modal ───────────────────────────────────────
function openNota(facturaId) {
  notaTarget = DB.cobrar.find(x => x.id === facturaId);
  if (!notaTarget) return;

  document.getElementById('nota-factura-id').value = facturaId;
  document.getElementById('nota-tipo').value    = 'NC';
  document.getElementById('nota-numero').value  = '';
  document.getElementById('nota-fecha').value   = toStr(todayD());
  document.getElementById('nota-valor').value   = '';
  document.getElementById('nota-motivo').value  = '';
  document.getElementById('nota-obs').value     = '';
  document.getElementById('nota-preview').style.display = 'none';

  document.getElementById('nota-info').innerHTML =
    `<strong style="color:var(--t0);">${notaTarget.cli}</strong><br>
     <span style="color:var(--t3);">
       ${notaTarget.pre || 'OPP'}-${notaTarget.folio} ·
       Total: ${fmt(notaTarget.total)} ·
       Neto: ${fmt(notaTarget.neto || notaTarget.total)}
     </span><br>
     <span style="color:var(--err);">Saldo pendiente: ${fmt(notaTarget.saldo)}</span>`;

  openM('mNota');
}

// ── Preview del impacto en tiempo real ───────────────
function previewNota() {
  const tipo  = document.getElementById('nota-tipo').value;
  const valor = +document.getElementById('nota-valor').value || 0;
  if (!valor || !notaTarget) {
    document.getElementById('nota-preview').style.display = 'none';
    return;
  }

  const saldoActual   = Number(notaTarget.saldo) || 0;
  const totalActual   = Number(notaTarget.total) || 0;
  const nuevoTotal    = tipo === 'NC'
    ? Math.max(0, totalActual - valor)
    : totalActual + valor;
  const nuevoSaldo    = tipo === 'NC'
    ? Math.max(0, saldoActual - valor)
    : saldoActual + valor;
  const colorTipo = tipo === 'NC' ? 'var(--ok)' : 'var(--warn)';

  document.getElementById('nota-preview').style.display = 'block';
  document.getElementById('nota-preview').innerHTML = `
    <div style="font-weight:700;color:${colorTipo};margin-bottom:8px;">
      ${tipo === 'NC' ? '↓ Nota Crédito — reduce el saldo' : '↑ Nota Débito — aumenta el saldo'}
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
      <div>
        <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">
          Total actual</div>
        <div style="font-family:'Outfit',sans-serif;font-weight:700;color:var(--t1);">
          ${fmt(totalActual)}</div>
      </div>
      <div>
        <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">
          ${tipo === 'NC' ? '− Nota Crédito' : '+ Nota Débito'}</div>
        <div style="font-family:'Outfit',sans-serif;font-weight:700;color:${colorTipo};">
          ${tipo === 'NC' ? '−' : '+'}${fmt(valor)}</div>
      </div>
      <div>
        <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">
          Nuevo saldo</div>
        <div style="font-family:'Outfit',sans-serif;font-weight:800;
          color:${nuevoSaldo > 0 ? 'var(--err)' : 'var(--ok)'};">
          ${fmt(nuevoSaldo)}</div>
      </div>
    </div>`;
}

function onNotaTipoChange() { previewNota(); }

// ── Guardar nota ──────────────────────────────────────
async function saveNota() {
  if (!notaTarget) return;

  const tipo   = document.getElementById('nota-tipo').value;
  const numero = document.getElementById('nota-numero').value.trim();
  const fecha  = document.getElementById('nota-fecha').value;
  const valor  = +document.getElementById('nota-valor').value || 0;
  const motivo = document.getElementById('nota-motivo').value;
  const obs    = document.getElementById('nota-obs').value.trim();

  if (!numero)  { toast('El número de nota es requerido', 'err'); return; }
  if (!valor)   { toast('El valor debe ser mayor a cero', 'err'); return; }
  if (!motivo)  { toast('Selecciona el motivo de la nota', 'err'); return; }

  const saldoActual = Number(notaTarget.saldo) || 0;
  const totalActual = Number(notaTarget.total) || 0;

  if (tipo === 'NC' && valor > saldoActual) {
    toast(`La NC no puede superar el saldo pendiente (${fmt(saldoActual)})`, 'warn');
    return;
  }

  const nuevoTotal = tipo === 'NC'
    ? Math.max(0, totalActual - valor)
    : totalActual + valor;
  const nuevoSaldo = tipo === 'NC'
    ? Math.max(0, saldoActual - valor)
    : saldoActual + valor;
  const nuevoEstado = nuevoSaldo <= 0 ? 'pagado'
    : notaTarget.estado || 'pendiente';

  const btn = document.getElementById('nota-btn-save');
  btn.disabled = true;
  btn.textContent = 'Aplicando…';

  try {
    // 1. Guardar la nota en subcolección
    await col('cobrar').doc(notaTarget.id)
      .collection('notas').add({
        tipo, numero, fecha, valor, motivo, obs,
        totalAnterior: totalActual,
        saldoAnterior: saldoActual,
        nuevoTotal,
        nuevoSaldo,
        creadoPor: USER.email,
        creadoEn:  new Date().toISOString(),
      });

    // 2. Actualizar el documento principal
    await col('cobrar').doc(notaTarget.id).update({
      total:     nuevoTotal,
      saldo:     nuevoSaldo,
      estado:    nuevoEstado,
      updatedBy: USER.email,
      updatedAt: new Date().toISOString(),
    });

    toast(`${tipo} aplicada correctamente ✓`, 'ok');
    await logAudit('nota_crear', 'notas', {
      folio:       notaTarget?.folio,
      pre:         notaTarget?.pre,
      cliente:     notaTarget?.cli,
      tipoNota:    tipo,
      numNota:     numero,
      valor:       valor,
      descripcion: motivo,
    });
    closeM('mNota');
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  } finally {
    btn.disabled    = false;
    btn.textContent = '💾 Aplicar Nota';
  }
}

// ── Ver historial de notas de una factura ─────────────
async function verHistorialNotas(facturaId) {
  const snap = await col('cobrar').doc(facturaId)
    .collection('notas').orderBy('creadoEn', 'desc').get();

  if (snap.empty) {
    toast('Esta factura no tiene notas registradas', 'info');
    return;
  }

  const html = snap.docs.map(d => {
    const n = d.data();
    return `
    <div style="padding:12px 0;border-bottom:1px solid var(--border);">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="badge ${n.tipo === 'NC' ? 'b-ok' : 'b-warn'}">${n.tipo} ${n.numero}</span>
          <span style="font-size:11px;color:var(--t3);">${fmtD(n.fecha)}</span>
        </div>
        <button onclick="eliminarNota('${facturaId}','${d.id}',${n.valor},'${n.tipo}',${n.totalAnterior},${n.saldoAnterior})"
          style="background:var(--err-dim);color:var(--err);border:1px solid rgba(240,79,79,.2);
            padding:3px 8px;border-radius:6px;cursor:pointer;font-size:11px;">🗑 Eliminar</button>
      </div>
      <div style="font-size:12px;color:var(--t2);margin-top:6px;">
        Valor: <strong style="color:${n.tipo === 'NC' ? 'var(--ok)' : 'var(--warn)'};">
          ${n.tipo === 'NC' ? '−' : '+'}${fmt(n.valor)}</strong> ·
        Saldo: ${fmt(n.saldoAnterior)} → ${fmt(n.nuevoSaldo)}
      </div>
      <div style="font-size:11px;color:var(--t3);margin-top:3px;">${n.motivo} · ${n.obs || '—'}</div>
    </div>`;
  }).join('');

  document.getElementById('docViewerContent').innerHTML =
    `<div style="padding:16px;overflow-y:auto;max-height:55vh;">${html}</div>`;
  document.getElementById('mDocTitle').textContent = 'Historial de Notas';
  openM('mDocViewer');
}

// ── Eliminar una Nota Crédito / Débito ────────────────
async function eliminarNota(facturaId, notaId, valor, tipo, totalAnterior, saldoAnterior) {
  confirmarEliminacion({
    titulo:      `¿Eliminar ${tipo} ${valor ? fmt(valor) : ''}?`,
    descripcion: 'Se eliminará la nota y se revertirán los cambios en el saldo de la factura.',
    advertencia: 'Esta acción restaura el saldo anterior y no se puede deshacer.',
    onConfirm:   async () => {
      try {
        // Obtener estado actual de la factura
        const docSnap = await col('cobrar').doc(facturaId).get();
        if (!docSnap.exists) throw new Error('Factura no encontrada');
        const factura = docSnap.data();

        // Revertir el efecto de la nota
        const totalRevertido = tipo === 'NC'
          ? (Number(factura.total) || 0) + valor
          : Math.max(0, (Number(factura.total) || 0) - valor);
        const saldoRevertido = tipo === 'NC'
          ? (Number(factura.saldo) || 0) + valor
          : Math.max(0, (Number(factura.saldo) || 0) - valor);
        const nuevoEstado = saldoRevertido <= 0 ? 'pagado' : 'pendiente';

        // Eliminar la nota
        await col('cobrar').doc(facturaId)
          .collection('notas').doc(notaId).delete();

        // Actualizar factura
        await col('cobrar').doc(facturaId).update({
          total:     totalRevertido,
          saldo:     saldoRevertido,
          estado:    nuevoEstado,
          updatedBy: USER.email,
          updatedAt: new Date().toISOString(),
        });

        toast(`${tipo} eliminada y saldo revertido ✓`, 'ok');
        await logAudit('nota_eliminar', 'notas', {
          folio:       factura?.folio,
          pre:         factura?.pre,
          cliente:     factura?.cli,
          tipoNota:    tipo,
          valor:       valor,
          descripcion: `Saldo revertido a: ${fmt(saldoRevertido)}`,
        });
        closeM('mDocViewer');
        // Los listeners onSnapshot actualizan DB y re-renderizan automáticamente
      } catch (e) {
        toast('Error al eliminar: ' + e.message, 'err');
      }
    }
  });
}