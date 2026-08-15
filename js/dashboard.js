// ══════════════════════════════════════════════════════
// dashboard.js — Dashboard principal
// ══════════════════════════════════════════════════════
 
function renderDashboard() {
  const t = todayD();
  const empNombre = empresaActual?.razon || empresaActual?.nombre || 'Mi Empresa';
  const empNit    = empresaActual?.nit   || CFG.nit || '—';
  document.getElementById('dashSub').textContent =
    `${empNombre} · NIT ${empNit}`;
  document.getElementById('dashDate').textContent =
    t.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
 
  const cobPend   = DB.cobrar.filter(r => getStatusCob(r) !== 'pagado');
  const totalCob  = cobPend.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const pagPend   = DB.pagar.filter(r => getStatusPag(r) !== 'pagado');
  const totalPag  = pagPend.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const vencidos  = DB.cobrar.filter(r => getStatusCob(r) === 'vencido');
  const conAnticipo = DB.cobrar.filter(r => getStatusCob(r) === 'anticipo');
  const balance   = totalCob - totalPag;
  const docsTotal = DB.cobrar.filter(r => r.docUrl).length +
                    DB.pagar.filter(r => r.docUrl).length;
 
  // ── KPIs ────────────────────────────────────────────
  document.getElementById('kpiRow').innerHTML = `
    <div class="kpi" style="--kc:var(--ok)">
      <div class="kpi-ico">💰</div>
      <div class="kpi-label">Por Cobrar</div>
      <div class="kpi-val">${fmtK(totalCob)}</div>
      <div class="kpi-sub">${cobPend.length} facturas activas</div>
    </div>
    <div class="kpi" style="--kc:var(--err)">
      <div class="kpi-ico">📤</div>
      <div class="kpi-label">Por Pagar</div>
      <div class="kpi-val">${fmtK(totalPag)}</div>
      <div class="kpi-sub">${pagPend.length} obligaciones</div>
    </div>
    <div class="kpi" style="--kc:var(--warn)">
      <div class="kpi-ico">🔴</div>
      <div class="kpi-label">Cartera Vencida</div>
      <div class="kpi-val" style="color:var(--err)">${fmtK(vencidos.reduce((s, r) => s + (Number(r.saldo) || 0), 0))}</div>
      <div class="kpi-sub">${vencidos.length} morosos</div>
    </div>
    <div class="kpi" style="--kc:var(--blue)">
      <div class="kpi-ico">🔵</div>
      <div class="kpi-label">Con Anticipo</div>
      <div class="kpi-val" style="color:var(--blue)">${fmtK(conAnticipo.reduce((s, r) => s + (Number(r.saldo) || 0), 0))}</div>
      <div class="kpi-sub">${conAnticipo.length} esperando total</div>
    </div>
    <div class="kpi" style="--kc:${balance >= 0 ? 'var(--teal)' : 'var(--err)'}">
      <div class="kpi-ico">${balance >= 0 ? '📈' : '📉'}</div>
      <div class="kpi-label">Balance Neto</div>
      <div class="kpi-val" style="color:${balance >= 0 ? 'var(--teal)' : 'var(--err)'}">${fmtK(Math.abs(balance))}</div>
      <div class="kpi-sub">${balance >= 0 ? 'Cobrar > Pagar ✓' : 'Déficit'}</div>
    </div>
    <div class="kpi" style="--kc:var(--pay)">
      <div class="kpi-ico">📎</div>
      <div class="kpi-label">Docs Adjuntos</div>
      <div class="kpi-val" style="color:var(--pay)">${docsTotal}</div>
      <div class="kpi-sub">facturas con soporte</div>
    </div>`;
 
  // ── Semáforo ─────────────────────────────────────────
  const cnt = { ok: 0, anticipo: 0, warn: 0, err: 0, pay: 0 };
  DB.cobrar.forEach(r => {
    const s = getStatusCob(r);
    if (s === 'pagado')      cnt.pay++;
    else if (s === 'vencido')    cnt.err++;
    else if (s === 'por-vencer') cnt.warn++;
    else if (s === 'anticipo')   cnt.anticipo++;
    else                          cnt.ok++;
  });
 
  document.getElementById('semWrap').innerHTML = `
    <div class="sem-item"><div class="sem-circle sc-ok">${cnt.ok}</div><div class="sem-lbl">Al Día</div></div>
    <div class="sem-item"><div class="sem-circle sc-blue">${cnt.anticipo}</div><div class="sem-lbl">Anticipo<br>Recibido</div></div>
    <div class="sem-item"><div class="sem-circle sc-warn">${cnt.warn}</div><div class="sem-lbl">Por Vencer<br>≤${CFG.alerta || 7}d</div></div>
    <div class="sem-item"><div class="sem-circle sc-err">${cnt.err}</div><div class="sem-lbl">Vencidos<br>Morosos</div></div>
    <div class="sem-item"><div class="sem-circle sc-pay">${cnt.pay}</div><div class="sem-lbl">Pagados</div></div>`;
 
  document.getElementById('semBadges').innerHTML =
    `<span class="badge b-err">${cnt.err} vencidos</span>
     <span class="badge b-blue">${cnt.anticipo} anticipos</span>`;
 
  renderCharts(cnt);
  renderAgendaCobros(4);
  renderAgendaPagos(2);
  renderTopSaldos();
  renderAlertasDash();
  renderMiniFlujoDash();
  renderNotasDash();
}
 
