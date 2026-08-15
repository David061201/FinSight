// ══════════════════════════════════════════════════════
// empresa.js — Wizard de creación/edición de empresa
//              + Selector de empresa al login
// ══════════════════════════════════════════════════════
 
// ── Estado del wizard ─────────────────────────────────
let _wizardPaso    = 1;
let _wizardEmpId   = null;   // null = nueva, string = editar
const WIZARD_PASOS = 4;
 
// Archivos pendientes de subir
let _wzLogo = null;   // File object
let _wzRut  = null;   // File object
let _wzLogoUrl = ''; // URL existente (en edición)
let _wzRutUrl  = ''; // URL existente (en edición)
 
// ── Abrir wizard ──────────────────────────────────────
function abrirWizardEmpresa(empId = null) {
  _wizardEmpId = empId;
  _wizardPaso  = 1;
 
  // Si es edición, pre-cargar datos
  if (empId) {
    const emp = DB_EMPRESAS.find(e => e.id === empId);
    if (emp) _wizardCargarDatos(emp);
  } else {
    _wizardLimpiar();
  }
 
  _wizardRenderPaso(1);
  openM('mWizardEmpresa');
}
 
function _wizardLimpiar() {
  _wzLogo = null; _wzRut = null; _wzLogoUrl = ''; _wzRutUrl = '';
  [
    'wz-razon','wz-nit','wz-dv','wz-tipo','wz-fecha-const','wz-pais-reg','wz-ciudad-reg',
    'wz-correo-corp','wz-tel-corp','wz-direccion','wz-pais-cont','wz-depto','wz-ciudad-cont',
    'wz-rl-nombre','wz-rl-tipo-doc','wz-rl-num-doc','wz-rl-correo','wz-rl-tel','wz-rl-cargo',
    'wz-regimen','wz-resp-iva','wz-ciiu','wz-ciiu-desc','wz-moneda',
    'wz-banco','wz-tipo-cuenta','wz-num-cuenta',
  ].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.tagName === 'SELECT' ? el.selectedIndex = 0 : (el.value = '');
  });
  _wzActualizarPreviewLogo();
  _wzActualizarPreviewRut();
}
 
function _wizardCargarDatos(emp) {
  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el && val !== undefined && val !== null) el.value = val;
  };
  // Paso 1 — archivos existentes
  _wzLogo = null; _wzRut = null;
  _wzLogoUrl = emp.logoUrl || '';
  _wzRutUrl  = emp.rutUrl  || '';
  _wzActualizarPreviewLogo();
  _wzActualizarPreviewRut();
  set('wz-nit',        emp.nit);
  set('wz-dv',         emp.dv);
  set('wz-tipo',       emp.tipo);
  set('wz-fecha-const',emp.fechaConst);
  set('wz-pais-reg',   emp.paisReg);
  set('wz-ciudad-reg', emp.ciudadReg);
  // Paso 2
  set('wz-correo-corp', emp.correoCorp);
  set('wz-tel-corp',    emp.telCorp);
  set('wz-direccion',   emp.direccion);
  set('wz-pais-cont',   emp.paisCont);
  set('wz-depto',       emp.depto);
  set('wz-ciudad-cont', emp.ciudadCont);
  // Paso 3
  set('wz-rl-nombre',   emp.rlNombre);
  set('wz-rl-tipo-doc', emp.rlTipoDoc);
  set('wz-rl-num-doc',  emp.rlNumDoc);
  set('wz-rl-correo',   emp.rlCorreo);
  set('wz-rl-tel',      emp.rlTel);
  set('wz-rl-cargo',    emp.rlCargo);
  // Paso 4
  set('wz-regimen',    emp.regimen);
  set('wz-resp-iva',   emp.respIva);
  set('wz-ciiu',       emp.ciiu);
  set('wz-ciiu-desc',  emp.ciiuDesc);
  set('wz-moneda',     emp.moneda || 'COP');
  set('wz-banco',      emp.banco);
  set('wz-tipo-cuenta',emp.tipoCuenta);
  set('wz-num-cuenta', emp.numCuenta);
}
 
