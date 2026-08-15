// ══════════════════════════════════════════════════════
// register.js — Lógica de registro de nuevos usuarios
// Depende de: Firebase Auth + Firestore cargados en config.js
// ══════════════════════════════════════════════════════

// ── Código secreto de admin (cambiar en producción) ───
const ADMIN_SECRET = 'OPP-ADMIN-2026';

// ── Enter en cualquier campo dispara el registro ──────
document.addEventListener('keydown', e => {
  if (e.key === 'Enter') doRegister();
});

// ── Toggle visibilidad contraseña ─────────────────────
function togglePass(inputId, btn) {
  const input  = document.getElementById(inputId);
  const isText = input.type === 'text';
  input.type      = isText ? 'password' : 'text';
  btn.textContent = isText ? '👁' : '🙈';
}

// ── Cambio de rol — actualiza selección visual ────────
function onRolChange(radio) {
  document.querySelectorAll('.role-card').forEach(c => c.classList.remove('selected'));
  document.getElementById('card-' + radio.value).classList.add('selected');

  const wrap = document.getElementById('adminCodeWrap');
  if (radio.value === 'admin') {
    wrap.classList.add('show');
  } else {
    wrap.classList.remove('show');
    document.getElementById('adminCode').value = '';
  }
}

// ── Indicador de fortaleza de contraseña ──────────────
function checkStrength(pass) {
  const segs   = [1, 2, 3, 4].map(i => document.getElementById('seg' + i));
  const label  = document.getElementById('strengthLabel');
  const colors = ['var(--err)', 'var(--warn)', 'var(--blue)', 'var(--ok)'];
  const labels = ['Muy débil', 'Débil', 'Buena', 'Fuerte'];

  let score = 0;
  if (pass.length >= 8)           score++;
  if (/[A-Z]/.test(pass))         score++;
  if (/[0-9]/.test(pass))         score++;
  if (/[^A-Za-z0-9]/.test(pass))  score++;

  segs.forEach((seg, i) => {
    seg.style.background = i < score ? colors[score - 1] : 'var(--bg3)';
  });

  label.textContent = pass.length > 0 ? (labels[score - 1] || '') : '';
  label.style.color = score > 0 ? colors[score - 1] : 'var(--t3)';
}

// ── Helpers de error ──────────────────────────────────
function showErr(msg) {
  const el = document.getElementById('msgErr');
  el.textContent = msg;
  el.classList.add('show');
}

function clearErr() {
  document.getElementById('msgErr').classList.remove('show');
}

// ── Validación del formulario ─────────────────────────
function validate() {
  const nombre = document.getElementById('regNombre').value.trim();
  const email  = document.getElementById('regEmail').value.trim();
  const pass   = document.getElementById('regPass').value;
  const pass2  = document.getElementById('regPass2').value;
  const rol    = document.querySelector('input[name="rol"]:checked')?.value;

  if (!nombre) { showErr('El nombre completo es requerido.'); return false; }
  if (!email)  { showErr('El correo electrónico es requerido.'); return false; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showErr('El correo no tiene un formato válido.'); return false;
  }
  if (pass.length < 8) { showErr('La contraseña debe tener al menos 8 caracteres.'); return false; }
  if (pass !== pass2)  { showErr('Las contraseñas no coinciden.'); return false; }

  if (rol === 'admin') {
    const code = document.getElementById('adminCode').value.trim();
    if (!code)              { showErr('El rol Admin requiere un código de autorización.'); return false; }
    if (code !== ADMIN_SECRET) { showErr('Código de admin incorrecto.'); return false; }
  }

  return true;
}

// ── Registro principal ────────────────────────────────
async function doRegister() {
  clearErr();
  if (!validate()) return;

  const nombre = document.getElementById('regNombre').value.trim();
  const email  = document.getElementById('regEmail').value.trim();
  const pass   = document.getElementById('regPass').value;
  const rol    = document.querySelector('input[name="rol"]:checked').value;

  const btn    = document.getElementById('regBtn');
  btn.disabled = true;
  btn.classList.add('loading');

  try {
    // 1. Crear usuario en Firebase Auth
    const cred = await auth.createUserWithEmailAndPassword(email, pass);

    // 2. Actualizar displayName
    await cred.user.updateProfile({ displayName: nombre });

    // 3. Guardar rol y datos en Firestore
    await db.collection('users').doc(cred.user.uid).set({
      name:      nombre,
      email:     email,
      role:      rol,
      createdAt: new Date().toISOString(),
    });

    // 4. Cerrar sesión (debe iniciar sesión manualmente)
    await auth.signOut();

    // 5. Mostrar pantalla de éxito
    showSuccess(nombre, rol);

  } catch (e) {
    const msgs = {
      'auth/email-already-in-use':   'Este correo ya está registrado.',
      'auth/invalid-email':          'El correo no es válido.',
      'auth/weak-password':          'La contraseña es demasiado débil.',
      'auth/network-request-failed': 'Error de red. Verifica tu conexión.',
    };
    showErr(msgs[e.code] || 'Error al crear la cuenta: ' + e.message);
    btn.disabled = false;
    btn.classList.remove('loading');
  }
}

// ── Pantalla de éxito con cuenta regresiva ────────────
function showSuccess(nombre, rol) {
  document.getElementById('formWrap').style.display = 'none';
  document.getElementById('successScreen').classList.add('show');

  const rolLabel = { admin: 'Administrador', contadora: 'Contadora', auxiliar: 'Auxiliar' };
  document.getElementById('successMsg').innerHTML =
    `Bienvenido/a, <strong style="color:var(--t0);">${nombre}</strong>.<br>
     Tu cuenta fue creada con el rol <strong style="color:var(--teal);">${rolLabel[rol]}</strong>.<br><br>
     Ahora puedes iniciar sesión con tu correo y contraseña.`;

  let count   = 2;
  const link  = document.querySelector('.go-login-btn');
  const timer = setInterval(() => {
    count--;
    link.textContent = count > 0 ? `Ir al login (${count}s) →` : 'Ir al login →';
    if (count <= 0) {
      clearInterval(timer);
      window.location.href = 'index.html';
    }
  }, 1000);
}