// ── Charts ───────────────────────────────────────────
// (los gráficos CvP, SaldoNeto y Edades se llaman desde app.js
//  con un setTimeout para garantizar que el canvas tenga dimensiones)
 
function renderCharts(cnt) {
  const ctx1 = document.getElementById('chartCob');
  if (charCob) charCob.destroy();
  charCob = new Chart(ctx1, {
    type: 'doughnut',
    data: {
      labels: ['Al día', 'Anticipo', 'Por vencer', 'Vencido', 'Pagado'],
      datasets: [{
        data: [cnt.ok, cnt.anticipo, cnt.warn, cnt.err, cnt.pay],
        backgroundColor: ['#0ecb81', '#4f8ef7', '#f6a500', '#f04f4f', '#7c6fff'],
        borderColor: '#0a1525',
        borderWidth: 3,
        hoverOffset: 7,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { color: '#7aa3c4', font: { size: 10 }, boxWidth: 10, padding: 8 },
        },
      },
      cutout: '66%',
    },
  });
 
  const ctx2 = document.getElementById('chartPag');
  if (charPag) charPag.destroy();
  const map = {};
  DB.pagar.forEach(r => {
    if (Number(r.saldo) > 0) map[r.prov] = (map[r.prov] || 0) + Number(r.saldo);
  });
  const ent = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 6);
  charPag = new Chart(ctx2, {
    type: 'bar',
    data: {
      labels: ent.map(([k]) => k.length > 14 ? k.slice(0, 13) + '…' : k),
      datasets: [{
        data: ent.map(([, v]) => v),
        backgroundColor: ['#4f8ef7', '#00d4de', '#f6a500', '#f04f4f', '#7c6fff', '#0ecb81'],
        borderRadius: 5,
        borderSkipped: false,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: '#3f6685', callback: v => fmtK(v) }, grid: { color: 'rgba(25,46,74,.4)' } },
        y: { ticks: { color: '#7aa3c4', font: { size: 10 } }, grid: { display: false } },
      },
    },
  });
}
 
// ── Agenda de cobros (próximos viernes) ───────────────
function renderAgendaCobros(weeks = 4) {
  const dia = CFG.dia || 5;
  const fridays = [];
  let base = todayD();
  let diff = dia - base.getDay();
  if (diff <= 0) diff += 7;
  base = new Date(base);
  base.setDate(base.getDate() + diff);
  for (let i = 0; i < weeks; i++) {
    const d = new Date(base);
    d.setDate(d.getDate() + i * 7);
    fridays.push(d);
  }
 
  const pending   = DB.cobrar.filter(r => getStatusCob(r) !== 'pagado');
  const vencidos  = pending.filter(r => getStatusCob(r) === 'vencido');
  const conAnticipo = pending.filter(r => getStatusCob(r) === 'anticipo');
  const dias_lbl  = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  let html = '';
 
  if (vencidos.length > 0) {
    const tot = vencidos.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
    html += `<div class="sched-block" style="border-color:rgba(240,79,79,.3)">
      <div class="sched-hd" style="background:rgba(240,79,79,.07)">
        <div>
          <div class="sched-date" style="color:var(--err)">🔴 URGENTE — Sin pago total</div>
          <div class="sched-meta">${vencidos.length} facturas vencidas</div>
        </div>
        <div class="sched-amount" style="color:var(--err)">${fmtK(tot)}</div>
      </div>`;
    vencidos.slice(0, 4).forEach(r => {
      html += `<div class="sched-row">
        <div style="width:8px;height:8px;border-radius:50%;background:var(--err);flex-shrink:0;"></div>
        <div class="sched-client">${r.cli}</div>
        <div class="sched-ref">${r.pre || 'OPP'}-${r.folio}</div>
        <div class="sched-val">${fmtK(r.saldo)}</div>
      </div>`;
    });
    html += '</div>';
  }
 
  if (conAnticipo.length > 0) {
    const tot = conAnticipo.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
    html += `<div class="sched-block" style="border-color:rgba(79,142,247,.3)">
      <div class="sched-hd" style="background:rgba(79,142,247,.07)">
        <div>
          <div class="sched-date" style="color:var(--blue)">🔵 Anticipo recibido — Cobrar saldo</div>
          <div class="sched-meta">${conAnticipo.length} facturas</div>
        </div>
        <div class="sched-amount" style="color:var(--blue)">${fmtK(tot)}</div>
      </div>`;
    conAnticipo.forEach(r => {
      html += `<div class="sched-row">
        <div style="width:8px;height:8px;border-radius:50%;background:var(--blue);flex-shrink:0;"></div>
        <div class="sched-client">${r.cli}</div>
        <div class="sched-ref">${r.pre || 'OPP'}-${r.folio} · ${fmtD(r.fanticipo)}</div>
        <div class="sched-val">${fmtK(r.saldo)}</div>
      </div>`;
    });
    html += '</div>';
  }
 
  fridays.forEach((fri, i) => {
    const prev = new Date(fri);
    prev.setDate(prev.getDate() - 7);
    const items = pending.filter(r => {
      const st = getStatusCob(r);
      if (st === 'vencido' || st === 'anticipo') return false;
      if (!r.venc) return false;
      const v = new Date(r.venc + 'T12:00:00');
      return v <= fri && v > prev;
    });
    const tot       = items.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
    const isCurrent = i === 0;
    html += `<div class="sched-block" ${isCurrent ? 'style="border-color:rgba(0,212,222,.25)"' : ''}>
      <div class="sched-hd" ${isCurrent ? 'style="background:rgba(0,212,222,.05)"' : ''}>
        <div>
          <div class="sched-date">${isCurrent ? '📅 ' : ''}${dias_lbl[fri.getDay()]} ${fri.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}</div>
          <div class="sched-meta">${isCurrent ? '<strong style="color:var(--teal)">Esta semana</strong>' : 'Viernes · fecha de cobro'}</div>
        </div>
        <div class="sched-amount">${tot > 0 ? fmtK(tot) : '—'}</div>
      </div>`;
    if (items.length === 0) {
      html += `<div class="empty-sched">Sin cobros para este viernes</div>`;
    } else {
      items.slice(0, 4).forEach(r => {
        html += `<div class="sched-row">
          <div style="width:8px;height:8px;border-radius:50%;background:${getStatusCob(r) === 'por-vencer' ? 'var(--warn)' : 'var(--ok)'};flex-shrink:0;"></div>
          <div class="sched-client">${r.cli}</div>
          <div class="sched-ref">${r.pre || 'OPP'}-${r.folio}</div>
          <div class="sched-val">${fmtK(r.saldo)}</div>
        </div>`;
      });
    }
    html += '</div>';
  });
 
  document.getElementById('agCobros').innerHTML =
    html || '<div class="empty-sched">Sin cobros programados</div>';
 
  document.querySelectorAll('#wkToggle .tbtn').forEach(b => {
    b.onclick = function () {
      document.querySelectorAll('#wkToggle .tbtn').forEach(x => x.classList.remove('active'));
      this.classList.add('active');
      renderAgendaCobros(+this.dataset.w);
    };
  });
}
 