// ── Preview Logo ──────────────────────────────────────
function _wzActualizarPreviewLogo() {
  const prev = document.getElementById('wz-logo-preview');
  const del  = document.getElementById('wz-logo-del');
  if (!prev) return;
  if (_wzLogo) {
    const url = URL.createObjectURL(_wzLogo);
    prev.innerHTML = `<img src="${url}" style="height:60px;border-radius:8px;object-fit:contain;">
      <span style="font-size:11px;color:var(--ok);">✓ ${_wzLogo.name}</span>`;
    if (del) del.style.display = 'inline-flex';
  } else if (_wzLogoUrl) {
    prev.innerHTML = `<img src="${_wzLogoUrl}" style="height:60px;border-radius:8px;object-fit:contain;">
      <span style="font-size:11px;color:var(--t3);">Logo actual</span>`;
    if (del) del.style.display = 'inline-flex';
  } else {
    prev.innerHTML = `<span style="font-size:11px;color:var(--t3);">Sin logo</span>`;
    if (del) del.style.display = 'none';
  }
}
 
function wzLogoSeleccionado(input) {
  const f = input.files[0];
  if (!f) return;
  if (!f.type.startsWith('image/')) { toast('Solo se aceptan imágenes (PNG, JPG, SVG)', 'warn'); return; }
  if (f.size > 2 * 1024 * 1024)    { toast('El logo no debe superar 2 MB', 'warn'); return; }
  _wzLogo = f;
  _wzActualizarPreviewLogo();
}
 
function wzLogoEliminar() {
  _wzLogo = null; _wzLogoUrl = '';
  const inp = document.getElementById('wz-logo-input');
  if (inp) inp.value = '';
  _wzActualizarPreviewLogo();
}
 
// ── Preview RUT ───────────────────────────────────────
function _wzActualizarPreviewRut() {
  const prev = document.getElementById('wz-rut-preview');
  const del  = document.getElementById('wz-rut-del');
  if (!prev) return;
  if (_wzRut) {
    prev.innerHTML = `<span style="font-size:20px;">📄</span>
      <span style="font-size:11px;color:var(--ok);">✓ ${_wzRut.name}</span>`;
    if (del) del.style.display = 'inline-flex';
  } else if (_wzRutUrl) {
    prev.innerHTML = `<span style="font-size:20px;">📄</span>
      <button onclick="viewDoc('${_wzRutUrl}','${_wzRutUrl.includes('pdf') ? 'pdf' : 'image'}','RUT')"
        style="background:none;border:none;color:var(--teal);font-size:11px;
        cursor:pointer;padding:0;text-decoration:underline;">
        Ver RUT actual →
      </button>`;
    if (del) del.style.display = 'inline-flex';
  } else {
    prev.innerHTML = `<span style="font-size:11px;color:var(--t3);">Sin RUT cargado</span>`;
    if (del) del.style.display = 'none';
  }
}
 
function wzRutSeleccionado(input) {
  const f = input.files[0];
  if (!f) return;
  const ok = f.type === 'application/pdf' || f.type.startsWith('image/');
  if (!ok) { toast('Solo se aceptan PDF o imágenes para el RUT', 'warn'); return; }
  if (f.size > 5 * 1024 * 1024) { toast('El RUT no debe superar 5 MB', 'warn'); return; }
  _wzRut = f;
  _wzActualizarPreviewRut();
}
 
function wzRutEliminar() {
  _wzRut = null; _wzRutUrl = '';
  const inp = document.getElementById('wz-rut-input');
  if (inp) inp.value = '';
  _wzActualizarPreviewRut();
}
 
// ── Convertir archivo a base64 (sin Firebase Storage) ─
async function _wzArchivoABase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result); // "data:image/png;base64,..."
    reader.onerror = () => reject(new Error('Error leyendo archivo'));
    reader.readAsDataURL(file);
  });
}
 
