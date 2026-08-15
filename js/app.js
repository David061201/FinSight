// ══════════════════════════════════════════════════════
// app.js — Navegación, listeners Firestore, Multiempresa
// ══════════════════════════════════════════════════════
 
// ── Navegación por tabs ───────────────────────────────
document.querySelector('.sidebar').addEventListener('click', e => {
  const btn = e.target.closest('[data-tab]');
  if (!btn) return;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
  renderActive();
});
 
// ── Renderizar el tab activo ──────────────────────────
function renderActive() {
  const active = document.querySelector('.tab-panel.active');
  if (!active) return;
  const id = active.id.replace('tab-', '');
  if (id === 'dashboard')    { renderDashboard(); setTimeout(() => { renderChartsCvP(); renderChartSaldoNeto(); renderChartEdades(); }, 150); }
  if (id === 'cobrar')       renderCobrar();
  if (id === 'pagar')        renderPagar();
  if (id === 'terceros')     renderTerceros();
  if (id === 'edades')       renderCarteraEdades();
  if (id === 'indicadores')  renderIndicadores();
  if (id === 'conciliacion') renderConciliacion();
  if (id === 'asistente')    renderAsistente();
  if (id === 'auditoria')    renderAuditoria();
  if (id === 'config')       { cargarUsuariosEmpresa(); _renderCfgEmpresa(); _poblarCamposConfig(); }
}
 
// ── Suscripciones Firestore en tiempo real ────────────
function subscribeData() {
  stopListeners();
  if (!empresaActual) return;
 
  // Limpiar completamente antes de suscribir
  DB.cobrar   = [];
  DB.pagar    = [];
  DB.terceros = [];
 
  let cobListo = false;
  let pagListo = false;
  let tercListo = false;
 
  function intentarRender() {
    // Solo renderizar cuando los 3 tienen datos de la empresa actual
    if (cobListo && pagListo && tercListo) {
      renderActive();
    }
  }
 
  cobListener = col('cobrar').onSnapshot(snap => {
    DB.cobrar = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    document.getElementById('syncLbl').textContent = 'Sincronizado';
    cobListo = true;
    intentarRender();
  });
 
  pagListener = col('pagar').onSnapshot(snap => {
    DB.pagar = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    pagListo = true;
    intentarRender();
  });
 
  tercListener = col('terceros').onSnapshot(snap => {
    DB.terceros = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (typeof actualizarDatalistsTerceros === 'function') {
      actualizarDatalistsTerceros();
    }
    tercListo = true;
    intentarRender();
  });
}
 
// ── Cancelar listeners ────────────────────────────────
function stopListeners() {
  if (cobListener)  { cobListener();  cobListener  = null; }
  if (pagListener)  { pagListener();  pagListener  = null; }
  if (tercListener) { tercListener(); tercListener = null; }
  if (empresaListener) { empresaListener(); empresaListener = null; }
}
 
// ══════════════════════════════════════════════════════
// MULTIEMPRESA — Selector visual de empresa
// Los datos siguen en colecciones raíz para compatibilidad.
// ══════════════════════════════════════════════════════
 
// ── Inicializar empresa al login ──────────────────────
async function cargarEmpresas() {
  try {
    const snap = await db.collection('empresas')
      .where('usuarios', 'array-contains', USER.uid)
      .get();
 
    DB_EMPRESAS.length = 0;
    snap.docs.forEach(d => DB_EMPRESAS.push({ id: d.id, ...d.data() }));
 
    if (DB_EMPRESAS.length === 0) {
      if (USER.role === 'admin') {
        // Admin sin empresa → lanzar wizard de creación
        toast('Bienvenido. Completa los datos de tu empresa para comenzar.', 'info');
        setTimeout(() => abrirWizardEmpresa(null), 400);
        return; // subscribeData se llama dentro de wizardGuardar
      } else {
        // No-admin sin empresa → mensaje y esperar
        toast('Tu cuenta aún no está vinculada a una empresa. Contacta al administrador.', 'warn');
        return;
      }
    }
 
    // Restaurar empresa guardada o usar la primera
    const guardada   = localStorage.getItem('opp_empresa_id');
    const empInicial = DB_EMPRESAS.find(e => e.id === guardada) || DB_EMPRESAS[0];
 
    empresaActual = empInicial;
    actualizarHeaderEmpresa();
 
  } catch (err) {
    console.warn('Multiempresa:', err.message);
    actualizarHeaderEmpresa();
  }
 
  subscribeData();
}
 