// ── Agenda de pagos (días 15 y 30) ───────────────────
function renderAgendaPagos(months = 2) {
  const dia1 = CFG.p1 || 15;
  const dia2 = CFG.p2 || 30;
  const dates = [];
  const t = todayD();
  let y = t.getFullYear(), m = t.getMonth();
 
  for (let i = 0; i < months * 2 + 2; i++) {
    const d1 = new Date(y, m, dia1);
    const d2 = new Date(y, m, Math.min(dia2, new Date(y, m + 1, 0).getDate()));
    if (d1 >= t) dates.push(d1);
    if (d2 >= t && d2.getTime() !== d1.getTime()) dates.push(d2);
    m++;
    if (m > 11) { m = 0; y++; }
  }
 
  const uniq    = [...new Set(dates.map(d => d.getTime()))].sort().map(t => new Date(t)).slice(0, months * 2 + 2);
  const pending = DB.pagar.filter(r => getStatusPag(r) !== 'pagado');
  const venc    = pending.filter(r => getStatusPag(r) === 'vencido');
  const dias_lbl = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  let html = '';
 
  if (venc.length > 0) {
    const tot = venc.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
    html += `<div class="sched-block" style="border-color:rgba(240,79,79,.3)">
      <div class="sched-hd" style="background:rgba(240,79,79,.07)">
        <div><div class="sched-date" style="color:var(--err)">🔴 Vencidos — Pagar urgente</div></div>
        <div class="sched-amount" style="color:var(--err)">${fmtK(tot)}</div>
      </div>`;
    venc.forEach(r => {
      html += `<div class="sched-row">
        <div style="width:8px;height:8px;border-radius:50%;background:var(--err);flex-shrink:0;"></div>
        <div class="sched-client">${r.prov}</div>
        <div class="sched-ref">${r.ref || '—'}</div>
        <div class="sched-val">${fmtK(r.saldo)}</div>
      </div>`;
    });
    html += '</div>';
  }
 
  uniq.forEach((pd, i) => {
    const prev = new Date(pd);
    prev.setDate(prev.getDate() - 16);
    const items = pending.filter(r => {
      if (!r.venc || getStatusPag(r) === 'vencido') return false;
      const v = new Date(r.venc + 'T12:00:00');
      return v <= pd && v > prev;
    });
    const tot    = items.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
    const isSoon = daysDiff(toStr(pd)) !== null && daysDiff(toStr(pd)) <= 10;
 
    html += `<div class="sched-block" ${isSoon ? 'style="border-color:rgba(246,165,0,.25)"' : ''}>
      <div class="sched-hd" ${isSoon ? 'style="background:rgba(246,165,0,.05)"' : ''}>
        <div>
          <div class="sched-date" ${isSoon ? 'style="color:var(--warn)"' : ''}>${isSoon ? '⚡ ' : ''}Día ${pd.getDate()} · ${pd.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })}</div>
          <div class="sched-meta">${isSoon ? '<strong style="color:var(--warn)">Próximo pago</strong>' : 'Fecha de pago'} · ${dias_lbl[pd.getDay()]}</div>
        </div>
        <div class="sched-amount" ${isSoon && tot > 0 ? 'style="color:var(--warn)"' : ''}>${tot > 0 ? fmtK(tot) : '—'}</div>
      </div>`;
    if (items.length === 0) {
      html += `<div class="empty-sched">Sin pagos para este día</div>`;
    } else {
      items.forEach(r => {
        html += `<div class="sched-row">
          <div style="width:8px;height:8px;border-radius:50%;background:${getStatusPag(r) === 'por-vencer' ? 'var(--warn)' : 'var(--ok)'};flex-shrink:0;"></div>
          <div class="sched-client">${r.prov}</div>
          <div class="sched-ref">${r.ref || '—'}</div>
          <div class="sched-val">${fmtK(r.saldo)}</div>
        </div>`;
      });
    }
    html += '</div>';
  });
 
  document.getElementById('agPagos').innerHTML =
    html || '<div class="empty-sched">Sin pagos programados</div>';
 
  document.querySelectorAll('#moToggle .tbtn').forEach(b => {
    b.onclick = function () {
      document.querySelectorAll('#moToggle .tbtn').forEach(x => x.classList.remove('active'));
      this.classList.add('active');
      renderAgendaPagos(+this.dataset.m);
    };
  });
}
 
