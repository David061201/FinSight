// ══════════════════════════════════════════════════════
// state.js — Estado central de la aplicación
// ══════════════════════════════════════════════════════
 
// ── Datos en memoria ──────────────────────────────────
const DB = { cobrar: [], pagar: [], terceros: [] };
 
// ── Configuración de negocio ──────────────────────────
const CFG = {
  dia:    5,
  alerta: 7,
  plazo:  30,
  p1:     15,
  p2:     30,
};
 
// ── Usuario activo ────────────────────────────────────
const USER = {
  uid:   null,
  email: null,
  role:  'auxiliar',
  name:  null,
};
 
// ── AI / upload state ─────────────────────────────────
const aiData      = { cob: null, pag: null };
const pendingFile = { cob: null, pag: null };
 
// ── Listeners Firestore ───────────────────────────────
let cobListener     = null;
let pagListener     = null;
let tercListener    = null;
let empresaListener = null;
 
// ── Charts (Chart.js instances) ───────────────────────
let charCob = null;
let charPag = null;
let charCvP      = null;   // Cobros vs Pagos por mes
let charSaldoNeto = null;  // Evolución saldo neto
let charEdades    = null;  // Cartera por edades (dona)
 
// ── Multiempresa ──────────────────────────────────────
// empresaActual se usa solo como FILTRO visual.
// Los datos siguen en las colecciones raíz (cobrar/, pagar/, terceros/)
// para mantener compatibilidad con todos los datos existentes.
let empresaActual = {
  id:     'default',
  nombre: 'Opportuna Consultorías SAS',
  nit:    '901827595-9',
};
const DB_EMPRESAS = [];
 
// ── Helper col() — apunta a colecciones RAÍZ ─────────
// Esto garantiza que los datos existentes sean visibles.
// Cuando se agregue soporte completo de multiempresa con
// datos separados por empresa, esta función se actualizará.
function col(nombre) {
  if (!empresaActual) throw new Error('No hay empresa seleccionada');
  return db.collection('empresas').doc(empresaActual.id).collection(nombre);
}
 
// ── Cargar config desde Firestore ─────────────────────
// Carga CFG en memoria. Si los campos del tab ya existen, los llena.
async function loadConfig() {
  try {
    const s = await db.collection('empresas')
      .doc(empresaActual.id)
      .collection('config').doc('app').get();
    if (s.exists) Object.assign(CFG, s.data());
  } catch (_) {}

  // Poblar campos solo si el tab config ya está en el DOM y es visible
  _poblarCamposConfig();
}

// Poblar los campos del formulario con los valores de CFG
function _poblarCamposConfig() {
  const get = id => document.getElementById(id);

  const apiKeyEl = get('cfg-apikey');
  if (apiKeyEl) {
    const savedKey = localStorage.getItem('opp_anthropic_key');
    if (savedKey) apiKeyEl.value = savedKey;
  }

  if (get('cfg-dia'))    get('cfg-dia').value    = CFG.dia    || 5;
  if (get('cfg-alerta')) get('cfg-alerta').value = CFG.alerta || 7;
  if (get('cfg-plazo'))  get('cfg-plazo').value  = CFG.plazo  || 30;
  if (get('cfg-p1'))     get('cfg-p1').value     = CFG.p1     || 15;
  if (get('cfg-p2'))     get('cfg-p2').value     = CFG.p2     || 30;
}

// ── Guardar config en Firestore ───────────────────────
async function saveConfig() {

  const get = id => document.getElementById(id);
  const btn = document.querySelector('#cfgGuardarBtn .btn-pri');

  // Estado de carga en el botón
  if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }

  try {
    // Guardar API Key en localStorage (nunca en Firestore)
    const apiKey = get('cfg-apikey')?.value.trim();
    if (apiKey) {
      localStorage.setItem('opp_anthropic_key', apiKey);
    }

    // Leer valores actuales de los campos
    const nuevosCfg = {
      dia:    +(get('cfg-dia')?.value    || CFG.dia    || 5),
      alerta: +(get('cfg-alerta')?.value || CFG.alerta || 7),
      plazo:  +(get('cfg-plazo')?.value  || CFG.plazo  || 30),
      p1:     +(get('cfg-p1')?.value     || CFG.p1     || 15),
    };

    // Actualizar objeto global CFG
    Object.assign(CFG, nuevosCfg);

    // Guardar en Firestore bajo la empresa activa
    await db.collection('empresas')
      .doc(empresaActual.id)
      .collection('config').doc('app')
      .set(CFG);

    toast('✓ Configuración guardada correctamente', 'ok');

  } catch (e) {
    console.error('saveConfig error:', e);
    toast('Error al guardar: ' + e.message, 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '💾 Guardar Config'; }
  }
}