// ── Crear nueva empresa → abre wizard ─────────────────
function crearNuevaEmpresa() {
  if (USER.role !== 'admin') { toast('Solo admin puede crear empresas', 'warn'); return; }
  closeM('mEmpresa');
  setTimeout(() => abrirWizardEmpresa(null), 150);
}
 
// ── Cambiar empresa activa ────────────────────────────
async function seleccionarEmpresa(id) {
  const emp = DB_EMPRESAS.find(e => e.id === id);
  if (!emp) return;
 
  empresaActual = emp;
  localStorage.setItem('opp_empresa_id', id);
  actualizarHeaderEmpresa();
  closeM('mEmpresa');
 
  // ── Limpiar DB inmediatamente ─────────────────────
  // Esto evita que se vean datos de la empresa anterior
  // mientras llegan los nuevos listeners
  DB.cobrar   = [];
  DB.pagar    = [];
  DB.terceros = [];
  renderActive(); // renderizar vacío mientras carga
 
  // Recargar config de esta empresa
  try {
    const snap = await db.collection('empresas').doc(id)
      .collection('config').doc('app').get();
    if (snap.exists) Object.assign(CFG, snap.data());
  } catch (_) {}
 
  // Resuscribir con la nueva empresa
  subscribeData();
 
  toast(`Empresa: ${emp.nombre}`, 'ok');
}
 
// ── Actualizar header con nombre de empresa ───────────
function actualizarHeaderEmpresa() {
  const n = document.getElementById('empNombre');
  const t = document.getElementById('empNit');
  if (n) n.textContent = empresaActual?.nombre || 'Opportuna Consultorías SAS';
  if (t) t.textContent = empresaActual?.nit    || '901827595-9';
}
 
// ── Abrir modal selector de empresa ──────────────────
function abrirSelectorEmpresa() {
  const lista = document.getElementById('emp-lista');
  if (!lista) return;
 
  lista.innerHTML = DB_EMPRESAS.map(e => `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
      <div onclick="seleccionarEmpresa('${e.id}')"
        style="flex:1;display:flex;align-items:center;justify-content:space-between;
          padding:12px 14px;border-radius:var(--r2);cursor:pointer;
          background:${empresaActual?.id === e.id ? 'var(--teal-dim)' : 'var(--bg3)'};
          border:1px solid ${empresaActual?.id === e.id
            ? 'rgba(0,212,222,.35)' : 'var(--border)'};">
        <div>
          <div style="font-size:13px;font-weight:600;color:var(--t0);">${e.nombre}</div>
          <div style="font-size:11px;color:var(--t3);">NIT ${e.nit || '—'}</div>
        </div>
        ${empresaActual?.id === e.id
          ? '<span class="badge b-ok">Activa ✓</span>'
          : '<span style="font-size:11px;color:var(--t3);">→ Seleccionar</span>'}
      </div>
      ${USER.role === 'admin' && empresaActual?.id !== e.id
        ? `<button class="btn btn-sm btn-del"
            onclick="eliminarEmpresa('${e.id}')"
            title="Eliminar empresa"
            style="flex-shrink:0;padding:8px 10px;">🗑</button>`
        : '<div style="width:34px;"></div>'}
    </div>`).join('');
 
  const wrap = document.getElementById('emp-nueva-wrap');
  if (wrap) wrap.style.display = USER.role === 'admin' ? 'block' : 'none';
 
  openM('mEmpresa');
}
 
 
// ── Eliminar empresa ──────────────────────────────────
async function eliminarEmpresa(id) {
  if (USER.role !== 'admin') {
    toast('Solo admin puede eliminar empresas', 'warn');
    return;
  }
 
  const emp = DB_EMPRESAS.find(e => e.id === id);
  if (!emp) return;
 
  // No permitir eliminar si es la única empresa
  if (DB_EMPRESAS.length === 1) {
    toast('No puedes eliminar la única empresa registrada', 'warn');
    return;
  }
 
  // No permitir eliminar la empresa activa
  if (empresaActual?.id === id) {
    toast('No puedes eliminar la empresa que está activa. Cambia primero de empresa.', 'warn');
    return;
  }
 
  confirmarEliminacion({
    titulo:      '¿Eliminar empresa?',
    descripcion: `${emp.nombre} · NIT ${emp.nit || '—'}`,
    advertencia: 'Se eliminará el registro de la empresa. Los datos (facturas, terceros) no se borran de Firestore.',
    onConfirm:   async () => {
      try {
        await db.collection('empresas').doc(id).delete();
        // Quitar de la lista local
        const idx = DB_EMPRESAS.findIndex(e => e.id === id);
        if (idx > -1) DB_EMPRESAS.splice(idx, 1);
        toast(`Empresa "${emp.nombre}" eliminada`, 'info');
        abrirSelectorEmpresa(); // refrescar lista
      } catch (e) {
        toast('Error: ' + e.message, 'err');
      }
    }
  });
}
// ══════════════════════════════════════════════════════
// GESTIÓN DE USUARIOS DE LA EMPRESA
// ══════════════════════════════════════════════════════
 
