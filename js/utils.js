// ══════════════════════════════════════════════════════
// utils.js — Utilidades globales
// ══════════════════════════════════════════════════════
 
// ── Formato de moneda COP ──────────────────────────────
const fmt = n =>
  n == null || isNaN(n)
    ? '—'
    : new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        maximumFractionDigits: 0,
      }).format(n);
 
// ── Formato abreviado ($1.2M, $450K) ──────────────────
const fmtK = n => {
  if (!n && n !== 0) return '—';
  const a = Math.abs(n);
  if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (a >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K';
  return '$' + n.toLocaleString('es-CO');
};
 
// ── Formato de fecha legible ───────────────────────────
const fmtD = s => {
  if (!s) return '—';
  const d = new Date(s + 'T12:00:00');
  return d.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
  });
};
 
// ── Fecha de hoy como objeto Date (sin hora) ──────────
const todayD = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};
 
// ── Date → 'YYYY-MM-DD' ───────────────────────────────
const toStr = d => new Date(d).toISOString().split('T')[0];
 
// ── Días entre una fecha futura y hoy (negativo = vencido)
const daysDiff = s => {
  if (!s) return null;
  return Math.round(
    (new Date(s + 'T12:00:00') - todayD()) / 864e5
  );
};
 
// ── ID único ──────────────────────────────────────────
const uuid = () =>
  Date.now().toString(36) + Math.random().toString(36).substr(2);
 
// ── Toast de notificación ─────────────────────────────
const toast = (msg, type = 'info') => {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3400);
};
 
// ── Abrir / cerrar overlay/modal ──────────────────────
const closeM = id => document.getElementById(id).classList.remove('open');
const openM  = id => document.getElementById(id).classList.add('open');
 
// ── Cerrar modal al hacer click fuera ─────────────────
// mCob, mPag y mTerc solo se cierran con la X o Cancelar
const MODALES_PROTEGIDOS = new Set([
  // Creación de registros
  'mCob', 'mPag', 'mTerc',
  // Wizard y selector de empresa
  'mWizardEmpresa', 'mEmpresa',
  // Confirmaciones y sesión
  'mLogout', 'mConfirmDel',
  // Acciones desde Por Cobrar / Por Pagar / Terceros
  'mDocViewer',
  'mAbono',
  'mPagoReg',
  'mAcuerdo',
  'mNota',
  'mEstadoCuenta',
  // Importación Excel
  'mImportar',
  // Perfil de usuario
  'mPerfil',
  // Permisos de usuario
  'mPermisos',
]);
 
document.querySelectorAll('.overlay').forEach(o => {
  o.addEventListener('click', e => {
    if (e.target === o && !MODALES_PROTEGIDOS.has(o.id)) {
      o.classList.remove('open');
    }
  });
});
 
// ── Badge de días (vencido / por vencer / ok) ─────────
const diasBadge = d => {
  if (d === null || d === undefined) return '';
  if (d < 0)
    return `<span class="badge b-err" style="font-size:10px;">${Math.abs(d)}d venc.</span>`;
  if (d <= (CFG.alerta || 7))
    return `<span class="badge b-warn" style="font-size:10px;">${d}d</span>`;
  return `<span class="badge b-ok" style="font-size:10px;">${d}d</span>`;
};
 
// ── Indicador de documento adjunto ───────────────────
const docInd = docUrl => {
  if (docUrl)
    return `<span class="doc-ind has" title="Ver documento">📎 Doc</span>`;
  return `<span class="doc-ind none">Sin doc</span>`;
};
 
// ── Pay timeline (cobrar) ─────────────────────────────
const payTimeline = r => {
  const hasA = !!r.fanticipo;
  const hasP = !!r.fpago;
  const st   = getStatusCob(r);
  const c1   = hasA ? 'pt-done' : st === 'vencido' ? 'pt-err' : 'pt-pend';
  const c2   = hasP ? 'pt-done' : st === 'vencido' ? 'pt-err' : hasA ? 'pt-warn' : 'pt-pend';
  return `<div class="pay-timeline">
    <div class="pt-c ${c1}">${hasA ? '✓' : '$'}</div>
    <div class="pt-line"></div>
    <div class="pt-c ${c2}">${hasP ? '✓' : '$'}</div>
  </div>`;
};
 
