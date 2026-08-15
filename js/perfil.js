// ══════════════════════════════════════════════════════
// perfil.js — Perfil de usuario (Propuesta B)
// Secciones: Info personal · Seguridad · Preferencias · Actividad
// ══════════════════════════════════════════════════════
 
// ── Estado del perfil ─────────────────────────────────
let _perfilTab = 'info'; // 'info' | 'seguridad' | 'prefs' | 'actividad'
 
// ══════════════════════════════════════════════════════
// ABRIR PERFIL
// ══════════════════════════════════════════════════════
async function abrirPerfil() {
  _perfilTab = 'info';
  _renderPerfilTabs();
  await _renderPerfilInfo();
  openM('mPerfil');
}
 
// ══════════════════════════════════════════════════════
// TABS
// ══════════════════════════════════════════════════════
function _renderPerfilTabs() {
  const tabs = [
    { id: 'info',      icon: '👤', label: 'Información' },
    { id: 'seguridad', icon: '🔐', label: 'Seguridad'   },
    { id: 'prefs',     icon: '⚙️', label: 'Preferencias'},
    { id: 'actividad', icon: '📋', label: 'Actividad'   },
  ];
  const el = document.getElementById('perfil-tabs');
  if (!el) return;
  el.innerHTML = tabs.map(t => `
    <button onclick="cambiarPerfilTab('${t.id}')"
      id="ptab-${t.id}"
      style="display:flex;align-items:center;gap:6px;padding:8px 14px;border:none;
        border-bottom:2px solid ${_perfilTab === t.id ? 'var(--teal)' : 'transparent'};
        background:transparent;color:${_perfilTab === t.id ? 'var(--teal)' : 'var(--t3)'};
        font-size:12px;font-weight:${_perfilTab === t.id ? '600' : '400'};
        cursor:pointer;transition:.15s;white-space:nowrap;">
      <span>${t.icon}</span>${t.label}
    </button>`).join('');
}
 
async function cambiarPerfilTab(tab) {
  _perfilTab = tab;
  _renderPerfilTabs();
  const body = document.getElementById('perfil-body');
  if (!body) return;
  body.innerHTML = `<div style="text-align:center;padding:40px;color:var(--t3);font-size:13px;">Cargando…</div>`;
  if (tab === 'info')      await _renderPerfilInfo();
  if (tab === 'seguridad') _renderPerfilSeguridad();
  if (tab === 'prefs')     _renderPerfilPrefs();
  if (tab === 'actividad') await _renderPerfilActividad();
}
 
