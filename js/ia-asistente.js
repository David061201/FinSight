// ══════════════════════════════════════════════════════
// ia-asistente.js — Tres módulos de IA para OppCartera
// 1. Asistente de cartera (chat)
// 2. Análisis de riesgo por cliente
// 3. Resumen ejecutivo automático
// ══════════════════════════════════════════════════════
 
// ── Inicializar el tab ────────────────────────────────
function renderAsistente() {
  renderSugerencias();
}
 
// ── Obtener API Key ───────────────────────────────────
// getApiKey() — se usa claude-proxy.js
 
// ── Llamada base a Claude API ─────────────────────────
async function llamarClaude(systemPrompt, userMessage, maxTokens = 800) {
  return callClaudeProxy({ prompt: userMessage, systemPrompt, maxTokens });
}
 
// ══════════════════════════════════════════════════════
// MÓDULO 1 — ASISTENTE DE CARTERA (CHAT)
// ══════════════════════════════════════════════════════
 
let historialChat = [];
 
// ── Construir contexto de datos para la IA ────────────
function construirContexto() {
  const hoy        = todayD();
  const cobPend    = DB.cobrar.filter(r => getStatusCob(r) !== 'pagado');
  const pagPend    = DB.pagar.filter(r => getStatusPag(r) !== 'pagado');
  const vencidos   = DB.cobrar.filter(r => getStatusCob(r) === 'vencido');
  const totalCob   = cobPend.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const totalPag   = pagPend.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
  const totVenc    = vencidos.reduce((s, r) => s + (Number(r.saldo) || 0), 0);
 
  // Top 10 facturas por cobrar
  const topCobrar = cobPend
    .sort((a, b) => (Number(b.saldo) || 0) - (Number(a.saldo) || 0))
    .slice(0, 10)
    .map(r => ({
      folio:   `${r.pre || 'OPP'}-${r.folio}`,
      cliente: r.cli,
      nit:     r.nit,
      total:   r.total,
      saldo:   r.saldo,
      vence:   r.venc,
      estado:  getStatusCob(r),
      diasVenc: daysDiff(r.venc),
    }));
 
  // Top 10 facturas por pagar
  const topPagar = pagPend
    .sort((a, b) => (Number(b.saldo) || 0) - (Number(a.saldo) || 0))
    .slice(0, 10)
    .map(r => ({
      ref:       `${r.tipo || 'SERV'}-${r.ref}`,
      proveedor: r.prov,
      saldo:     r.saldo,
      vence:     r.venc,
      estado:    getStatusPag(r),
    }));
 
  // Cartera por edades
  const edades = { corriente: 0, '1-30': 0, '31-60': 0, '61-90': 0, '+90': 0 };
  cobPend.forEach(r => {
    const d = daysDiff(r.venc);
    if (d === null) return;
    if (d >= 0)           edades['corriente'] += Number(r.saldo) || 0;
    else if (d >= -30)    edades['1-30']      += Number(r.saldo) || 0;
    else if (d >= -60)    edades['31-60']     += Number(r.saldo) || 0;
    else if (d >= -90)    edades['61-90']     += Number(r.saldo) || 0;
    else                  edades['+90']       += Number(r.saldo) || 0;
  });
 
  return `Eres el asistente financiero de ${empresaActual?.nombre || 'Opportuna Consultorías SAS'}.
Hoy es ${hoy.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.
 
RESUMEN FINANCIERO:
- Total por cobrar (saldos activos): $${totalCob.toLocaleString('es-CO')}
- Total por pagar (obligaciones activas): $${totalPag.toLocaleString('es-CO')}
- Balance neto: $${(totalCob - totalPag).toLocaleString('es-CO')}
- Cartera vencida: $${totVenc.toLocaleString('es-CO')} (${vencidos.length} facturas)
- Facturas activas por cobrar: ${cobPend.length}
- Obligaciones activas por pagar: ${pagPend.length}
 
CARTERA POR EDADES:
- Corriente (no vencida): $${edades['corriente'].toLocaleString('es-CO')}
- 1-30 días vencida: $${edades['1-30'].toLocaleString('es-CO')}
- 31-60 días vencida: $${edades['31-60'].toLocaleString('es-CO')}
- 61-90 días vencida: $${edades['61-90'].toLocaleString('es-CO')}
- Más de 90 días vencida: $${edades['+90'].toLocaleString('es-CO')}
 
TOP FACTURAS POR COBRAR (activas):
${JSON.stringify(topCobrar, null, 2)}
 
TOP FACTURAS POR PAGAR (activas):
${JSON.stringify(topPagar, null, 2)}
 
CLIENTES REGISTRADOS: ${DB.terceros.filter(t => t.tipo === 'cliente' || t.tipo === 'ambos').length}
PROVEEDORES REGISTRADOS: ${DB.terceros.filter(t => t.tipo === 'proveedor' || t.tipo === 'ambos').length}
 
Responde siempre en español, de forma concisa y profesional.
Usa formato legible con saltos de línea cuando sea necesario.
Cuando menciones valores monetarios usa el formato colombiano (ej: $1.500.000).
Si la pregunta no tiene que ver con cartera o finanzas, redirige amablemente al tema.`;
}
 