// ── Top saldos ───────────────────────────────────────
function renderTopSaldos() {
  const map = {};
  DB.cobrar.forEach(r => {
    if (Number(r.saldo) > 0) map[r.cli] = (map[r.cli] || 0) + Number(r.saldo);
  });
  const ent = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 7);
  const max = ent[0] ? ent[0][1] : 1;
  const el  = document.getElementById('topSaldos');
 
  if (!ent.length) {
    el.innerHTML = '<div style="text-align:center;color:var(--t3);padding:20px;">🎉 Sin saldos pendientes</div>';
    return;
  }
 
  const colors = { vencido: 'var(--err)', anticipo: 'var(--blue)', 'por-vencer': 'var(--warn)', 'al-dia': 'var(--teal)' };
 
  el.innerHTML = ent.map(([k, v]) => {
    const r  = DB.cobrar.find(x => x.cli === k && Number(x.saldo) > 0);
    const st = r ? getStatusCob(r) : 'al-dia';
    const c  = colors[st] || 'var(--teal)';
    return `<div style="margin-bottom:9px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
        <span style="font-size:12px;color:var(--t1);font-weight:500;">${k.length > 30 ? k.slice(0, 29) + '…' : k}</span>
        <span style="font-family:'Outfit',sans-serif;font-size:12px;font-weight:800;color:${c}">${fmtK(v)}</span>
      </div>
      <div class="pbar"><div class="pfill" style="width:${Math.round(v / max * 100)}%;background:${c}"></div></div>
    </div>`;
  }).join('');
}
 
// ══════════════════════════════════════════════════════
// DASHBOARD — Módulos nuevos
// ══════════════════════════════════════════════════════
 
