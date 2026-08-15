// ══════════════════════════════════════════════════════
// auth.js — Autenticación Firebase (Email + Google)
// ══════════════════════════════════════════════════════
 
const googleProvider = new firebase.auth.GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
 
// ── Listener principal de sesión ──────────────────────
auth.onAuthStateChanged(onAuthChange);
 
async function onAuthChange(user) {
  const loading    = document.getElementById('loadingScreen');
  const hideLoading = () => { if (loading) loading.style.display = 'none'; };
 
  if (user) {
    USER.uid   = user.uid;
    USER.email = user.email;
    USER.name  = user.displayName || user.email.split('@')[0];
 
    try {
      const snap = await db.collection('users').doc(user.uid).get();
      if (snap.exists) {
        USER.role = snap.data().role || 'auxiliar';
      } else {
        await db.collection('users').doc(user.uid).set({
          name:      USER.name,
          email:     USER.email,
          role:      'auxiliar',
          provider:  user.providerData[0]?.providerId || 'unknown',
          createdAt: new Date().toISOString(),
        });
        USER.role = 'auxiliar';
      }
    } catch {
      USER.role = 'auxiliar';
    }
 
    hideLoading();
    await cargarPermisos();
    showApp();
    await cargarEmpresas();
    await loadConfig();
    registrarUltimoLogin();
    cargarFotoPerfil();
  } else {
    stopListeners();
    document.getElementById('loginEmail').value = '';
    document.getElementById('loginPass').value  = '';
    document.getElementById('loginErr').classList.remove('show');
    const btnG = document.getElementById('btnGoogle');
    if (btnG) { btnG.disabled = false; btnG.innerHTML = googleBtnHTML(); }
    hideLoading();
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('appShell').style.display    = 'none';
  }
}
 
// ── Login con email y contraseña ──────────────────────
async function doLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const pass  = document.getElementById('loginPass').value;
  const btn   = document.getElementById('loginBtn');
 
  if (!email || !pass) { showLoginErr('Completa todos los campos'); return; }
 
  btn.disabled    = true;
  btn.textContent = 'Verificando…';
 
  try {
    await auth.signInWithEmailAndPassword(email, pass);
    document.getElementById('loginErr').classList.remove('show');
  } catch (e) {
    const msgs = {
      'auth/user-not-found':     'Usuario no encontrado',
      'auth/wrong-password':     'Contraseña incorrecta',
      'auth/invalid-credential': 'Credenciales incorrectas',
      'auth/too-many-requests':  'Demasiados intentos. Espera un momento.',
    };
    showLoginErr(msgs[e.code] || 'Error: ' + e.message);
  } finally {
    btn.disabled    = false;
    btn.textContent = 'Ingresar';
  }
}
 
// ── Login con Google ──────────────────────────────────
async function doLoginGoogle() {
  const btn = document.getElementById('btnGoogle');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-sm"></span> Conectando…';
 
  try {
    await auth.signInWithPopup(googleProvider);
    // onAuthChange se dispara automáticamente
  } catch (e) {
    const msgs = {
      'auth/popup-closed-by-user':     'Cerraste la ventana de Google.',
      'auth/cancelled-popup-request':  'Operación cancelada.',
      'auth/popup-blocked':            'El navegador bloqueó el popup. Permite popups para este sitio.',
      'auth/account-exists-with-different-credential':
        'Ya existe una cuenta con ese correo usando otro método.',
    };
    showLoginErr(msgs[e.code] || 'Error Google: ' + e.message);
    btn.disabled = false;
    btn.innerHTML = googleBtnHTML();
  }
}
 
// ── Enter en contraseña ───────────────────────────────
document.getElementById('loginPass')
  .addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
 
// ── Helpers ───────────────────────────────────────────
function showLoginErr(msg) {
  const el = document.getElementById('loginErr');
  el.textContent = msg;
  el.classList.add('show');
}
 
function googleBtnHTML() {
  return `<svg width="18" height="18" viewBox="0 0 48 48" style="flex-shrink:0;">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.36-8.16 2.36-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    <path fill="none" d="M0 0h48v48H0z"/>
  </svg>
  Continuar con Google`;
}
 
// ── Logout ────────────────────────────────────────────
function doLogout() {
  openM('mLogout');
}
 
async function confirmarLogout() {
  closeM('mLogout');
  stopListeners();
  await auth.signOut();
}
 
// ── Mostrar app tras login ────────────────────────────
function showApp() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('appShell').style.display    = 'block';
 
  const colors = { admin: '#00d4de', contadora: '#0ecb81', auxiliar: '#4f8ef7' };
  const av     = document.getElementById('hAvatar');
  av.textContent      = USER.name.charAt(0).toUpperCase();
  av.style.background = colors[USER.role] || '#5a7a9a';
 
  document.getElementById('hUsername').textContent = USER.name;
  document.getElementById('hRole').textContent     = USER.role;
 
  // La visibilidad de nav y botones la gestiona permisos.js tras cargar los permisos
 
  document.getElementById('empNombre').textContent = '—';
  document.getElementById('empNit').textContent    = 'Cargando…';
 
}