// ── Renderizar sugerencias rápidas ────────────────────
function renderSugerencias() {
  const sugerencias = [
    '¿Quién me debe más?',
    '¿Facturas vencidas?',
    '¿Balance neto?',
    '¿Pagos esta semana?',
    'Resumen de cartera',
  ];
 
  const el = document.getElementById('chat-sugerencias');
  if (!el) return;
 
  el.innerHTML = sugerencias.map(s => `
    <button onclick="usarSugerencia('${s}')"
      style="font-size:11px;padding:3px 10px;border-radius:20px;
        background:var(--bg3);border:1px solid var(--border);
        color:var(--t3);cursor:pointer;transition:.15s;"
      onmouseover="this.style.borderColor='var(--teal)';this.style.color='var(--teal)'"
      onmouseout="this.style.borderColor='var(--border)';this.style.color='var(--t3)'">
      ${s}
    </button>`).join('');
}
 
function usarSugerencia(texto) {
  document.getElementById('chat-input').value = texto;
  enviarMensaje();
}
 
// ── Agregar mensaje al chat ───────────────────────────
function agregarMensaje(texto, tipo, esHtml = false) {
  const el   = document.getElementById('chat-mensajes');
  const hora = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
 
  const div = document.createElement('div');
  div.className = `chat-msg chat-${tipo}`;
 
  if (tipo === 'usuario') {
    div.innerHTML = `
      <div class="chat-bubble chat-bubble-usuario">${texto}</div>
      <div class="chat-tiempo">${hora}</div>`;
  } else {
    div.innerHTML = `
      <div class="chat-bubble chat-bubble-ia${texto === '...' ? ' cargando' : ''}">
        ${esHtml ? texto : texto.replace(/\n/g, '<br>')}
      </div>
      <div class="chat-tiempo">${hora}</div>`;
  }
 
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;
  return div;
}
 
// ── Enviar mensaje al asistente ───────────────────────
async function enviarMensaje() {
  const input = document.getElementById('chat-input');
  const btn   = document.getElementById('chat-btn');
  const texto = input.value.trim();
  if (!texto) return;
 
 
  // Mostrar mensaje del usuario
  agregarMensaje(texto, 'usuario');
  input.value   = '';
  btn.disabled  = true;
  btn.textContent = '…';
 
  // Placeholder de carga
  const placeholder = agregarMensaje('Analizando tu cartera…', 'ia');
 
  // Agregar al historial
  historialChat.push({ role: 'user', content: texto });
 
  try {
    const systemPrompt = construirContexto();
 
    // Usar historial para conversación continua (máx 10 turnos)
    const mensajesApi = historialChat.slice(-10);
 
    const respuesta = await callClaudeProxy({
      messages:     mensajesApi,
      systemPrompt: systemPrompt,
      maxTokens:    600,
    }) || 'No pude procesar la respuesta.';
 
    // Agregar respuesta al historial
    historialChat.push({ role: 'assistant', content: respuesta });
 
    // Reemplazar placeholder con respuesta real
    placeholder.querySelector('.chat-bubble-ia').classList.remove('cargando');
    placeholder.querySelector('.chat-bubble-ia').innerHTML =
      respuesta.replace(/\n/g, '<br>');
    document.getElementById('chat-mensajes').scrollTop = 9999;
 
  } catch (e) {
    placeholder.querySelector('.chat-bubble-ia').innerHTML =
      `❌ Error: ${e.message}`;
    placeholder.querySelector('.chat-bubble-ia').style.color = 'var(--err)';
  } finally {
    btn.disabled    = false;
    btn.textContent = 'Enviar →';
    input.focus();
  }
}
 