// ── Alertas activas ───────────────────────────────────
function renderAlertasDash() {
  const alertas = [];
 
  // Facturas vencidas
  DB.cobrar
    .filter(r => getStatusCob(r) === 'vencido')
    .forEach(r => alertas.push({
      tipo:    'vencida',
      color:   'var(--err)',
      bg:      'var(--err-dim)',
      icono:   '🔴',
      titulo:  `Factura vencida — ${r.cli}`,
      detalle: `${r.pre || 'OPP'}-${r.folio} · ${fmt(r.saldo)} · ${Math.abs(daysDiff(r.venc))}d vencida`,
      accion:  `onclick="document.querySelector('[data-tab=cobrar]').click()"`,
    }));
 
  // Por vencer en los próximos 7 días
  DB.cobrar
    .filter(r => getStatusCob(r) === 'por-vencer')
    .forEach(r => {
      const d = daysDiff(r.venc);
      alertas.push({
        tipo:    'por-vencer',
        color:   'var(--warn)',
        bg:      'var(--warn-dim)',
        icono:   '🟡',
        titulo:  `Por vencer en ${d}d — ${r.cli}`,
        detalle: `${r.pre || 'OPP'}-${r.folio} · ${fmt(r.saldo)} · vence ${fmtD(r.venc)}`,
        accion:  `onclick="document.querySelector('[data-tab=cobrar]').click()"`,
      });
    });
 
  // Proveedores vencidos
  DB.pagar
    .filter(r => getStatusPag(r) === 'vencido')
    .forEach(r => alertas.push({
      tipo:    'pago-vencido',
      color:   'var(--err)',
      bg:      'var(--err-dim)',
      icono:   '📤',
      titulo:  `Pago vencido — ${r.prov}`,
      detalle: `${r.tipo || 'SERV'}-${r.ref || '—'} · ${fmt(r.saldo)} · ${Math.abs(daysDiff(r.venc))}d vencido`,
      accion:  `onclick="document.querySelector('[data-tab=pagar]').click()"`,
    }));
 
  // Clientes con cupo agotado
  DB.terceros
    .filter(t => t.limiteCredito && (t.tipo === 'cliente' || t.tipo === 'ambos'))
    .forEach(t => {
      const usado = DB.cobrar
        .filter(r => r.nit === t.nit && getStatusCob(r) !== 'pagado')
        .reduce((s, r) => s + (Number(r.saldo) || 0), 0);
      if (usado >= Number(t.limiteCredito)) {
        alertas.push({
          tipo:    'cupo',
          color:   'var(--pay)',
          bg:      'var(--pay-dim)',
          icono:   '⛔',
          titulo:  `Cupo agotado — ${t.razonSocial}`,
          detalle: `Usado: ${fmt(usado)} de ${fmt(t.limiteCredito)} (100%)`,
          accion:  `onclick="document.querySelector('[data-tab=terceros]').click()"`,
        });
      }
    });
 
  const el = document.getElementById('dash-alertas');
  document.getElementById('dash-alertas-cnt').textContent =
    `${alertas.length} alerta${alertas.length !== 1 ? 's' : ''}`;
 
  if (alertas.length === 0) {
    el.innerHTML = `<div style="text-align:center;padding:24px;color:var(--ok);font-size:13px;">
      ✅ Sin alertas activas — todo en orden</div>`;
    return;
  }
 
  el.innerHTML = alertas.map(a => `
    <div style="display:flex;align-items:flex-start;gap:10px;
      padding:10px 16px;border-bottom:1px solid rgba(25,46,74,.4);
      cursor:pointer;transition:.15s;" ${a.accion}
      onmouseover="this.style.background='rgba(13,29,53,.5)'"
      onmouseout="this.style.background='transparent'">
      <div style="font-size:18px;flex-shrink:0;margin-top:1px;">${a.icono}</div>
      <div style="flex:1;min-width:0;">
        <div style="font-size:12px;font-weight:600;color:var(--t0);">${a.titulo}</div>
        <div style="font-size:11px;color:var(--t3);margin-top:2px;">${a.detalle}</div>
      </div>
      <div style="width:3px;border-radius:2px;background:${a.color};
        align-self:stretch;flex-shrink:0;"></div>
    </div>`).join('');
}
 
// ── Mini flujo de caja (2 semanas) ────────────────────
function renderMiniFlujoDash() {
  const hoy   = todayD();
  const slots = [];
 
  for (let i = 0; i < 2; i++) {
    const ini = new Date(hoy);
    ini.setDate(ini.getDate() + i * 7);
    const fin = new Date(ini);
    fin.setDate(fin.getDate() + 6);
    slots.push({ ini, fin, entradas: 0, salidas: 0 });
  }
 
  DB.cobrar.forEach(r => {
    if (getStatusCob(r) === 'pagado' || !r.venc) return;
    const f = new Date(r.venc + 'T12:00:00');
    const s = slots.find(x => f >= x.ini && f <= x.fin);
    if (s) s.entradas += Number(r.saldo) || 0;
  });
 
  DB.pagar.forEach(r => {
    if (getStatusPag(r) === 'pagado' || !r.venc) return;
    const f = new Date(r.venc + 'T12:00:00');
    const s = slots.find(x => f >= x.ini && f <= x.fin);
    if (s) s.salidas += Number(r.saldo) || 0;
  });
 
  const maxVal = Math.max(...slots.map(s => Math.max(s.entradas, s.salidas, 1)));
  const fmtF   = d => d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
 
  document.getElementById('dash-miniflujo').innerHTML = slots.map((s, i) => {
    const neto     = s.entradas - s.salidas;
    const pctEnt   = Math.round(s.entradas / maxVal * 100);
    const pctSal   = Math.round(s.salidas   / maxVal * 100);
    const esActual = i === 0;
    return `
      <div style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;
          margin-bottom:6px;align-items:center;">
          <span style="font-size:12px;font-weight:600;
            color:${esActual ? 'var(--teal)' : 'var(--t1)'};">
            ${esActual ? '📅 Esta semana' : `Próxima sem. (${fmtF(s.ini)})`}
          </span>
          <span style="font-family:'Outfit',sans-serif;font-size:13px;
            font-weight:800;color:${neto >= 0 ? 'var(--teal)' : 'var(--err)'};">
            ${neto >= 0 ? '+' : ''}${fmtK(neto)} neto
          </span>
        </div>
        <div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;">
          <span style="font-size:10px;color:var(--ok);width:52px;">↑ Cobros</span>
          <div style="flex:1;height:8px;background:var(--bg3);border-radius:4px;overflow:hidden;">
            <div style="height:100%;width:${pctEnt}%;
              background:var(--ok);border-radius:4px;transition:width .4s;"></div>
          </div>
          <span style="font-size:10px;color:var(--ok);width:60px;text-align:right;">
            ${fmtK(s.entradas)}</span>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <span style="font-size:10px;color:var(--err);width:52px;">↓ Pagos</span>
          <div style="flex:1;height:8px;background:var(--bg3);border-radius:4px;overflow:hidden;">
            <div style="height:100%;width:${pctSal}%;
              background:var(--err);border-radius:4px;transition:width .4s;"></div>
          </div>
          <span style="font-size:10px;color:var(--err);width:60px;text-align:right;">
            ${fmtK(s.salidas)}</span>
        </div>
      </div>`;
  }).join('');
}
 