// ── Cargar y mostrar usuarios de la empresa ───────────
async function cargarUsuariosEmpresa() {
  const listEl = document.getElementById('cfgUsuariosList');
  const block  = document.getElementById('cfgUsuariosBlock');
  if (!listEl || !block) return;
 
  // Solo visible para admin
  block.style.display = USER.role === 'admin' ? '' : 'none';
  if (USER.role !== 'admin') return;
 
  listEl.innerHTML = '<div style="font-size:12px;color:var(--t3);">Cargando usuarios…</div>';
 
  try {
    // Obtener documento de la empresa para leer el array de usuarios
    const empSnap = await db.collection('empresas').doc(empresaActual.id).get();
    const uids    = empSnap.data()?.usuarios || [];
 
    if (uids.length === 0) {
      listEl.innerHTML = '<div style="font-size:12px;color:var(--t3);">Sin usuarios registrados.</div>';
      return;
    }
 
    // Cargar datos de cada usuario desde la colección 'users'
    const usersData = await Promise.all(
      uids.map(uid => db.collection('users').doc(uid).get())
    );
 
    const rolColor = { admin: 'var(--teal)', contadora: 'var(--ok)', auxiliar: 'var(--blue)' };
 
    listEl.innerHTML = `
      <div style="background:var(--bg3);border-radius:var(--r2);overflow:hidden;">
        ${usersData.map((snap, i) => {
          const u   = snap.exists ? snap.data() : null;
          const uid = uids[i];
          const esYo = uid === USER.uid;
          return `
            <div style="display:flex;align-items:center;gap:12px;padding:10px 14px;
              ${i < usersData.length - 1 ? 'border-bottom:1px solid var(--border);' : ''}">
              <div style="width:32px;height:32px;border-radius:50%;flex-shrink:0;
                background:${rolColor[u?.role] || 'var(--bg4)'};
                display:flex;align-items:center;justify-content:center;
                font-size:13px;font-weight:700;color:#fff;">
                ${(u?.name || u?.email || '?').charAt(0).toUpperCase()}
              </div>
              <div style="flex:1;min-width:0;">
                <div style="font-size:12px;font-weight:600;color:var(--t0);
                  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                  ${u?.name || '—'}
                  ${esYo ? '<span style="font-size:10px;color:var(--t3);margin-left:4px;">(tú)</span>' : ''}
                </div>
                <div style="font-size:11px;color:var(--t3);">${u?.email || uid}</div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                <select onchange="cambiarRolUsuario('${uid}', this.value)"
                  style="background:var(--bg2);border:1px solid var(--border);color:var(--t1);
                  padding:3px 6px;border-radius:5px;font-size:11px;cursor:pointer;"
                  ${esYo ? 'disabled' : ''}>
                  <option value="auxiliar" ${u?.role === 'auxiliar' ? 'selected' : ''}>Auxiliar</option>
                  <option value="contadora" ${u?.role === 'contadora' ? 'selected' : ''}>Contadora</option>
                  <option value="admin" ${u?.role === 'admin' ? 'selected' : ''}>Admin</option>
                </select>
                <button onclick="abrirModalPermisos('${uid}','${u?.email || uid}','${u?.name || u?.email || uid}')"
                  style="background:var(--teal-dim);color:var(--teal);border:1px solid rgba(0,212,222,.25);
                  padding:3px 8px;border-radius:5px;cursor:pointer;font-size:11px;"
                  title="Configurar permisos">🔐 Permisos</button>
                ${!esYo ? `
                <button onclick="quitarUsuarioEmpresa('${uid}','${u?.email || uid}')"
                  style="background:var(--err-dim);color:var(--err);border:1px solid rgba(240,79,79,.2);
                  padding:3px 7px;border-radius:5px;cursor:pointer;font-size:11px;">
                  🗑
                </button>` : ''}
              </div>
            </div>`;
        }).join('')}
      </div>`;
 
  } catch (e) {
    listEl.innerHTML = `<div style="color:var(--err);font-size:12px;">Error: ${e.message}</div>`;
  }
}
 