// ── Modal de confirmación de eliminación ──────────────
let _delCallback = null;
 
function confirmarEliminacion({ titulo, descripcion, advertencia, onConfirm }) {
  document.getElementById('delModalTitle').textContent =
    titulo || '¿Eliminar registro?';
  document.getElementById('delModalDesc').textContent =
    descripcion || '';
  document.getElementById('delModalWarn').textContent =
    advertencia || 'Esta acción no se puede deshacer.';
 
  _delCallback = onConfirm;
 
  document.getElementById('delModalBtn').onclick = async () => {
    closeM('mConfirmDel');
    if (_delCallback) await _delCallback();
    _delCallback = null;
  };
 
  openM('mConfirmDel');
}
// ── Dropdown de acciones ──────────────────────────────────
function toggleActMenu(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const isOpen = el.classList.contains('open');
  closeActMenus();
  if (!isOpen) {
    // Calcular posición ANTES de agregar .open para que el menú aún no sea visible
    const trigger = el.querySelector('.act-trigger');
    const menu    = el.querySelector('.act-menu');
    if (trigger && menu) {
      const rect      = trigger.getBoundingClientRect();
      const menuW     = 170;
      // Posicionar alineado a la derecha del botón
      let left = rect.right - menuW;
      if (left < 8) left = 8;
      if (left + menuW > window.innerWidth - 8) left = window.innerWidth - menuW - 8;
      // Decidir arriba/abajo con estimado de altura (el menú aún no está visible)
      const estimH    = 220;
      const spaceBelow = window.innerHeight - rect.bottom;
      let top = (spaceBelow < estimH + 8 && rect.top > estimH + 8)
        ? rect.top - estimH - 4
        : rect.bottom + 4;
      menu.style.top  = top  + 'px';
      menu.style.left = left + 'px';
      // NO tocar opacity ni pointerEvents — el CSS de .open lo maneja
    }
    el.classList.add('open');
  }
}
 
function closeActMenus() {
  document.querySelectorAll('.act-dropdown.open').forEach(el => el.classList.remove('open'));
}
 
// Cerrar al hacer clic fuera o al hacer scroll
document.addEventListener('click', function(e) {
  if (!e.target.closest('.act-dropdown')) closeActMenus();
});
document.addEventListener('scroll', closeActMenus, true);
 