// ── Notas NC/ND del mes actual ─────────────────────────
let _notasDash      = [];   // cache para filtrar sin re-fetch
let _notasFiltro    = 'ALL'; // 'ALL' | 'NC' | 'ND'
 
function renderNotasGrid() {
  const el = document.getElementById('dash-notas-grid');
  if (!el) return;
  const lista = _notasFiltro === 'ALL'
    ? _notasDash
    : _notasDash.filter(n => n.tipo === _notasFiltro);
 
  if (lista.length === 0) {
    el.innerHTML = `<div style="color:var(--t3);font-size:13px;font-style:italic;grid-column:1/-1;">
      Sin notas ${_notasFiltro === 'NC' ? 'crédito' : _notasFiltro === 'ND' ? 'débito' : ''} este mes.</div>`;
    return;
  }
 
  el.innerHTML = lista
    .sort((a, b) => (b.creadoEn || '').localeCompare(a.creadoEn || ''))
    .slice(0, 12)
    .map(n => `
      <div style="background:var(--bg3);border-radius:var(--r2);
        padding:10px 14px;border-left:3px solid ${n.tipo === 'NC' ? 'var(--ok)' : 'var(--warn)'};">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="badge ${n.tipo === 'NC' ? 'b-ok' : 'b-warn'}">${n.tipo} ${n.numero}</span>
            <span style="font-family:'Outfit',sans-serif;font-size:13px;
              font-weight:800;color:${n.tipo === 'NC' ? 'var(--ok)' : 'var(--warn)'};">
              ${n.tipo === 'NC' ? '−' : '+'}${fmt(n.valor)}</span>
          </div>
        </div>
        <div style="font-size:12px;color:var(--t1);font-weight:500;">${n.facturaCli || '—'}</div>
        <div style="font-size:11px;color:var(--t3);">${n.motivo} · ${fmtD(n.fecha)}</div>
      </div>`).join('');
}
 
function filtrarNotasDash(tipo) {
  _notasFiltro = _notasFiltro === tipo ? 'ALL' : tipo;
 
  // Actualizar estilo de los botones
  const btnNC = document.getElementById('dash-btn-nc');
  const btnND = document.getElementById('dash-btn-nd');
  if (btnNC && btnND) {
    const actNC = _notasFiltro === 'NC';
    const actND = _notasFiltro === 'ND';
    btnNC.style.outline = actNC ? '2px solid var(--ok)'  : 'none';
    btnNC.style.opacity = actND ? '0.45' : '1';
    btnND.style.outline = actND ? '2px solid var(--warn)' : 'none';
    btnND.style.opacity = actNC ? '0.45' : '1';
  }
  renderNotasGrid();
}
 
