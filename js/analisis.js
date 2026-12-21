/* ComplexTraining · web de análisis: lee tus días (de tu cuenta o de este navegador) y dibuja las gráficas. */

const $ = sel => document.querySelector(sel);
const CLAVE_TEMA = 'conplex.tema.v1';
const CLAVE_PERIODO = 'conplex.periodoAnalisis.v1';

const NOMBRE_TIPO = {
  descanso: 'Descanso', recuperacion: 'Recuperación', fondo: 'Fondo', tempo: 'Tempo',
  series: 'Series VO2max', caminar: 'Caminar', fuerza_sup: 'Fuerza superior', fuerza_inf: 'Fuerza inferior'
};
const TIPOS_CARGA = ['recuperacion', 'fondo', 'tempo', 'series', 'caminar', 'fuerza_sup', 'fuerza_inf'];
// Orden y tonos comprobados para que los vecinos se distingan (también con daltonismo), en claro y en oscuro.
const COLOR_TIPO = {
  claro:  { recuperacion: '#00b894', fondo: '#257de0', tempo: '#f2a600', series: '#ee7fac', caminar: '#008a17', fuerza_sup: '#6a4ce2', fuerza_inf: '#ec4647' },
  oscuro: { recuperacion: '#00a888', fondo: '#338ced', tempo: '#d28e05', series: '#e24d8b', caminar: '#0aac23', fuerza_sup: '#9887ef', fuerza_inf: '#eb6263' }
};
const COLOR_MEJORA = {
  claro:  { mejorando: '#257de0', estable: '#b3bac8', sin_mejora: '#ec4647' },
  oscuro: { mejorando: '#338ced', estable: '#4a5570', sin_mejora: '#eb6263' }
};
const COLOR_NIVEL = { 1: '#dc2626', 2: '#ea580c', 3: '#eab308', 4: '#65a30d', 5: '#059669' };
const TEXTO_NIVEL = { 5: 'A tope', 4: 'Bien', 3: 'Normal', 2: 'Flojito', 1: 'Fatal' };
const TEXTO_MEJORA = { mejorando: 'Mejorando', estable: 'Estable', sin_mejora: 'Empeorando' };
const familiaDe = t => (t === 'series_ext' || t === 'series_int') ? 'series' : t;

const CLAVE_CAL_ANUAL = 'conplex.calendarioAnual.v1';
const estado = { registros: [], origen: '', periodo: '90', usuario: null, anio: null, colorCal: 'readiness' };

/* ---------- Utilidades ---------- */

const hoyISO = () => new Date().toLocaleDateString('sv-SE');
function sumarDias(iso, n) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function lunesDe(iso) {
  const d = new Date(iso + 'T12:00:00Z');
  return sumarDias(iso, -((d.getUTCDay() + 6) % 7));
}
const fechaCorta = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
const fechaLarga = iso => {
  const t = new Date(iso + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const escapar = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const conSigno = (v, dec = 2) => v === null || v === undefined ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), dec);
// Doble sesión (v42): la carga del día es la suma de sus sesiones (cargaDia, en recomendacion.js)
const carga = r => cargaDia(r);
// v43: carga por zonas si las hay (cargaSesion, en recomendacion.js)
const cargaSes = x => cargaSesion(x);
const minSes = x => minutosSesion(x);
/* Todas las sesiones de una lista de días (un día con doble sesión aporta dos). */
const sesionesDeDias = rs => rs.flatMap(r => sesionesDe(r).map(x => ({ ...x, hecho: familiaDe(x.hecho), fecha: r.fecha, fase: r.fase })));
const esOscuro = () => document.documentElement.dataset.tema === 'oscuro' ||
  (document.documentElement.dataset.tema !== 'claro' && matchMedia('(prefers-color-scheme: dark)').matches);
const paleta = () => esOscuro() ? 'oscuro' : 'claro';
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function ponerIconos(raiz = document) {
  raiz.querySelectorAll('[data-icono]').forEach(el => {
    if (!el.firstElementChild) el.insertAdjacentHTML('afterbegin', icono(el.dataset.icono));
  });
}

/* ---------- Datos ---------- */

function normalizar(r) {
  return {
    fecha: String(r.fecha).slice(0, 10), predisposicion: r.predisposicion, mejora: r.mejora,
    sensaciones: r.sensaciones ?? null, nota: r.nota || '', hecho: familiaDe(r.hecho ?? null),
    minutos: r.minutos ?? null, rpe: r.rpe ?? null,
    hecho2: familiaDe(r.hecho2 ?? null), minutos2: r.minutos2 ?? null, rpe2: r.rpe2 ?? null,
    zonas: r.zonas ?? null, rpe_resp: r.rpe_resp ?? null, rpe_musc: r.rpe_musc ?? null,
    zonas2: r.zonas2 ?? null, rpe_resp2: r.rpe_resp2 ?? null, rpe_musc2: r.rpe_musc2 ?? null, fase: r.fase ?? null
  };
}

function datosLocales() {
  try {
    const d = JSON.parse(localStorage.getItem('conplex.registros.v1') || '[]');
    return Array.isArray(d) ? d.filter(r => r && r.fecha && VALOR_PREDISPOSICION[r.predisposicion]).map(normalizar) : [];
  } catch { return []; }
}

/* ---------- Cálculos ---------- */