// ── Limpiar chat ──────────────────────────────────────
function limpiarChat() {
  historialChat = [];
  const el = document.getElementById('chat-mensajes');
  el.innerHTML = `
    <div class="chat-msg chat-ia">
      <div class="chat-bubble chat-bubble-ia">
        Chat reiniciado. ¿En qué te puedo ayudar con tu cartera?
      </div>
    </div>`;
  renderSugerencias();
}
 
// ══════════════════════════════════════════════════════
// MÓDULO 2 — ANÁLISIS DE RIESGO POR CLIENTE
// ══════════════════════════════════════════════════════
 
async function analizarRiesgoClientes() {
 
  const btn = document.getElementById('btn-riesgo');
  const panel = document.getElementById('panel-riesgo');
 
  btn.disabled    = true;
  btn.textContent = '⏳ Analizando…';
  panel.innerHTML = `<div style="color:var(--t3);font-size:12px;text-align:center;padding:16px;">
    Analizando comportamiento de clientes…</div>`;
 
  try {
    // Construir datos por cliente
    const clientes = {};
    DB.cobrar.forEach(r => {
      if (!r.cli) return;
      const key = r.nit || r.cli;
      if (!clientes[key]) {
        clientes[key] = {
          nombre:       r.cli,
          nit:          r.nit || '—',
          facturas:     0,
          pagadas:      0,
          vencidas:     0,
          enTiempo:     0,
          totalFacturado: 0,
          totalPendiente: 0,
          diasVencPromedio: [],
          limiteCredito: DB.terceros.find(t => t.nit === r.nit)?.limiteCredito || null,
        };
      }
      const c  = clientes[key];
      const st = getStatusCob(r);
      c.facturas++;
      c.totalFacturado += Number(r.total) || 0;
      if (st === 'pagado') {
        c.pagadas++;
        if (r.fpago && r.venc) {
          const d = Math.round(
            (new Date(r.fpago + 'T12:00:00') - new Date(r.venc + 'T12:00:00')) / 864e5
          );
          c.diasVencPromedio.push(d);
          if (d <= 0) c.enTiempo++;
        }
      } else {
        c.totalPendiente += Number(r.saldo) || 0;
        if (st === 'vencido') {
          c.vencidas++;
          c.diasVencPromedio.push(Math.abs(daysDiff(r.venc) || 0));
        }
      }
    });
 
    const clientesArr = Object.values(clientes)
      .filter(c => c.facturas > 0)
      .sort((a, b) => b.totalPendiente - a.totalPendiente)
      .slice(0, 8);
 
    if (clientesArr.length === 0) {
      panel.innerHTML = `<div style="color:var(--t3);font-size:12px;font-style:italic;
        text-align:center;padding:16px;">Sin clientes con facturas registradas.</div>`;
      return;
    }
 
    // Datos resumidos para Claude
    const datosClientes = clientesArr.map(c => ({
      nombre:           c.nombre,
      facturasTotales:  c.facturas,
      facturasPagadas:  c.pagadas,
      facturasVencidas: c.vencidas,
      pagosEnTiempo:    c.enTiempo,
      totalPendiente:   c.totalPendiente,
      promedioMora:     c.diasVencPromedio.length > 0
        ? Math.round(c.diasVencPromedio.reduce((a, b) => a + b, 0) / c.diasVencPromedio.length)
        : 0,
      limiteCredito:    c.limiteCredito,
    }));
 
    const prompt = `Analiza el riesgo de cartera de estos clientes y asigna a cada uno:
1. Un score del 1 al 10 (10 = sin riesgo, 1 = riesgo crítico)
2. Una categoría: VERDE (score 7-10), AMARILLO (score 4-6), ROJO (score 1-3)
3. Una razón breve (máximo 8 palabras)
 
Responde SOLO con JSON válido, sin texto adicional:
[
  {"nombre": "...", "score": 8, "categoria": "VERDE", "razon": "Paga puntualmente, sin mora"},
  ...
]
 
Datos de clientes:
${JSON.stringify(datosClientes, null, 2)}`;
 
    const respuesta = await llamarClaude(
      'Eres un analista de riesgo financiero experto en cartera empresarial colombiana.',
      prompt,
      600
    );
 
    // Parsear JSON
    const match    = respuesta.match(/\[[\s\S]+\]/);
    if (!match) throw new Error('Respuesta inválida de la IA');
    const analisis = JSON.parse(match[0]);
 
    // Renderizar resultados
    panel.innerHTML = analisis.map(c => {
      const color = c.categoria === 'VERDE'   ? 'var(--ok)'
                  : c.categoria === 'AMARILLO' ? 'var(--warn)'
                  : 'var(--err)';
      const bg    = c.categoria === 'VERDE'   ? 'rgba(14,203,129,.15)'
                  : c.categoria === 'AMARILLO' ? 'rgba(246,165,0,.15)'
                  : 'rgba(240,79,79,.15)';
      return `
        <div class="riesgo-item">
          <div class="riesgo-score" style="background:${color};">
            ${c.score}
          </div>
          <div style="flex:1;min-width:0;">
            <div style="font-size:12px;font-weight:600;color:var(--t0);
              white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${c.nombre}
            </div>
            <div style="font-size:10px;color:var(--t3);">${c.razon}</div>
          </div>
          <span style="font-size:9px;font-weight:700;padding:2px 7px;
            border-radius:20px;background:${bg};color:${color};flex-shrink:0;">
            ${c.categoria}
          </span>
        </div>`;
    }).join('');
 
    toast('Análisis de riesgo completado ✓', 'ok');
 
  } catch (e) {
    panel.innerHTML = `<div style="color:var(--err);font-size:12px;padding:8px;">
      Error: ${e.message}</div>`;
    toast('Error en análisis: ' + e.message, 'err');
  } finally {
    btn.disabled    = false;
    btn.textContent = '🔍 Analizar';
  }
}
 
