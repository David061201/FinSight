// ══════════════════════════════════════════════════════
// indicadores.js — DSO, DPO y Flujo de Caja Proyectado
// ══════════════════════════════════════════════════════

function renderIndicadores() {
  renderDSODPO();
  renderFlujoCaja();
}

// ══════════════════════════════════════════════════════
// SECCIÓN 1 — DSO / DPO
// ══════════════════════════════════════════════════════

function renderDSODPO() {
  // ── DSO: solo facturas YA pagadas con fecha de emisión y pago ──
  const pagadas = DB.cobrar.filter(r =>
    getStatusCob(r) === 'pagado' && r.fecha && r.fpago
  );

  let dso = null;
  if (pagadas.length > 0) {
    const sumaDias = pagadas.reduce((s, r) => {
      const emision = new Date(r.fecha + 'T12:00:00');
      const pago    = new Date(r.fpago  + 'T12:00:00');
      return s + Math.max(0, Math.round((pago - emision) / 864e5));
    }, 0);
    dso = Math.round(sumaDias / pagadas.length);
  }

  // ── DPO: solo facturas de proveedores YA pagadas ──
  const pagadasProv = DB.pagar.filter(r =>
    getStatusPag(r) === 'pagado' && r.fecha && r.updatedAt
  );

  let dpo = null;
  if (pagadasProv.length > 0) {
    const sumaDias = pagadasProv.reduce((s, r) => {
      const emision = new Date(r.fecha + 'T12:00:00');
      const pago    = new Date(r.updatedAt);
      return s + Math.max(0, Math.round((pago - emision) / 864e5));
    }, 0);
    dpo = Math.round(sumaDias / pagadasProv.length);
  }

  // ── DSO por cliente (top 8) ──
  const porCliente = {};
  pagadas.forEach(r => {
    if (!r.nit) return;
    const dias = Math.max(0, Math.round(
      (new Date(r.fpago + 'T12:00:00') - new Date(r.fecha + 'T12:00:00')) / 864e5
    ));
    if (!porCliente[r.cli]) porCliente[r.cli] = { dias: 0, count: 0, nit: r.nit };
    porCliente[r.cli].dias  += dias;
    porCliente[r.cli].count += 1;
  });
  const topClientes = Object.entries(porCliente)
    .map(([cli, v]) => ({ cli, dso: Math.round(v.dias / v.count), count: v.count }))
    .sort((a, b) => b.dso - a.dso)
    .slice(0, 8);

  // ── DPO por proveedor (top 8) ──
  const porProv = {};
  pagadasProv.forEach(r => {
    if (!r.prov) return;
    const dias = Math.max(0, Math.round(
      (new Date(r.updatedAt) - new Date(r.fecha + 'T12:00:00')) / 864e5
    ));
    if (!porProv[r.prov]) porProv[r.prov] = { dias: 0, count: 0 };
    porProv[r.prov].dias  += dias;
    porProv[r.prov].count += 1;
  });
  const topProveedores = Object.entries(porProv)
    .map(([prov, v]) => ({ prov, dpo: Math.round(v.dias / v.count), count: v.count }))
    .sort((a, b) => b.dpo - a.dpo)
    .slice(0, 8);

  // ── Semáforo DSO ──
  const colorDSO = dso === null ? 'var(--t3)'
    : dso <= 30 ? 'var(--ok)'
    : dso <= 45 ? 'var(--warn)'
    : 'var(--err)';
  const colorDPO = dpo === null ? 'var(--t3)'
    : dpo >= 30 ? 'var(--ok)'
    : dpo >= 15 ? 'var(--warn)'
    : 'var(--err)';

  const maxDso = topClientes[0]?.dso || 1;
  const maxDpo = topProveedores[0]?.dpo || 1;

  document.getElementById('ind-dsodpo').innerHTML = `
    <!-- KPIs principales -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:18px;">
      <div class="kpi" style="--kc:${colorDSO}">
        <div class="kpi-ico">⏱</div>
        <div class="kpi-label">DSO — Días Promedio de Cobro</div>
        <div class="kpi-val" style="color:${colorDSO}">
          ${dso !== null ? dso + ' días' : '—'}
        </div>
        <div class="kpi-sub">
          ${dso === null ? 'Sin facturas pagadas aún'
            : dso <= 30 ? '✓ Cobras dentro del plazo'
            : dso <= 45 ? '⚠ Tardas más de lo acordado'
            : '🔴 Tiempo de cobro crítico'}
        </div>
      </div>
      <div class="kpi" style="--kc:${colorDPO}">
        <div class="kpi-ico">📆</div>
        <div class="kpi-label">DPO — Días Promedio de Pago</div>
        <div class="kpi-val" style="color:${colorDPO}">
          ${dpo !== null ? dpo + ' días' : '—'}
        </div>
        <div class="kpi-sub">
          ${dpo === null ? 'Sin pagos a proveedores registrados'
            : dpo >= 30 ? '✓ Pagas en buen plazo'
            : dpo >= 15 ? '⚠ Pagas antes de lo necesario'
            : '🔴 Pagas muy rápido — optimizar caja'}
        </div>
      </div>
    </div>

    <!-- Interpretación -->
    <div style="background:var(--bg3);border-radius:var(--r2);padding:14px 18px;margin-bottom:18px;font-size:13px;color:var(--t2);line-height:1.6;">
      ${dso !== null && dpo !== null
        ? dso < dpo
          ? `✅ <strong style="color:var(--ok)">Posición favorable:</strong> cobras en ${dso}d y pagas en ${dpo}d. Tienes ${dpo - dso} días de margen de liquidez.`
          : `⚠️ <strong style="color:var(--warn)">Atención:</strong> cobras en ${dso}d pero pagas en ${dpo}d. Estás financiando a tus clientes con ${dso - dpo} días de tu propio bolsillo.`
        : 'Registra facturas pagadas para ver el análisis comparativo.'}
    </div>

    <div class="g2">
      <!-- DSO por cliente -->
      <div class="card">
        <div class="card-hd">
          <div class="card-title"><span class="dot"></span>DSO por cliente</div>
          <span style="font-size:11px;color:var(--t3);">${pagadas.length} fact. pagadas</span>
        </div>
        <div style="padding:14px 18px;">
          ${topClientes.length === 0
            ? `<div style="color:var(--t3);font-size:13px;font-style:italic;text-align:center;padding:20px;">
                Sin facturas pagadas registradas aún.<br>
                <span style="font-size:11px;">Los datos aparecen cuando marcas facturas como pagadas.</span>
               </div>`
            : topClientes.map(c => {
                const pct = Math.round(c.dso / maxDso * 100);
                const col = c.dso <= 30 ? 'var(--ok)' : c.dso <= 45 ? 'var(--warn)' : 'var(--err)';
                return `<div style="margin-bottom:10px;">
                  <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
                    <span style="font-size:12px;color:var(--t1);font-weight:500;">
                      ${c.cli.length > 28 ? c.cli.slice(0, 27) + '…' : c.cli}
                      <span style="font-size:10px;color:var(--t3);"> · ${c.count} fact.</span>
                    </span>
                    <span style="font-family:'Outfit',sans-serif;font-size:13px;font-weight:800;color:${col};">${c.dso}d</span>
                  </div>
                  <div class="pbar"><div class="pfill" style="width:${pct}%;background:${col};"></div></div>
                </div>`;
              }).join('')
          }
        </div>
      </div>

      <!-- DPO por proveedor -->
      <div class="card">
        <div class="card-hd">
          <div class="card-title"><span class="dot" style="background:var(--blue)"></span>DPO por proveedor</div>
          <span style="font-size:11px;color:var(--t3);">${pagadasProv.length} pagos realizados</span>
        </div>
        <div style="padding:14px 18px;">
          ${topProveedores.length === 0
            ? `<div style="color:var(--t3);font-size:13px;font-style:italic;text-align:center;padding:20px;">
                Sin pagos a proveedores registrados.<br>
                <span style="font-size:11px;">Los datos aparecen cuando marcas obligaciones como pagadas.</span>
               </div>`
            : topProveedores.map(p => {
                const pct = Math.round(p.dpo / maxDpo * 100);
                const col = p.dpo >= 30 ? 'var(--ok)' : p.dpo >= 15 ? 'var(--warn)' : 'var(--err)';
                return `<div style="margin-bottom:10px;">
                  <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
                    <span style="font-size:12px;color:var(--t1);font-weight:500;">
                      ${p.prov.length > 28 ? p.prov.slice(0, 27) + '…' : p.prov}
                      <span style="font-size:10px;color:var(--t3);"> · ${p.count} pagos</span>
                    </span>
                    <span style="font-family:'Outfit',sans-serif;font-size:13px;font-weight:800;color:${col};">${p.dpo}d</span>
                  </div>
                  <div class="pbar"><div class="pfill" style="width:${pct}%;background:${col};"></div></div>
                </div>`;
              }).join('')
          }
        </div>
      </div>
    </div>`;
}