function preparar() {
  const asc = [...estado.registros].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const hoy = hoyISO();
  const fin = asc.length && asc[asc.length - 1].fecha > hoy ? asc[asc.length - 1].fecha : hoy;
  const desde = estado.periodo === 'todo' ? (asc[0]?.fecha || hoy) : sumarDias(fin, -(Number(estado.periodo) - 1));
  const metricas = new Map(calcularMetricas(asc).map(m => [m.fecha, m]));
  const porFecha = new Map(asc.map(r => [r.fecha, r]));

  // días del periodo
  const dias = [];
  let faseAnterior = null;
  // la fase de antes del periodo, para que la franja empiece bien
  for (const r of asc) { if (r.fecha >= desde) break; if (r.fase) faseAnterior = r.fase; }
  for (let f = desde; f <= fin; f = sumarDias(f, 1)) {
    const r = porFecha.get(f) || null;
    if (r?.fase) faseAnterior = r.fase;
    dias.push({ fecha: f, r, m: metricas.get(f) || null, fase: r ? (r.fase || null) : faseAnterior });
  }

  // semanas (de lunes a domingo)
  const semanas = [];
  const indice = new Map();
  dias.forEach(d => {
    const lunes = lunesDe(d.fecha);
    if (!indice.has(lunes)) {
      indice.set(lunes, semanas.length);
      semanas.push({ lunes, dias: [], niveles: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, mejora: { mejorando: 0, estable: 0, sin_mejora: 0 },
        carga: Object.fromEntries(TIPOS_CARGA.map(t => [t, 0])), minutos: 0, fuerza: { fuerza_sup: 0, fuerza_inf: 0 }, fases: {}, resp: null, musc: null });
    }
    const s = semanas[indice.get(lunes)];
    s.dias.push(d);
    if (d.fase) s.fases[d.fase] = (s.fases[d.fase] || 0) + 1;
    const r = d.r;
    if (!r) return;
    s.niveles[VALOR_PREDISPOSICION[r.predisposicion]]++;
    if (s.mejora[r.mejora] !== undefined) s.mejora[r.mejora]++;
    sesionesDe(r).forEach(x => {
      if (s.carga[x.hecho] !== undefined) s.carga[x.hecho] += cargaSes(x);
      if (x.hecho !== 'descanso') s.minutos += minSes(x);
      if (cargaResp(x) !== null) s.resp = (s.resp || 0) + cargaResp(x);
      if (cargaMusc(x) !== null) s.musc = (s.musc || 0) + cargaMusc(x);
      if (s.fuerza[x.hecho] !== undefined) s.fuerza[x.hecho]++;
    });
  });
  semanas.forEach(s => {
    s.fase = Object.entries(s.fases).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    s.registros = s.dias.filter(d => d.r).length;
    s.cargaTotal = Object.values(s.carga).reduce((a, b) => a + b, 0);
  });

  const enPeriodo = asc.filter(r => r.fecha >= desde && r.fecha <= fin);
  return { asc, desde, fin, dias, semanas, enPeriodo, metricas };
}

/* ---------- Pintar ---------- */