// ══════════════════════════════════════════════════════
// MÓDULO 3 — RESUMEN EJECUTIVO AUTOMÁTICO
// ══════════════════════════════════════════════════════
 
async function generarResumenEjecutivo() {

  const btn   = document.getElementById('btn-resumen');
  const panel = document.getElementById('panel-resumen');

  btn.disabled    = true;
  btn.innerHTML   = '<span class="spinner" style="width:12px;height:12px;border-width:2px;"></span> Generando…';
  panel.innerHTML = `<div style="color:var(--t3);font-style:italic;text-align:center;padding:20px;">
    Redactando análisis de cartera…</div>`;

  try {
    const hoy      = todayD();
    const cobPend  = DB.cobrar.filter(r => getStatusCob(r) !== 'pagado');
    const pagPend  = DB.pagar.filter(r => getStatusPag(r) !== 'pagado');
    const vencidos = DB.cobrar.filter(r => getStatusCob(r) === 'vencido');

    const totalCob = cobPend.reduce((s,r) => s + (Number(r.saldo)||0), 0);
    const totalPag = pagPend.reduce((s,r) => s + (Number(r.saldo)||0), 0);
    const totVenc  = vencidos.reduce((s,r) => s + (Number(r.saldo)||0), 0);
    const balance  = totalCob - totalPag;

    // Cartera por edades
    let corriente=0, mora30=0, mora60=0, mora90=0, moraMas=0;
    cobPend.forEach(r => {
      const d = daysDiff(r.venc);
      if (d === null) return;
      const s = Number(r.saldo)||0;
      if      (d >= 0)    corriente += s;
      else if (d >= -30)  mora30    += s;
      else if (d >= -60)  mora60    += s;
      else if (d >= -90)  mora90    += s;
      else                moraMas   += s;
    });

    // Top clientes por saldo
    const topClientes = Object.values(
      cobPend.reduce((acc, r) => {
        const k = r.cli || '—';
        if (!acc[k]) acc[k] = { nombre: k, saldo: 0, facturas: 0 };
        acc[k].saldo    += Number(r.saldo)||0;
        acc[k].facturas += 1;
        return acc;
      }, {})
    ).sort((a,b) => b.saldo - a.saldo).slice(0,5);

    // Top proveedores por obligación
    const topProveedores = Object.values(
      pagPend.reduce((acc, r) => {
        const k = r.prov || '—';
        if (!acc[k]) acc[k] = { nombre: k, saldo: 0 };
        acc[k].saldo += Number(r.saldo)||0;
        return acc;
      }, {})
    ).sort((a,b) => b.saldo - a.saldo).slice(0,3);

    // Próximos vencimientos 7 y 30 días
    const prox7  = cobPend.filter(r => { const d=daysDiff(r.venc); return d!==null&&d>=0&&d<=7; });
    const prox30 = cobPend.filter(r => { const d=daysDiff(r.venc); return d!==null&&d>=0&&d<=30; });
    const venc7Pag = pagPend.filter(r => { const d=daysDiff(r.venc); return d!==null&&d>=0&&d<=7; });

    // Categorías de gasto (si existen)
    const categorias = pagPend.reduce((acc, r) => {
      if (r.categoria) {
        acc[r.categoria] = (acc[r.categoria]||0) + (Number(r.saldo)||0);
      }
      return acc;
    }, {});

    const pctMora = totalCob > 0 ? Math.round((mora30+mora60+mora90+moraMas)/totalCob*100) : 0;
    const iof     = totalCob > 0 ? Math.round(corriente/totalCob*100) : 0;

    const datos = {
      fecha:              hoy.toLocaleDateString('es-CO', {day:'numeric',month:'long',year:'numeric'}),
      empresa:            empresaActual?.nombre || '—',
      totalPorCobrar:     Math.round(totalCob),
      totalPorPagar:      Math.round(totalPag),
      balanceNeto:        Math.round(balance),
      balancePositivo:    balance >= 0,
      facturasPendientes: cobPend.length,
      obligacionesPendientes: pagPend.length,
      cartVencida:        Math.round(totVenc),
      facturasVencidas:   vencidos.length,
      pctCarteraMora:     pctMora,
      pctCarteraCorriente: iof,
      proximosVenc7dias:  prox7.length,
      proximosVenc30dias: prox30.length,
      vencimientosPagar7d: venc7Pag.length,
      totalVencPagar7d:   Math.round(venc7Pag.reduce((s,r)=>s+(Number(r.saldo)||0),0)),
      distribucionEdades: {
        corriente: Math.round(corriente),
        mora1_30:  Math.round(mora30),
        mora31_60: Math.round(mora60),
        mora61_90: Math.round(mora90),
        masde90:   Math.round(moraMas),
      },
      topClientes,
      topProveedores,
      categoriaGasto: Object.keys(categorias).length > 0 ? categorias : null,
    };

    const prompt = `Eres un director financiero senior redactando el informe mensual de cartera para la junta directiva de ${datos.empresa}.

Redacta un REPORTE NARRATIVO COMPLETO en español, profesional y ejecutivo. Usa lenguaje de negocio claro, sin tecnicismos innecesarios.

DATOS DE CARTERA AL ${datos.fecha}:
${JSON.stringify(datos, null, 2)}

ESTRUCTURA OBLIGATORIA (usa exactamente estos títulos en mayúsculas, seguidos de dos puntos):

SITUACIÓN FINANCIERA ACTUAL:
Describe el balance neto, el total por cobrar vs por pagar, y la salud financiera general en 3-4 oraciones. Incluye si el balance es positivo o negativo y qué significa para la empresa.

ANÁLISIS DE CARTERA POR COBRAR:
Describe la distribución por edades, el porcentaje en mora, los principales clientes deudores y las facturas próximas a vencer. 3-4 oraciones.

OBLIGACIONES POR PAGAR:
Describe las obligaciones pendientes, los vencimientos críticos en los próximos 7 días y los principales proveedores. 2-3 oraciones.

TENDENCIAS Y RIESGOS:
Identifica 2-3 tendencias o riesgos clave basados en los datos. Sé específico con números.

RECOMENDACIONES PRIORITARIAS:
Lista 3 acciones concretas y específicas que la gerencia debe tomar esta semana. Cada una en una oración directa.

REGLAS:
- No uses asteriscos, guiones de lista ni markdown
- Usa valores en pesos colombianos con formato legible (ej: $2,5M o $750.000)
- Sé directo y ejecutivo
- Máximo 350 palabras en total
- Cada sección separada por línea en blanco`;

    const respuesta = await llamarClaude(
      'Eres un director financiero experto en gestión de cartera empresarial colombiana.',
      prompt,
      900
    );

    _renderReporteNarrativo(panel, respuesta, datos, hoy);
    toast('Reporte narrativo generado ✓', 'ok');

  } catch (e) {
    panel.innerHTML = `<div style="color:var(--err);font-size:12px;padding:8px;">Error: ${e.message}</div>`;
  } finally {
    btn.disabled  = false;
    btn.innerHTML = '✨ Generar';
  }
}

