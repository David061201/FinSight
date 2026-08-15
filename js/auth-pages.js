// ══════════════════════════════════════════════════════
// auth-pages.js — JS compartido para páginas de
// autenticación: register.html y recuperar.html
// ══════════════════════════════════════════════════════

// ── Aplicar tema guardado (antes de pintar) ───────────
(function () {
  const t = localStorage.getItem('opp_tema');
  if (t === 'light') document.body.classList.add('light');
})();

// ── Toggle de tema ────────────────────────────────────
function authToggleTema() {
  const esClaro = document.body.classList.toggle('light');
  localStorage.setItem('opp_tema', esClaro ? 'light' : 'dark');
  _actualizarLogosAuth(esClaro);
  // Actualizar ícono de cualquier botón de tema presente
  ['regThemeBtn', 'recThemeBtn'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.textContent = esClaro ? '☀️' : '🌙';
  });
}

// ── Actualizar logos según el tema ────────────────────
function _actualizarLogosAuth(esClaro) {
  const src = esClaro ? 'logo-dark.png' : 'logo.png';
  ['loginLogo', 'regLogo', 'recLogo', 'headerLogo'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.src = src;
  });
}

// ── Inicializar íconos al cargar la página ────────────
document.addEventListener('DOMContentLoaded', () => {
  const esClaro = document.body.classList.contains('light');
  ['regThemeBtn', 'recThemeBtn'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.textContent = esClaro ? '☀️' : '🌙';
  });
  _actualizarLogosAuth(esClaro);
});
