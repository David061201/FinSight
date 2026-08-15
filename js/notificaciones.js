// ══════════════════════════════════════════════════════
// notificaciones.js — Alertas de vencimiento por email
// ══════════════════════════════════════════════════════

let notifSeleccionadas = new Set();

// ── Abrir modal ───────────────────────────────────────
function abrirModalNotificaciones() {
  notifSeleccionadas.clear();
  renderListaNotif();
  openM('mNotif');
}

// ── Renderizar lista de facturas a notificar ──────────
function renderListaNotif() {
  const incVencidas  = document.getElementById('notif-vencidas').checked;
  const incPorVencer = document.getElementById('notif-porvencer').checked;
  const incAnticipo  = document.getElementById('notif-anticipo').checked;

  const facturas = DB.cobrar.filter(r => {
    const st = getStatusCob(r);
    if (incVencidas  && st === 'vencido')     return true;
    if (incPorVencer && st === 'por-vencer')  return true;
    if (incAnticipo  && st === 'anticipo')    return true;
    return false;
  });

  // Agrupar por cliente para enviar un solo email por cliente
  const porCliente = {};
  facturas.forEach(r => {
    const key = r.nit || r.cli;
    if (!porCliente[key]) {
      porCliente[key] = {
        cli: r.cli, nit: r.nit || '—',
        email: DB.terceros.find(t => t.nit === r.nit)?.email || '',
        facturas: [],
      };
    }
    porCliente[key].facturas.push(r);
  });

  const grupos = Object.values(porCliente);

  if (grupos.length === 0) {
    document.getElementById('notif-lista').innerHTML =
      `<div style="padding:20px;text-align:center;color:var(--t3);font-size:13px;">
        ✅ Sin facturas para notificar con los filtros seleccionados</div>`;
    actualizarContadorNotif();
    return;
  }

  document.getElementById('notif-lista').innerHTML = grupos.map((g, i) => {
    const id      = `notif-${i}`;
    const checked = notifSeleccionadas.has(id) ? 'checked' : '';
    const emailOk = g.email
      ? `<span style="color:var(--ok);font-size:10px;">✓ ${g.email}</span>`
      : `<span style="color:var(--warn);font-size:10px;">⚠ Sin email en maestro</span>`;

    return `
      <label style="display:flex;align-items:flex-start;gap:10px;
        padding:10px 14px;border-bottom:1px solid rgba(25,46,74,.4);
        cursor:pointer;transition:.15s;"
        onmouseover="this.style.background='rgba(13,29,53,.4)'"
        onmouseout="this.style.background='transparent'">
        <input type="checkbox" id="${id}" ${checked} style="margin-top:3px;"
          onchange="toggleNotif('${id}')">
        <div style="flex:1;min-width:0;">
          <div style="font-size:13px;font-weight:600;color:var(--t0);">${g.cli}</div>
          <div style="font-size:11px;color:var(--t3);">NIT ${g.nit} · ${emailOk}</div>
          <div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap;">
            ${g.facturas.map(r => {
              const st    = getStatusCob(r);
              const badge = st === 'vencido' ? 'b-err' : st === 'anticipo' ? 'b-blue' : 'b-warn';
              return `<span class="badge ${badge}" style="font-size:10px;">
                ${r.pre || 'OPP'}-${r.folio} · ${fmt(r.saldo)}</span>`;
            }).join('')}
          </div>
        </div>
      </label>`;
  }).join('');

  actualizarContadorNotif();
}

function toggleNotif(id) {
  if (notifSeleccionadas.has(id)) notifSeleccionadas.delete(id);
  else notifSeleccionadas.add(id);
  actualizarContadorNotif();
}

function seleccionarTodasNotif() {
  document.querySelectorAll('#notif-lista input[type=checkbox]').forEach(cb => {
    cb.checked = true;
    notifSeleccionadas.add(cb.id);
  });
  actualizarContadorNotif();
}

function actualizarContadorNotif() {
  document.getElementById('notif-seleccionadas').textContent =
    `${notifSeleccionadas.size} cliente${notifSeleccionadas.size !== 1 ? 's' : ''} seleccionados`;
}

