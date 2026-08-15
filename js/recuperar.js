// ══════════════════════════════════════════════════════
// recuperar.js — Lógica de recuperación de contraseña
// Depende de: Firebase Auth (auth) cargado en config.js
// ══════════════════════════════════════════════════════

let emailGuardado = '';
let intentos = 0;

// ── Pre-llenar email si viene por ?email=... ──────────
window.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const emailParam = params.get('email');
  if (emailParam) {
    document.getElementById('emailInput').value = emailParam;
  }
});

// ── Enter en el campo dispara el envío ────────────────
document.getElementById('emailInput')
  .addEventListener('keydown', e => {
    if (e.key === 'Enter') enviarEnlace();
  });

// ── Paso 1: enviar enlace de recuperación ─────────────
async function enviarEnlace() {
  const email = document.getElementById('emailInput').value.trim();
  const errEl = document.getElementById('err1');
  const btn   = document.getElementById('btnEnviar');

  errEl.classList.remove('show');
  errEl.textContent = '';

  if (!email) {
    errEl.textContent = 'Ingresa tu correo electrónico.';
    errEl.classList.add('show');
    document.getElementById('emailInput').classList.add('error');
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errEl.textContent = 'El correo no tiene un formato válido.';
    errEl.classList.add('show');
    document.getElementById('emailInput').classList.add('error');
    return;
  }

  document.getElementById('emailInput').classList.remove('error');
  btn.disabled = true;
  btn.classList.add('loading');

  try {
    await auth.sendPasswordResetEmail(email);
    emailGuardado = email;
    intentos = 1;
    document.getElementById('emailMostrado').textContent = email;
    irAPaso(2);
  } catch (e) {
    const msgs = {
      'auth/user-not-found':         'No existe una cuenta registrada con ese correo.',
      'auth/invalid-email':          'El formato del correo no es válido.',
      'auth/too-many-requests':      'Demasiados intentos. Espera unos minutos.',
      'auth/network-request-failed': 'Error de conexión. Verifica tu internet.',
    };
    errEl.textContent = msgs[e.code] || 'Error inesperado: ' + e.message;
    errEl.classList.add('show');
    btn.disabled = false;
    btn.classList.remove('loading');
  }
}

// ── Paso 2 → 3: reenviar enlace ───────────────────────
async function reenviarEnlace() {
  const btn = document.getElementById('btnReenviar');
  btn.disabled = true;
  btn.classList.add('loading');

  try {
    await auth.sendPasswordResetEmail(emailGuardado);
    intentos++;
    irAPaso(3);
  } catch (e) {
    btn.disabled = false;
    btn.classList.remove('loading');
    alert('Error al reenviar: ' + e.message);
  }
}

// ── Navegación entre pasos ────────────────────────────
function irAPaso(n) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen' + n).classList.add('active');

  [1, 2, 3].forEach(i => {
    const step = document.getElementById('step' + i);
    const num  = document.getElementById('sn' + i);
    step.classList.remove('active', 'done');

    if (i < n) {
      step.classList.add('done');
      num.textContent = '✓';
    } else if (i === n) {
      step.classList.add('active');
      num.textContent = i;
    } else {
      num.textContent = i;
    }
  });
}