function pintarTodo() {
  if (!estado.registros.length) {
    $('#panel').hidden = true;
    $('#vacio').hidden = false;
    $('#vacio-texto').textContent = estado.origen === 'nube'
      ? 'Tu cuenta aún no tiene días guardados. Apunta tu primer día en la app (con la sesión iniciada) y aparecerá aquí.'
      : 'No hay días guardados en este navegador.';
    return;
  }
  $('#vacio').hidden = true;
  $('#panel').hidden = false;
  document.querySelectorAll('[data-periodo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.periodo === estado.periodo));
  const d = preparar();
  $('#origen').textContent = `${estado.origen === 'nube' ? 'Datos de tu cuenta' : 'Datos de este navegador (sin cuenta)'} · del ${fechaCorta(d.desde)} al ${fechaCorta(d.fin)} · ${d.enPeriodo.length} días apuntados`;
  pintarKpis(d);
  pintarForma(d);
  pintarDiferencia(d);
  pintarPredisposicion(d);
  pintarRendimiento(d);
  pintarCarga(d);
  pintarSistemas(d);
  pintarFases(d);
  pintarTipos(d);
  pintarFuerza(d);
  pintarCuadrantes(d);
  pintarInforme(d);
  pintarCalendarioAnual(d);
  pintarTabla(d);
}

function kpi(titulo, valor, detalle, clase = '') {
  return `<div class="kpi ${clase}"><span class="kpi-titulo">${titulo}</span><b class="kpi-valor">${valor}</b><span class="kpi-detalle">${detalle}</span></div>`;
}

function pintarKpis(d) {
  const ultima = calcularMetricas(d.asc).at(-1);
  const nivel = ultima ? (ultima.diferencia >= UMBRAL_READINESS ? 'Alto' : ultima.diferencia <= -UMBRAL_READINESS ? 'Bajo' : 'Normal') : '–';
  const tendencia = tendenciaReadiness(ultima);
  const fin = d.fin;
  const carga7 = d.asc.filter(r => r.fecha > sumarDias(fin, -7) && r.fecha <= fin).reduce((s, r) => s + carga(r), 0);
  const carga28 = d.asc.filter(r => r.fecha > sumarDias(fin, -28) && r.fecha <= fin).reduce((s, r) => s + carga(r), 0) / 4;
  const variacion = carga28 ? Math.round(100 * (carga7 - carga28) / carga28) : null;
  const entrenos = sesionesDeDias(d.enPeriodo).filter(x => x.hecho !== 'descanso');
  const horas = entrenos.reduce((s, r) => s + minSes(r), 0) / 60;
  const totalDias = d.dias.length;
  const mej = { mejorando: 0, estable: 0, sin_mejora: 0 };
  d.enPeriodo.forEach(r => { if (mej[r.mejora] !== undefined) mej[r.mejora]++; });
  const pct = k => d.enPeriodo.length ? Math.round(100 * mej[k] / d.enPeriodo.length) : 0;

  $('#kpis').innerHTML = [
    kpi('Readiness hoy (agudo − basal)', conSigno(ultima?.diferencia), `Nivel ${nivel.toLowerCase()} · último día ${ultima ? fechaCorta(ultima.fecha) : '–'}`,
      nivel === 'Alto' ? 'bueno' : nivel === 'Bajo' ? 'malo' : ''),
    kpi('Tendencia', tendencia ? tendencia.titulo : 'Faltan días', tendencia ? (ultima.deltaSemanal !== null ? `Delta semanal ${conSigno(ultima.deltaSemanal)}` : `Delta diario ${conSigno(ultima.deltaDiario)}`) : 'Se calcula con al menos 2 días', 'texto'),
    kpi('Carga últimos 7 días', fmt(carga7, 0), variacion === null ? 'Sin carga en las últimas 4 semanas' :
      `${variacion >= 0 ? '+' : '−'}${Math.abs(variacion)} % frente a tu media semanal de 4 semanas (${fmt(carga28, 0)})`),
    kpi('Entrenos en el periodo', fmt(entrenos.length, 0), `${fmt(horas, 1)} h en total`),
    kpi('Días apuntados', `${Math.round(100 * d.enPeriodo.length / totalDias)} %`, `${d.enPeriodo.length} de ${totalDias} días`),
    kpi('Rendimiento', `${pct('mejorando')} % mejorando`, `${pct('estable')} % estable · ${pct('sin_mejora')} % empeorando`)
  ].join('');
}

const etiquetaDia = d => i => fechaCorta(d.dias[i].fecha);
const etiquetaSemana = d => i => fechaCorta(d.semanas[i].lunes);

function fichaDia(dia) {
  const r = dia.r, m = dia.m;
  if (!r) return `<b>${fechaLarga(dia.fecha)}</b><span class="ficha-suave">Sin registro</span>`;
  const v = VALOR_PREDISPOSICION[r.predisposicion];
  return `<b>${fechaLarga(dia.fecha)}</b>
    <span><i class="punto" style="background:${COLOR_NIVEL[v]}"></i>Te levantaste: ${TEXTO_NIVEL[v]} (${v})</span>
    ${m ? `<span>Agudo ${fmt(m.agudo, 2)} · Basal ${fmt(m.basal, 2)}</span><span>Agudo − basal: <b>${conSigno(m.diferencia)}</b></span>` : ''}
    <span>Rendimiento: ${TEXTO_MEJORA[r.mejora] || '–'}${r.sensaciones ? ` · Sensaciones ${r.sensaciones}/5` : ''}</span>
    ${sesionesDe(r).map((x, i, todas) => `<span>${todas.length > 1 ? `${i + 1}ª sesión` : 'Entreno'}: ${NOMBRE_TIPO[x.hecho] || escapar(x.hecho)}${x.minutos ? ` · ${x.minutos} min` : ''}${x.rpe ? ` · dureza ${x.rpe}` : ''}${x.rpeResp ? ` · resp. ${x.rpeResp}` : ''}${x.rpeMusc ? ` · piernas ${x.rpeMusc}` : ''}${cargaSes(x) ? ` · carga ${cargaSes(x)}${x.zonas ? ' (zonas)' : ''}` : ''}</span>`).join('')}
    ${sesionesDe(r).length > 1 && carga(r) ? `<span>Carga del día: <b>${carga(r)}</b></span>` : ''}
    ${dia.fase ? `<span class="ficha-suave">Fase ${NOMBRE_FASE[dia.fase]}</span>` : ''}`;
}

function pintarForma(d) {
  const col = cssVar('--info') || '#2563eb';
  graficaTiempo($('#g-forma'), {
    titulo: 'Agudo frente a basal', n: d.dias.length, unirHuecos: 7, min: 1, max: 5, ticksY: [1, 2, 3, 4, 5], alto: 280,
    etiquetaX: etiquetaDia(d), fases: d.dias.map(x => x.fase),
    capas: [
      { tipo: 'franja', nombre: 'Zona normal (basal ± 0,3)', inferior: d.dias.map(x => x.m ? x.m.basal - UMBRAL_READINESS : null), superior: d.dias.map(x => x.m ? x.m.basal + UMBRAL_READINESS : null) },
      { tipo: 'puntos', nombre: 'Cómo te levantaste', muestra: 'linear-gradient(90deg,#dc2626,#eab308,#059669)',
        valores: d.dias.map(x => x.r ? VALOR_PREDISPOSICION[x.r.predisposicion] : null),
        colores: d.dias.map(x => x.r ? COLOR_NIVEL[VALOR_PREDISPOSICION[x.r.predisposicion]] : null) },
      { tipo: 'linea', nombre: 'Basal (90)', color: cssVar('--suave') || '#556079', discontinua: true, valores: d.dias.map(x => x.m?.basal ?? null) },
      { tipo: 'linea', nombre: 'Agudo (7)', color: col, grosor: 2.4, valores: d.dias.map(x => x.m?.agudo ?? null) }
    ],
    tooltip: i => fichaDia(d.dias[i])
  });
}

function pintarDiferencia(d) {
  const valores = d.dias.map(x => x.m?.diferencia ?? null);
  const extremo = Math.max(0.6, ...valores.filter(v => v !== null).map(Math.abs));
  const tope = Math.ceil(extremo * 5) / 5;
  const c = COLOR_MEJORA[paleta()];
  graficaTiempo($('#g-diferencia'), {
    titulo: 'Agudo menos basal', n: d.dias.length, unirHuecos: 7, min: -tope, max: tope, lineaCero: true,
    ticksY: [-tope, -tope / 2, 0, tope / 2, tope], formatoY: v => conSigno(v, 1).replace('–', '0'),
    etiquetaX: etiquetaDia(d),
    capas: [
      { tipo: 'area', color: c.mejorando, nombre: 'Mejor que tu normal', valores: valores.map(v => v === null ? null : Math.max(0, v)) },
      { tipo: 'area', color: c.sin_mejora, nombre: 'Peor que tu normal', valores: valores.map(v => v === null ? null : Math.min(0, v)) },
      { tipo: 'referencia', valor: UMBRAL_READINESS, texto: '+0,3 alto' },
      { tipo: 'referencia', valor: -UMBRAL_READINESS, texto: '−0,3 bajo' },
      { tipo: 'linea', color: cssVar('--texto-2') || '#334155', grosor: 1.6, valores }
    ],
    tooltip: i => {
      const x = d.dias[i];
      if (!x.m) return `<b>${fechaLarga(x.fecha)}</b><span class="ficha-suave">Sin registro</span>`;
      const t = calcularMetricas(d.asc.filter(r => r.fecha <= x.fecha)).at(-1);
      const tend = tendenciaReadiness(t);
      return `<b>${fechaLarga(x.fecha)}</b><span>Agudo − basal: <b>${conSigno(x.m.diferencia)}</b></span>
        ${x.m.deltaSemanal !== null ? `<span>Delta semanal ${conSigno(x.m.deltaSemanal)}</span>` : ''}
        ${tend ? `<span class="ficha-suave">${tend.titulo}</span>` : ''}`;
    }
  });
}

function pintarPredisposicion(d) {
  const max = Math.max(7, ...d.semanas.map(s => s.registros));
  graficaTiempo($('#g-predisposicion'), {
    titulo: 'Predisposición por semana', n: d.semanas.length, min: 0, max, ticksY: [0, Math.round(max / 2), max],
    formatoY: v => fmt(v, 0), etiquetaX: etiquetaSemana(d),
    capas: [{ tipo: 'barras', pilas: [1, 2, 3, 4, 5].map(n => ({ nombre: TEXTO_NIVEL[n], color: COLOR_NIVEL[n], valores: d.semanas.map(s => s.niveles[n]) })) }],
    tooltip: i => {
      const s = d.semanas[i];
      return `<b>Semana del ${fechaCorta(s.lunes)}</b>` + [5, 4, 3, 2, 1].filter(n => s.niveles[n])
        .map(n => `<span><i class="punto" style="background:${COLOR_NIVEL[n]}"></i>${TEXTO_NIVEL[n]}: ${s.niveles[n]} día${s.niveles[n] === 1 ? '' : 's'}</span>`).join('') +
        (s.registros ? '' : '<span class="ficha-suave">Sin registros</span>');
    }
  });
}

function pintarRendimiento(d) {
  const c = COLOR_MEJORA[paleta()];
  const max = Math.max(7, ...d.semanas.map(s => s.registros));
  graficaTiempo($('#g-rendimiento'), {
    titulo: 'Rendimiento por semana', n: d.semanas.length, min: 0, max, ticksY: [0, Math.round(max / 2), max],
    formatoY: v => fmt(v, 0), etiquetaX: etiquetaSemana(d), fases: d.semanas.map(s => s.fase),
    capas: [{ tipo: 'barras', pilas: ['sin_mejora', 'estable', 'mejorando'].map(k => ({ nombre: TEXTO_MEJORA[k], color: c[k], valores: d.semanas.map(s => s.mejora[k]) })) }],
    tooltip: i => {
      const s = d.semanas[i];
      return `<b>Semana del ${fechaCorta(s.lunes)}</b>` + ['mejorando', 'estable', 'sin_mejora']
        .map(k => `<span><i class="punto" style="background:${c[k]}"></i>${TEXTO_MEJORA[k]}: ${s.mejora[k]}</span>`).join('') +
        (s.fase ? `<span class="ficha-suave">Fase ${NOMBRE_FASE[s.fase]}</span>` : '');
    }
  });
}

function techo(v) {
  if (v <= 0) return 100;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  return [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].map(k => k * e).find(k => k >= v);
}

function pintarCarga(d) {
  const colores = COLOR_TIPO[paleta()];
  const max = techo(Math.max(...d.semanas.map(s => s.cargaTotal)));
  const usados = TIPOS_CARGA.filter(t => d.semanas.some(s => s.carga[t] > 0));
  graficaTiempo($('#g-carga'), {
    titulo: 'Carga semanal', n: d.semanas.length, min: 0, max, ticksY: [0, max / 4, max / 2, 3 * max / 4, max],
    formatoY: v => fmt(v, 0), etiquetaX: etiquetaSemana(d), fases: d.semanas.map(s => s.fase), alto: 280, leyendaSiempre: true,
    capas: [{ tipo: 'barras', pilas: usados.map(t => ({ nombre: NOMBRE_TIPO[t], color: colores[t], valores: d.semanas.map(s => s.carga[t]) })) }],
    tooltip: i => {
      const s = d.semanas[i];
      const filas = [...usados].reverse().filter(t => s.carga[t])
        .map(t => `<span><i class="punto" style="background:${colores[t]}"></i>${NOMBRE_TIPO[t]}: ${fmt(s.carga[t], 0)}</span>`).join('');
      return `<b>Semana del ${fechaCorta(s.lunes)}</b><span>Carga total: <b>${fmt(s.cargaTotal, 0)}</b> · ${fmt(s.minutos / 60, 1)} h</span>${filas || '<span class="ficha-suave">Sin entrenos con duración y dureza</span>'}`;
    }
  });
}

/* Carga respiratoria frente a muscular por semana (v43, dureza diferenciada). */
function pintarSistemas(d) {
  const caja = $('#g-sistemas');
  if (!d.semanas.some(s => s.resp !== null || s.musc !== null)) {
    caja.innerHTML = '<p class="vacio">Aún no hay sesiones con la dureza de respiración o de piernas en este periodo. Apúntalas en la app, en «Afinar la carga».</p>';
    return;
  }
  const max = techo(Math.max(...d.semanas.map(s => Math.max(s.resp || 0, s.musc || 0))));
  const colResp = cssVar('--info') || '#2563eb', colMusc = '#dc2626';
  graficaTiempo(caja, {
    titulo: 'Carga respiratoria y muscular', n: d.semanas.length, min: 0, max, ticksY: [0, max / 4, max / 2, 3 * max / 4, max],
    formatoY: v => fmt(v, 0), etiquetaX: etiquetaSemana(d), fases: d.semanas.map(s => s.fase), alto: 260, leyendaSiempre: true,
    capas: [
      { tipo: 'linea', nombre: 'Respiratoria', color: colResp, grosor: 2.4, valores: d.semanas.map(s => s.resp) },
      { tipo: 'linea', nombre: 'Muscular', color: colMusc, grosor: 2.4, valores: d.semanas.map(s => s.musc) }
    ],
    tooltip: i => {
      const s = d.semanas[i];
      return `<b>Semana del ${fechaCorta(s.lunes)}</b>
        <span><i class="punto" style="background:${colResp}"></i>Respiratoria: ${s.resp === null ? '–' : fmt(s.resp, 0)}</span>
        <span><i class="punto" style="background:${colMusc}"></i>Muscular: ${s.musc === null ? '–' : fmt(s.musc, 0)}</span>`;
    }
  });
}

function pintarFases(d) {
  const colores = COLOR_TIPO[paleta()];
  const colorFamilia = { fondo: colores.fondo, tempo: colores.tempo, series: colores.series };
  let html = '';
  Object.entries(FASES).forEach(([clave, f]) => {
    const sesiones = sesionesDeDias(d.enPeriodo).filter(r => r.fase === clave && CALIDAD.includes(r.hecho));
    if (!sesiones.length) return;
    html += `<h3 class="sub-fase"><i style="background:${COLORES_FASE[clave]}"></i>${f.nombre} <span>${sesiones.length} sesiones de calidad</span></h3><div data-fase="${clave}"></div>`;
  });
  const caja = $('#g-fases');
  if (!html) { caja.innerHTML = '<p class="vacio">Aún no hay entrenos de fondo, tempo o series apuntados con fase en este periodo. Elige la fase en la pestaña Hoy de la app.</p>'; return; }
  caja.innerHTML = html;
  Object.entries(FASES).forEach(([clave, f]) => {
    const destino = caja.querySelector(`[data-fase="${clave}"]`);
    if (!destino) return;
    const sesiones = sesionesDeDias(d.enPeriodo).filter(r => r.fase === clave && CALIDAD.includes(r.hecho));
    barrasHorizontales(destino, CALIDAD.map(t => {
      const n = sesiones.filter(r => r.hecho === t).length;
      const real = n / sesiones.length;
      return { nombre: t === 'series' ? 'Series' : NOMBRE_TIPO[t], valor: real * 100, objetivo: (f.reparto[t] || 0) * 100, color: colorFamilia[t],
        texto: `${Math.round(real * 100)} % <small>/ ${Math.round((f.reparto[t] || 0) * 100)} %</small>`, detalle: `${n} sesiones` };
    }), { max: 100, nombreObjetivo: 'Objetivo de la fase' });
  });
}

function pintarTipos(d) {
  const colores = COLOR_TIPO[paleta()];
  const filas = TIPOS_CARGA.map(t => {
    const rs = sesionesDeDias(d.enPeriodo).filter(r => r.hecho === t);
    const min = rs.reduce((s, r) => s + minSes(r), 0);
    return { t, n: rs.length, min, carga: rs.reduce((s, r) => s + cargaSes(r), 0) };
  }).filter(f => f.n);
  const descansos = d.enPeriodo.filter(r => r.hecho === 'descanso').length;
  barrasHorizontales($('#g-tipos'), filas.map(f => ({
    nombre: NOMBRE_TIPO[f.t], valor: f.min / 60, color: colores[f.t],
    texto: `${fmt(f.min / 60, 1)} h <small>· ${f.n} ses.</small>`, detalle: `Carga ${fmt(f.carga, 0)}`
  })));
  if (descansos) $('#g-tipos').insertAdjacentHTML('beforeend', `<p class="pequeno nota-suave">Además, ${descansos} día${descansos === 1 ? '' : 's'} de descanso apuntado${descansos === 1 ? '' : 's'}.</p>`);
}

function pintarFuerza(d) {
  const colores = COLOR_TIPO[paleta()];
  const max = Math.max(3, ...d.semanas.map(s => s.fuerza.fuerza_sup + s.fuerza.fuerza_inf));
  graficaTiempo($('#g-fuerza'), {
    titulo: 'Fuerza por semana', n: d.semanas.length, min: 0, max, ticksY: Array.from({ length: max + 1 }, (_, k) => k),
    formatoY: v => fmt(v, 0), etiquetaX: etiquetaSemana(d), fases: d.semanas.map(s => s.fase), leyendaSiempre: true,
    capas: [
      { tipo: 'barras', pilas: ['fuerza_sup', 'fuerza_inf'].map(t => ({ nombre: NOMBRE_TIPO[t], color: colores[t], valores: d.semanas.map(s => s.fuerza[t]) })) },
      { tipo: 'marcas', nombre: 'Recomendado', color: cssVar('--texto') || '#0f172a', valores: d.semanas.map(s => FUERZA_SEMANA[s.fase || 'ninguna']) }
    ],
    tooltip: i => {
      const s = d.semanas[i];
      return `<b>Semana del ${fechaCorta(s.lunes)}</b><span>Superior: ${s.fuerza.fuerza_sup} · Inferior: ${s.fuerza.fuerza_inf}</span>
        <span class="ficha-suave">Recomendado: ${FUERZA_SEMANA[s.fase || 'ninguna']}${s.fase ? ` (fase ${NOMBRE_FASE[s.fase]})` : ' (sin fase)'}</span>`;
    }
  });
}

/* ---------- Días en cada cuadrante ---------- */

function cuadranteDe(dia) {
  if (!dia.r || !dia.m || !dia.r.mejora) return null;
  return calcularCuadrante(dia.r.mejora, nivelReadiness(dia.m.diferencia));
}

function contarCuadrantes(d) {
  const cuenta = Object.fromEntries(Object.keys(CUADRANTES).map(c => [c, 0]));
  d.dias.forEach(x => { const c = cuadranteDe(x); if (c) cuenta[c]++; });
  return cuenta;
}

function pintarCuadrantes(d) {
  const cuenta = contarCuadrantes(d);
  const total = Object.values(cuenta).reduce((a, b) => a + b, 0);
  const cont = $('#g-cuadrantes');
  if (!total) { cont.innerHTML = '<p class="vacio">Sin datos en este periodo.</p>'; return; }
  const max = Math.max(...Object.values(cuenta));
  const filas = [['mejorando', 'Mejorando'], ['estable', 'Estable'], ['sin_mejora', 'Empeorando']];
  const celda = c => {
    const n = cuenta[c];
    const peso = n ? 12 + Math.round(78 * n / max) : 0; // de claro a oscuro, un solo tono
    const fuerte = peso > 50;
    return `<div class="cq-celda${fuerte ? ' fuerte' : ''}${n ? '' : ' vacia'}" data-i="${c}" style="--peso:${peso}%">
      <span class="cq-num">${c}</span><b class="cq-dias">${n}</b><span class="cq-pct">${n ? Math.round(100 * n / total) + ' %' : '–'}</span>
      <small>${CUADRANTES[c].nombre}</small></div>`;
  };
  cont.innerHTML = `<div class="cuadrantes-matriz">
      <span></span><span class="cq-col">Readiness bajo</span><span class="cq-col">Normal</span><span class="cq-col">Alto</span>
      ${filas.map(([m, nombre]) => `<span class="cq-fila">${nombre}</span>` + ['bajo', 'normal', 'alto'].map(n => celda(calcularCuadrante(m, n))).join('')).join('')}
    </div>
    <p class="pequeno nota-cuadrantes">${total} días con datos. Lo ideal es pasar la mayor parte en el 2 (buena adaptación), con visitas al 3 y al 6 antes de competir o meter calidad.</p>`;
  ponerFicha(cont, c => {
    const q = CUADRANTES[c], n = cuenta[c];
    return `<b>Cuadrante ${c} · ${q.nombre}</b><span>${n} día${n === 1 ? '' : 's'} (${total ? Math.round(100 * n / total) : 0} %)</span>
      <span>Entreno principal: ${ENTRENOS[q.entreno].titulo}</span><span class="ficha-suave">${q.consejo}</span>`;
  });
}

/* ---------- Calendario del año ---------- */

function pintarCalendarioAnual(d) {
  const anios = [...new Set(d.asc.map(r => r.fecha.slice(0, 4)))].sort();
  const hoy = hoyISO();
  if (!estado.anio || !anios.includes(estado.anio)) estado.anio = d.fin.slice(0, 4);
  if (!anios.includes(estado.anio)) estado.anio = anios.at(-1) || hoy.slice(0, 4);
  const anio = estado.anio;
  $('#anio-texto').textContent = anio;
  $('#anio-menos').disabled = !anios.some(a => a < anio);
  $('#anio-mas').disabled = !anios.some(a => a > anio);
  document.querySelectorAll('[data-cal]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cal === estado.colorCal));

  const porFecha = new Map(d.asc.map(r => [r.fecha, r]));
  const colores = COLOR_TIPO[paleta()];
  const colorDe = r => {
    if (!r) return null;
    if (estado.colorCal === 'readiness') return COLOR_NIVEL[VALOR_PREDISPOSICION[r.predisposicion]];
    if (!r.hecho) return null;
    const c1 = r.hecho === 'descanso' ? 'var(--tenue)' : colores[r.hecho] || null;
    // doble sesión: la casilla se parte en diagonal con los dos colores
    const c2 = r.hecho2 ? colores[r.hecho2] : null;
    return c1 && c2 ? `linear-gradient(135deg, ${c1} 50%, ${c2} 50%)` : c1;
  };
  const inicio = `${anio}-01-01`, fin = `${anio}-12-31`;
  const primerLunes = lunesDe(inicio);
  const columnas = Math.round((new Date(lunesDe(fin) + 'T12:00:00Z') - new Date(primerLunes + 'T12:00:00Z')) / 864e5 / 7) + 1;
  const meses = [];
  let celdas = '';
  for (let w = 0; w < columnas; w++) {
    for (let dia = 0; dia < 7; dia++) {
      const f = sumarDias(primerLunes, w * 7 + dia);
      if (f < inicio || f > fin) { celdas += `<span class="ca-dia fuera" style="grid-column:${w + 2};grid-row:${dia + 2}"></span>`; continue; }
      if (f.endsWith('-01')) meses.push([w, Number(f.slice(5, 7))]);
      const r = porFecha.get(f);
      const color = colorDe(r);
      celdas += `<span class="ca-dia${r ? ' con-dato' : ''}${f > hoy ? ' futuro' : ''}" data-i="${f}" style="grid-column:${w + 2};grid-row:${dia + 2}${color ? `;--c:${color}` : ''}"></span>`;
    }
  }
  const nombresMes = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const cabMeses = meses.map(([w, m]) => `<span class="ca-mes" style="grid-column:${w + 2} / span 4">${nombresMes[m - 1]}</span>`).join('');
  const cabDias = ['L', '', 'X', '', 'V', '', 'D'].map((t, i) => `<span class="ca-sem" style="grid-row:${i + 2}">${t}</span>`).join('');

  const delAnio = d.asc.filter(r => r.fecha.startsWith(anio));
  const entrenos = sesionesDeDias(delAnio).filter(r => r.hecho !== 'descanso');
  const horas = entrenos.reduce((s, r) => s + minSes(r), 0) / 60;
  $('#cal-anual-resumen').textContent = delAnio.length
    ? `${delAnio.length} días apuntados en ${anio} · ${entrenos.length} entrenos · ${fmt(horas, 1)} h. El calendario muestra el año entero, sin importar el periodo elegido arriba.`
    : `No hay días apuntados en ${anio}.`;

  let leyenda;
  if (estado.colorCal === 'readiness') {
    leyenda = [5, 4, 3, 2, 1].map(n => `<span><i style="background:${COLOR_NIVEL[n]}"></i>${TEXTO_NIVEL[n]}</span>`).join('');
  } else {
    const usados = TIPOS_CARGA.filter(t => delAnio.some(r => hizo(r, [t])));
    leyenda = usados.map(t => `<span><i style="background:${colores[t]}"></i>${NOMBRE_TIPO[t]}</span>`).join('') +
      (delAnio.some(r => r.hecho === 'descanso') ? `<span><i style="background:var(--tenue)"></i>Descanso</span>` : '') +
      (delAnio.some(r => r.hecho2) ? `<span><i style="background:linear-gradient(135deg, ${colores.fondo} 50%, ${colores.fuerza_inf} 50%)"></i>Doble sesión</span>` : '') +
      '<span><i class="ca-sin"></i>Sin entreno apuntado</span>';
  }
  const cont = $('#g-calendario');
  cont.innerHTML = `<div class="ca-scroll"><div class="cal-anual" style="grid-template-columns: 18px repeat(${columnas}, minmax(9px, 1fr))">${cabMeses}${cabDias}${celdas}</div></div>
    <div class="leyenda">${leyenda}</div>`;
  ponerFicha(cont, f => {
    const r = porFecha.get(f);
    if (!r) return `<b>${fechaLarga(f)}</b><span class="ficha-suave">${f > hoy ? 'Aún no ha llegado' : 'Sin registro'}</span>`;
    return fichaDia({ fecha: f, r, m: d.metricas.get(f) || null, fase: r.fase || null });
  });
}

/* ---------- Informe de la temporada ---------- */

function aliasUsuario() {
  return estado.usuario?.user_metadata?.alias || localStorage.getItem('conplex.alias.v1') || '';
}

function pintarInforme(d) {
  const r = d.enPeriodo;
  const entrenos = sesionesDeDias(r).filter(x => x.hecho !== 'descanso');
  const minutos = entrenos.reduce((s, x) => s + minSes(x), 0);
  const cargaTotal = r.reduce((s, x) => s + carga(x), 0);
  const mediaReadiness = r.length ? r.reduce((s, x) => s + VALOR_PREDISPOSICION[x.predisposicion], 0) / r.length : null;
  const conSens = r.filter(x => x.sensaciones);
  const mediaSens = conSens.length ? conSens.reduce((s, x) => s + x.sensaciones, 0) / conSens.length : null;

  // racha más larga de días seguidos apuntando
  let racha = 0, mejorRacha = 0, anterior = null;
  r.forEach(x => { racha = anterior && sumarDias(anterior, 1) === x.fecha ? racha + 1 : 1; mejorRacha = Math.max(mejorRacha, racha); anterior = x.fecha; });

  const semanaTop = [...d.semanas].sort((a, b) => b.cargaTotal - a.cargaTotal)[0];
  const cuenta = contarCuadrantes(d);
  const totalCq = Object.values(cuenta).reduce((a, b) => a + b, 0);
  const [cqTop, cqN] = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0] || [];
  const mej = r.filter(x => x.mejora === 'mejorando').length;
  const empeora = r.filter(x => x.mejora === 'sin_mejora').length;

  const fases = ['base', 'especifica', 'competicion'].map(f => {
    const dias = d.dias.filter(x => x.fase === f).length;
    const ses = entrenos.filter(x => x.fase === f);
    return { f, dias, ses: ses.length, horas: ses.reduce((s, x) => s + minSes(x), 0) / 60 };
  }).filter(x => x.dias || x.ses);

  const tipos = TIPOS_CARGA.map(t => {
    const ses = sesionesDeDias(r).filter(x => x.hecho === t);
    return { t, n: ses.length, horas: ses.reduce((s, x) => s + minSes(x), 0) / 60, carga: ses.reduce((s, x) => s + cargaSes(x), 0) };
  }).filter(x => x.n);
  const descansos = r.filter(x => x.hecho === 'descanso').length;

  const dato = (t, v) => `<div class="inf-dato"><span>${t}</span><b>${v}</b></div>`;
  $('#informe').innerHTML = `<div class="inf-col">
    <div class="inf-datos">
      ${dato('Periodo', `${fechaCorta(d.desde)} – ${fechaCorta(d.fin)}`)}
      ${dato('Días apuntados', `${r.length} de ${d.dias.length}`)}
      ${dato('Entrenos', `${entrenos.length} · ${fmt(minutos / 60, 1)} h`)}
      ${dato('Carga total', fmt(cargaTotal, 0))}
      ${dato('Readiness medio', mediaReadiness ? `${fmt(mediaReadiness, 1)} / 5` : '–')}
      ${dato('Sensaciones medias', mediaSens ? `${fmt(mediaSens, 1)} / 5` : '–')}
      ${dato('Racha más larga', `${mejorRacha} día${mejorRacha === 1 ? '' : 's'}`)}
      ${dato('Semana más cargada', semanaTop && semanaTop.cargaTotal ? `${fechaCorta(semanaTop.lunes)} · ${fmt(semanaTop.cargaTotal, 0)}` : '–')}
    </div>
    <ul class="inf-frases">
      <li>Rendimiento: <b>${r.length ? Math.round(100 * mej / r.length) : 0} %</b> de los días mejorando y <b>${r.length ? Math.round(100 * empeora / r.length) : 0} %</b> empeorando.</li>
      ${cqN ? `<li>Cuadrante más habitual: <b>${cqTop} · ${CUADRANTES[cqTop].nombre}</b> (${Math.round(100 * cqN / totalCq)} % de los días).</li>` : ''}
    </ul></div><div class="inf-col">
    ${fases.length ? `<table class="inf-tabla"><thead><tr><th>Fase</th><th>Días</th><th>Entrenos</th><th>Horas</th></tr></thead>
      <tbody>${fases.map(x => `<tr><td>${NOMBRE_FASE[x.f]}</td><td>${x.dias}</td><td>${x.ses}</td><td>${fmt(x.horas, 1)}</td></tr>`).join('')}</tbody></table>` : ''}
    ${tipos.length || descansos ? `<table class="inf-tabla"><thead><tr><th>Entreno</th><th>Sesiones</th><th>Horas</th><th>Carga</th></tr></thead>
      <tbody>${tipos.map(x => `<tr><td><i class="punto" style="background:${COLOR_TIPO[paleta()][x.t]}"></i>${NOMBRE_TIPO[x.t]}</td><td>${x.n}</td><td>${fmt(x.horas, 1)}</td><td>${fmt(x.carga, 0)}</td></tr>`).join('')}
      ${descansos ? `<tr><td><i class="punto" style="background:var(--tenue)"></i>Descanso</td><td>${descansos}</td><td>–</td><td>–</td></tr>` : ''}</tbody></table>` : ''}</div>`;

  const alias = aliasUsuario();
  $('#cabecera-informe').innerHTML = `<b>Informe de la temporada${alias ? ' · ' + escapar(alias) : ''}</b>
    <span>Del ${fechaLarga(d.desde).toLowerCase()} al ${fechaLarga(d.fin).toLowerCase()} · generado el ${fechaCorta(hoyISO())} con ComplexTraining</span>`;
}

/* Para imprimir: tema claro (ahorra tinta y se lee mejor en papel) y gráficas repintadas al ancho del papel. */
let temaAntesDeImprimir = null;
function prepararImpresion() {
  if (temaAntesDeImprimir !== null) return;
  temaAntesDeImprimir = document.documentElement.dataset.tema || '';
  document.documentElement.dataset.tema = 'claro';
  document.body.classList.add('imprimiendo');
  if (!$('#panel').hidden) pintarTodo();
}
function terminarImpresion() {
  if (temaAntesDeImprimir === null) return;
  if (temaAntesDeImprimir) document.documentElement.dataset.tema = temaAntesDeImprimir;
  else delete document.documentElement.dataset.tema;
  temaAntesDeImprimir = null;
  document.body.classList.remove('imprimiendo');
  if (!$('#panel').hidden) pintarTodo();
}

const COLUMNAS = [
  ['Fecha', r => r.fecha], ['Readiness', r => TEXTO_NIVEL[VALOR_PREDISPOSICION[r.predisposicion]]],
  ['Rendimiento', r => TEXTO_MEJORA[r.mejora] || ''], ['Sensaciones', r => r.sensaciones ?? ''],
  ['Entreno', r => NOMBRE_TIPO[r.hecho] || ''], ['Minutos', r => r.minutos ?? ''], ['Dureza', r => r.rpe ?? ''],
  ['Respiración', r => r.rpe_resp ?? ''], ['Piernas', r => r.rpe_musc ?? ''], ['Minutos por zona (Z1–Z7)', r => zonasValidas(r.zonas)?.join(' / ') ?? ''],
  ['2ª sesión', r => NOMBRE_TIPO[r.hecho2] || ''], ['Minutos 2ª', r => r.minutos2 ?? ''], ['Dureza 2ª', r => r.rpe2 ?? ''],
  ['Respiración 2ª', r => r.rpe_resp2 ?? ''], ['Piernas 2ª', r => r.rpe_musc2 ?? ''], ['Minutos por zona 2ª', r => zonasValidas(r.zonas2)?.join(' / ') ?? ''],
  ['Carga', r => carga(r) || ''], ['Fase', r => NOMBRE_FASE[r.fase] || ''], ['Nota', r => r.nota || '']
];

function pintarTabla(d) {
  const filas = [...d.enPeriodo].reverse();
  $('#tabla').innerHTML = `<thead><tr>${COLUMNAS.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead>
    <tbody>${filas.map(r => `<tr>${COLUMNAS.map(c => `<td>${escapar(c[1](r))}</td>`).join('')}</tr>`).join('')}</tbody>`;
}

function exportarCsv() {
  const celda = v => { const t = String(v ?? ''); return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const filas = [...estado.registros].sort((a, b) => a.fecha.localeCompare(b.fecha));
  // punto y coma: así lo abre bien Excel en español
  const texto = '\ufeff' + [COLUMNAS.map(c => c[0]).join(';'), ...filas.map(r => COLUMNAS.map(c => celda(c[1](r))).join(';'))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  a.download = `complex-datos-${hoyISO()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- Acceso y arranque ---------- */

function mostrarAcceso() {
  $('#panel').hidden = true;
  $('#vacio').hidden = true;
  $('#acceso').hidden = false;
  $('#acceso-local').hidden = !datosLocales().length;
}

async function cargarNube() {
  $('#acceso').hidden = true;
  $('#origen').textContent = 'Cargando tus datos…';
  try {
    await sincronizarNube().catch(() => null); // sube antes lo que haya en este navegador
    estado.registros = (await leerRegistrosNube()).map(normalizar);
    estado.origen = 'nube';
  } catch (e) {
    estado.registros = datosLocales();
    estado.origen = 'local';
    alert('No se pudieron leer los datos de la nube (' + e.message + '). Se muestran los de este navegador.');
  }
  $('#pie-cuenta').innerHTML = estado.origen === 'nube'
    ? `Sesión iniciada como <b>${escapar(estado.usuario.email)}</b> · <button type="button" class="enlace" id="salir">Cerrar sesión</button>`
    : '';
  $('#salir')?.addEventListener('click', async () => { if (await cerrarSesionPreguntando()) location.reload(); });
  pintarTodo();
}

function verLocal(motivo) {
  estado.registros = datosLocales();
  estado.origen = 'local';
  $('#acceso').hidden = true;
  $('#pie-cuenta').innerHTML = motivo || '';
  pintarTodo();
}

const TEMAS = ['auto', 'claro', 'oscuro'];
function aplicarTema() {
  let tema = localStorage.getItem(CLAVE_TEMA);
  if (!TEMAS.includes(tema)) tema = 'auto';
  if (tema === 'auto') delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = tema;
  $('#cambiar-tema').innerHTML = icono({ auto: 'auto', claro: 'sol', oscuro: 'luna' }[tema]);
  $('#cambiar-tema').title = 'Tema ' + { auto: 'automático', claro: 'claro', oscuro: 'oscuro' }[tema];
  document.querySelector('meta[name="theme-color"]').content = esOscuro() ? '#0d1322' : '#f4f6fb';
}

async function iniciar() {
  insertarDefsIconos();
  ponerIconos();
  aplicarTema();
  $('#cambiar-tema').addEventListener('click', () => {
    const actual = localStorage.getItem(CLAVE_TEMA) || 'auto';
    localStorage.setItem(CLAVE_TEMA, TEMAS[(TEMAS.indexOf(actual) + 1) % TEMAS.length]);
    aplicarTema();
    if (!$('#panel').hidden) pintarTodo();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { aplicarTema(); if (!$('#panel').hidden) pintarTodo(); });

  const guardado = localStorage.getItem(CLAVE_PERIODO);
  if (['30', '90', '182', '365', 'todo'].includes(guardado)) estado.periodo = guardado;
  document.querySelectorAll('[data-periodo]').forEach(b => b.addEventListener('click', () => {
    estado.periodo = b.dataset.periodo;
    localStorage.setItem(CLAVE_PERIODO, estado.periodo);
    pintarTodo();
  }));
  $('#exportar-csv').addEventListener('click', exportarCsv);
  if (['readiness', 'entreno'].includes(localStorage.getItem(CLAVE_CAL_ANUAL))) estado.colorCal = localStorage.getItem(CLAVE_CAL_ANUAL);
  document.querySelectorAll('[data-cal]').forEach(b => b.addEventListener('click', () => {
    estado.colorCal = b.dataset.cal;
    localStorage.setItem(CLAVE_CAL_ANUAL, estado.colorCal);
    pintarTodo();
  }));
  $('#anio-menos').innerHTML = icono('chevron', 'girado');
  $('#anio-mas').innerHTML = icono('chevron');
  const cambiarAnio = paso => {
    const anios = [...new Set(estado.registros.map(r => r.fecha.slice(0, 4)))].sort();
    const i = anios.indexOf(estado.anio) + paso;
    if (anios[i]) { estado.anio = anios[i]; pintarTodo(); }
  };
  $('#anio-menos').addEventListener('click', () => cambiarAnio(-1));
  $('#anio-mas').addEventListener('click', () => cambiarAnio(1));
  $('#imprimir').addEventListener('click', () => { prepararImpresion(); setTimeout(() => { print(); terminarImpresion(); }, 100); });
  addEventListener('beforeprint', prepararImpresion);
  addEventListener('afterprint', terminarImpresion);
  $('#ver-local').addEventListener('click', () => verLocal('Estás viendo los datos de este navegador. <a class="enlace" href="analisis.html">Entrar en tu cuenta</a>'));

  ponerOjoContrasena($('#acceso-pass'));
  const captchaAcceso = ponerCaptcha($('#form-acceso'));
  $('#form-acceso').addEventListener('submit', async e => {
    e.preventDefault();
    const boton = $('#acceso-entrar');
    boton.disabled = true; boton.textContent = 'Entrando…';
    try {
      const token = await captchaAcceso.token();
      captchaAcceso.reiniciar();
      estado.usuario = await entrarNube($('#acceso-email').value.trim(), $('#acceso-pass').value, token);
      await cargarNube();
    } catch (err) {
      const p = $('#acceso-error'); p.textContent = err.message; p.hidden = false;
    } finally {
      boton.disabled = false; boton.textContent = 'Entrar';
    }
  });

  if (!nubeConfigurada()) {
    verLocal('La cuenta en la nube aún no está conectada: se muestran los datos guardados en este navegador.');
    return;
  }
  estado.usuario = await usuarioNube();
  if (estado.usuario) cargarNube(); else mostrarAcceso();
}

iniciar();