// ── Generar y abrir correos ───────────────────────────
async function enviarNotificaciones() {
  if (notifSeleccionadas.size === 0) {
    toast('Selecciona al menos un cliente', 'warn');
    return;
  }

  const btn = document.querySelector('#mNotif .btn-pri');
  btn.disabled    = true;
  btn.textContent = 'Generando…';

  // Recolectar datos de clientes seleccionados
  const items = [];
  document.querySelectorAll('#notif-lista label').forEach((label, i) => {
    const id = `notif-${i}`;
    if (!notifSeleccionadas.has(id)) return;
    const cb = document.getElementById(id);
    if (!cb?.checked) return;
    items.push(label);
  });

  // Usar la API de Claude para generar el email
  let abiertos = 0;
  for (const [idx, item] of items.entries()) {
    const cli     = item.querySelector('div > div:first-child')?.textContent?.trim() || 'Cliente';
    const emailEl = item.querySelector('span[style*="ok"]')?.textContent?.replace('✓ ', '').trim();
    const badgesEls = [...item.querySelectorAll('.badge')].filter(b =>
      !b.classList.contains('b-ok') || b.textContent.includes('OPP')
    );
    const facturasList = badgesEls.map(b => b.textContent.trim()).join(', ');

    let cuerpo;

    // Generar con IA via proxy seguro
    try {
      const prompt = `Redacta un email profesional y cordial en español para recordarle a "${cli}" sobre las siguientes facturas pendientes de Opportuna Consultorías SAS: ${facturasList}. El email debe ser breve (máximo 5 líneas), profesional, mencionar que pueden comunicarse con nosotros para cualquier aclaración. NO incluyas asunto, solo el cuerpo del mensaje. NO uses saludos genéricos de IA. Firma como "Equipo de Cartera".`;
      cuerpo = await callClaudeProxy({ prompt, maxTokens: 400 }) || generarEmailBase(cli, facturasList);
    } catch {
      cuerpo = generarEmailBase(cli, facturasList);
    }

    const asunto  = encodeURIComponent(`Recordatorio de cartera`);
    const body    = encodeURIComponent(cuerpo);
    const mailto  = emailEl
      ? `mailto:${emailEl}?subject=${asunto}&body=${body}`
      : `mailto:?subject=${asunto}&body=${body}`;

    // Abrir con pequeño delay para no saturar el browser
    await new Promise(r => setTimeout(r, 600 * idx));
    window.open(mailto, '_blank');
    abiertos++;
  }

  toast(`${abiertos} correo${abiertos !== 1 ? 's' : ''} preparado${abiertos !== 1 ? 's' : ''} ✓`, 'ok');
  closeM('mNotif');
  btn.disabled    = false;
  btn.textContent = '📧 Abrir correos';
}

// ── Email base sin IA ─────────────────────────────────
function generarEmailBase(cliente, facturas) {
  const hoy = todayD().toLocaleDateString('es-CO', {
    day: 'numeric', month: 'long', year: 'numeric'
  });
  return `Estimado(a) ${cliente},

Esperamos que se encuentre muy bien. Por medio del presente, nos permitimos recordarle amablemente que tiene las siguientes facturas pendientes:

${facturas}

Le agradecemos gestionar el pago a la mayor brevedad posible. Si ya realizó el pago o tiene alguna inquietud, por favor no dude en comunicarse con nosotros.

Quedamos atentos a su respuesta.

Cordialmente,
Equipo de Cartera`;
}

// ── Notificar una factura específica ──────────────────
async function notificarFactura(id) {
  const r = DB.cobrar.find(x => x.id === id);
  if (!r) return;

  const tercero  = DB.terceros.find(t => t.nit === r.nit);
  const emailDst = tercero?.email || '';
  const st       = getStatusCob(r);
  const diasStr  = st === 'vencido'
    ? `${Math.abs(daysDiff(r.venc))} días vencida`
    : `vence en ${daysDiff(r.venc)} días`;

  const factura  = `${r.pre || 'OPP'}-${r.folio} por ${fmt(r.saldo)} (${diasStr})`;
  const cuerpo   = generarEmailBase(r.cli, factura);

  const asunto = encodeURIComponent('Recordatorio de cartera');
  const body   = encodeURIComponent(cuerpo);
  const mailto = emailDst
    ? `mailto:${emailDst}?subject=${asunto}&body=${body}`
    : `mailto:?subject=${asunto}&body=${body}`;

  window.open(mailto, '_blank');

  if (!emailDst) {
    toast(`${r.cli} no tiene email en el maestro de terceros`, 'warn');
  } else {
    toast(`Correo preparado para ${r.cli} ✓`, 'ok');
  }
}