// ══════════════════════════════════════════════════════
// TAB 1 — INFORMACIÓN PERSONAL
// ══════════════════════════════════════════════════════
async function _renderPerfilInfo() {
  // Cargar datos frescos de Firestore
  let data = {};
  try {
    const snap = await db.collection('users').doc(USER.uid).get();
    if (snap.exists) data = snap.data();
  } catch (e) { console.warn('perfil:', e.message); }
 
  const nombre   = data.nombre    || data.name  || USER.name || '';
  const cargo    = data.cargo     || '';
  const depto    = data.depto     || '';
  const telefono = data.telefono  || '';
  const bio      = data.bio       || '';
  const fotoUrl  = data.fotoUrl   || '';
 
  const rolLabel = { admin: '👑 Administrador', contadora: '📊 Contador', auxiliar: '👁 Auxiliar' };
  const rolColor = { admin: 'var(--teal)', contadora: 'var(--ok)', auxiliar: 'var(--blue)' };
  const ultimoLogin = data.ultimoLogin
    ? new Date(data.ultimoLogin).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' })
    : 'No registrado';
 
  document.getElementById('perfil-body').innerHTML = `
    <!-- Cabecera con avatar grande -->
    <div style="display:flex;align-items:center;gap:20px;margin-bottom:24px;flex-wrap:wrap;">
      <div style="position:relative;flex-shrink:0;">
        <div id="perfil-avatar-grande" style="width:72px;height:72px;border-radius:50%;
          background:${_colorRol(USER.role)};display:flex;align-items:center;justify-content:center;
          font-size:28px;font-weight:700;color:#fff;overflow:hidden;border:3px solid var(--border2);">
          ${fotoUrl
            ? `<img src="${fotoUrl}" style="width:100%;height:100%;object-fit:cover;">`
            : nombre.charAt(0).toUpperCase() || '?'}
        </div>
        <label style="position:absolute;bottom:0;right:0;width:22px;height:22px;border-radius:50%;
          background:var(--teal);cursor:pointer;display:flex;align-items:center;justify-content:center;
          font-size:11px;border:2px solid var(--bg2);" title="Cambiar foto">
          📷
          <input type="file" accept="image/*" style="display:none;" onchange="_subirFotoPerfil(this)">
        </label>
      </div>
      <div>
        <div style="font-size:18px;font-weight:700;color:var(--t0);">${nombre || '—'}</div>
        <div style="font-size:12px;color:var(--t3);margin-top:2px;">${USER.email}</div>
        <div style="margin-top:6px;">
          <span style="font-size:11px;font-weight:600;color:${rolColor[USER.role] || 'var(--t2)'};
            background:var(--bg3);padding:3px 10px;border-radius:20px;border:1px solid var(--border2);">
            ${rolLabel[USER.role] || USER.role}
          </span>
        </div>
      </div>
      <div style="margin-left:auto;text-align:right;font-size:11px;color:var(--t3);">
        <div>Último acceso</div>
        <div style="color:var(--t2);font-weight:500;margin-top:2px;">${ultimoLogin}</div>
        <div style="margin-top:6px;">Proveedor</div>
        <div style="color:var(--t2);font-weight:500;margin-top:2px;">
          ${data.provider === 'google.com' ? '🔵 Google' : '📧 Correo'}
        </div>
      </div>
    </div>
 
    <!-- Formulario -->
    <div class="frow">
      <div class="fg">
        <label class="flabel">Nombre completo *</label>
        <input class="fc" id="pf-nombre" value="${nombre}" placeholder="Tu nombre completo">
      </div>
      <div class="fg">
        <label class="flabel">Cargo / Posición</label>
        <input class="fc" id="pf-cargo" value="${cargo}" placeholder="Ej: Gerente Financiero">
      </div>
    </div>
    <div class="frow">
      <div class="fg">
        <label class="flabel">Departamento / Área</label>
        <input class="fc" id="pf-depto" value="${depto}" placeholder="Ej: Contabilidad">
      </div>
      <div class="fg">
        <label class="flabel">Teléfono de contacto</label>
        <input class="fc" id="pf-telefono" value="${telefono}" placeholder="+57 300 1234567">
      </div>
    </div>
    <div class="frow">
      <div class="fg" style="flex:1;">
        <label class="flabel">Bio / Descripción breve</label>
        <textarea class="fc" id="pf-bio" rows="2"
          placeholder="Cuéntanos algo sobre ti…"
          style="resize:vertical;">${bio}</textarea>
      </div>
    </div>
 
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
      <button class="btn btn-ghost" onclick="closeM('mPerfil')">Cancelar</button>
      <button class="btn btn-pri" onclick="guardarPerfilInfo()">💾 Guardar cambios</button>
    </div>`;
}
 
async function guardarPerfilInfo() {
  const nombre   = document.getElementById('pf-nombre')?.value.trim();
  const cargo    = document.getElementById('pf-cargo')?.value.trim();
  const depto    = document.getElementById('pf-depto')?.value.trim();
  const telefono = document.getElementById('pf-telefono')?.value.trim();
  const bio      = document.getElementById('pf-bio')?.value.trim();
 
  if (!nombre) { toast('El nombre es requerido', 'warn'); return; }
 
  try {
    await db.collection('users').doc(USER.uid).update({
      nombre, name: nombre, cargo, depto, telefono, bio,
      updatedAt: new Date().toISOString(),
    });
    USER.name = nombre;
    // Actualizar sidebar
    document.getElementById('hUsername').textContent = nombre;
    document.getElementById('hAvatar').textContent   = nombre.charAt(0).toUpperCase();
    toast('Perfil actualizado ✓', 'ok');
    await logAudit('editar', 'perfil', { descripcion: 'Perfil de usuario actualizado' });
    closeM('mPerfil');
  } catch (e) {
    toast('Error al guardar: ' + e.message, 'err');
  }
}
 