// ══════════════════════════════════════════════════════
// verResumenFactura — Resumen completo de movimientos
// ══════════════════════════════════════════════════════
async function verResumenFactura(facturaId, coleccion) {
  const isCobrar = coleccion === 'cobrar';
  const factura  = isCobrar
    ? DB.cobrar.find(r => r.id === facturaId)
    : DB.pagar.find(r => r.id === facturaId);
  if (!factura) return;
 
  const folio    = isCobrar
    ? `${factura.pre || 'OPP'}-${factura.folio}`
    : `${factura.tipo || 'SERV'}-${factura.ref || '—'}`;
  const contraparte = isCobrar ? factura.cli : factura.prov;
  const total    = Number(factura.total)  || 0;
  const neto     = Number(factura.neto)   || total;
  const saldo    = Number(factura.saldo)  || 0;
  const pagado   = isCobrar
    ? (Number(factura.vpago) || 0)
    : (Number(factura.pagado) || 0);
 
  // Retenciones
  const reteF    = { pct: factura.retefuentePct || 0, val: factura.retefuenteVal || 0 };
  const reteI    = { pct: factura.reteivaP      || 0, val: factura.retivaVal     || 0 };
  const reteC    = { pct: factura.reteicaPct    || 0, val: factura.reteicaVal    || 0 };
  const hayRete  = reteF.val || reteI.val || reteC.val;
 
  // Estado badge
  const estadoMap = {
    pagado:    ['b-ok', '✓ Pagado'],
    pendiente: ['b-warn', '⏳ Pendiente'],
    vencido:   ['b-err', '⚠ Vencido'],
    anticipo:  ['b-blue', '◑ Anticipo'],
    parcial:   ['b-blue', '◑ Parcial'],
  };
  const [bClass, bLabel] = estadoMap[factura.estado] || ['b-warn', factura.estado || '—'];
 
  let html = `
    <!-- Cabecera -->
    <div style="padding:16px 16px 0;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
        <div>
          <div style="font-size:16px;font-weight:800;color:var(--t0);font-family:'Outfit',sans-serif;">${contraparte}</div>
          <div style="font-size:12px;color:var(--t3);margin-top:2px;">
            ${folio} · NIT ${factura.nit || '—'} · ${fmtD(factura.fecha)}
            ${factura.venc ? ` · Vence: ${fmtD(factura.venc)}` : ''}
          </div>
        </div>
        <span class="badge ${bClass}" style="font-size:12px;padding:4px 10px;">${bLabel}</span>
      </div>
 
      <!-- Totales principales -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:16px;">
        <div style="background:var(--bg3);border-radius:var(--r2);padding:10px 14px;">
          <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">Total factura</div>
          <div style="font-size:18px;font-weight:800;color:var(--t0);font-family:'Outfit',sans-serif;">${fmt(total)}</div>
        </div>
        ${hayRete ? `<div style="background:var(--bg3);border-radius:var(--r2);padding:10px 14px;">
          <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">Neto a recibir</div>
          <div style="font-size:18px;font-weight:800;color:var(--blue);font-family:'Outfit',sans-serif;">${fmt(neto)}</div>
        </div>` : ''}
        <div style="background:var(--bg3);border-radius:var(--r2);padding:10px 14px;">
          <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">${isCobrar ? 'Recibido' : 'Pagado'}</div>
          <div style="font-size:18px;font-weight:800;color:var(--ok);font-family:'Outfit',sans-serif;">${fmt(pagado)}</div>
        </div>
        <div style="background:var(--bg3);border-radius:var(--r2);padding:10px 14px;">
          <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">Saldo pendiente</div>
          <div style="font-size:18px;font-weight:800;font-family:'Outfit',sans-serif;color:${saldo > 0 ? 'var(--err)' : 'var(--ok)'};">${fmt(saldo)}</div>
        </div>
      </div>`;
 
  // Retenciones
  if (hayRete) {
    html += `
      <div style="margin-bottom:16px;">
        <div style="font-size:11px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">🏦 Retenciones aplicadas</div>
        <div style="background:var(--bg3);border-radius:var(--r2);overflow:hidden;">`;
    const retRows = [
      reteF.val ? ['Retención en la fuente', reteF.pct, reteF.val] : null,
      reteI.val ? ['Retención de IVA',        reteI.pct, reteI.val] : null,
      reteC.val ? ['Retención ICA',            reteC.pct, reteC.val] : null,
    ].filter(Boolean);
 
    retRows.forEach(([label, pct, val], i) => {
      html += `<div style="display:flex;justify-content:space-between;align-items:center;
        padding:8px 14px;${i < retRows.length - 1 ? 'border-bottom:1px solid var(--border);' : ''}">
        <div>
          <span style="font-size:12px;color:var(--t1);">${label}</span>
          ${pct ? `<span style="font-size:11px;color:var(--t3);margin-left:6px;">(${pct}%)</span>` : ''}
        </div>
        <strong style="font-family:'Outfit',sans-serif;color:var(--warn);">−${fmt(val)}</strong>
      </div>`;
    });
 
    const totalRet = (reteF.val || 0) + (reteI.val || 0) + (reteC.val || 0);
    html += `<div style="display:flex;justify-content:space-between;padding:8px 14px;
      background:rgba(246,165,0,.07);border-top:1px solid var(--border);">
      <span style="font-size:12px;font-weight:700;color:var(--t2);">Total retenciones</span>
      <strong style="font-family:'Outfit',sans-serif;color:var(--warn);">−${fmt(totalRet)}</strong>
    </div></div></div>`;
  }
 
  // Anticipo (solo cobrar)
  if (isCobrar && factura.vanticipo) {
    html += `
      <div style="margin-bottom:16px;">
        <div style="font-size:11px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">⬆ Anticipo recibido</div>
        <div style="background:rgba(79,142,247,.07);border:1px solid rgba(79,142,247,.2);border-radius:var(--r2);padding:10px 14px;display:flex;justify-content:space-between;">
          <span style="font-size:12px;color:var(--t2);">${fmtD(factura.fanticipo) || '—'}</span>
          <strong style="font-family:'Outfit',sans-serif;color:var(--blue);">${fmt(factura.vanticipo)}</strong>
        </div>
      </div>`;
  }
 
  html += `</div><div style="padding:0 16px 16px;" id="resumen-movimientos-${facturaId}">
    <div style="text-align:center;color:var(--t3);font-size:12px;padding:12px;">Cargando movimientos…</div>
  </div>`;
 
  document.getElementById('mDocTitle').textContent = `Resumen — ${folio}`;
  document.getElementById('docViewerContent').innerHTML = html;
  document.getElementById('docDownloadLink').style.display = 'none';
  openM('mDocViewer');
 
  // Cargar movimientos async
  try {
    const movContainer = document.getElementById(`resumen-movimientos-${facturaId}`);
    let movHtml = '';
 
    if (isCobrar) {
      // Abonos
      const snapAbonos = await col('cobrar').doc(facturaId)
        .collection('abonos').orderBy('fecha', 'asc').get();
      // Notas
      const snapNotas = await col('cobrar').doc(facturaId)
        .collection('notas').orderBy('creadoEn', 'asc').get();
 
      const movimientos = [];
      snapAbonos.docs.forEach(d => {
        const a = d.data();
        movimientos.push({ fecha: a.fecha, tipo: 'abono', data: a, id: d.id });
      });
      snapNotas.docs.forEach(d => {
        const n = d.data();
        movimientos.push({ fecha: n.fecha, tipo: 'nota', data: n, id: d.id });
      });
      movimientos.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
 
      if (movimientos.length > 0) {
        movHtml += `<div style="font-size:11px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">📋 Movimientos</div>
        <div style="background:var(--bg3);border-radius:var(--r2);overflow:hidden;">`;
 
        movimientos.forEach((mov, i) => {
          const sep = i < movimientos.length - 1 ? 'border-bottom:1px solid var(--border);' : '';
          if (mov.tipo === 'abono') {
            const a = mov.data;
            movHtml += `<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 14px;${sep}">
              <div>
                <span class="badge ${a.tipo === 'total' ? 'b-pay' : 'b-blue'}" style="margin-right:6px;">${a.tipo === 'total' ? 'Pago total' : 'Abono parcial'}</span>
                <span style="font-size:11px;color:var(--t3);">${fmtD(a.fecha)} · ${a.registradoPor || '—'}</span>
              </div>
              <strong style="font-family:'Outfit',sans-serif;color:var(--ok);">+${fmt(a.monto)}</strong>
            </div>`;
          } else {
            const n = mov.data;
            movHtml += `<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 14px;${sep}">
              <div>
                <span class="badge ${n.tipo === 'NC' ? 'b-ok' : 'b-warn'}" style="margin-right:6px;">${n.tipo} ${n.numero}</span>
                <span style="font-size:11px;color:var(--t3);">${fmtD(n.fecha)} · ${n.motivo || '—'}</span>
              </div>
              <div style="text-align:right;">
                <strong style="font-family:'Outfit',sans-serif;color:${n.tipo === 'NC' ? 'var(--ok)' : 'var(--warn)'};">${n.tipo === 'NC' ? '−' : '+'}${fmt(n.valor)}</strong>
                <button onclick="eliminarNota('${facturaId}','${mov.id}',${n.valor},'${n.tipo}',${n.totalAnterior || 0},${n.saldoAnterior || 0})"
                  style="margin-left:10px;background:var(--err-dim);color:var(--err);border:1px solid rgba(240,79,79,.2);
                  padding:2px 7px;border-radius:5px;cursor:pointer;font-size:10px;" title="Eliminar nota">🗑</button>
              </div>
            </div>`;
          }
        });
        movHtml += `</div>`;
      } else {
        movHtml += `<div style="color:var(--t3);font-size:12px;font-style:italic;padding:8px 0;">Sin movimientos adicionales registrados.</div>`;
      }
 
    } else {
      // Pagar — solo mostrar resumen de pagos del doc principal
      movHtml += `<div style="font-size:11px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">📋 Estado de pago</div>
        <div style="background:var(--bg3);border-radius:var(--r2);padding:12px 14px;">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
            <span style="font-size:12px;color:var(--t3);">Neto obligación:</span>
            <strong style="font-family:'Outfit',sans-serif;">${fmt(neto)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
            <span style="font-size:12px;color:var(--t3);">Total pagado:</span>
            <strong style="font-family:'Outfit',sans-serif;color:var(--ok);">${fmt(pagado)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;border-top:1px solid var(--border);padding-top:8px;margin-top:4px;">
            <span style="font-size:13px;color:var(--t2);font-weight:600;">Saldo pendiente:</span>
            <strong style="font-family:'Outfit',sans-serif;font-size:15px;color:${saldo > 0 ? 'var(--err)' : 'var(--ok)'};">${fmt(saldo)}</strong>
          </div>
        </div>`;
 
      if (factura.obs) {
        movHtml += `<div style="margin-top:12px;font-size:12px;color:var(--t3);">
          <strong style="color:var(--t2);">Observaciones:</strong> ${factura.obs}</div>`;
      }
    }
 
    movContainer.innerHTML = movHtml;
  } catch (e) {
    document.getElementById(`resumen-movimientos-${facturaId}`).innerHTML =
      `<div style="color:var(--err);font-size:12px;padding:8px;">Error cargando movimientos: ${e.message}</div>`;
  }
}
 