async function renderNotasDash() {
  const el = document.getElementById('dash-notas');
  el.innerHTML = `<div style="color:var(--t3);font-size:12px;">Cargando notas…</div>`;
  _notasFiltro = 'ALL';
 
  try {
    const hoy    = todayD();
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), 1).toISOString().split('T')[0];
    const fin    = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).toISOString().split('T')[0];
 
    _notasDash = [];
    const factIds = DB.cobrar.map(r => r.id);
    const chunks  = [];
    for (let i = 0; i < factIds.length; i += 10) chunks.push(factIds.slice(i, i + 10));
 
    for (const chunk of chunks) {
      await Promise.all(chunk.map(async fid => {
        const snap = await col('cobrar').doc(fid)
          .collection('notas')
          .where('fecha', '>=', inicio)
          .where('fecha', '<=', fin)
          .get();
        snap.docs.forEach(d => {
          const factura = DB.cobrar.find(r => r.id === fid);
          _notasDash.push({ ...d.data(), _notaId: d.id,
            facturaCli: factura?.cli, facturaFolio: factura?.folio,
            facturaId: fid, pre: factura?.pre });
        });
      }));
    }
 
    document.getElementById('dash-notas-cnt').textContent =
      `${_notasDash.length} nota${_notasDash.length !== 1 ? 's' : ''} este mes`;
 
    if (_notasDash.length === 0) {
      el.innerHTML = `<div style="color:var(--t3);font-size:13px;font-style:italic;">
        Sin notas crédito ni débito registradas este mes.</div>`;
      return;
    }
 
    const totNC  = _notasDash.filter(n => n.tipo === 'NC').reduce((s, n) => s + (n.valor || 0), 0);
    const totND  = _notasDash.filter(n => n.tipo === 'ND').reduce((s, n) => s + (n.valor || 0), 0);
    const cntNC  = _notasDash.filter(n => n.tipo === 'NC').length;
    const cntND  = _notasDash.filter(n => n.tipo === 'ND').length;
 
    el.innerHTML = `
      <div style="display:flex;gap:14px;margin-bottom:14px;flex-wrap:wrap;">
        <button id="dash-btn-nc" onclick="filtrarNotasDash('NC')"
          style="background:var(--ok-dim);border:1px solid transparent;border-radius:var(--r);
            padding:8px 16px;display:flex;align-items:center;gap:8px;cursor:pointer;
            transition:.15s;outline:none;">
          <span style="font-size:11px;color:var(--ok);font-weight:600;">NC — Notas Crédito</span>
          <span style="font-family:'Outfit',sans-serif;font-size:14px;
            font-weight:800;color:var(--ok);">${fmt(totNC)}</span>
          <span style="font-size:11px;color:var(--t3);">(${cntNC})</span>
        </button>
        <button id="dash-btn-nd" onclick="filtrarNotasDash('ND')"
          style="background:var(--warn-dim);border:1px solid transparent;border-radius:var(--r);
            padding:8px 16px;display:flex;align-items:center;gap:8px;cursor:pointer;
            transition:.15s;outline:none;">
          <span style="font-size:11px;color:var(--warn);font-weight:600;">ND — Notas Débito</span>
          <span style="font-family:'Outfit',sans-serif;font-size:14px;
            font-weight:800;color:var(--warn);">${fmt(totND)}</span>
          <span style="font-size:11px;color:var(--t3);">(${cntND})</span>
        </button>
      </div>
      <div id="dash-notas-grid"
        style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px;">
      </div>`;
 
    renderNotasGrid();
 
  } catch (e) {
    el.innerHTML = `<div style="color:var(--t3);font-size:12px;">
      Sin datos de notas (${e.message})</div>`;
  }
}
 
 
// ══════════════════════════════════════════════════════
// GRÁFICA 1 — Cobros vs Pagos por mes (barras agrupadas)
// ══════════════════════════════════════════════════════
function renderChartsCvP(meses = 6) {
  const ctx = document.getElementById('chartCvP');
  if (!ctx) return;
  if (charCvP) charCvP.destroy();
 
  // Construir etiquetas de los últimos N meses
  const labels = [];
  const dataCob = [];
  const dataPag = [];
 
  const hoy = new Date();
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('es-CO', { month: 'short', year: '2-digit' });
    labels.push(label);
 
    // Cobros: valor abonado en ese mes.
    // Usa vpago si existe, si no estima con (total - saldo) para facturas del mes
    const totalCob = DB.cobrar
      .filter(r => {
        const fechaRef = r.fpago || r.fecha || '';
        return fechaRef.startsWith(ym);
      })
      .reduce((s, r) => {
        const abonado = Number(r.vpago) || (Number(r.total || 0) - Number(r.saldo || r.total || 0));
        return s + Math.max(0, abonado);
      }, 0);
 
    // Pagos: valor pagado a proveedores en ese mes
    const totalPag = DB.pagar
      .filter(r => (r.fechaPago || r.fecha || '').startsWith(ym))
      .reduce((s, r) => {
        const pagado = Number(r.pagado) || (Number(r.total || 0) - Number(r.saldo || r.total || 0));
        return s + Math.max(0, pagado);
      }, 0);
 
    dataCob.push(Math.round(totalCob));
    dataPag.push(Math.round(totalPag));
  }
 
  charCvP = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Cobros',
          data: dataCob,
          backgroundColor: 'rgba(14,203,129,.75)',
          borderColor: '#0ecb81',
          borderWidth: 1.5,
          borderRadius: 5,
          borderSkipped: false,
        },
        {
          label: 'Pagos',
          data: dataPag,
          backgroundColor: 'rgba(240,79,79,.65)',
          borderColor: '#f04f4f',
          borderWidth: 1.5,
          borderRadius: 5,
          borderSkipped: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: { color: '#7aa3c4', font: { size: 11 }, boxWidth: 12, padding: 16 },
        },
        tooltip: {
          backgroundColor: '#091528',
          borderColor: '#192e4a',
          borderWidth: 1,
          titleColor: '#eef6ff',
          bodyColor: '#7aa3c4',
          callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmtK(ctx.raw)}` },
        },
      },
      scales: {
        x: {
          ticks: { color: '#3f6685', font: { size: 11 } },
          grid:  { color: 'rgba(25,46,74,.3)' },
        },
        y: {
          ticks: { color: '#3f6685', callback: v => fmtK(v), font: { size: 10 } },
          grid:  { color: 'rgba(25,46,74,.3)' },
        },
      },
    },
  });
 
  // Toggle meses
  const tog = document.getElementById('toggleCvP');
  if (tog && !tog._bound) {
    tog._bound = true;
    tog.addEventListener('click', e => {
      const btn = e.target.closest('[data-cvp]');
      if (!btn) return;
      tog.querySelectorAll('.tbtn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderChartsCvP(Number(btn.dataset.cvp));
    });
  }
}
 
// ══════════════════════════════════════════════════════
// GRÁFICA 2 — Línea de evolución saldo neto por mes
// ══════════════════════════════════════════════════════
function renderChartSaldoNeto() {
  const ctx = document.getElementById('chartSaldoNeto');
  if (!ctx) return;
  if (charSaldoNeto) charSaldoNeto.destroy();
 
  const meses = 7;
  const labels = [];
  const dataSaldo = [];
 
  const hoy = new Date();
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    labels.push(d.toLocaleDateString('es-CO', { month: 'short' }));
 
    // Saldo neto acumulado al cierre de ese mes
    const porCobrar = DB.cobrar
      .filter(r => (r.fecha || '') <= ym + '-31' && r.estado !== 'pagado')
      .reduce((s, r) => {
        const saldo = Number(r.saldo) >= 0 ? Number(r.saldo) : Number(r.total || 0);
        return s + saldo;
      }, 0);
 
    const porPagar = DB.pagar
      .filter(r => (r.fecha || '') <= ym + '-31' && r.estado !== 'pagado')
      .reduce((s, r) => {
        const saldo = Number(r.saldo) >= 0 ? Number(r.saldo) : Number(r.total || 0);
        return s + saldo;
      }, 0);
 
    dataSaldo.push(Math.round(porCobrar - porPagar));
  }
 
  const positivos = dataSaldo.map(v => Math.max(0, v));
  const negativos = dataSaldo.map(v => Math.min(0, v));
 
  charSaldoNeto = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Saldo Neto',
          data: dataSaldo,
          borderColor: '#00d4de',
          backgroundColor: ctx => {
            const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, 180);
            gradient.addColorStop(0, 'rgba(0,212,222,.25)');
            gradient.addColorStop(1, 'rgba(0,212,222,.02)');
            return gradient;
          },
          borderWidth: 2.5,
          pointBackgroundColor: dataSaldo.map(v => v >= 0 ? '#0ecb81' : '#f04f4f'),
          pointRadius: 4,
          pointHoverRadius: 6,
          tension: 0.4,
          fill: true,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#091528',
          borderColor: '#192e4a',
          borderWidth: 1,
          titleColor: '#eef6ff',
          bodyColor: '#7aa3c4',
          callbacks: {
            label: ctx => {
              const v = ctx.raw;
              return ` Saldo: ${v >= 0 ? '+' : ''}${fmtK(v)}`;
            },
          },
        },
      },
      scales: {
        x: {
          ticks: { color: '#3f6685', font: { size: 11 } },
          grid:  { color: 'rgba(25,46,74,.3)' },
        },
        y: {
          ticks: { color: '#3f6685', callback: v => fmtK(v), font: { size: 10 } },
          grid:  { color: 'rgba(25,46,74,.3)' },
        },
      },
    },
  });
}
 
// ══════════════════════════════════════════════════════
// GRÁFICA 3 — Cartera por edades (dona + leyenda custom)
// ══════════════════════════════════════════════════════
function renderChartEdades() {
  const ctx = document.getElementById('chartEdades');
  const leg = document.getElementById('chartEdadesLegend');
  if (!ctx || !leg) return;
  if (charEdades) charEdades.destroy();
 
  let corriente = 0, mora30 = 0, mora60 = 0, mora90 = 0, moraMas = 0;
 
  DB.cobrar.filter(r => r.estado !== 'pagado').forEach(r => {
    const d = daysDiff(r.venc);
    // Usar saldo si existe y es positivo, si no usar total como fallback
    const s = Number(r.saldo) > 0 ? Number(r.saldo)
            : Number(r.neto  ) > 0 ? Number(r.neto)
            : Number(r.total ) > 0 ? Number(r.total) : 0;
    if      (d === null || d >= 0) corriente += s;
    else if (d >= -30)             mora30    += s;
    else if (d >= -60)             mora60    += s;
    else if (d >= -90)             mora90    += s;
    else                           moraMas   += s;
  });
 
  const total = corriente + mora30 + mora60 + mora90 + moraMas;
 
  const tramos = [
    { label: 'Corriente',  valor: corriente, color: '#0ecb81' },
    { label: '1-30 días',  valor: mora30,    color: '#f6a500' },
    { label: '31-60 días', valor: mora60,    color: '#f07a4f' },
    { label: '61-90 días', valor: mora90,    color: '#f04f4f' },
    { label: 'Castigada',  valor: moraMas,   color: '#8B1A1A' },
  ];
 
  charEdades = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: tramos.map(t => t.label),
      datasets: [{
        data: tramos.map(t => t.valor || 0),
        backgroundColor: tramos.map(t => t.color),
        borderColor: '#091528',
        borderWidth: 3,
        hoverOffset: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#091528',
          borderColor: '#192e4a',
          borderWidth: 1,
          callbacks: {
            label: ctx => {
              const pct = total > 0 ? Math.round(ctx.raw / total * 100) : 0;
              return ` ${fmtK(ctx.raw)} (${pct}%)`;
            },
          },
        },
      },
      cutout: '60%',
    },
  });
 
  // Leyenda personalizada con montos y porcentajes
  leg.innerHTML = tramos.map(t => {
    const pct = total > 0 ? Math.round(t.valor / total * 100) : 0;
    return `
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:7px;">
        <div style="width:9px;height:9px;border-radius:2px;background:${t.color};flex-shrink:0;"></div>
        <div style="flex:1;">
          <div style="color:var(--t1);font-size:11px;line-height:1.2;">${t.label}</div>
          <div style="color:var(--t3);font-size:10px;">${fmtK(t.valor)} · ${pct}%</div>
        </div>
      </div>`;
  }).join('');
}