// ── Renderizar indicadores de paso ───────────────────
function _wizardRenderPaso(paso) {
  _wizardPaso = paso;
 
  // Paneles
  for (let i = 1; i <= WIZARD_PASOS; i++) {
    const panel = document.getElementById(`wz-paso-${i}`);
    if (panel) panel.style.display = i === paso ? 'block' : 'none';
  }
 
  // Indicadores numéricos
  for (let i = 1; i <= WIZARD_PASOS; i++) {
    const dot = document.getElementById(`wz-dot-${i}`);
    if (!dot) continue;
    dot.style.background   = i < paso  ? 'var(--ok)'
                           : i === paso ? 'var(--teal)'
                           :              'var(--bg4)';
    dot.style.color        = i <= paso ? '#fff' : 'var(--t3)';
    dot.style.fontWeight   = i === paso ? '700' : '500';
  }
 
  // Barra de progreso
  const bar = document.getElementById('wz-progress');
  if (bar) bar.style.width = ((paso / WIZARD_PASOS) * 100) + '%';
 
  // Título dinámico
  const titulos = ['', 'Identificación Legal', 'Información de Contacto',
                   'Representante Legal', 'Información Tributaria'];
  const tEl = document.getElementById('wz-titulo-paso');
  if (tEl) tEl.textContent = `Paso ${paso} de ${WIZARD_PASOS} — ${titulos[paso]}`;
 
  // Botones
  const btnPrev = document.getElementById('wz-btn-prev');
  const btnNext = document.getElementById('wz-btn-next');
  const btnSave = document.getElementById('wz-btn-save');
  if (btnPrev) btnPrev.style.display = paso > 1          ? 'inline-flex' : 'none';
  if (btnNext) btnNext.style.display = paso < WIZARD_PASOS ? 'inline-flex' : 'none';
  if (btnSave) btnSave.style.display = paso === WIZARD_PASOS ? 'inline-flex' : 'none';
}
 
// ── Validar paso actual ────────────────────────────────
function _wizardValidarPaso(paso) {
  const req = {
    1: [
      { id: 'wz-razon',      label: 'Razón Social' },
      { id: 'wz-nit',        label: 'NIT' },
      { id: 'wz-tipo',       label: 'Tipo de empresa' },
      { id: 'wz-pais-reg',   label: 'País de registro' },
      { id: 'wz-ciudad-reg', label: 'Ciudad de registro' },
    ],
    2: [
      { id: 'wz-correo-corp', label: 'Correo corporativo' },
      { id: 'wz-tel-corp',    label: 'Teléfono corporativo' },
      { id: 'wz-direccion',   label: 'Dirección' },
      { id: 'wz-pais-cont',   label: 'País' },
      { id: 'wz-ciudad-cont', label: 'Ciudad' },
    ],
    3: [
      { id: 'wz-rl-nombre',   label: 'Nombre del representante' },
      { id: 'wz-rl-tipo-doc', label: 'Tipo de documento' },
      { id: 'wz-rl-num-doc',  label: 'Número de documento' },
      { id: 'wz-rl-correo',   label: 'Correo del representante' },
      { id: 'wz-rl-cargo',    label: 'Cargo' },
    ],
    4: [
      { id: 'wz-regimen',  label: 'Régimen tributario' },
      { id: 'wz-resp-iva', label: 'Responsabilidad de IVA' },
      { id: 'wz-moneda',   label: 'Moneda principal' },
    ],
  };
 
  const campos = req[paso] || [];
  for (const c of campos) {
    const el = document.getElementById(c.id);
    if (!el || !el.value.trim()) {
      toast(`Campo requerido: ${c.label}`, 'warn');
      el?.focus();
      return false;
    }
  }
  return true;
}
 
// ── Siguiente paso ────────────────────────────────────
function wizardSiguiente() {
  if (!_wizardValidarPaso(_wizardPaso)) return;
  if (_wizardPaso < WIZARD_PASOS) _wizardRenderPaso(_wizardPaso + 1);
}
 
// ── Paso anterior ─────────────────────────────────────
function wizardAnterior() {
  if (_wizardPaso > 1) _wizardRenderPaso(_wizardPaso - 1);
}
 