// ── Eliminar nota NC/ND desde el dashboard ────────────
function eliminarNotaDesdeDash(facturaId, notaId, valor, tipo, totalAnterior, saldoAnterior) {
  eliminarNota(facturaId, notaId, valor, tipo, totalAnterior, saldoAnterior);
  // Refrescar dashboard después de un breve delay para que Firestore procese
  setTimeout(() => renderNotasDash(), 1500);
}
 
// ── Clasificación de factura castigada ────────────────
// Disponible globalmente antes que cobrar.js y cartera-edades.js
function esCastigada(r) {
  if (!r || !r.venc) return false;
  const d = daysDiff(r.venc);
  if (d === null || d >= 0) return false;
  return Math.abs(d) > 90;
}
 
// ══════════════════════════════════════════════════════
// TEMA CLARO / OSCURO
// ══════════════════════════════════════════════════════
function toggleTema() {
  const esClaro = document.body.classList.toggle('light');
  localStorage.setItem('opp_tema', esClaro ? 'light' : 'dark');
  _actualizarIconoTema(esClaro);
  _actualizarLogosAuth(esClaro);
}
 
// Cambia el logo según el tema en todas las páginas
function _actualizarLogosAuth(esClaro) {
  const src = esClaro ? 'logo-dark.png' : 'logo.png';
  ['loginLogo', 'regLogo', 'recLogo', 'headerLogo'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.src = src;
  });
}
 
