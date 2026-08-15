# OppCartera — Configuración de Firebase Cloud Functions
## Migración de API Key de Anthropic al servidor

La API Key de Claude ya **no vive en el navegador**. Ahora se gestiona
de forma segura en Firebase Cloud Functions. Este documento explica cómo
activarla por primera vez y cómo mantenerla.

---

## Requisitos previos

- Node.js 20 instalado en tu máquina
- Firebase CLI instalado: `npm install -g firebase-tools`
- Acceso al proyecto Firebase `proyecto-oppcartera`
- Tu API Key de Anthropic: `sk-ant-api03-...`

---

## Paso 1 — Iniciar sesión en Firebase

```bash
firebase login
```

Abre el navegador, acepta los permisos y vuelve a la terminal.

---

## Paso 2 — Instalar dependencias de las funciones

```bash
cd functions
npm install
cd ..
```

---

## Paso 3 — Guardar la API Key en Firebase Secret Manager

Este comando guarda la clave de forma segura en Google Cloud.
**Nunca** queda en código ni en archivos del proyecto.

```bash
firebase functions:secrets:set ANTHROPIC_API_KEY
```

Te pedirá que pegues el valor. Pega tu clave `sk-ant-api03-...` y presiona Enter.

Para verificar que quedó guardada:

```bash
firebase functions:secrets:access ANTHROPIC_API_KEY
```

---

## Paso 4 — Desplegar las funciones

```bash
firebase deploy --only functions
```

Al finalizar verás algo como:

```
✔  functions[callClaude(us-east1)] Successful update operation.
Function URL (callClaude(us-east1)):
  https://us-east1-proyecto-oppcartera.cloudfunctions.net/callClaude
```

---

## Paso 5 — Verificar que funciona

1. Abre la app en el navegador
2. Ve a **🤖 Asistente IA** → haz una pregunta al chat
3. Debe responder sin errores

Si ves el error `failed-precondition`, la secret no se configuró en el paso 3.

---

## Actualizar la API Key en el futuro

Si necesitas cambiar la clave (por rotación o revocación):

```bash
firebase functions:secrets:set ANTHROPIC_API_KEY
# pega la nueva clave

firebase deploy --only functions
# redespliegue necesario para que tome el nuevo valor
```

---

## Probar localmente (opcional)

Para probar sin desplegar, usa el emulador de Firebase:

```bash
# Exportar la key como variable de entorno local
export ANTHROPIC_API_KEY="sk-ant-api03-..."

# Iniciar emuladores
firebase emulators:start --only functions,hosting
```

La app quedará disponible en `http://localhost:5000`.

---

## Arquitectura de seguridad

```
ANTES (inseguro):
  Navegador → api.anthropic.com
  (API Key visible en localStorage y DevTools)

AHORA (seguro):
  Navegador → Firebase Cloud Function → api.anthropic.com
  (API Key en Google Secret Manager, nunca toca el navegador)
```

**Beneficios:**
- La API Key nunca llega al navegador
- Solo usuarios autenticados pueden invocar la función
- Logs de uso en Firebase Console
- Rotación de claves sin tocar el código frontend
- Control de costos centralizado en Anthropic Console

---

## Archivos creados en esta migración

| Archivo | Descripción |
|---------|-------------|
| `functions/index.js` | Cloud Function proxy hacia Anthropic |
| `functions/package.json` | Dependencias del servidor |
| `js/claude-proxy.js` | Cliente frontend que llama a la función |
| `firebase.json` | Configuración del proyecto Firebase |
| `.firebaserc` | Alias del proyecto |

## Archivos modificados

| Archivo | Cambio |
|---------|--------|
| `js/ai.js` | Reemplazados 3 fetch directos por `callClaudeProxy()` |
| `js/ia-asistente.js` | Reemplazados 4 fetch directos por `callClaudeProxy()` |
| `js/conciliacion.js` | Reemplazado 1 fetch directo por `callClaudeProxy()` |
| `js/notificaciones.js` | Reemplazado 1 fetch directo por `callClaudeProxy()` |
| `index.html` | Campo API Key reemplazado por aviso de configuración servidor |
