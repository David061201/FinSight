// ══════════════════════════════════════════════════════
// permisos.js — Sistema de permisos granulares
// ══════════════════════════════════════════════════════
 
const PERMISOS_DEFAULT = {
  admin: {
    dashboard:    { ver: true },
    cobrar:       { ver: true, crear: true, editar: true, eliminar: true, abonos: true, notas: true, acuerdos: true, exportar: true, importar: true },
    pagar:        { ver: true, crear: true, editar: true, eliminar: true, pagos: true, acuerdos: true, exportar: true, importar: true },
    terceros:     { ver: true, crear: true, editar: true, eliminar: true, exportar: true, importar: true },
    edades:       { ver: true },
    indicadores:  { ver: true },
    conciliacion: { ver: true, importar: true, conciliar: true, eliminar: true },
    asistente:    { ver: true, chat: true, riesgo: true, reporte: true },
    auditoria:    { ver: true },
    reportes:     { pdf: true, excel: true },
    config:       { ver: true, editarEmpresa: true, gestionarUsuarios: true, extraccionIA: true, cobros: true, pagosProveedores: true, guardarConfig: true },
  },
  contadora: {
    dashboard:    { ver: true },
    cobrar:       { ver: true, crear: true, editar: true, eliminar: false, abonos: true, notas: true, acuerdos: true, exportar: true, importar: true },
    pagar:        { ver: true, crear: true, editar: true, eliminar: false, pagos: true, acuerdos: true, exportar: true, importar: true },
    terceros:     { ver: true, crear: true, editar: true, eliminar: false, exportar: true, importar: true },
    edades:       { ver: true },
    indicadores:  { ver: true },
    conciliacion: { ver: true, importar: true, conciliar: true, eliminar: false },
    asistente:    { ver: true, chat: true, riesgo: true, reporte: true },
    auditoria:    { ver: true },
    reportes:     { pdf: true, excel: true },
    config:       { ver: true, editarEmpresa: true, gestionarUsuarios: false, extraccionIA: false, cobros: true, pagosProveedores: true, guardarConfig: true },
  },
  auxiliar: {
    dashboard:    { ver: true },
    cobrar:       { ver: true, crear: true, editar: true, eliminar: false, abonos: true, notas: true, acuerdos: true, exportar: true, importar: true },
    pagar:        { ver: true, crear: true, editar: true, eliminar: false, pagos: true, acuerdos: true, exportar: true, importar: true },
    terceros:     { ver: true, crear: true, editar: true, eliminar: false, exportar: true, importar: true },
    edades:       { ver: true },
    indicadores:  { ver: true },
    conciliacion: { ver: true, importar: true, conciliar: true, eliminar: false },
    asistente:    { ver: true, chat: true, riesgo: true, reporte: true },
    auditoria:    { ver: true },
    reportes:     { pdf: true, excel: true },
    config:       { ver: true, editarEmpresa: true, gestionarUsuarios: false, extraccionIA: false, cobros: true, pagosProveedores: true, guardarConfig: true },
  },
};
 
let _permisosActivos = null;
 
// ── Cargar permisos desde Firestore ───────────────────
async function cargarPermisos() {
  try {
    const snap = await db.collection('users').doc(USER.uid).get();
    const data  = snap.exists ? snap.data() : {};
    _permisosActivos = data.permisos
      ? data.permisos
      : JSON.parse(JSON.stringify(PERMISOS_DEFAULT[USER.role] || PERMISOS_DEFAULT.auxiliar));
  } catch {
    _permisosActivos = JSON.parse(JSON.stringify(
      PERMISOS_DEFAULT[USER.role] || PERMISOS_DEFAULT.auxiliar
    ));
  }
  _aplicarPermisosNav();
  _aplicarPermisosUI();
}
 