// ── Invitar / agregar usuario por correo ──────────────
async function invitarUsuario() {
  if (USER.role !== 'admin') { toast('Solo el admin puede agregar usuarios', 'warn'); return; }
 
  const email = document.getElementById('cfg-invite-email').value.trim().toLowerCase();
  const rol   = document.getElementById('cfg-invite-rol').value;
 
  if (!email) { toast('Ingresa el correo del usuario', 'warn'); return; }
 
  try {
    // Buscar el usuario en la colección 'users' por email
    const snap = await db.collection('users').where('email', '==', email).get();
 
    if (snap.empty) {
      toast(`No existe un usuario registrado con el correo ${email}. Debe registrarse primero.`, 'err');
      return;
    }
 
    const userDoc = snap.docs[0];
    const uid     = userDoc.id;
 
    // Verificar que no esté ya en la empresa
    const empSnap = await db.collection('empresas').doc(empresaActual.id).get();
    const uids    = empSnap.data()?.usuarios || [];
 
    if (uids.includes(uid)) {
      toast('Este usuario ya tiene acceso a la empresa', 'warn');
      return;
    }
 
    // Agregar UID al array usuarios de la empresa
    await db.collection('empresas').doc(empresaActual.id).update({
      usuarios: firebase.firestore.FieldValue.arrayUnion(uid),
    });
 
    // Actualizar rol del usuario
    await db.collection('users').doc(uid).update({ role: rol });
 
    toast(`${email} agregado como ${rol} ✓`, 'ok');
    document.getElementById('cfg-invite-email').value = '';
 
    await logAudit('crear', 'terceros', {
      descripcion: `Usuario agregado a la empresa: ${email} · rol: ${rol}`,
    });
 
    await cargarUsuariosEmpresa();
 
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
 
// ── Cambiar rol de un usuario ─────────────────────────
async function cambiarRolUsuario(uid, nuevoRol) {
  if (USER.role !== 'admin') return;
  try {
    await db.collection('users').doc(uid).update({ role: nuevoRol });
    toast(`Rol actualizado a ${nuevoRol} ✓`, 'ok');
    await logAudit('editar', 'terceros', {
      descripcion: `Rol de usuario cambiado: ${uid} → ${nuevoRol}`,
    });
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
 
// ── Quitar usuario de la empresa ──────────────────────
function quitarUsuarioEmpresa(uid, email) {
  confirmarEliminacion({
    titulo:      '¿Quitar acceso a este usuario?',
    descripcion: `${email} dejará de ver los datos de ${empresaActual.nombre}.`,
    advertencia: 'El usuario no se elimina, solo pierde acceso a esta empresa.',
    onConfirm:   async () => {
      await db.collection('empresas').doc(empresaActual.id).update({
        usuarios: firebase.firestore.FieldValue.arrayRemove(uid),
      });
      toast('Acceso revocado ✓', 'ok');
      await cargarUsuariosEmpresa();
    },
  });
}