// authToggleTema — alias para las páginas de auth (login, register, recuperar)
function authToggleTema() {
  const esClaro = document.body.classList.toggle('light');
  localStorage.setItem('opp_tema', esClaro ? 'light' : 'dark');
  _actualizarLogosAuth(esClaro);
  // Actualizar todos los botones de tema posibles
  ['loginThemeBtn','regThemeBtn','recThemeBtn','themeToggle'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.textContent = esClaro ? '☀️' : '🌙';
  });
}
 
function _actualizarIconoTema(esClaro) {
  ['themeToggle', 'loginThemeBtn'].forEach(id => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.textContent = esClaro ? '☀️' : '🌙';
    btn.title       = esClaro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro';
  });
}
 
// Aplicar tema guardado al cargar (antes de que Firebase responda)
(function _aplicarTemaGuardado() {
  const tema = localStorage.getItem('opp_tema');
  if (tema === 'light') {
    document.body.classList.add('light');
    // El botón aún no existe en el DOM en este punto,
    // se actualiza en DOMContentLoaded
  }
})();
 
document.addEventListener('DOMContentLoaded', () => {
  const esClaro = document.body.classList.contains('light');
  _actualizarIconoTema(esClaro);
  _actualizarLogosAuth(esClaro);
});
 
// ══════════════════════════════════════════════════════
// NAVEGACIÓN MÓVIL — barra inferior
// ══════════════════════════════════════════════════════
function mobNavClick(btn) {
  const tab = btn.dataset.tab;
  if (!tab) return;
 
  // Activar tab en la lógica principal (reutiliza el click del sidebar)
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  const panel = document.getElementById('tab-' + tab);
  if (panel) panel.classList.add('active');
 
  // Sincronizar botón activo en la barra inferior
  document.querySelectorAll('.mob-nav-btn').forEach(b => b.classList.remove('active'));
  const mobBtn = document.querySelector(`.mob-nav-btn[data-tab="${tab}"]`);
  if (mobBtn) mobBtn.classList.add('active');
 
  // Disparar la misma lógica de renderizado del sidebar
  const evt = { target: { closest: () => ({ dataset: { tab } }) } };
  renderActive(tab);
}
 