// ── Verificar permiso ─────────────────────────────────
function puedeHacer(modulo, accion) {
  if (!_permisosActivos) {
    const def = PERMISOS_DEFAULT[USER.role] || PERMISOS_DEFAULT.auxiliar;
    return def[modulo]?.[accion] === true;
  }
  return _permisosActivos[modulo]?.[accion] === true;
}
 
// ── Ocultar tabs de navegación ────────────────────────
function _aplicarPermisosNav() {
  const mapa = {
    'cobrar': 'cobrar.ver', 'pagar': 'pagar.ver', 'terceros': 'terceros.ver',
    'edades': 'edades.ver', 'indicadores': 'indicadores.ver',
    'conciliacion': 'conciliacion.ver', 'asistente': 'asistente.ver',
    'auditoria': 'auditoria.ver', 'config': 'config.ver',
  };
  Object.entries(mapa).forEach(([tab, permiso]) => {
    const [mod, acc] = permiso.split('.');
    document.querySelectorAll(`[data-tab="${tab}"]`).forEach(btn => {
      btn.style.display = puedeHacer(mod, acc) ? '' : 'none';
    });
  });
  const navConfig = document.getElementById('navConfig');
  if (navConfig) navConfig.style.display = puedeHacer('config', 'ver') ? '' : 'none';
}
 
// ── Mostrar/ocultar botones de acción en la UI ────────
function _aplicarPermisosUI() {
  // Botón + Nueva Factura
  const btnCob = document.getElementById('btnNuevaCob');
  if (btnCob) btnCob.style.display = puedeHacer('cobrar', 'crear') ? '' : 'none';
 
  // Botón + Nueva Obligación
  const btnPag = document.getElementById('btnNuevaPag');
  if (btnPag) btnPag.style.display = puedeHacer('pagar', 'crear') ? '' : 'none';
 
  // Botón + Nuevo Tercero
  const btnTerc = document.getElementById('btnNuevoTerc');
  if (btnTerc) btnTerc.style.display = puedeHacer('terceros', 'crear') ? '' : 'none';

  // Secciones de Configuración
  // Admin: todos los bloques de config siempre visibles
  const _esAdmin = USER.role === 'admin';
  const cfgIA  = document.getElementById('cfgExtraccionIA');
  if (cfgIA)  cfgIA.style.display  = (_esAdmin || puedeHacer('config','extraccionIA'))    ? '' : 'none';
  const cfgCob = document.getElementById('cfgCobros');
  if (cfgCob) cfgCob.style.display = (_esAdmin || puedeHacer('config','cobros'))          ? '' : 'none';
  const cfgPag = document.getElementById('cfgPagos');
  if (cfgPag) cfgPag.style.display = (_esAdmin || puedeHacer('config','pagosProveedores'))? '' : 'none';
  // El botón Guardar Config siempre visible — saveConfig() ya valida USER.role internamente
  const cfgBtn = document.getElementById('cfgGuardarBtn');
  if (cfgBtn) cfgBtn.style.display = '';
 
  // Botones de importar por módulo
  const btnImpCob = document.getElementById('btnImportarCob');
  if (btnImpCob) btnImpCob.style.display = puedeHacer('cobrar', 'importar') ? '' : 'none';
  const btnImpPag = document.getElementById('btnImportarPag');
  if (btnImpPag) btnImpPag.style.display = puedeHacer('pagar', 'importar') ? '' : 'none';
  const btnImpTerc = document.getElementById('btnImportarTerc');
  if (btnImpTerc) btnImpTerc.style.display = puedeHacer('terceros', 'importar') ? '' : 'none';
}
 
// ══════════════════════════════════════════════════════
// MODAL DE PERMISOS
// ══════════════════════════════════════════════════════
let _permTarget = null;
 