// ══════════════════════════════════════════════════════
// SECCIÓN 2 — Flujo de Caja Proyectado
// ══════════════════════════════════════════════════════

function renderFlujoCaja() {
  const semanas = +document.getElementById('flujoPeriodo')?.value || 8;
  const hoy     = todayD();

  // ── Construir semanas ──────────────────────────────
  const slots = [];
  for (let i = 0; i < semanas; i++) {
    const ini = new Date(hoy);
    ini.setDate(ini.getDate() + i * 7);
    const fin = new Date(ini);
    fin.setDate(fin.getDate() + 6);
    slots.push({ ini, fin, entradas: 0, salidas: 0, items: [] });
  }

  // ── Asignar cobros a semanas ──────────────────────────
  DB.cobrar.forEach(r => {
    if (getStatusCob(r) === 'pagado') return;
    const saldo = Number(r.saldo) || 0;
    if (!saldo) return;

    const fecha = r.venc ? new Date(r.venc + 'T12:00:00') : null;
    if (!fecha) return;

    // Buscar slot correspondiente
    let slot = slots.find(s => fecha >= s.ini && fecha <= s.fin);

    // Si ya venció y no cae en ningún slot futuro → asignar a semana actual
    if (!slot && fecha < slots[0].ini) slot = slots[0];

    if (slot) {
      slot.entradas += saldo;
      slot.items.push({
        tipo:  'cobro',
        label: r.cli + (fecha < slots[0].ini ? ' ⚠ vencida' : ''),
        monto: saldo,
      });
    }
  });

  // ── Asignar pagos a semanas ───────────────────────────
  DB.pagar.forEach(r => {
    if (getStatusPag(r) === 'pagado') return;
    const saldo = Number(r.saldo) || 0;
    if (!saldo) return;

    const fecha = r.venc ? new Date(r.venc + 'T12:00:00') : null;
    if (!fecha) return;

    let slot = slots.find(s => fecha >= s.ini && fecha <= s.fin);

    // Si ya venció → asignar a semana actual
    if (!slot && fecha < slots[0].ini) slot = slots[0];

    if (slot) {
      slot.salidas += saldo;
      slot.items.push({
        tipo:  'pago',
        label: r.prov + (fecha < slots[0].ini ? ' ⚠ vencido' : ''),
        monto: saldo,
      });
    }
  });

  // ── Calcular acumulado y máximo para escala ──
  let acumulado = 0;
  slots.forEach(s => {
    s.neto      = s.entradas - s.salidas;
    acumulado  += s.neto;
    s.acumulado = acumulado;
  });

  const maxVal = Math.max(...slots.map(s =>
    Math.max(s.entradas, s.salidas, 1)
  ));

  const dias_lbl = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const fmtFecha = d => d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });

  // ── Totales generales ──────────────────────────────
  const totEnt = slots.reduce((s, x) => s + x.entradas, 0);
  const totSal = slots.reduce((s, x) => s + x.salidas, 0);
  const totNet = totEnt - totSal;

  document.getElementById('ind-flujo').innerHTML = `
    <!-- Controles -->
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap;">
      <div class="tgroup">
        <button class="tbtn ${semanas===4?'active':''}" onclick="cambiarPeriodoFlujo(4)">4 sem.</button>
        <button class="tbtn ${semanas===8?'active':''}" onclick="cambiarPeriodoFlujo(8)">8 sem.</button>
        <button class="tbtn ${semanas===12?'active':''}" onclick="cambiarPeriodoFlujo(12)">12 sem.</button>
      </div>
      <span style="font-size:12px;color:var(--t3);">Proyección basada en vencimientos de facturas activas</span>
    </div>

    <!-- KPIs del período -->
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px;">
      <div class="kpi" style="--kc:var(--ok)">
        <div class="kpi-label">Entradas Proyectadas</div>
        <div class="kpi-val" style="color:var(--ok)">${fmtK(totEnt)}</div>
        <div class="kpi-sub">Cobros esperados</div>
      </div>
      <div class="kpi" style="--kc:var(--err)">
        <div class="kpi-label">Salidas Proyectadas</div>
        <div class="kpi-val" style="color:var(--err)">${fmtK(totSal)}</div>
        <div class="kpi-sub">Pagos comprometidos</div>
      </div>
      <div class="kpi" style="--kc:${totNet >= 0 ? 'var(--teal)' : 'var(--err)'}">
        <div class="kpi-label">Flujo Neto del Período</div>
        <div class="kpi-val" style="color:${totNet >= 0 ? 'var(--teal)' : 'var(--err)'}">
          ${totNet >= 0 ? '+' : ''}${fmtK(totNet)}
        </div>
        <div class="kpi-sub">${totNet >= 0 ? 'Período positivo ✓' : 'Déficit proyectado ⚠'}</div>
      </div>
    </div>

    <!-- Barras por semana -->
    <div class="card" style="margin-bottom:14px;">
      <div class="card-hd">
        <div class="card-title"><span class="dot" style="background:var(--teal)"></span>Semana a semana</div>
        <div style="display:flex;gap:14px;font-size:11px;">
          <span style="color:var(--ok);">▮ Entradas</span>
          <span style="color:var(--err);">▮ Salidas</span>
          <span style="color:var(--teal);">— Acumulado</span>
        </div>
      </div>
      <div style="padding:16px 18px;overflow-x:auto;">
        <div style="display:flex;gap:6px;align-items:flex-end;min-width:${semanas * 80}px;height:160px;position:relative;">
          ${slots.map((s, i) => {
            const pctEnt = Math.round(s.entradas / maxVal * 100);
            const pctSal = Math.round(s.salidas  / maxVal * 100);
            const esHoy  = i === 0;
            return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;">
              <div style="width:100%;display:flex;gap:2px;align-items:flex-end;height:120px;">
                <div style="flex:1;background:var(--ok);opacity:.8;height:${Math.max(pctEnt, 2)}%;border-radius:3px 3px 0 0;min-height:2px;"
                  title="${fmtK(s.entradas)}"></div>
                <div style="flex:1;background:var(--err);opacity:.8;height:${Math.max(pctSal, 2)}%;border-radius:3px 3px 0 0;min-height:2px;"
                  title="${fmtK(s.salidas)}"></div>
              </div>
              <div style="font-size:9px;color:${esHoy ? 'var(--teal)' : 'var(--t3)'};text-align:center;font-weight:${esHoy ? '700' : '400'};">
                ${esHoy ? 'Esta<br>sem.' : fmtFecha(s.ini)}
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>

    <!-- Detalle semana a semana -->
    <div style="display:flex;flex-direction:column;gap:8px;">
      ${slots.map((s, i) => {
        const neto   = s.neto;
        const esHoy  = i === 0;
        const hasData = s.entradas > 0 || s.salidas > 0;
        const acumColor = s.acumulado >= 0 ? 'var(--teal)' : 'var(--err)';
        return `<div class="sched-block" style="${esHoy ? 'border-color:rgba(0,212,222,.3)' : ''}">
          <div class="sched-hd" style="${esHoy ? 'background:rgba(0,212,222,.05)' : ''}">
            <div>
              <div class="sched-date" style="${esHoy ? 'color:var(--teal)' : ''}">
                ${esHoy ? '📅 Esta semana' : `${dias_lbl[s.ini.getDay()]} ${fmtFecha(s.ini)} — ${fmtFecha(s.fin)}`}
              </div>
              <div class="sched-meta" style="display:flex;gap:12px;margin-top:2px;">
                <span style="color:var(--ok);">↑ ${fmtK(s.entradas)}</span>
                <span style="color:var(--err);">↓ ${fmtK(s.salidas)}</span>
                <span style="color:${neto >= 0 ? 'var(--teal)' : 'var(--err)'};">
                  ${neto >= 0 ? '+' : ''}${fmtK(neto)} neto
                </span>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:11px;color:var(--t3);">Acumulado</div>
              <div style="font-family:'Outfit',sans-serif;font-size:14px;font-weight:800;color:${acumColor};">
                ${s.acumulado >= 0 ? '+' : ''}${fmtK(s.acumulado)}
              </div>
            </div>
          </div>
          ${!hasData
            ? `<div class="empty-sched">Sin movimientos proyectados esta semana</div>`
            : s.items.slice(0, 4).map(it =>
                `<div class="sched-row">
                  <div style="width:8px;height:8px;border-radius:50%;
                    background:${it.tipo === 'cobro' ? 'var(--ok)' : 'var(--err)'};flex-shrink:0;"></div>
                  <div class="sched-client">${it.label}</div>
                  <div class="sched-ref">${it.tipo === 'cobro' ? 'Cobro' : 'Pago'}</div>
                  <div class="sched-val" style="color:${it.tipo === 'cobro' ? 'var(--ok)' : 'var(--err)'};">
                    ${it.tipo === 'cobro' ? '+' : '-'}${fmtK(it.monto)}
                  </div>
                </div>`
              ).join('')
          }
          ${s.items.length > 4
            ? `<div class="empty-sched" style="font-size:11px;">+${s.items.length - 4} movimientos más esta semana</div>`
            : ''}
        </div>`;
      }).join('')}
    </div>`;
}

function cambiarPeriodoFlujo(semanas) {
  document.getElementById('flujoPeriodo').value = semanas;
  renderFlujoCaja();
}