// ── Recoger datos del formulario ──────────────────────
function _wizardRecogerDatos() {
  const v = id => (document.getElementById(id)?.value || '').trim();
  return {
    // Paso 1
    razon:      v('wz-razon'),
    nit:        v('wz-nit'),
    dv:         v('wz-dv'),
    tipo:       v('wz-tipo'),
    fechaConst: v('wz-fecha-const'),
    paisReg:    v('wz-pais-reg'),
    ciudadReg:  v('wz-ciudad-reg'),
    // Paso 2
    correoCorp: v('wz-correo-corp'),
    telCorp:    v('wz-tel-corp'),
    direccion:  v('wz-direccion'),
    paisCont:   v('wz-pais-cont'),
    depto:      v('wz-depto'),
    ciudadCont: v('wz-ciudad-cont'),
    // Paso 3
    rlNombre:  v('wz-rl-nombre'),
    rlTipoDoc: v('wz-rl-tipo-doc'),
    rlNumDoc:  v('wz-rl-num-doc'),
    rlCorreo:  v('wz-rl-correo'),
    rlTel:     v('wz-rl-tel'),
    rlCargo:   v('wz-rl-cargo'),
    // Paso 4
    regimen:   v('wz-regimen'),
    respIva:   v('wz-resp-iva'),
    ciiu:      v('wz-ciiu'),
    ciiuDesc:  v('wz-ciiu-desc'),
    moneda:    v('wz-moneda') || 'COP',
    banco:     v('wz-banco'),
    tipoCuenta:v('wz-tipo-cuenta'),
    numCuenta: v('wz-num-cuenta'),
    // Campos que se usan en el resto de la app
    nombre:    v('wz-razon'),  // alias para compatibilidad
    // URLs de archivos (se completan en wizardGuardar tras subir)
    logoUrl:   _wzLogoUrl,
    rutUrl:    _wzRutUrl,
  };
}
 
// ── Guardar empresa (crear o editar) ──────────────────
async function wizardGuardar() {
  if (!_wizardValidarPaso(WIZARD_PASOS)) return;
 
  const btn = document.getElementById('wz-btn-save');
  if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
 
  try {
    const datos = _wizardRecogerDatos();
    const empId = _wizardEmpId || 'nuevo_' + Date.now();
 
    // Convertir logo a base64 si hay uno nuevo
    if (_wzLogo) {
      if (btn) btn.textContent = 'Procesando logo…';
      try { datos.logoUrl = await _wzArchivoABase64(_wzLogo); } catch { datos.logoUrl = _wzLogoUrl; }
    }
    // Convertir RUT a base64 si hay uno nuevo
    // El RUT puede ser PDF pesado — guardamos solo si es imagen; si es PDF guardamos solo el nombre
    if (_wzRut) {
      if (btn) btn.textContent = 'Procesando RUT…';
      try {
        if (_wzRut.type.startsWith('image/')) {
          datos.rutUrl  = await _wzArchivoABase64(_wzRut);
          datos.rutNombre = _wzRut.name;
          datos.rutTipo   = 'imagen';
        } else {
          // PDF: guardar base64 solo si < 900KB para no superar límite Firestore (1MB por doc)
          if (_wzRut.size < 900 * 1024) {
            datos.rutUrl  = await _wzArchivoABase64(_wzRut);
            datos.rutNombre = _wzRut.name;
            datos.rutTipo   = 'pdf';
          } else {
            datos.rutNombre = _wzRut.name;
            datos.rutTipo   = 'pdf-externo';
            toast('RUT PDF muy grande para guardar en línea — se guardó solo el nombre. Usa una imagen del RUT o un PDF comprimido.', 'warn');
          }
        }
      } catch { datos.rutUrl = _wzRutUrl; }
    }
    if (btn) btn.textContent = 'Guardando…';
 
    if (_wizardEmpId) {
      // ── Editar empresa existente ────────────────────
      await db.collection('empresas').doc(_wizardEmpId).update({
        ...datos,
        actualizadoEn: new Date().toISOString(),
      });
 
      // Actualizar en DB_EMPRESAS local
      const idx = DB_EMPRESAS.findIndex(e => e.id === _wizardEmpId);
      if (idx > -1) Object.assign(DB_EMPRESAS[idx], datos);
 
      // Si era la empresa activa, actualizar empresaActual
      if (empresaActual?.id === _wizardEmpId) {
        Object.assign(empresaActual, datos);
        actualizarHeaderEmpresa();
      }
 
      toast(`Empresa "${datos.razon}" actualizada ✓`, 'ok');
      await logAudit('editar', 'terceros', { descripcion: `Empresa editada: ${datos.razon}` });
 
    } else {
      // ── Crear nueva empresa ─────────────────────────
      const ref = await db.collection('empresas').add({
        ...datos,
        usuarios:  [USER.uid],
        creadoPor: USER.email,
        creadoEn:  new Date().toISOString(),
      });
 
      const nueva = { id: ref.id, ...datos };
      DB_EMPRESAS.push(nueva);
 
      // Si es la primera empresa del usuario, activarla automáticamente
      if (DB_EMPRESAS.length === 1) {
        empresaActual = nueva;
        localStorage.setItem('opp_empresa_id', ref.id);
        actualizarHeaderEmpresa();
        subscribeData();
      }
 
      toast(`Empresa "${datos.razon}" creada ✓`, 'ok');
      await logAudit('crear', 'terceros', { descripcion: `Empresa creada: ${datos.razon}` });
    }
 
    closeM('mWizardEmpresa');
 
    // Refrescar selector si estaba abierto
    if (document.getElementById('mEmpresa')?.classList.contains('open')) {
      abrirSelectorEmpresa();
    }
 
    // Refrescar config si la sección de empresa está visible
    _renderCfgEmpresa();
 
  } catch (e) {
    toast('Error al guardar: ' + e.message, 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '💾 Guardar empresa'; }
  }
}
 