function _renderReporteNarrativo(panel, texto, datos, hoy) {
  // Parsear secciones
  const secciones = [
    { key: 'SITUACIÓN FINANCIERA ACTUAL',    color: 'var(--teal)', icon: '📊' },
    { key: 'ANÁLISIS DE CARTERA POR COBRAR', color: 'var(--ok)',   icon: '💰' },
    { key: 'OBLIGACIONES POR PAGAR',         color: 'var(--err)',  icon: '📤' },
    { key: 'TENDENCIAS Y RIESGOS',           color: 'var(--warn)', icon: '⚠️' },
    { key: 'RECOMENDACIONES PRIORITARIAS',   color: 'var(--blue)', icon: '✅' },
  ];

  // Split by section titles
  let partes = texto;
  secciones.forEach(s => {
    partes = partes.replace(new RegExp(s.key + '\s*:', 'i'), `|||${s.key}|||`);
  });
  const bloques = partes.split('|||').filter(b => b.trim());

  let html = `
    <div style="padding:2px 0 8px;">
      <div style="font-size:10px;color:var(--t3);margin-bottom:12px;">
        ${datos.empresa} · ${datos.fecha}
      </div>`;

  // KPIs rápidos arriba
  html += `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:14px;">
      <div style="background:rgba(14,203,129,.08);border-radius:8px;padding:8px 10px;text-align:center;">
        <div style="font-size:10px;color:var(--t3);">Balance neto</div>
        <div style="font-size:15px;font-weight:800;font-family:'Outfit',sans-serif;
          color:${datos.balancePositivo ? 'var(--ok)' : 'var(--err)'};">
          ${datos.balancePositivo ? '+' : ''}${fmt(datos.balanceNeto)}</div>
      </div>
      <div style="background:rgba(240,79,79,.07);border-radius:8px;padding:8px 10px;text-align:center;">
        <div style="font-size:10px;color:var(--t3);">Cartera en mora</div>
        <div style="font-size:15px;font-weight:800;font-family:'Outfit',sans-serif;color:var(--warn);">
          ${datos.pctCarteraMora}%</div>
      </div>
    </div>`;

  // Contenido narrativo
  let seccionActual = null;
  bloques.forEach(bloque => {
    const sec = secciones.find(s => bloque.trim() === s.key);
    if (sec) {
      seccionActual = sec;
      html += `<div style="display:flex;align-items:center;gap:6px;margin-top:12px;margin-bottom:5px;">
        <span style="font-size:13px;">${sec.icon}</span>
        <div style="font-size:10px;font-weight:700;letter-spacing:.5px;color:${sec.color};
          text-transform:uppercase;">${sec.key}</div>
      </div>`;
    } else {
      const lineas = bloque.trim().split('\n').filter(l => l.trim());
      lineas.forEach(linea => {
        html += `<div style="font-size:12px;color:var(--t2);line-height:1.75;margin-bottom:3px;">
          ${linea.trim()}</div>`;
      });
    }
  });

  // Botones de acción
  const textoPlano = texto.replace(/<[^>]+>/g, '');
  html += `
    </div>
    <div style="display:flex;gap:6px;margin-top:14px;padding-top:10px;
      border-top:1px solid var(--border);flex-wrap:wrap;">
      <button onclick="_copiarReporte()" class="btn btn-ghost"
        style="font-size:11px;padding:4px 10px;">📋 Copiar</button>
      <button onclick="_exportarReporteTxt()" class="btn btn-ghost"
        style="font-size:11px;padding:4px 10px;">⬇ .txt</button>
      <div style="margin-left:auto;font-size:10px;color:var(--t3);align-self:center;">
        Generado ${hoy.toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})}</div>
    </div>`;

  panel.innerHTML = html;

  // Guardar texto para copiar/exportar
  window._reporteTextoActual = texto;
  window._reporteDatosActuales = datos;
}

function _copiarReporte() {
  const texto = window._reporteTextoActual || '';
  navigator.clipboard.writeText(texto).then(() => toast('Reporte copiado al portapapeles ✓', 'ok'))
    .catch(() => toast('No se pudo copiar', 'err'));
}

function _exportarReporteTxt() {
  const texto = window._reporteTextoActual || '';
  const datos = window._reporteDatosActuales || {};
  const contenido = `REPORTE NARRATIVO DE CARTERA\n${datos.empresa || ''}\n${datos.fecha || ''}\n${'='.repeat(50)}\n\n${texto}`;
  const blob = new Blob([contenido], { type: 'text/plain;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), {
    href: url,
    download: `Reporte_Cartera_${new Date().toISOString().split('T')[0]}.txt`,
  });
  a.click(); URL.revokeObjectURL(url);
  toast('Reporte exportado ✓', 'ok');
}