// Subir foto de perfil (base64 en Firestore)
async function _subirFotoPerfil(input) {
  const file = input.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) { toast('Solo imágenes', 'warn'); return; }
  if (file.size > 500 * 1024) { toast('Máximo 500KB para foto de perfil', 'warn'); return; }
 
  const reader = new FileReader();
  reader.onload = async (e) => {
    const base64 = e.target.result;
    try {
      await db.collection('users').doc(USER.uid).update({
        fotoUrl: base64, updatedAt: new Date().toISOString(),
      });
      // Refrescar avatar grande
      const av = document.getElementById('perfil-avatar-grande');
      if (av) av.innerHTML = `<img src="${base64}" style="width:100%;height:100%;object-fit:cover;">`;
      // Actualizar avatar del sidebar
      const hAv = document.getElementById('hAvatar');
      if (hAv) hAv.innerHTML = `<img src="${base64}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
      toast('Foto actualizada ✓', 'ok');
    } catch (err) {
      toast('Error al subir foto: ' + err.message, 'err');
    }
  };
  reader.readAsDataURL(file);
}
 
// ══════════════════════════════════════════════════════
// TAB 2 — SEGURIDAD
// ══════════════════════════════════════════════════════
function _renderPerfilSeguridad() {
  const esGoogle = auth.currentUser?.providerData?.[0]?.providerId === 'google.com';
 
  document.getElementById('perfil-body').innerHTML = `
    <!-- Cambio de contraseña -->
    <div style="margin-bottom:24px;">
      <div style="font-size:13px;font-weight:600;color:var(--t0);margin-bottom:14px;
        padding-bottom:8px;border-bottom:1px solid var(--border);">🔑 Cambiar contraseña</div>
      ${esGoogle
        ? `<div style="background:var(--bg3);border-radius:var(--r2);padding:14px;
            font-size:12px;color:var(--t3);">
            Tu cuenta está vinculada con Google. El cambio de contraseña se gestiona
            directamente en tu cuenta de Google.
          </div>`
        : `<div class="frow">
            <div class="fg">
              <label class="flabel">Contraseña actual</label>
              <input class="fc" type="password" id="pf-pass-actual" placeholder="••••••••">
            </div>
          </div>
          <div class="frow">
            <div class="fg">
              <label class="flabel">Nueva contraseña</label>
              <input class="fc" type="password" id="pf-pass-nueva" placeholder="Mínimo 8 caracteres"
                oninput="_checkPassStrength(this.value)">
              <div id="pf-pass-strength" style="margin-top:4px;"></div>
            </div>
            <div class="fg">
              <label class="flabel">Confirmar nueva contraseña</label>
              <input class="fc" type="password" id="pf-pass-confirm" placeholder="Repite la contraseña">
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:12px;">
            <button class="btn btn-pri" onclick="cambiarPassword()">🔒 Cambiar contraseña</button>
          </div>`}
    </div>
 
    <!-- Info de sesión -->
    <div style="margin-bottom:24px;">
      <div style="font-size:13px;font-weight:600;color:var(--t0);margin-bottom:14px;
        padding-bottom:8px;border-bottom:1px solid var(--border);">🖥️ Información de sesión</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div style="background:var(--bg3);border-radius:var(--r2);padding:12px 14px;">
          <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">Proveedor</div>
          <div style="font-size:13px;font-weight:600;color:var(--t1);margin-top:4px;">
            ${esGoogle ? '🔵 Google OAuth' : '📧 Correo y contraseña'}
          </div>
        </div>
        <div style="background:var(--bg3);border-radius:var(--r2);padding:12px 14px;">
          <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">UID de usuario</div>
          <div style="font-size:10px;font-weight:500;color:var(--t2);margin-top:4px;
            font-family:monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            ${USER.uid}
          </div>
        </div>
        <div style="background:var(--bg3);border-radius:var(--r2);padding:12px 14px;">
          <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">Correo</div>
          <div style="font-size:13px;font-weight:500;color:var(--t1);margin-top:4px;">
            ${USER.email}
          </div>
        </div>
        <div style="background:var(--bg3);border-radius:var(--r2);padding:12px 14px;">
          <div style="font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.5px;">Rol asignado</div>
          <div style="font-size:13px;font-weight:600;color:var(--teal);margin-top:4px;">
            ${USER.role}
          </div>
        </div>
      </div>
    </div>`;
}
 
function _checkPassStrength(val) {
  const el = document.getElementById('pf-pass-strength');
  if (!el || !val) { if (el) el.innerHTML = ''; return; }
  let score = 0;
  if (val.length >= 8)          score++;
  if (/[A-Z]/.test(val))        score++;
  if (/[0-9]/.test(val))        score++;
  if (/[^A-Za-z0-9]/.test(val)) score++;
  const labels = ['', 'Débil', 'Regular', 'Buena', 'Fuerte'];
  const colors = ['', 'var(--err)', 'var(--warn)', 'var(--ok)', 'var(--teal)'];
  el.innerHTML = `
    <div style="display:flex;gap:3px;align-items:center;">
      ${[1,2,3,4].map(i => `
        <div style="height:3px;flex:1;border-radius:3px;
          background:${i <= score ? colors[score] : 'var(--border2)'};transition:.2s;"></div>
      `).join('')}
      <span style="font-size:10px;color:${colors[score]};margin-left:6px;min-width:40px;">
        ${labels[score]}
      </span>
    </div>`;
}
 
async function cambiarPassword() {
  const actual   = document.getElementById('pf-pass-actual')?.value;
  const nueva    = document.getElementById('pf-pass-nueva')?.value;
  const confirma = document.getElementById('pf-pass-confirm')?.value;
 
  if (!actual || !nueva || !confirma) { toast('Completa todos los campos', 'warn'); return; }
  if (nueva.length < 8) { toast('La contraseña debe tener al menos 8 caracteres', 'warn'); return; }
  if (nueva !== confirma) { toast('Las contraseñas no coinciden', 'err'); return; }
 
  try {
    const user       = auth.currentUser;
    const credential = firebase.auth.EmailAuthProvider.credential(USER.email, actual);
    await user.reauthenticateWithCredential(credential);
    await user.updatePassword(nueva);
    toast('Contraseña actualizada correctamente ✓', 'ok');
    document.getElementById('pf-pass-actual').value  = '';
    document.getElementById('pf-pass-nueva').value   = '';
    document.getElementById('pf-pass-confirm').value = '';
    await logAudit('editar', 'perfil', { descripcion: 'Contraseña actualizada' });
    closeM('mPerfil');
  } catch (e) {
    const msg = e.code === 'auth/wrong-password' ? 'Contraseña actual incorrecta' : e.message;
    toast(msg, 'err');
  }
}
 
// ══════════════════════════════════════════════════════
// TAB 3 — PREFERENCIAS
// ══════════════════════════════════════════════════════
function _renderPerfilPrefs() {
  const prefs = JSON.parse(localStorage.getItem('opp_prefs') || '{}');
  const tema       = localStorage.getItem('opp_tema') || 'dark';
  const moneda     = prefs.moneda      || 'COP';
  const fechaFmt   = prefs.fechaFmt    || 'DD/MM/AAAA';
  const alertaVenc = prefs.alertaVenc  ?? true;
  const alertaPago = prefs.alertaPago  ?? true;
 
  document.getElementById('perfil-body').innerHTML = `
    <!-- Apariencia -->
    <div style="margin-bottom:24px;">
      <div style="font-size:13px;font-weight:600;color:var(--t0);margin-bottom:14px;
        padding-bottom:8px;border-bottom:1px solid var(--border);">🎨 Apariencia</div>
      <div style="display:flex;gap:12px;">
        <div onclick="_setTema('dark')" id="tema-dark"
          style="flex:1;border-radius:var(--r2);padding:14px;cursor:pointer;text-align:center;
            border:2px solid ${tema === 'dark' ? 'var(--teal)' : 'var(--border)'};
            background:${tema === 'dark' ? 'var(--teal-dim)' : 'var(--bg3)'};transition:.2s;">
          <div style="font-size:22px;margin-bottom:4px;">🌙</div>
          <div style="font-size:12px;font-weight:600;color:var(--t1);">Modo oscuro</div>
          ${tema === 'dark' ? '<div style="font-size:10px;color:var(--teal);margin-top:2px;">Activo</div>' : ''}
        </div>
        <div onclick="_setTema('light')" id="tema-light"
          style="flex:1;border-radius:var(--r2);padding:14px;cursor:pointer;text-align:center;
            border:2px solid ${tema === 'light' ? 'var(--teal)' : 'var(--border)'};
            background:${tema === 'light' ? 'var(--teal-dim)' : 'var(--bg3)'};transition:.2s;">
          <div style="font-size:22px;margin-bottom:4px;">☀️</div>
          <div style="font-size:12px;font-weight:600;color:var(--t1);">Modo claro</div>
          ${tema === 'light' ? '<div style="font-size:10px;color:var(--teal);margin-top:2px;">Activo</div>' : ''}
        </div>
      </div>
    </div>
 
    <!-- Formato y moneda -->
    <div style="margin-bottom:24px;">
      <div style="font-size:13px;font-weight:600;color:var(--t0);margin-bottom:14px;
        padding-bottom:8px;border-bottom:1px solid var(--border);">📐 Formato y moneda</div>
      <div class="frow">
        <div class="fg">
          <label class="flabel">Moneda preferida para visualización</label>
          <select class="fc" id="pf-moneda">
            <option value="COP" ${moneda==='COP'?'selected':''}>COP — Peso colombiano</option>
            <option value="USD" ${moneda==='USD'?'selected':''}>USD — Dólar</option>
            <option value="EUR" ${moneda==='EUR'?'selected':''}>EUR — Euro</option>
          </select>
        </div>
        <div class="fg">
          <label class="flabel">Formato de fecha</label>
          <select class="fc" id="pf-fecha-fmt">
            <option value="DD/MM/AAAA" ${fechaFmt==='DD/MM/AAAA'?'selected':''}>DD/MM/AAAA (01/05/2026)</option>
            <option value="AAAA-MM-DD" ${fechaFmt==='AAAA-MM-DD'?'selected':''}>AAAA-MM-DD (2026-05-01)</option>
            <option value="DD-MMM-AAAA" ${fechaFmt==='DD-MMM-AAAA'?'selected':''}>DD MMM AAAA (01 may 2026)</option>
          </select>
        </div>
      </div>
    </div>
 
    <!-- Notificaciones -->
    <div style="margin-bottom:24px;">
      <div style="font-size:13px;font-weight:600;color:var(--t0);margin-bottom:14px;
        padding-bottom:8px;border-bottom:1px solid var(--border);">🔔 Alertas en pantalla</div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        <label style="display:flex;align-items:center;justify-content:space-between;
          background:var(--bg3);border-radius:var(--r2);padding:12px 14px;cursor:pointer;">
          <div>
            <div style="font-size:12px;font-weight:600;color:var(--t1);">Alertas de vencimiento</div>
            <div style="font-size:11px;color:var(--t3);margin-top:2px;">
              Mostrar aviso cuando una factura está próxima a vencer
            </div>
          </div>
          <input type="checkbox" id="pf-alerta-venc" ${alertaVenc?'checked':''}
            style="width:16px;height:16px;accent-color:var(--teal);cursor:pointer;">
        </label>
        <label style="display:flex;align-items:center;justify-content:space-between;
          background:var(--bg3);border-radius:var(--r2);padding:12px 14px;cursor:pointer;">
          <div>
            <div style="font-size:12px;font-weight:600;color:var(--t1);">Alertas de pagos pendientes</div>
            <div style="font-size:11px;color:var(--t3);margin-top:2px;">
              Mostrar aviso cuando hay obligaciones por vencer
            </div>
          </div>
          <input type="checkbox" id="pf-alerta-pago" ${alertaPago?'checked':''}
            style="width:16px;height:16px;accent-color:var(--teal);cursor:pointer;">
        </label>
      </div>
    </div>
 
    <div style="display:flex;justify-content:flex-end;gap:8px;">
      <button class="btn btn-ghost" onclick="closeM('mPerfil')">Cancelar</button>
      <button class="btn btn-pri" onclick="guardarPrefs()">💾 Guardar preferencias</button>
    </div>`;
}
 
function _setTema(modo) {
  localStorage.setItem('opp_tema', modo);
  if (modo === 'light') document.body.classList.add('light');
  else document.body.classList.remove('light');
  const btn = document.getElementById('themeToggle');
  if (btn) { btn.textContent = modo === 'light' ? '☀️' : '🌙'; }
  _renderPerfilPrefs(); // refrescar visual
}
 
function guardarPrefs() {
  const prefs = {
    moneda:     document.getElementById('pf-moneda')?.value     || 'COP',
    fechaFmt:   document.getElementById('pf-fecha-fmt')?.value  || 'DD/MM/AAAA',
    alertaVenc: document.getElementById('pf-alerta-venc')?.checked ?? true,
    alertaPago: document.getElementById('pf-alerta-pago')?.checked ?? true,
  };
  localStorage.setItem('opp_prefs', JSON.stringify(prefs));
  toast('Preferencias guardadas ✓', 'ok');
  closeM('mPerfil');
}
 
// ══════════════════════════════════════════════════════
// TAB 4 — ACTIVIDAD RECIENTE
// ══════════════════════════════════════════════════════
async function _renderPerfilActividad() {
  const body = document.getElementById('perfil-body');
 
  try {
    // Últimas 10 acciones del usuario en auditoría
    const snap = await col('auditoria')
      .orderBy('timestamp', 'desc')
      .limit(200)
      .get();

    const registros = snap.docs
      .map(d => d.data())
      .filter(r => r.usuario === USER.email)
      .slice(0, 10);
    // KPIs del mes
    const hoy    = new Date();
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), 1).toISOString();
    const mes    = registros.filter(r => r.timestamp >= inicio);
    const creados = mes.filter(r => r.accion === 'crear').length;
    const editados = mes.filter(r => r.accion === 'editar').length;
    const abonos  = mes.filter(r => r.accion === 'abono' || r.accion === 'pago').length;
 
    const iconosAccion = {
      crear:              '➕', editar: '✏️', eliminar: '🗑️',
      abono:              '💵', pago:   '💳', nota_crear: '📝',
      nota_eliminar:      '🗑️', exportar: '📤', importar: '📥',
      conciliacion_crear: '🏦', conciliacion_eliminar: '🗑️',
    };
    const coloresAccion = {
      crear: 'var(--ok)', editar: 'var(--blue)', eliminar: 'var(--err)',
      abono: 'var(--ok)', pago:   'var(--teal)', nota_crear: 'var(--warn)',
      exportar: 'var(--ok)', importar: 'var(--teal)',
    };
 
    body.innerHTML = `
      <!-- KPIs del mes -->
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:20px;">
        <div style="background:var(--ok-dim);border:1px solid rgba(14,203,129,.2);
          border-radius:var(--r2);padding:12px 14px;text-align:center;">
          <div style="font-size:22px;font-weight:700;color:var(--ok);">${creados}</div>
          <div style="font-size:11px;color:var(--t3);margin-top:2px;">Creados este mes</div>
        </div>
        <div style="background:var(--blue-dim);border:1px solid rgba(79,142,247,.2);
          border-radius:var(--r2);padding:12px 14px;text-align:center;">
          <div style="font-size:22px;font-weight:700;color:var(--blue);">${editados}</div>
          <div style="font-size:11px;color:var(--t3);margin-top:2px;">Editados este mes</div>
        </div>
        <div style="background:var(--teal-dim);border:1px solid rgba(0,212,222,.2);
          border-radius:var(--r2);padding:12px 14px;text-align:center;">
          <div style="font-size:22px;font-weight:700;color:var(--teal);">${abonos}</div>
          <div style="font-size:11px;color:var(--t3);margin-top:2px;">Pagos registrados</div>
        </div>
      </div>
 
      <!-- Historial -->
      <div style="font-size:13px;font-weight:600;color:var(--t0);margin-bottom:12px;
        padding-bottom:8px;border-bottom:1px solid var(--border);">
        📋 Últimas 10 acciones
      </div>
      ${registros.length === 0
        ? `<div style="text-align:center;padding:30px;color:var(--t3);font-size:13px;
            font-style:italic;">Sin actividad registrada aún</div>`
        : registros.map(r => `
          <div style="display:flex;align-items:flex-start;gap:10px;padding:10px 0;
            border-bottom:1px solid var(--border);">
            <div style="width:30px;height:30px;border-radius:50%;background:var(--bg3);
              display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;">
              ${iconosAccion[r.accion] || '⚡'}
            </div>
            <div style="flex:1;min-width:0;">
              <div style="font-size:12px;font-weight:600;
                color:${coloresAccion[r.accion] || 'var(--t1)'};">
                ${(r.accion || '').charAt(0).toUpperCase() + (r.accion || '').slice(1)}
                <span style="color:var(--t2);font-weight:400;"> — ${r.modulo || ''}</span>
              </div>
              <div style="font-size:11px;color:var(--t3);margin-top:2px;
                overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                ${r.descripcion || ''}
              </div>
            </div>
            <div style="font-size:10px;color:var(--t3);flex-shrink:0;text-align:right;">
              <div>${r.fecha || ''}</div>
              <div>${r.hora || ''}</div>
            </div>
          </div>`).join('')}`;
 
  } catch (e) {
    body.innerHTML = `<div style="text-align:center;padding:30px;color:var(--t3);font-size:12px;">
      No se pudo cargar el historial. Verifica que existan índices en Firestore.</div>`;
  }
}
 
// ══════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════
function _colorRol(role) {
  return { admin: '#00d4de', contadora: '#0ecb81', auxiliar: '#4f8ef7' }[role] || '#5a7a9a';
}
 
// Registrar último login al entrar
async function registrarUltimoLogin() {
  if (!USER.uid) return;
  try {
    await db.collection('users').doc(USER.uid).update({
      ultimoLogin: new Date().toISOString(),
    });
  } catch { /* silencioso */ }
}
 
// Cargar foto de perfil al mostrar la app
async function cargarFotoPerfil() {
  try {
    const snap = await db.collection('users').doc(USER.uid).get();
    if (!snap.exists) return;
    const data = snap.data();
    // Actualizar nombre si viene del perfil
    if (data.nombre || data.name) {
      const nombre = data.nombre || data.name;
      USER.name = nombre;
      const hUser = document.getElementById('hUsername');
      if (hUser) hUser.textContent = nombre;
      const hAv = document.getElementById('hAvatar');
      if (hAv && !data.fotoUrl) hAv.textContent = nombre.charAt(0).toUpperCase();
    }
    // Foto de perfil
    if (data.fotoUrl) {
      const hAv = document.getElementById('hAvatar');
      if (hAv) {
        hAv.innerHTML = '';
        hAv.style.overflow = 'hidden';
        hAv.innerHTML = `<img src="${data.fotoUrl}"
          style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
      }
    }
    // Cargo en el sidebar
    if (data.cargo) {
      const hRole = document.getElementById('hRole');
      if (hRole) hRole.textContent = data.cargo;
    }
  } catch { /* silencioso */ }
}