async function abrirModalPermisos(uid, email, nombre) {
  _permTarget = { uid, email, nombre };
  document.getElementById('perm-usuario-nombre').textContent = nombre || email;
  document.getElementById('perm-usuario-email').textContent  = email;
 
  let perms = {}, rol = 'auxiliar';
  try {
    const snap = await db.collection('users').doc(uid).get();
    const data  = snap.exists ? snap.data() : {};
    rol   = data.role || 'auxiliar';
    perms = data.permisos
      ? data.permisos
      : JSON.parse(JSON.stringify(PERMISOS_DEFAULT[rol] || PERMISOS_DEFAULT.auxiliar));
  } catch { perms = JSON.parse(JSON.stringify(PERMISOS_DEFAULT.auxiliar)); }
 
  document.getElementById('perm-rol-base').value = rol;
  _renderPermisosForm(perms);
  openM('mPermisos');
}
 
function _renderPermisosForm(perms) {
  const secciones = [
    { mod: 'cobrar', label: '💰 Por Cobrar', acciones: [
      {k:'ver',l:'Ver facturas'},{k:'crear',l:'Crear facturas'},
      {k:'editar',l:'Editar facturas'},{k:'eliminar',l:'Eliminar facturas'},
      {k:'abonos',l:'Registrar abonos'},{k:'notas',l:'Notas NC/ND'},
      {k:'acuerdos',l:'Acuerdos de pago'},{k:'exportar',l:'Exportar Excel'},
      {k:'importar',l:'Importar Excel'},
    ]},
    { mod: 'pagar', label: '📤 Por Pagar', acciones: [
      {k:'ver',l:'Ver obligaciones'},{k:'crear',l:'Crear obligaciones'},
      {k:'editar',l:'Editar obligaciones'},{k:'eliminar',l:'Eliminar obligaciones'},
      {k:'pagos',l:'Registrar pagos'},{k:'acuerdos',l:'Acuerdos de pago'},
      {k:'exportar',l:'Exportar Excel'},{k:'importar',l:'Importar Excel'},
    ]},
    { mod: 'terceros', label: '🏢 Terceros', acciones: [
      {k:'ver',l:'Ver terceros'},{k:'crear',l:'Crear terceros'},
      {k:'editar',l:'Editar terceros'},{k:'eliminar',l:'Eliminar terceros'},
      {k:'exportar',l:'Exportar Excel'},{k:'importar',l:'Importar Excel'},
    ]},
    { mod: 'conciliacion', label: '🏦 Conciliación', acciones: [
      {k:'ver',l:'Ver conciliaciones'},{k:'importar',l:'Importar extracto'},
      {k:'conciliar',l:'Cruzar movimientos'},{k:'eliminar',l:'Eliminar conciliaciones'},
    ]},
    { mod: 'asistente', label: '🤖 Asistente IA', acciones: [
      {k:'ver',l:'Acceder al módulo'},{k:'chat',l:'Usar chat'},
      {k:'riesgo',l:'Análisis de riesgo'},{k:'reporte',l:'Reporte ejecutivo'},
    ]},
    { mod: 'auditoria', label: '🔍 Auditoría', acciones: [
      {k:'ver',l:'Ver log'},
    ]},
    { mod: 'reportes', label: '🖨 Reportes', acciones: [
      {k:'pdf',l:'Generar PDF'},{k:'excel',l:'Exportar Excel general'},
    ]},
    { mod: 'config', label: '⚙️ Configuración', acciones: [
      {k:'ver',l:'Ver configuración'},{k:'editarEmpresa',l:'Editar datos empresa'},
      {k:'gestionarUsuarios',l:'Gestionar usuarios'},
      {k:'extraccionIA',l:'Extracción IA de Documentos'},
      {k:'cobros',l:'Parámetros de Cobros'},
      {k:'pagosProveedores',l:'Pagos a Proveedores'},
      {k:'guardarConfig',l:'Guardar configuración'},
    ]},
    { mod: 'dashboard',   label: '📊 Dashboard',      acciones: [{k:'ver',l:'Ver estado de cartera'}] },
    { mod: 'edades',      label: '📅 Cartera Edades', acciones: [{k:'ver',l:'Ver cartera por edades'}] },
    { mod: 'indicadores', label: '📈 Indicadores',    acciones: [{k:'ver',l:'Ver indicadores financieros'}] },
  ];
 
  const el = document.getElementById('perm-form-body');
  if (!el) return;
  el.innerHTML = secciones.map(sec => `
    <div style="margin-bottom:14px;background:var(--bg3);border-radius:var(--r2);
      border:1px solid var(--border);overflow:hidden;">
      <div style="display:flex;align-items:center;justify-content:space-between;
        padding:9px 14px;background:var(--bg4);border-bottom:1px solid var(--border);">
        <span style="font-size:12px;font-weight:700;color:var(--t0);">${sec.label}</span>
        <div style="display:flex;gap:6px;">
          <button onclick="_permSelAll('${sec.mod}',true)"
            style="font-size:10px;padding:2px 8px;border-radius:4px;
              background:var(--ok-dim);color:var(--ok);border:1px solid var(--border2);cursor:pointer;">
            Todo</button>
          <button onclick="_permSelAll('${sec.mod}',false)"
            style="font-size:10px;padding:2px 8px;border-radius:4px;
              background:var(--err-dim);color:var(--err);border:1px solid var(--border2);cursor:pointer;">
            Ninguno</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));">
        ${sec.acciones.map(acc => `
          <label style="display:flex;align-items:center;gap:8px;padding:8px 14px;
            cursor:pointer;border-bottom:1px solid var(--border);transition:.1s;"
            onmouseover="this.style.background='var(--bg4)'"
            onmouseout="this.style.background=''">
            <input type="checkbox" id="perm_${sec.mod}_${acc.k}"
              data-mod="${sec.mod}" data-acc="${acc.k}"
              ${perms[sec.mod]?.[acc.k] ? 'checked' : ''}
              style="width:15px;height:15px;accent-color:var(--teal);cursor:pointer;flex-shrink:0;">
            <span style="font-size:12px;color:var(--t1);">${acc.l}</span>
          </label>`).join('')}
      </div>
    </div>`).join('');
}
 