// ── Render sección "Datos de Empresa" en Configuración ─
function _renderCfgEmpresa() {
  const el = document.getElementById('cfg-empresa-datos');
  if (!el || !empresaActual) return;
 
  const e = empresaActual;
  const fila = (label, val) => val
    ? `<div style="display:flex;gap:8px;padding:7px 0;
         border-bottom:1px solid var(--border);font-size:12px;">
         <span style="color:var(--t3);min-width:160px;flex-shrink:0;">${label}</span>
         <span style="color:var(--t1);font-weight:500;">${val}</span>
       </div>`
    : '';
 
  el.innerHTML = `
    <div style="display:flex;gap:16px;align-items:flex-start;margin-bottom:16px;flex-wrap:wrap;">
      <!-- Logo -->
      <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">
        ${e.logoUrl
          ? `<img src="${e.logoUrl}" style="height:64px;max-width:140px;
              object-fit:contain;border-radius:8px;background:var(--bg3);padding:6px;">`
          : `<div style="height:64px;width:100px;border-radius:8px;background:var(--bg3);
              display:flex;align-items:center;justify-content:center;
              font-size:22px;color:var(--t3);">🏢</div>`}
        <span style="font-size:10px;color:var(--t3);">Logo</span>
      </div>
      <!-- Datos principales -->
      <div style="flex:1;min-width:200px;">
        <div style="font-size:16px;font-weight:700;color:var(--t0);">${e.razon || e.nombre}</div>
        <div style="font-size:12px;color:var(--t3);">NIT ${e.nit}${e.dv ? `-${e.dv}` : ''} · ${e.tipo || ''}</div>
        ${e.rutUrl
          ? `<button onclick="viewDoc('${e.rutUrl}','${e.rutUrl && e.rutUrl.includes('pdf') ? 'pdf' : 'image'}','RUT de ${e.razon || e.nombre}')"
              style="display:inline-flex;align-items:center;gap:4px;margin-top:6px;
                background:none;border:none;font-size:11px;color:var(--teal);
                cursor:pointer;padding:0;text-decoration:underline;">
              📄 Ver RUT →
            </button>`
          : e.rutNombre
            ? `<span style="font-size:11px;color:var(--t3);margin-top:6px;display:block;">
                📄 ${e.rutNombre} (guardado localmente)</span>`
            : `<span style="font-size:11px;color:var(--t3);margin-top:6px;display:block;">Sin RUT cargado</span>`}
      </div>
    </div>
    <div style="margin-bottom:14px;">
      ${fila('Fecha constitución',   e.fechaConst)}
      ${fila('País de registro',     e.paisReg)}
      ${fila('Ciudad de registro',   e.ciudadReg)}
      ${fila('Correo corporativo',   e.correoCorp)}
      ${fila('Teléfono',             e.telCorp)}
      ${fila('Dirección',            e.direccion)}
      ${fila('Ciudad (contacto)',    [e.ciudadCont, e.depto].filter(Boolean).join(', '))}
      ${fila('Rep. Legal',           [e.rlNombre, e.rlCargo].filter(Boolean).join(' — '))}
      ${fila('Doc. Rep. Legal',      [e.rlTipoDoc, e.rlNumDoc].filter(Boolean).join(' '))}
      ${fila('Régimen tributario',   e.regimen)}
      ${fila('Responsabilidad IVA',  e.respIva)}
      ${fila('Actividad económica',  e.ciiu ? `${e.ciiu} — ${e.ciiuDesc || ''}` : '')}
      ${fila('Moneda principal',     e.moneda)}
      ${fila('Banco',                e.banco ? `${e.banco} · ${e.tipoCuenta || ''} ${e.numCuenta || ''}` : '')}
    </div>
    ${USER.role === 'admin' ? `
      <button class="btn btn-ghost" onclick="abrirWizardEmpresa('${e.id}')"
        style="font-size:12px;">✏️ Editar datos de empresa</button>` : ''}
  `;
}

// ══════════════════════════════════════════════════════
// LISTAS GEOGRÁFICAS — Colombia
// ══════════════════════════════════════════════════════

const WZ_COLOMBIA_DEPTOS = {
  'Amazonas':          ['Leticia','Puerto Nariño'],
  'Antioquia':         ['Medellín','Bello','Itagüí','Envigado','Rionegro','Apartadó','Turbo','Caucasia','Sabaneta','La Estrella'],
  'Arauca':            ['Arauca','Saravena','Tame'],
  'Atlántico':         ['Barranquilla','Soledad','Malambo','Sabanalarga','Galapa'],
  'Bogotá D.C.':       ['Bogotá'],
  'Bolívar':           ['Cartagena','Magangué','El Carmen de Bolívar','Mompós'],
  'Boyacá':            ['Tunja','Duitama','Sogamoso','Chiquinquirá','Paipa'],
  'Caldas':            ['Manizales','La Dorada','Chinchiná','Villamaría','Riosucio'],
  'Caquetá':           ['Florencia','San Vicente del Caguán'],
  'Casanare':          ['Yopal','Aguazul','Villanueva'],
  'Cauca':             ['Popayán','Santander de Quilichao','Puerto Tejada'],
  'Cesar':             ['Valledupar','Aguachica','Bosconia'],
  'Chocó':             ['Quibdó','Istmina','Tumaco'],
  'Córdoba':           ['Montería','Lorica','Cereté','Sahagún','Montelíbano'],
  'Cundinamarca':      ['Soacha','Fusagasugá','Facatativá','Zipaquirá','Chía','Mosquera','Madrid','Funza','Girardot'],
  'Guainía':           ['Inírida'],
  'Guaviare':          ['San José del Guaviare'],
  'Huila':             ['Neiva','Pitalito','Garzón','La Plata'],
  'La Guajira':        ['Riohacha','Maicao','Uribia'],
  'Magdalena':         ['Santa Marta','Ciénaga','Fundación'],
  'Meta':              ['Villavicencio','Acacías','Granada'],
  'Nariño':            ['Pasto','Tumaco','Ipiales','Túquerres'],
  'Norte de Santander':['Cúcuta','Ocaña','Pamplona','Villa del Rosario'],
  'Putumayo':          ['Mocoa','Puerto Asís'],
  'Quindío':           ['Armenia','Calarcá','La Tebaida','Montenegro'],
  'Risaralda':         ['Pereira','Dosquebradas','Santa Rosa de Cabal'],
  'San Andrés':        ['San Andrés','Providencia'],
  'Santander':         ['Bucaramanga','Floridablanca','Girón','Piedecuesta','Barrancabermeja'],
  'Sucre':             ['Sincelejo','Corozal','Sampués'],
  'Tolima':            ['Ibagué','Espinal','Melgar','Honda'],
  'Valle del Cauca':   ['Cali','Buenaventura','Palmira','Tuluá','Buga','Cartago','Yumbo'],
  'Vaupés':            ['Mitú'],
  'Vichada':           ['Puerto Carreño'],
};

// ── Paso 1: País de registro → ciudad de registro ─────
function wzOnPaisReg(valor) {
  const sel = document.getElementById('wz-ciudad-reg-sel');
  const inp = document.getElementById('wz-ciudad-reg');
  if (!sel || !inp) return;

  const esColombia = valor.trim().toLowerCase() === 'colombia';

  if (esColombia) {
    // Poblar con todas las ciudades de Colombia
    const todasLasCiudades = Object.values(WZ_COLOMBIA_DEPTOS).flat().sort();
    sel.innerHTML = '<option value="">— Selecciona ciudad —</option>' +
      todasLasCiudades.map(c => `<option value="${c}">${c}</option>`).join('');
    sel.style.display = '';
    inp.style.display = 'none';
    inp.value = '';
  } else {
    sel.style.display = 'none';
    inp.style.display = '';
  }
}

// ── Paso 2: País contacto → departamento ──────────────
function wzOnPaisCont(valor) {
  const selDepto  = document.getElementById('wz-depto-sel');
  const inpDepto  = document.getElementById('wz-depto');
  const selCiudad = document.getElementById('wz-ciudad-cont-sel');
  const inpCiudad = document.getElementById('wz-ciudad-cont');
  if (!selDepto || !inpDepto) return;

  const esColombia = valor.trim().toLowerCase() === 'colombia';

  if (esColombia) {
    const deptos = Object.keys(WZ_COLOMBIA_DEPTOS).sort();
    selDepto.innerHTML = '<option value="">— Selecciona departamento —</option>' +
      deptos.map(d => `<option value="${d}">${d}</option>`).join('');
    selDepto.style.display  = '';
    inpDepto.style.display  = 'none';
    inpDepto.value = '';
    // Limpiar ciudades
    if (selCiudad) { selCiudad.innerHTML = '<option value="">— Selecciona ciudad —</option>'; selCiudad.style.display = 'none'; }
    if (inpCiudad) { inpCiudad.style.display = ''; inpCiudad.value = ''; }
  } else {
    selDepto.style.display  = 'none';
    inpDepto.style.display  = '';
    if (selCiudad) selCiudad.style.display = 'none';
    if (inpCiudad) { inpCiudad.style.display = ''; }
  }
}

// ── Paso 2: Departamento → ciudades ───────────────────
function wzOnDeptoChange(depto) {
  const inpDepto  = document.getElementById('wz-depto');
  const selCiudad = document.getElementById('wz-ciudad-cont-sel');
  const inpCiudad = document.getElementById('wz-ciudad-cont');
  if (!selCiudad || !inpCiudad) return;

  // Guardar el valor en el input oculto para que wizardGuardar() lo lea
  if (inpDepto) inpDepto.value = depto;

  if (depto && WZ_COLOMBIA_DEPTOS[depto]) {
    const ciudades = WZ_COLOMBIA_DEPTOS[depto];
    selCiudad.innerHTML = '<option value="">— Selecciona ciudad —</option>' +
      ciudades.map(c => `<option value="${c}">${c}</option>`).join('');
    selCiudad.style.display  = '';
    inpCiudad.style.display  = 'none';
    inpCiudad.value = '';
  } else {
    selCiudad.style.display = 'none';
    inpCiudad.style.display = '';
  }
}