function toggleMobMenu() {
  const menu = document.getElementById('mobMenuExtra');
  if (!menu) return;
  menu.classList.toggle('hidden');
  const btn = document.getElementById('mobBtnMas');
  if (btn) {
    const isOpen = !menu.classList.contains('hidden');
    btn.classList.toggle('active', isOpen);
    btn.querySelector('.mob-icon').textContent = isOpen ? '✕' : '☰';
    btn.querySelector('.mob-icon').nextSibling.textContent = isOpen ? 'Cerrar' : 'Más';
  }
}
 
// Cerrar menú extra al hacer clic fuera
document.addEventListener('click', e => {
  const menu = document.getElementById('mobMenuExtra');
  const btn  = document.getElementById('mobBtnMas');
  if (menu && btn && !menu.classList.contains('hidden')) {
    if (!menu.contains(e.target) && !btn.contains(e.target)) {
      menu.classList.add('hidden');
      btn.classList.remove('active');
      const icon = btn.querySelector('.mob-icon');
      if (icon) { icon.textContent = '☰'; }
    }
  }
});
 
// ══════════════════════════════════════════════════════
// PAGINACIÓN REUTILIZABLE
// ══════════════════════════════════════════════════════
const _PG_SIZE = 25; // filas por página
 
// Estado de paginación por módulo
const _pgState = { cobrar: 0, pagar: 0 };
 
// Resetear página al cambiar filtros
function pgReset(modulo) { _pgState[modulo] = 0; }
 
// Obtener la página actual de un array ya filtrado y ordenado
function pgSlice(modulo, rows) {
  const pg    = _pgState[modulo] || 0;
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / _PG_SIZE));
  // Asegura que la página no exceda el máximo
  if (pg >= pages) _pgState[modulo] = pages - 1;
  const start = (_pgState[modulo]) * _PG_SIZE;
  return rows.slice(start, start + _PG_SIZE);
}
 