function _permSelAll(modulo, valor) {
  document.querySelectorAll(`input[data-mod="${modulo}"]`).forEach(cb => cb.checked = valor);
}
 
function _permAplicarRolBase() {
  const rol  = document.getElementById('perm-rol-base').value;
  const defs = PERMISOS_DEFAULT[rol] || PERMISOS_DEFAULT.auxiliar;
  document.querySelectorAll('input[data-mod]').forEach(cb => {
    cb.checked = defs[cb.dataset.mod]?.[cb.dataset.acc] === true;
  });
  toast(`Permisos de ${rol} aplicados — ajusta lo que necesites`, 'info');
}
 
function _permRecoger() {
  const perms = {};
  document.querySelectorAll('input[data-mod]').forEach(cb => {
    const mod = cb.dataset.mod, acc = cb.dataset.acc;
    if (!perms[mod]) perms[mod] = {};
    perms[mod][acc] = cb.checked;
  });
  return perms;
}
 
async function guardarPermisos() {
  if (!_permTarget) return;
  const btn = document.getElementById('perm-btn-guardar');
  if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
  try {
    const perms = _permRecoger();
    const rol   = document.getElementById('perm-rol-base').value;
    await db.collection('users').doc(_permTarget.uid).update({
      permisos: perms, role: rol, updatedAt: new Date().toISOString(),
    });
    if (_permTarget.uid === USER.uid) {
      _permisosActivos = perms;
      USER.role = rol;
      _aplicarPermisosNav();
      _aplicarPermisosUI();
    }
    toast(`Permisos de ${_permTarget.nombre || _permTarget.email} actualizados ✓`, 'ok');
    await logAudit('editar', 'config', {
      descripcion: `Permisos actualizados: ${_permTarget.email} · rol: ${rol}`,
    });
    closeM('mPermisos');
    await cargarUsuariosEmpresa();
  } catch (e) {
    toast('Error al guardar: ' + e.message, 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '💾 Guardar permisos'; }
  }
}