// Renderizar controles de paginación
// containerId: ID del elemento donde se inyecta
// modulo: 'cobrar' | 'pagar'
// total: total de filas filtradas
// onChangeFn: función a llamar al cambiar página (ej: renderCobrar)
function pgRender(containerId, modulo, total, onChangeFn) {
  const el = document.getElementById(containerId);
  if (!el) return;
 
  const pg    = _pgState[modulo] || 0;
  const pages = Math.max(1, Math.ceil(total / _PG_SIZE));
  const start = pg * _PG_SIZE + 1;
  const end   = Math.min(pg * _PG_SIZE + _PG_SIZE, total);
 
  if (total === 0) { el.innerHTML = ''; return; }
 
  // Generar números de página visibles (máx 5 botones)
  const botones = [];
  const rango = 2;
  for (let i = 0; i < pages; i++) {
    if (i === 0 || i === pages - 1 || (i >= pg - rango && i <= pg + rango)) {
      botones.push(i);
    } else if (botones[botones.length - 1] !== '…') {
      botones.push('…');
    }
  }
 
  el.innerHTML = `
    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
      <span style="font-size:11px;color:var(--t3);margin-right:4px;">
        ${start}–${end} de ${total}
      </span>
      <button onclick="${onChangeFn}()" data-pg-goto="0"
        style="${_pgBtnStyle(pg === 0)}" ${pg === 0 ? 'disabled' : ''}
        title="Primera página">«</button>
      <button onclick="${onChangeFn}()" data-pg-delta="-1"
        style="${_pgBtnStyle(pg === 0)}" ${pg === 0 ? 'disabled' : ''}
        title="Anterior">‹</button>
      ${botones.map(b => b === '…'
        ? `<span style="font-size:11px;color:var(--t3);padding:0 2px;">…</span>`
        : `<button onclick="${onChangeFn}()" data-pg-goto="${b}"
            style="${_pgBtnStyle(false, b === pg)}">${b + 1}</button>`
      ).join('')}
      <button onclick="${onChangeFn}()" data-pg-delta="1"
        style="${_pgBtnStyle(pg >= pages - 1)}" ${pg >= pages - 1 ? 'disabled' : ''}
        title="Siguiente">›</button>
      <button onclick="${onChangeFn}()" data-pg-goto="${pages - 1}"
        style="${_pgBtnStyle(pg >= pages - 1)}" ${pg >= pages - 1 ? 'disabled' : ''}
        title="Última página">»</button>
    </div>`;
 
  // Manejador de clicks en los botones de paginación
  el.querySelectorAll('button[data-pg-goto], button[data-pg-delta]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const pages2 = Math.max(1, Math.ceil(total / _PG_SIZE));
      if (btn.dataset.pgGoto !== undefined) {
        _pgState[modulo] = parseInt(btn.dataset.pgGoto);
      } else if (btn.dataset.pgDelta !== undefined) {
        _pgState[modulo] = Math.max(0, Math.min(pages2 - 1,
          (_pgState[modulo] || 0) + parseInt(btn.dataset.pgDelta)));
      }
      // Scroll suave al inicio de la tabla
      const tabla = document.getElementById(modulo === 'cobrar' ? 'tbCob' : 'tbPag');
      if (tabla) tabla.closest('.table-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}
 
function _pgBtnStyle(disabled, active) {
  const base = `font-size:11px;padding:3px 8px;border-radius:5px;cursor:pointer;
    border:1px solid var(--border2);min-width:28px;transition:.15s;`;
  if (active) return base + 'background:var(--teal);color:#fff;border-color:var(--teal);font-weight:600;';
  if (disabled) return base + 'background:transparent;color:var(--t3);opacity:.4;cursor:default;';
  return base + 'background:var(--bg3);color:var(--t2);';
}