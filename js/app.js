/* ComplexTraining — registro diario, histórico local y vista de recomendación. */

// Las claves de almacenamiento conservan el prefijo antiguo "conplex." para no perder los datos ya guardados.
const CLAVE_ALMACEN = 'conplex.registros.v1';
const CLAVE_COMPETICION = 'conplex.competicion.v1';
const CLAVE_ULTIMA_COPIA = 'conplex.ultimaCopia.v1';
const CLAVE_HORA_RECORDATORIO = 'conplex.horaRecordatorio.v1';
const CLAVE_TEMA = 'conplex.tema.v1';
const CLAVE_FASE = 'conplex.fase.v1';
const DIAS_AVISO_COPIA = 7;
const DIAS_DATOS_ANTIGUOS = 21; // si la media de 7 registros incluye días más viejos, no se usa la matriz
const COLOR_NIVEL = { 1: '#dc2626', 2: '#ea580c', 3: '#eab308', 4: '#65a30d', 5: '#059669' };
// series_ext y series_int son tipos antiguos: al leer se convierten en "series" (Series VO2max).
const NOMBRE_CORTO = { descanso: 'Descanso', recuperacion: 'Recuperación', fondo: 'Fondo', tempo: 'Tempo', series: 'Series VO2max', caminar: 'Caminar', fuerza_sup: 'F. superior', fuerza_inf: 'F. inferior' };
const TIPOS_FUERZA = ['fuerza_sup', 'fuerza_inf'];
const HECHOS = ['descanso', 'recuperacion', 'fondo', 'tempo', 'series', 'caminar', 'fuerza_sup', 'fuerza_inf'].map(t => ({ valor: t, texto: NOMBRE_CORTO[t] }));
// La sección "Próxima competición" está oculta por ahora (20-12-2026): sin fecha, la app no la usa.
const COMPETICION_ACTIVA = false;
const fechaCompeticion = () => COMPETICION_ACTIVA ? (localStorage.getItem(CLAVE_COMPETICION) || '') : '';

/* Significado de cada nivel de readiness. */
const PREDISPOSICIONES = [
  { valor: 'a_tope',  texto: 'A tope',  nivel: 5, ayuda: 'Listo para superar mis límites' },
  { valor: 'bien',    texto: 'Bien',    nivel: 4, ayuda: 'Preparado para un entreno duro' },
  { valor: 'normal',  texto: 'Normal',  nivel: 3, ayuda: 'Preparado para un entreno normal' },
  { valor: 'flojito', texto: 'Flojito', nivel: 2, ayuda: 'Solo para algo ligero' },
  { valor: 'fatal',   texto: 'Fatal',   nivel: 1, ayuda: 'No estoy preparado para entrenar' }
];

/* Sensaciones durante el entreno (después de entrenar), 1–5. Opcional. */
const SENSACIONES = [
  { valor: 1, texto: 'Muy malas' },
  { valor: 2, texto: 'Malas' },
  { valor: 3, texto: 'Normales' },
  { valor: 4, texto: 'Buenas' },
  { valor: 5, texto: 'Muy buenas' }
];

const MEJORAS = [
  { valor: 'mejorando',  texto: 'Mejorando' },
  { valor: 'estable',    texto: 'Estable' },
  { valor: 'sin_mejora', texto: 'Empeorando' }
];

const dibujo = {
  predisposicion: v => iconoIndicador(PREDISPOSICIONES.find(p => p.valor === v)?.nivel || 3),
  mejora: v => iconoMejora(v),
  sensaciones: v => iconoCara(v),
  hecho: v => icono(v),
  hecho2: v => icono(v)
};

/* ---------- Almacenamiento (localStorage) ---------- */

function leerRegistros() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_ALMACEN) || '[]');
    if (!Array.isArray(datos)) return [];
    datos.forEach(r => { if (r && (r.hecho === 'series_ext' || r.hecho === 'series_int')) r.hecho = 'series'; });
    return datos;
  } catch {
    return [];
  }
}

/* Guarda la lista y apunta la hora de cada día que ha cambiado (y de los borrados),
   para que la sincronización con la nube sepa qué versión es la más nueva. */
function escribirRegistros(registros) {
  const ahora = new Date().toISOString();
  const sinHora = r => JSON.stringify({ ...r, actualizado: undefined });
  const antes = new Map(leerRegistros().map(r => [r.fecha, r]));
  const borrados = JSON.parse(localStorage.getItem(NUBE_CLAVES.borrados) || '{}');
  registros.forEach(r => {
    const previo = antes.get(r.fecha);
    if (!previo || sinHora(previo) !== sinHora(r)) r.actualizado = ahora;
    else r.actualizado = previo.actualizado;
    if (!r.actualizado) delete r.actualizado;
    delete borrados[r.fecha];
    antes.delete(r.fecha);
  });
  antes.forEach((_, fecha) => { borrados[fecha] = ahora; }); // los que ya no están: borrados
  registros.sort((a, b) => b.fecha.localeCompare(a.fecha)); // más reciente primero
  localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(registros));
  if (Object.keys(borrados).length) localStorage.setItem(NUBE_CLAVES.borrados, JSON.stringify(borrados));
  else localStorage.removeItem(NUBE_CLAVES.borrados);
  avisarCambioNube();
}

/* La fecha de competición o la fase han cambiado. */
function marcarAjustes() {
  localStorage.setItem(NUBE_CLAVES.ajustesActualizado, new Date().toISOString());
  avisarCambioNube();
}

function guardarRegistro(registro) {
  const registros = leerRegistros().filter(r => r.fecha !== registro.fecha);
  registros.push(registro);
  escribirRegistros(registros);
}

function borrarRegistro(fecha) {
  escribirRegistros(leerRegistros().filter(r => r.fecha !== fecha));
}

/* ---------- Utilidades ---------- */

const $ = sel => document.querySelector(sel);
const hoyISO = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD en hora local

/* Fecha AAAA-MM-DD que existe de verdad en el calendario (no vale 2026-13-45). */
function fechaValida(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [a, m, d] = iso.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

function fechaBonita(iso, opciones = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-ES', opciones);
}

const mayuscula = t => t.charAt(0).toUpperCase() + t.slice(1);

function diasEntre(desde, hasta) {
  const d = iso => { const [a, m, dd] = iso.split('-').map(Number); return Date.UTC(a, m - 1, dd); };
  return Math.round((d(hasta) - d(desde)) / 86400000);
}

function sumarDias(iso, n) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

function numero(v, conSigno = false) {
  if (v === null || v === undefined) return '—';
  const t = v.toFixed(2).replace('.', ',');
  return conSigno && v > 0 ? '+' + t : t;
}

function ponerIconos(raiz = document) {
  raiz.querySelectorAll('[data-icono]').forEach(el => {
    if (!el.firstElementChild) el.insertAdjacentHTML('afterbegin', icono(el.dataset.icono));
  });
}

function descargar(nombre, contenido, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- Estado de la pantalla "Hoy" ---------- */

const seleccion = { predisposicion: null, mejora: null, sensaciones: null, hecho: null, rpe: null, hecho2: null, rpe2: null, series: [], series2: [] };
// La 2ª sesión del día no puede ser "descanso" (pedido por Juan, 21-12-2026: doble sesión)
const HECHOS_2 = () => HECHOS.filter(h => h.valor !== 'descanso');

function pintarOpciones(contenedor, lista, campo, { opcional = false } = {}) {
  contenedor.innerHTML = '';
  lista.forEach(op => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'opcion';
    b.dataset.valor = op.valor;
    if (op.nivel) b.dataset.nivel = op.nivel;
    if (campo === 'hecho' || campo === 'hecho2') b.classList.add('tipo-' + op.valor);
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="dibujo">${dibujo[campo](op.valor)}</span><span class="texto">${op.texto}</span>` +
      (op.ayuda ? `<small>${op.ayuda}</small>` : '');
    b.addEventListener('click', () => {
      // en los campos opcionales, pulsar otra vez la opción elegida la quita
      seleccion[campo] = opcional && seleccion[campo] === op.valor ? null : op.valor;
      marcarSeleccion();
    });
    contenedor.appendChild(b);
  });
}

function marcarSeleccion() {
  const marcar = (sel, actual) => document.querySelectorAll(sel).forEach(b => {
    const si = String(b.dataset.valor) === String(actual);
    b.classList.toggle('elegida', si);
    b.setAttribute('aria-pressed', si ? 'true' : 'false');
  });
  marcar('#opciones-predisposicion .opcion', seleccion.predisposicion);
  marcar('#opciones-mejora .opcion', seleccion.mejora);
  marcar('#opciones-sensaciones .opcion', seleccion.sensaciones);
  marcar('#opciones-hecho .opcion', seleccion.hecho);
  marcar('#opciones-rpe button', seleccion.rpe);
  marcar('#opciones-hecho2 .opcion', seleccion.hecho2);
  marcar('#opciones-rpe2 button', seleccion.rpe2);
  pintarSeries('');
  pintarSeries('2');
  const min = leerMinutos();
  const carga1 = min && seleccion.rpe ? min * seleccion.rpe : 0;
  $('#carga-texto').textContent = carga1 ? `· carga ${carga1}` : '';
  // 2ª sesión: el botón para añadirla aparece al elegir un entreno (que no sea descanso)
  const conSegunda = !$('#sesion-2').hidden;
  $('#anadir-sesion-2').hidden = conSegunda || !seleccion.hecho || seleccion.hecho === 'descanso';
  const min2 = leerMinutos('#minutos2');
  const carga2 = conSegunda && min2 && seleccion.rpe2 ? min2 * seleccion.rpe2 : 0;
  $('#carga-texto2').textContent = carga2 ? `· carga ${carga2}` : '';
  $('#carga-dia').hidden = !(carga1 && carga2);
  $('#carga-dia').textContent = `Carga del día: ${carga1} + ${carga2} = ${carga1 + carga2}`;
  $('#guardar').disabled = !(seleccion.predisposicion && seleccion.mejora);
}

function pintarRpe(caja = $('#opciones-rpe'), campo = 'rpe') {
  caja.innerHTML = '';
  for (let v = 1; v <= 10; v++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.valor = v;
    b.textContent = v;
    b.style.setProperty('--color', `hsl(${Math.round(140 - (v - 1) * 15.5)} 70% 42%)`);
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', `Dureza ${v} de 10`);
    b.addEventListener('click', () => { seleccion[campo] = seleccion[campo] === v ? null : v; marcarSeleccion(); });
    caja.appendChild(b);
  }
}

/* Dureza de las series: cada toque añade una serie. n = '' (1ª sesión) o '2'. */
function prepararSeries(n) {
  const caja = $('#opciones-series' + n), campo = 'series' + n;
  for (let v = 1; v <= 10; v++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = v;
    b.style.setProperty('--color', `hsl(${Math.round(140 - (v - 1) * 15.5)} 70% 42%)`);
    b.setAttribute('aria-label', `Añadir una serie de dureza ${v}`);
    b.addEventListener('click', () => {
      if (seleccion[campo].length < MAX_SERIES) seleccion[campo] = [...seleccion[campo], v];
      marcarSeleccion();
    });
    caja.appendChild(b);
  }
  $(`#series-apuntadas${n} button`).addEventListener('click', () => {
    seleccion[campo] = seleccion[campo].slice(0, -1);
    marcarSeleccion();
  });
}

const unDecimal = v => (Math.round(v * 10) / 10).toString().replace('.', ',');

function pintarSeries(n) {
  $('#campo-series' + n).hidden = !TIPOS_CON_SERIES.includes(familia(seleccion['hecho' + n]));
  const s = resumenSeries(seleccion['series' + n].join(' '));
  $('#series-apuntadas' + n).hidden = !s;
  $(`#series-apuntadas${n} .series-texto`).textContent = s ? `${s.lista.join(' · ')} → media ${unDecimal(s.media)}, máxima ${s.maxima}` : '';
}

function leerMinutos(sel = '#minutos') {
  const n = parseInt($(sel).value, 10);
  return Number.isFinite(n) && n > 0 && n <= 900 ? n : null;
}

/* Contador de la nota: aparece al acercarse al máximo (1000, lo que admite la nube). */
function contarNota() {
  const n = $('#nota').value.length;
  const c = $('#nota-contador');
  c.hidden = n < 800;
  c.textContent = `${n} / 1000`;
}

/* Sesiones del formulario. Si solo se ha rellenado la 2ª, pasa a ser la 1ª;
 * con "descanso" como 1ª no hay 2ª. */
function sesionesDelFormulario() {
  const s1 = { hecho: seleccion.hecho, minutos: leerMinutos(), rpe: seleccion.rpe, series: seriesValidas(seleccion.series.join(' '), seleccion.hecho) };
  const s2 = !$('#sesion-2').hidden && seleccion.hecho2
    ? { hecho: seleccion.hecho2, minutos: leerMinutos('#minutos2'), rpe: seleccion.rpe2, series: seriesValidas(seleccion.series2.join(' '), seleccion.hecho2) } : null;
  if (!s2) return s1;
  if (!s1.hecho) return s2;
  if (s1.hecho === 'descanso') return s1;
  return { ...s1, hecho2: s2.hecho, minutos2: s2.minutos, rpe2: s2.rpe, series2: s2.series };
}

/* 2ª sesión de un registro importado o de la nube, solo si es válida. */
function sesion2Valida(r) {
  const hecho2 = familia(r?.hecho2);
  if (!r?.hecho || !NOMBRE_CORTO[hecho2] || hecho2 === 'descanso') return {};
  return {
    hecho2,
    minutos2: Number.isInteger(r.minutos2) && r.minutos2 > 0 && r.minutos2 <= 900 ? r.minutos2 : null,
    rpe2: Number.isInteger(r.rpe2) && r.rpe2 >= 1 && r.rpe2 <= 10 ? r.rpe2 : null,
    series2: seriesValidas(r.series2, hecho2)
  };
}

function diaElegido() {
  const v = $('#fecha').value;
  return fechaValida(v) ? v : hoyISO();
}

function cargarDia(fecha) {
  const existente = leerRegistros().find(r => r.fecha === fecha);
  seleccion.predisposicion = existente?.predisposicion ?? null;
  seleccion.mejora = existente?.mejora ?? null;
  seleccion.sensaciones = existente?.sensaciones ?? null;
  seleccion.hecho = existente?.hecho ?? null;
  seleccion.rpe = existente?.rpe ?? null;
  $('#minutos').value = existente?.minutos ?? '';
  seleccion.hecho2 = existente?.hecho2 ?? null;
  seleccion.rpe2 = existente?.rpe2 ?? null;
  seleccion.series = leerSeries(existente?.series);
  seleccion.series2 = leerSeries(existente?.series2);
  $('#minutos2').value = existente?.minutos2 ?? '';
  $('#sesion-2').hidden = !existente?.hecho2;
  $('#nota').value = existente?.nota ?? '';
  // lo de después de entrenar se abre solo si ese día ya tiene algo apuntado
  $('#despues-entreno').open = !!(existente && (existente.sensaciones || existente.hecho || existente.minutos || existente.rpe));
  contarNota();
  $('#aviso-guardado').hidden = true;
  $('#guardar').textContent = existente ? 'Actualizar el día' : 'Guardar el día';
  marcarSeleccion();
  plegar(!!existente, existente);
  mostrarRecomendacion(existente || null);
}

/* Con el día ya apuntado, el formulario se pliega en un resumen. */
function plegar(si, registro) {
  $('#formulario-dia').hidden = si;
  const resumen = $('#resumen-dia');
  resumen.hidden = !si;
  if (!si || !registro) return;
  const falta = registro.fecha === hoyISO() && (!registro.sensaciones || !registro.hecho);
  resumen.innerHTML = `
    <div class="hist-datos">${chipsRegistro(registro)}</div>
    ${registro.nota ? '<p class="hist-nota"></p>' : ''}
    ${falta ? `<p class="pequeno resumen-pista">${icono('reloj')}<span>¿Ya has entrenado? Añade tus sensaciones y el entreno que has hecho.</span></p>` : ''}
    <button type="button" class="boton-secundario boton-cambiar">${icono('lapiz')}${falta ? 'Completar el día' : 'Cambiar'}</button>`;
  if (registro.nota) resumen.querySelector('.hist-nota').textContent = registro.nota;
  resumen.querySelector('.boton-cambiar').addEventListener('click', () => {
    plegar(false);
    if (falta) $('#despues-entreno').open = true;
    $('#tarjeta-dia').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

/* Chips de un registro: readiness, rendimiento, sensaciones y entreno(s) hecho(s). */
function chipsRegistro(r) {
  const pred = PREDISPOSICIONES.find(p => p.valor === r.predisposicion);
  const mej = MEJORAS.find(m => m.valor === r.mejora);
  const sens = SENSACIONES.find(s => s.valor === r.sensaciones);
  const ses = sesionesDe(r);
  const chipSesion = (s, i) => {
    const ser = resumenSeries(s.series);
    const extra = [s.minutos ? `${s.minutos} min` : '', s.rpe ? `dureza ${s.rpe}` : '', s.minutos && s.rpe ? `carga ${s.minutos * s.rpe}` : '',
      ser ? `series ${ser.lista.join('-')}` : ''].filter(Boolean).join(' · ');
    const orden = ses.length > 1 ? `${i + 1}ª · ` : '';
    return `<span class="chip chip-hecho tipo-${s.hecho}">${icono(s.hecho)}${orden}${NOMBRE_CORTO[s.hecho]}${extra ? ' · ' + extra : ''}</span>`;
  };
  return `<span class="chip" data-nivel="${pred?.nivel || ''}">${dibujo.predisposicion(r.predisposicion)}${pred?.texto || r.predisposicion}</span>
    <span class="chip chip-${r.mejora}">${iconoMejora(r.mejora)}${mej?.texto || r.mejora}</span>
    ${sens ? `<span class="chip" data-sens="${sens.valor}">${iconoCara(sens.valor)}${sens.texto}</span>` : ''}
    ${ses.map(chipSesion).join('')}
    ${ses.length > 1 && cargaDia(r) ? `<span class="chip chip-carga">Carga del día ${cargaDia(r)}</span>` : ''}`;
}

/* Recomendación de un registro con sus métricas, detectando si los datos son antiguos. */
function recomendacionDe(registro) {
  const hastaHoy = leerRegistros().filter(r => r.fecha <= registro.fecha);
  const anteriores = hastaHoy.filter(r => r.fecha < registro.fecha);
  const metricas = calcularMetricas(hastaHoy);
  const metricaHoy = metricas[metricas.length - 1];
  const ultimos = hastaHoy.slice(0, 7);
  let hueco = 0;
  for (let i = 1; i < ultimos.length; i++) hueco = Math.max(hueco, diasEntre(ultimos[i].fecha, ultimos[i - 1].fecha));
  const antiguos = ultimos.length > 1 && diasEntre(ultimos[ultimos.length - 1].fecha, registro.fecha) > DIAS_DATOS_ANTIGUOS;
  // el día de hoy usa la fase actual; los días pasados, la que tenían al guardarlos
  const fase = registro.fecha >= hoyISO() ? faseActual() : (registro.fase || null);
  const comp = fechaCompeticion();
  const diasCompeticion = fechaValida(comp) ? diasEntre(registro.fecha, comp) : null;
  const rec = recomendar(registro, anteriores, metricaHoy, { datosAntiguos: antiguos ? hueco : 0, fase, diasCompeticion });
  const valoracion = valorarDia(programadosDe(registro), registro, anteriores, metricaHoy, rec, { diasCompeticion });
  // Si lo programado es adecuado, eso es el entreno del día y lo demás son opciones para cambiarlo.
  const sigue = valoracion?.nivel === 'bien';
  const plan = {
    sigue,
    tipos: sigue ? valoracion.tipos : [rec.tipo],
    alternativas: (sigue ? [rec.tipo, ...rec.alternativas] : rec.alternativas).filter(t => !sigue || !valoracion.tipos.includes(t)),
    conRecomendado: !sigue || valoracion.tipos.includes(rec.tipo), // los motivos de la app hablan de su recomendado
    fuerza: fuerzaSegunPrograma(valoracion, registro, anteriores, metricaHoy, rec, { fase, diasCompeticion })
  };
  return { rec, metricas, metricaHoy, hastaHoy, valoracion, plan };
}

/* Las dos sesiones del día, con las horas que deben pasar entre ellas. */
function pintarDoble(manana, tarde, horas) {
  return `<div class="doble-sesion">
        <div class="alternativa tipo-${manana}"><span class="alt-icono">${icono(manana)}</span><div><small>Mañana</small><b>${tituloSalida(manana)}</b>${equivaleA(manana)}</div></div>
        <span class="doble-separa">${icono('reloj')}<span>≥ ${horas} h</span></span>
        <div class="alternativa tipo-${tarde}"><span class="alt-icono">${icono(tarde)}</span><div><small>Tarde</small><b>${tituloSalida(tarde)}</b>${equivaleA(tarde)}</div></div>
      </div>`;
}

function mostrarRecomendacion(registro) {
  const caja = $('#recomendacion');
  if (!registro) {
    caja.hidden = true;
    $('#metricas-hoy').hidden = true;
    mostrarCompeticion();
    return;
  }

  const { rec, metricas, metricaHoy, hastaHoy, valoracion, plan } = recomendacionDe(registro);
  const [tipoDia] = plan.tipos;
  const dobleProgramada = plan.sigue && plan.tipos.length > 1;
  const aviso = plan.conRecomendado ? rec.aviso : rec.aviso.replace('Rebajado por cómo te has levantado hoy.', '').trim();

  caja.className = `tarjeta recomendacion tipo-${tipoDia}`;
  void caja.offsetWidth; // reinicia la animación de entrada
  caja.classList.add('aparece');
  caja.innerHTML = `
    ${RECOMENDACION_PROVISIONAL ? '<p class="provisional">Recomendación provisional: umbrales por validar</p>' : ''}
    ${valoracion && !plan.sigue ? `<div class="programado-rec">
      <p class="subtitulo">Tenías programado: ${nombresProgramados(valoracion.tipos)} ${botonAyuda('programado')}</p>
      ${pintarValoracion(valoracion)}
    </div>` : ''}
    <div class="rec-cabeza">
      <div class="rec-icono">${icono(tipoDia)}</div>
      <div>
        <p class="subtitulo">${plan.sigue ? `Tu entreno programado ${botonAyuda('programado')}` : `Entreno recomendado ${botonAyuda('recomendacion')}`}</p>
        <h3>${dobleProgramada ? nombresProgramados(plan.tipos) : tituloSalida(tipoDia)}</h3>
        ${dobleProgramada ? '' : equivaleA(tipoDia)}
      </div>
    </div>
    ${plan.sigue ? pintarValoracion(valoracion) : ''}
    ${dobleProgramada ? pintarDoble(plan.tipos[0], plan.tipos[1], HORAS_ENTRE_SESIONES) : `<p class="rec-detalle">${resumenSalida(tipoDia)}</p>`}
    ${plan.tipos.map(t => pintarGrupeta(t, { abierta: !dobleProgramada, titulo: dobleProgramada ? `Con la grupeta: ${ENTRENOS[t].titulo.toLowerCase().replace('vo2max', 'VO2max')}` : 'Con la grupeta' })).join('')}
    ${rec.motivoFuerza && plan.conRecomendado ? `<p class="fase-rec fuerza-rec">${icono('fuerza_inf')}<span>${conSalidas(rec.motivoFuerza)}</span></p>` : ''}
    ${rec.motivoSeries ? `<p class="fase-rec tipo-${rec.tipo}">${icono(rec.tipo)}<span>${rec.motivoSeries}</span></p>` : ''}
    ${rec.motivoFase && plan.conRecomendado ? `<p class="fase-rec">${icono('capas')}<span>${conSalidas(rec.motivoFase)}</span></p>` : ''}
    ${plan.alternativas.length ? `<div class="alternativas">
      <p class="subtitulo">${plan.sigue ? 'Si prefieres cambiarlo, también vale' : 'También vale hoy'} ${botonAyuda('alternativas')}</p>
      ${plan.alternativas.map(t => `<div class="alternativa tipo-${t}"><span class="alt-icono">${icono(t)}</span><div><b>${tituloSalida(t)}</b><span>${tieneSalida(t) ? ENTRENOS[t].titulo + ' · ' : ''}${ENTRENOS[t].zona}</span></div></div>`).join('')}
    </div>` : ''}
    ${plan.fuerza ? `<div class="alternativas">
      <p class="subtitulo">${plan.fuerza.opcional ? 'Doble sesión, si te apetece' : 'Doble sesión: complemento de fuerza'} ${botonAyuda('doble')}</p>
      ${pintarDoble(plan.fuerza.doble.manana, plan.fuerza.doble.tarde, plan.fuerza.doble.horas)}
      <p class="pequeno doble-texto">${conSalidas(plan.fuerza.doble.texto)} ${conSalidas(plan.fuerza.motivo)}</p>
    </div>` : ''}
    ${aviso ? `<p class="aviso-rec">${icono('aviso')}<span>${aviso}</span></p>` : ''}
    ${rec.sinMatriz ? '' : `<div class="matriz-bloque">
      ${pintarMatriz(rec.cuadrante)}
      <div>
        <p class="subtitulo">Cuadrante ${rec.cuadrante} ${botonAyuda('cuadrante')}</p>
        <p class="cuadrante-nombre">${rec.cuadranteNombre}</p>
        <p class="consejo">${rec.consejo}</p>
      </div>
    </div>`}`;
  caja.hidden = false;
  mostrarMetricasHoy(metricaHoy, metricas.length, hastaHoy, rec.sinMatriz);
  mostrarCompeticion();
}

/* Consejo de afinamiento según la fecha de competición y el readiness del día elegido. */
function mostrarCompeticion() {
  const caja = $('#consejo-competicion');
  const fechaComp = fechaCompeticion();
  $('#fecha-competicion').value = fechaComp;
  if (!fechaValida(fechaComp)) { caja.innerHTML = ''; return; }
  const dia = diaElegido();
  const registros = leerRegistros().filter(r => r.fecha <= dia);
  const metricas = calcularMetricas(registros);
  const ultima = metricas[metricas.length - 1];
  const dias = diasEntre(dia, fechaComp);
  const c = consejoCompeticion(dias, ultima && ultima.fecha === dia ? ultima : null, registros.length);
  if (!c && dias < 0) {
    caja.innerHTML = `<p class="pequeno nota-suave">Esa competición ya pasó. Pon la fecha de la siguiente cuando la tengas.</p>`;
    return;
  }
  if (!c) {
    caja.innerHTML = `<p class="pequeno nota-suave">Faltan ${dias} días. Te daré consejos de afinamiento las dos semanas previas.</p>`;
    return;
  }
  caja.innerHTML = pintarAvisoTendencia(c.clase || '', c.titulo, c.texto, 'bandera') + pintarPlan(fechaComp, dia, dias, c.clase === 'fatigando');
}

/* Plan día a día de la última semana antes de competir. */
function pintarPlan(fechaComp, dia, dias, conFatiga) {
  if (dias < 1 || dias > 7) return '';
  const filas = planCompeticion(conFatiga).map(p => {
    const f = sumarDias(fechaComp, -p.faltan);
    const estado = f < dia ? 'pasado' : f === dia ? 'hoy' : '';
    return `<li class="plan-dia tipo-${p.tipo} ${estado}">
      <span class="plan-fecha"><b>${fechaBonita(f, { day: 'numeric' })}</b>${fechaBonita(f, { weekday: 'short' })}</span>
      <span class="alt-icono">${icono(p.faltan === 0 ? 'bandera' : p.tipo)}</span>
      <span class="plan-texto">${p.texto}${estado === 'hoy' ? ' <em>· hoy</em>' : ''}</span>
    </li>`;
  }).join('');
  return `<div class="plan">
    <p class="subtitulo">Plan orientativo de la semana ${botonAyuda('plan')}</p>
    <ol class="plan-lista">${filas}</ol>
    <p class="pequeno nota-suave">${conFatiga ? 'Versión con fatiga: bajas más el volumen.' : 'Versión sin fatiga marcada: bajas un poco el volumen.'} Si un día te levantas Flojito o Fatal, manda cómo te sientes.</p>
  </div>`;
}

/* ---------- Fase de la temporada ---------- */

function faseActual() {
  const f = localStorage.getItem(CLAVE_FASE);
  return FASES[f] ? f : null;
}

function pintarFase() {
  const actual = faseActual();
  const caja = $('#opciones-fase');
  caja.innerHTML = Object.entries(FASES).map(([clave, f]) => `
    <button type="button" class="tipo-${f.principal}${clave === actual ? ' elegida' : ''}" data-valor="${clave}" aria-pressed="${clave === actual}">
      ${icono(f.principal)}<span>${f.nombre}</span>
    </button>`).join('');
  $('#fase').classList.toggle('sin-fase', !actual);
  $('#fase-texto').textContent = actual
    ? `${FASES[actual].texto} Toca otra vez para quitarla.`
    : 'Elige en qué fase estás: cambia el entreno que te recomienda la app. Sin fase, solo se guía por tu cuadrante.';
  caja.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    const nueva = b.dataset.valor === actual ? null : b.dataset.valor;
    if (nueva) localStorage.setItem(CLAVE_FASE, nueva); else localStorage.removeItem(CLAVE_FASE);
    marcarAjustes();
    // el registro de hoy se queda con la fase nueva
    const hoy = hoyISO();
    const registros = leerRegistros();
    const r = registros.find(x => x.fecha === hoy);
    if (r) { r.fase = nueva; escribirRegistros(registros); }
    pintarFase();
    if (diaElegido() === hoy) mostrarRecomendacion(r || null);
    pintarEstadoHoy();
  }));
}

/* ---------- Entreno programado para hoy ----------
 * Se puede elegir antes de apuntar el día: vale solo para la fecha en que se elige y,
 * al guardar el día, se queda en su registro. */

/* Lista limpia de 0, 1 o 2 entrenos: sin repetir, el descanso va solo y la fuerza, detrás de lo demás. */
function programadosValidos(lista) {
  const tipos = (Array.isArray(lista) ? lista : []).filter((t, i, a) => NOMBRE_CORTO[t] && a.indexOf(t) === i);
  if (tipos.includes('descanso')) return ['descanso'];
  return tipos.slice(0, 2).sort((a, b) => TIPOS_FUERZA.includes(a) - TIPOS_FUERZA.includes(b));
}
const camposProgramado = tipos => ({ programado: tipos[0] ?? null, programado2: tipos[1] ?? null });
const programadosDeRegistro = r => programadosValidos([r?.programado, r?.programado2]);

function programadosHoy() {
  const hoy = hoyISO();
  const guardados = programadosDeRegistro(leerRegistros().find(r => r.fecha === hoy));
  if (guardados.length) return guardados;
  try {
    const p = JSON.parse(localStorage.getItem(NUBE_CLAVES.programado) || 'null');
    return p?.fecha === hoy ? programadosValidos(p.tipos) : [];
  } catch {
    return [];
  }
}

const programadosDe = registro => registro.fecha === hoyISO() ? programadosHoy() : programadosDeRegistro(registro);

/* Tocar un entreno lo pone o lo quita. Con dos ya elegidos, el nuevo sustituye al segundo. */
function tocarProgramado(tipo) {
  const actuales = programadosHoy();
  if (actuales.includes(tipo)) return elegirProgramados(actuales.filter(t => t !== tipo));
  if (tipo === 'descanso') return elegirProgramados(['descanso']);
  elegirProgramados([...actuales.filter(t => t !== 'descanso').slice(0, 1), tipo]);
}

function elegirProgramados(lista) {
  const hoy = hoyISO();
  const tipos = programadosValidos(lista);
  if (tipos.length) localStorage.setItem(NUBE_CLAVES.programado, JSON.stringify({ fecha: hoy, tipos }));
  else localStorage.removeItem(NUBE_CLAVES.programado);
  const registros = leerRegistros();
  const r = registros.find(x => x.fecha === hoy);
  if (r) { Object.assign(r, camposProgramado(tipos)); escribirRegistros(registros); }
  if (r && diaElegido() === hoy) mostrarRecomendacion(r);
  pintarEstadoHoy(); // también repinta el selector
}

const ICONO_VALORACION = { bien: 'check', cuidado: 'aviso', no: 'cerrar' };
const nombresProgramados = (tipos, nombre = t => NOMBRE_CORTO[t]) => tipos.map(nombre).join(' + ');

function pintarValoracion(v) {
  const mejor = p => p.mejor && !v.tipos.includes(p.mejor) ? `<span class="valoracion-mejor">Mejor hoy: <b>${tituloSalida(p.mejor)}</b></span>` : '';
  // con dos sesiones, una línea por cada una; si el motivo es el mismo, se dice una sola vez
  const [p1, p2] = v.partes;
  const detalle = !p2
    ? `<span>${p1.texto}</span>${mejor(p1)}`
    : p1.nivel === p2.nivel && p1.texto === p2.texto
      ? `<span>${p1.texto}</span>${mejor(p1) || mejor(p2)}`
      : v.partes.map(p => `<span class="valoracion-parte valoracion-${p.nivel}">${icono(ICONO_VALORACION[p.nivel])}<span><b>${NOMBRE_CORTO[p.tipo]}:</b> ${p.texto}</span></span>`).join('') + (v.solo ? '' : mejor(p1) + (p1.mejor === p2.mejor ? '' : mejor(p2)));
  return `<div class="valoracion valoracion-${v.nivel}">
    <span class="valoracion-icono">${icono(ICONO_VALORACION[v.nivel])}</span>
    <div><b>${conSalidas(v.titulo)}</b>${conSalidas(detalle)}${v.conjunto ? `<span class="valoracion-conjunto">${icono('reloj')}<span>${v.conjunto}</span></span>` : ''}</div>
  </div>`;
}

function pintarProgramado() {
  const actuales = programadosHoy();
  const caja = $('#opciones-programado');
  if (!caja.firstElementChild) {
    caja.innerHTML = HECHOS.map(h => `<button type="button" class="tipo-${h.valor}" data-valor="${h.valor}">${icono(h.valor)}<span>${h.texto}</span></button>`).join('');
    caja.querySelectorAll('button').forEach(b => b.addEventListener('click', () => tocarProgramado(b.dataset.valor)));
  }
  caja.querySelectorAll('button').forEach(b => {
    const si = actuales.includes(b.dataset.valor);
    b.classList.toggle('elegida', si);
    b.setAttribute('aria-pressed', si);
  });
  // con el día ya apuntado no se dice nada aquí: la valoración sale en la tarjeta de la recomendación
  const apuntado = leerRegistros().some(r => r.fecha === hoyISO());
  $('#programado-texto').innerHTML = !actuales.length
    ? '<p class="pequeno">Opcional. Elige lo que toca en tu plan y la app te dirá si es adecuado para hoy. Si haces doble sesión, elige dos.</p>'
    : !apuntado
      ? `<p class="pequeno"><b>${nombresProgramados(actuales)}.</b> Ahora apunta aquí abajo cómo te has levantado y te digo si es adecuado.</p>`
      : '';
}

function pintarFasesEntrenos() {
  $('#lista-fases').innerHTML = Object.entries(FASES).map(([clave, f]) => `
    <article class="fase-item tipo-${f.principal}${clave === faseActual() ? ' actual' : ''}">
      <div class="fase-cabeza"><span class="alt-icono">${icono(f.principal)}</span><b>${f.nombre}</b>${clave === faseActual() ? '<em>tu fase</em>' : ''}</div>
      <p>${f.texto}</p>
      <div class="reparto">${CALIDAD.map(t => `<span class="tipo-${t}" style="flex: ${f.reparto[t]}"></span>`).join('')}</div>
      <div class="reparto-leyenda">${CALIDAD.map(t => `<span class="tipo-${t}"><i></i>${NOMBRE_CORTO[t]} ${Math.round(f.reparto[t] * 100)} %</span>`).join('')}</div>
    </article>`).join('');
}

/* ---------- Estado de hoy (arriba del todo) ---------- */

function calcularRacha(registros) {
  const fechas = new Set(registros.map(r => r.fecha));
  let dia = hoyISO();
  if (!fechas.has(dia)) dia = sumarDias(dia, -1);
  let n = 0;
  while (fechas.has(dia)) { n++; dia = sumarDias(dia, -1); }
  return n;
}

function pintarEstadoHoy() {
  pintarProgramado();
  const hoy = hoyISO();
  const registros = leerRegistros();
  const r = registros.find(x => x.fecha === hoy);
  const racha = calcularRacha(registros);
  let principal;
  if (r) {
    const { rec, valoracion, plan } = recomendacionDe(r);
    // si lo programado es adecuado, eso es lo que toca; si no, manda la recomendación
    const { sigue, tipos: [tipo] } = plan;
    const doble = valoracion?.tipos.length > 1;
    const alts = plan.alternativas.map(tituloSalida).join(' · ') + (plan.fuerza && !plan.fuerza.opcional ? ` · + ${ENTRENOS[plan.fuerza.tipo].titulo.toLowerCase()}` : '');
    principal = `<button type="button" class="estado-principal tipo-${tipo}" data-ir="recomendacion">
      <span class="rec-icono">${icono(tipo)}</span>
      <span class="estado-texto"><span class="subtitulo">${sigue ? 'Hoy toca · lo programado' : 'Hoy toca'}</span><b>${sigue && doble ? nombresProgramados(valoracion.tipos) : tituloSalida(tipo)}</b>${sigue && doble || !tieneSalida(tipo) ? '' : `<small>Equivale a ${ENTRENOS[tipo].titulo}</small>`}${valoracion && !sigue
        ? `<small>Programado: ${nombresProgramados(valoracion.tipos)} · ${valoracion.solo ? `mejor solo ${tituloSalida(valoracion.solo)}` : valoracion.nivel === 'no' ? (doble ? 'no son adecuados hoy' : 'no es adecuado hoy') : 'con cuidado'}</small>`
        : alts && !(sigue && doble) ? `<small>También vale: ${alts}</small>` : ''}</span>
      ${icono('chevron', 'estado-flecha')}
    </button>`;
  } else {
    const dias = registros.length ? diasEntre(registros[0].fecha, hoy) : null;
    principal = `<button type="button" class="estado-principal pendiente" data-ir="apuntar">
      <span class="rec-icono">${icono('lapiz')}</span>
      <span class="estado-texto"><span class="subtitulo">${mayuscula(fechaBonita(hoy, { weekday: 'long', day: 'numeric', month: 'long' }))}</span><b>Hoy aún no has apuntado</b>
      <small>${dias > 1 ? `Llevas ${dias} días sin apuntar.` : 'Son 10 segundos, antes de entrenar.'}</small></span>
      <span class="boton-mini">Apuntar</span>
    </button>`;
  }
  const pastillas = [];
  if (racha) pastillas.push(`<span class="pastilla racha">${icono('llama')}${racha} día${racha === 1 ? '' : 's'} seguido${racha === 1 ? '' : 's'}${r ? '' : ' · no la pierdas hoy'}</span>`);
  const fase = faseActual();
  const comp = fechaCompeticion();
  if (fechaValida(comp)) {
    const d = diasEntre(hoy, comp);
    if (d >= 0 && d <= 60) {
      const enPlan = d >= 1 && d <= 7 ? planCompeticion(false).find(p => p.faltan === d) : null;
      pastillas.push(`<span class="pastilla competicion">${icono('bandera')}${d === 0 ? 'Hoy compites' : `Faltan ${d} día${d === 1 ? '' : 's'} para competir`}${enPlan ? ` · mira el plan de la semana` : ''}</span>`);
    }
  }
  $('#estado-hoy').innerHTML = principal + (pastillas.length ? `<div class="pastillas">${pastillas.join('')}</div>` : '');
  $('#estado-hoy .estado-principal').addEventListener('click', e => {
    const inputFecha = $('#fecha');
    if (inputFecha.value !== hoy) { inputFecha.value = hoy; cargarDia(hoy); }
    const destino = e.currentTarget.dataset.ir === 'recomendacion' ? '#recomendacion' : '#tarjeta-dia';
    $(destino).scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

/* Mini matriz 3×3: filas rendimiento (aumenta arriba), columnas readiness (bajo a la izquierda). */
function pintarMatriz(actual) {
  let celdas = '';
  for (let n = 1; n <= 9; n++) {
    celdas += `<span class="celda c${n}${n === actual ? ' actual' : ''}">${n}</span>`;
  }
  return `<div class="matriz" role="img" aria-label="Matriz de 9 cuadrantes, estás en el ${actual}">
    <div class="matriz-y">Rendimiento</div>
    <div class="matriz-celdas">${celdas}</div>
    <div class="matriz-x">Readiness</div>
  </div>`;
}

function pintarAvisoTendencia(clase, titulo, texto, nombreIcono) {
  return `<div class="tendencia ${clase}">
    <span class="tendencia-icono">${icono(nombreIcono)}</span>
    <div><b>${titulo}</b><span>${texto}</span></div>
  </div>`;
}

const ICONO_TENDENCIA = { fresco: 'subiendo', recuperando: 'subiendo', aviso: 'bajando', fatigando: 'bajando', alerta: 'aviso' };

function mostrarMetricasHoy(m, dias, registros, antiguos = false) {
  const caja = $('#metricas-hoy');
  if (!m) { caja.hidden = true; return; }
  const clase = v => (v === null ? '' : v > 0 ? 'positivo' : v < 0 ? 'negativo' : '');
  const t = antiguos ? null : tendenciaReadiness(m);
  const alerta = antiguos ? null : alertaSensaciones(registros);
  const huecos = huecosAgudo(registros);
  const patron = antiguos ? null : patronSostenido(calcularMetricas(registros), UMBRAL_READINESS);
  caja.innerHTML = `
    <div class="titulo-tarjeta">${icono('pulso')}<h2>Tu readiness</h2>${botonAyuda('tendencia')}</div>
    ${t ? pintarAvisoTendencia(t.clase, t.titulo, t.texto, ICONO_TENDENCIA[t.clase]) : ''}
    ${alerta ? pintarAvisoTendencia('alerta', 'Aviso temprano de fatiga', alerta, 'aviso') : ''}
    ${patron ? pintarAvisoTendencia(patron.clase, patron.titulo, patron.texto, ICONO_TENDENCIA[patron.clase]) : ''}
    <div class="metricas">
      <div class="destacada"><span>Hoy ${botonAyuda('hoy')}</span><b>${m.valor}</b></div>
      <div><span>Agudo · 7 ${botonAyuda('agudo')}</span><b>${numero(m.agudo)}</b></div>
      <div><span>Basal · 90 ${botonAyuda('basal')}</span><b>${numero(m.basal)}</b></div>
      <div><span>Diferencia ${botonAyuda('diferencia')}</span><b class="${clase(m.diferencia)}">${numero(m.diferencia, true)}</b></div>
      <div><span>Delta ${botonAyuda('deltaDiario')}</span><b class="${clase(m.deltaDiario)}">${numero(m.deltaDiario, true)}</b></div>
      <div><span>Delta semanal ${botonAyuda('deltaSemanal')}</span><b class="${clase(m.deltaSemanal)}">${numero(m.deltaSemanal, true)}</b></div>
    </div>
    ${antiguos ? `<p class="pequeno nota-aviso">${icono('aviso')}<span>Estas medias todavía incluyen días de antes del parón, así que no saco tendencia. Apunta 7 días seguidos y vuelven a ser fiables.</span></p>` : ''}
    ${!antiguos && huecos ? `<p class="pequeno nota-aviso">${icono('aviso')}<span>Tus últimos ${huecos.registros} registros abarcan ${huecos.dias} días: te faltan ${huecos.faltan}. Las medias cuentan registros, no días, así que apunta cada día para que sean fiables.</span></p>` : ''}
    ${dias < 30 ? `<p class="pequeno">Llevas ${dias} día${dias === 1 ? '' : 's'} registrado${dias === 1 ? '' : 's'}. ${dias < 14 ? 'El delta aparece desde el día 2 y el semanal desde el día 14. ' : ''}Tu basal todavía no es del todo fiable: necesita 1 o 2 meses de datos, así que de momento tómalo como orientativo.</p>` : ''}`;
  caja.hidden = false;
}

/* Días que faltan dentro de los últimos 7 registros (las medias cuentan registros, no días de calendario). */
function huecosAgudo(registros) {
  const ultimos = [...registros].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 7);
  if (ultimos.length < 2) return null;
  const dias = diasEntre(ultimos[ultimos.length - 1].fecha, ultimos[0].fecha) + 1;
  const faltan = dias - ultimos.length;
  return faltan > 0 ? { registros: ultimos.length, dias, faltan } : null;
}

/* ---------- Gráficas (por fecha de calendario) ---------- */

function pintarGraficas() {
  const metricas = calcularMetricas(leerRegistros());
  let filas = [];
  if (metricas.length) {
    const ultimo = metricas[metricas.length - 1].fecha;
    const primero = metricas[0].fecha > sumarDias(ultimo, -89) ? metricas[0].fecha : sumarDias(ultimo, -89);
    const porFecha = new Map(metricas.map(m => [m.fecha, m]));
    for (let f = primero; f <= ultimo; f = sumarDias(f, 1)) {
      filas.push(porFecha.get(f) || { fecha: f, valor: null, agudo: null, basal: null, diferencia: null, deltaDiario: null, deltaSemanal: null });
    }
  }
  graficaLineas($('#grafica-niveles'), filas, [
    { clave: 'valor',  nombre: 'Diario',  color: '#94a3b8', puntos: true, colorPunto: v => COLOR_NIVEL[v] },
    { clave: 'basal',  nombre: 'Basal',   color: '#2563eb', grosor: 2.2 },
    { clave: 'agudo',  nombre: 'Agudo',   color: '#ea580c', area: true, grosor: 2.8 }
  ], { min: 1, max: 5, franja: {
    nombre: 'Tu zona normal',
    inferior: f => (f.basal === null ? null : f.basal - UMBRAL_READINESS),
    superior: f => (f.basal === null ? null : f.basal + UMBRAL_READINESS)
  } });
  const extremo = Math.max(1, ...filas.map(f => f.diferencia).filter(v => v !== null).map(Math.abs));
  const lim = Math.ceil(extremo * 2) / 2;
  graficaLineas($('#grafica-deltas'), filas, [
    { clave: 'diferencia', nombre: 'Agudo − basal', color: '#ea580c', area: true, grosor: 2.8 }
  ], { min: -lim, max: lim, lineaCero: true, franja: {
    nombre: 'Zona normal (± 0,5)', inferior: () => -UMBRAL_READINESS, superior: () => UMBRAL_READINESS
  } });
  const extremoDelta = Math.max(0.5, ...filas.flatMap(f =>
    [f.deltaDiario, f.deltaSemanal].filter(v => v !== null).map(Math.abs)));
  const limDelta = Math.ceil(extremoDelta * 2) / 2;
  graficaLineas($('#grafica-delta'), filas, [
    { clave: 'deltaSemanal', nombre: 'Delta semanal', color: '#94a3b8', grosor: 1.5, discontinua: true },
    { clave: 'deltaDiario',  nombre: 'Delta', color: '#2563eb', grosor: 2.6 }
  ], { min: -limDelta, max: limDelta, lineaCero: true, franja: {
    nombre: 'Normal (± 0,2)', inferior: () => -DELTA_NORMAL, superior: () => DELTA_NORMAL
  }, referencias: [
    { valor: DELTA_FUERTE, texto: '+0,3' }, { valor: -DELTA_FUERTE, texto: '−0,3 bajada fuerte' }
  ] });
}

/* ---------- Histórico: semana, calendario y gráficas ---------- */

let mesCalendario = null; // 'AAAA-MM'
let diaCalendario = null; // 'AAAA-MM-DD'

function pintarHistorico() {
  pintarResumenSemana();
  pintarCalendario();
  pintarGraficas();
  pintarUltimaCopia();
}

/* Resumen de los últimos 7 días frente a los 7 anteriores. */
function pintarResumenSemana() {
  const caja = $('#resumen-semana');
  const hoy = hoyISO();
  const registros = leerRegistros();
  const desde = sumarDias(hoy, -6), desdePrev = sumarDias(hoy, -13);
  const semana = registros.filter(r => r.fecha >= desde && r.fecha <= hoy);
  const previa = registros.filter(r => r.fecha >= desdePrev && r.fecha < desde);
  const mediaDe = l => (l.length ? l.reduce((s, r) => s + VALOR_PREDISPOSICION[r.predisposicion], 0) / l.length : null);
  const media = mediaDe(semana), mediaPrev = mediaDe(previa);
  const titulo = `<div class="titulo-tarjeta"><span>${icono('pulso')}</span><h2>Tus últimos 7 días</h2>${botonAyuda('semana')}</div>`;
  if (!semana.length) {
    caja.innerHTML = titulo + `<p class="vacio">${registros.length ? 'Esta semana aún no has apuntado nada.' : 'Cuando apuntes tus primeros días verás aquí el resumen de la semana.'}</p>`;
    return;
  }
  // cuadrante de cada día de la semana, con sus métricas
  const metricas = new Map(calcularMetricas(registros).map(m => [m.fecha, m]));
  const cuenta = {};
  semana.forEach(r => {
    const m = metricas.get(r.fecha);
    if (!m) return;
    const c = calcularCuadrante(r.mejora, nivelReadiness(m.diferencia));
    cuenta[c] = (cuenta[c] || 0) + 1;
  });
  const [cuadrante] = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0] || [];
  const ultima = metricas.get(semana[0].fecha);
  const t = ultima ? tendenciaReadiness(ultima) : null;
  const minutos = semana.reduce((s, r) => s + minutosDia(r), 0);
  const carga = semana.reduce((s, r) => s + cargaDia(r), 0);
  const dureza = durezaMedia(semana.flatMap(sesionesDe));
  const tipos = {};
  semana.forEach(r => sesionesDe(r).forEach(x => { tipos[x.hecho] = (tipos[x.hecho] || 0) + 1; }));
  const dobles = semana.filter(r => sesionesDe(r).length > 1).length;
  const dif = media !== null && mediaPrev !== null ? media - mediaPrev : null;
  const fmt = v => v.toFixed(1).replace('.', ',');
  caja.innerHTML = titulo + `
    <div class="semana">
      <div><span>Días apuntados</span><b>${semana.length}<small>/7</small></b></div>
      <div><span>Readiness medio</span><b>${fmt(media)}${dif !== null && Math.abs(dif) >= 0.05 ? `<small class="${dif > 0 ? 'positivo' : 'negativo'}">${dif > 0 ? '▲' : '▼'} ${fmt(Math.abs(dif))}</small>` : ''}</b></div>
      <div><span>Cuadrante habitual</span><b>${cuadrante || '—'}<small>${cuadrante ? CUADRANTES[cuadrante].nombre : ''}</small></b></div>
      <div><span>Entrenado</span><b>${minutos ? `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')}` : '—'}<small>${carga ? `carga ${carga} · dureza media ${fmt(dureza)}` : 'apunta tus entrenos'}${dobles ? ` · ${dobles} día${dobles === 1 ? '' : 's'} doble` : ''}</small></b></div>
    </div>
    ${Object.keys(tipos).length ? `<div class="semana-tipos">${[...ORDEN_INTENSIDAD, 'caminar', ...TIPOS_FUERZA].filter(k => tipos[k]).map(k => `<span class="chip chip-hecho tipo-${k}">${icono(k)}${NOMBRE_CORTO[k]} × ${tipos[k]}</span>`).join('')}</div>` : ''}
    ${t ? pintarAvisoTendencia(t.clase, t.titulo, t.texto, ICONO_TENDENCIA[t.clase]) : ''}`;
}

/* Calendario mensual: cada día con el color de cómo te levantaste. */
function pintarCalendario() {
  const caja = $('#calendario');
  const hoy = hoyISO();
  const registros = leerRegistros();
  const porFecha = new Map(registros.map(r => [r.fecha, r]));
  if (!mesCalendario) {
    const hayEsteMes = registros.some(r => r.fecha.startsWith(hoy.slice(0, 7)));
    mesCalendario = hayEsteMes || !registros.length ? hoy.slice(0, 7) : registros[0].fecha.slice(0, 7);
  }
  const [a, m] = mesCalendario.split('-').map(Number);
  const huecosInicio = (new Date(a, m - 1, 1).getDay() + 6) % 7; // lunes primero
  const diasMes = new Date(a, m, 0).getDate();
  const delMes = registros.filter(r => r.fecha.startsWith(mesCalendario));
  if (!diaCalendario || !diaCalendario.startsWith(mesCalendario)) diaCalendario = delMes[0]?.fecha || (hoy.startsWith(mesCalendario) ? hoy : null);
  const media = delMes.length ? delMes.reduce((s, r) => s + VALOR_PREDISPOSICION[r.predisposicion], 0) / delMes.length : null;

  let celdas = '<span class="cal-cab">L</span><span class="cal-cab">M</span><span class="cal-cab">X</span><span class="cal-cab">J</span><span class="cal-cab">V</span><span class="cal-cab">S</span><span class="cal-cab">D</span>';
  celdas += '<span></span>'.repeat(huecosInicio);
  for (let d = 1; d <= diasMes; d++) {
    const f = `${mesCalendario}-${String(d).padStart(2, '0')}`;
    const r = porFecha.get(f);
    const nivel = r ? VALOR_PREDISPOSICION[r.predisposicion] : null;
    const clases = ['cal-dia', r ? 'con-dato' : '', f === hoy ? 'es-hoy' : '', f === diaCalendario ? 'elegido' : ''].filter(Boolean).join(' ');
    celdas += `<button type="button" class="${clases}" data-fecha="${f}" ${f > hoy ? 'disabled' : ''}
      ${nivel ? `style="--color: var(--n${nivel})"` : ''} aria-label="${fechaBonita(f)}${r ? ', ' + PREDISPOSICIONES.find(p => p.valor === r.predisposicion).texto : ', sin apuntar'}">${d}${r?.hecho2 ? '<i class="dos"></i>' : r?.hecho ? '<i></i>' : ''}</button>`;
  }
  const mesSiguiente = sumarDias(`${mesCalendario}-${String(diasMes).padStart(2, '0')}`, 1).slice(0, 7);
  caja.innerHTML = `
    <div class="cal-nav">
      <button type="button" class="boton-icono" data-mes="-1" aria-label="Mes anterior">${icono('chevron', 'girado')}</button>
      <div><b>${mayuscula(fechaBonita(mesCalendario + '-01', { month: 'long' }))} ${a}</b>
      <span>${delMes.length ? `${delMes.length} día${delMes.length === 1 ? '' : 's'} · media ${media.toFixed(1).replace('.', ',')}` : 'Sin registros'}</span></div>
      <button type="button" class="boton-icono" data-mes="1" aria-label="Mes siguiente" ${mesSiguiente > hoy.slice(0, 7) ? 'disabled' : ''}>${icono('chevron')}</button>
    </div>
    <div class="cal-rejilla">${celdas}</div>
    <div class="cal-leyenda">${[1, 2, 3, 4, 5].map(n => `<span><i style="background: var(--n${n})"></i>${PREDISPOSICIONES.find(p => p.nivel === n).texto}</span>`).join('')}<span><i class="punto-hecho"></i>Entreno apuntado</span><span><i class="punto-hecho dos"></i>Doble sesión</span></div>`;
  caja.querySelectorAll('[data-mes]').forEach(b => b.addEventListener('click', () => {
    const delta = Number(b.dataset.mes);
    mesCalendario = delta < 0 ? sumarDias(mesCalendario + '-01', -1).slice(0, 7) : mesSiguiente;
    diaCalendario = null;
    pintarCalendario();
  }));
  caja.querySelectorAll('.cal-dia').forEach(b => b.addEventListener('click', () => {
    diaCalendario = b.dataset.fecha;
    pintarCalendario();
  }));
  pintarDetalleDia(porFecha.get(diaCalendario), diaCalendario);
}

function pintarDetalleDia(r, fecha) {
  const caja = $('#detalle-dia');
  if (!fecha) { caja.innerHTML = ''; return; }
  if (!r) {
    caja.innerHTML = `<div class="detalle-vacio"><span>${mayuscula(fechaBonita(fecha, { weekday: 'long', day: 'numeric', month: 'long' }))}: sin apuntar.</span>
      <button type="button" class="boton-mini">Apuntar este día</button></div>`;
    caja.querySelector('button').addEventListener('click', () => irADia(fecha));
    return;
  }
  const ul = document.createElement('ul');
  ul.className = 'lista-dia';
  ul.appendChild(filaHistorico(r));
  caja.innerHTML = '';
  caja.appendChild(ul);
}

function irADia(fecha) {
  $('#fecha').value = fecha;
  cambiarVista('hoy');
  cargarDia(fecha);
  plegar(false);
}

function filaHistorico(r) {
  const li = document.createElement('li');
  li.innerHTML = `
    <div class="hist-dia">
      <b>${fechaBonita(r.fecha, { day: 'numeric' })}</b>
      <span>${fechaBonita(r.fecha, { weekday: 'short' })}</span>
    </div>
    <div class="hist-cuerpo">
      <div class="hist-datos">${chipsRegistro(r)}</div>
      ${r.nota ? '<div class="hist-nota"></div>' : ''}
    </div>
    <div class="hist-acciones">
      <button class="boton-icono" data-accion="editar" aria-label="Editar el ${fechaBonita(r.fecha)}">${icono('lapiz')}</button>
      <button class="boton-icono peligro" data-accion="borrar" aria-label="Borrar el ${fechaBonita(r.fecha)}">${icono('papelera')}</button>
    </div>`;
  if (r.nota) li.querySelector('.hist-nota').textContent = r.nota; // evita inyectar HTML
  li.querySelector('[data-accion="editar"]').addEventListener('click', () => irADia(r.fecha));
  li.querySelector('[data-accion="borrar"]').addEventListener('click', () => {
    if (confirm(`¿Borrar el registro del ${fechaBonita(r.fecha)}?`)) {
      borrarRegistro(r.fecha);
      pintarHistorico();
      pintarEstadoHoy();
      if (diaElegido() === r.fecha) cargarDia(r.fecha);
    }
  });
  return li;
}

/* ---------- Cuenta en la nube ---------- */

/* El alias de la cuenta, en la cabecera (guardado en el dispositivo para verlo sin conexión). */
function pintarAlias() {
  const alias = localStorage.getItem(NUBE_CLAVES.alias);
  const el = $('#alias-cabecera');
  el.hidden = !alias;
  el.innerHTML = alias ? `${icono('cuenta')}<span>${escaparHtml(alias)}</span>` : '';
  el.title = alias ? `Hola, ${alias}` : '';
}

const escaparHtml = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let estadoNube = { clase: '', texto: '' };

function horaCorta(iso) {
  if (!iso) return 'nunca';
  const d = new Date(iso);
  const hoy = new Date().toDateString() === d.toDateString();
  return (hoy ? 'hoy' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })) + ' a las ' +
    d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

async function pintarNube() {
  const caja = $('#nube-contenido');
  if (!nubeConfigurada()) {
    caja.innerHTML = `<p class="pequeno">Aún no está conectada. Cuando crees tu proyecto en Supabase y se rellene <code>js/config.js</code>, aquí podrás iniciar sesión para guardar tus datos en tu cuenta y verlos en la web de análisis.</p>
      <a class="boton-secundario enlace-analisis" href="analisis.html">${icono('grafica')}Abrir la web de análisis</a>`;
    return;
  }
  const usuario = await usuarioNube();
  if (!usuario) {
    caja.innerHTML = `<p class="pequeno">Inicia sesión para guardar tus días en tu cuenta, tenerlos en todos tus dispositivos y ver la web de análisis. Lo que ya tienes en este dispositivo se sube al entrar.</p>
      <form class="nube-form" id="nube-form">
        <label class="campo"><span>Email</span><input type="email" id="nube-email" autocomplete="username" required></label>
        <label class="campo"><span>Contraseña</span><input type="password" id="nube-pass" autocomplete="current-password" required></label>
        <button type="submit" class="boton-principal" id="nube-entrar">Iniciar sesión</button>
        <p class="nube-error" id="nube-error" hidden></p>
      </form>
      <p class="pequeno nube-enlaces"><a href="index.html#crear">¿No tienes cuenta? Créala aquí</a> · <a href="index.html#olvido">¿Has olvidado la contraseña?</a></p>`;
    ponerOjoContrasena($('#nube-pass'));
    const captcha = ponerCaptcha($('#nube-form'));
    $('#nube-form').addEventListener('submit', async e => {
      e.preventDefault();
      const boton = $('#nube-entrar');
      boton.disabled = true; boton.textContent = 'Entrando…';
      try {
        const token = await captcha.token();
        captcha.reiniciar(); // cada comprobación vale para un solo intento
        await entrarNube($('#nube-email').value.trim(), $('#nube-pass').value, token);
        estadoNube = { clase: 'trabajando', texto: 'Subiendo tus datos…' };
        await pintarNube();
        await sincronizarYAvisar();
      } catch (err) {
        boton.disabled = false; boton.textContent = 'Iniciar sesión';
        const p = $('#nube-error'); p.textContent = err.message; p.hidden = false;
      }
    });
    return;
  }
  const ultima = localStorage.getItem(NUBE_CLAVES.ultimaSync);
  const estado = estadoNube.texto ? estadoNube : { clase: ultima ? 'ok' : '', texto: `Sincronizado ${horaCorta(ultima)}` };
  recordarAlias(usuario);
  pintarAlias();
  const perfil = perfilDe(usuario);
  const completo = perfilCompleto(perfil);
  caja.innerHTML = `<p class="pequeno">Sesión iniciada como <b>${escaparHtml(perfil.alias || usuario.email)}</b>${perfil.alias ? ` (${escaparHtml(usuario.email)})` : ''}.</p>
    <p class="nube-estado ${estado.clase}"><span class="punto"></span><span>${escaparHtml(estado.texto)}</span></p>
    <div class="botones-fila">
      <a class="boton-secundario enlace-analisis" href="analisis.html">${icono('grafica')}Web de análisis</a>
      <button type="button" class="boton-secundario" id="nube-sync">${icono('nube')}Sincronizar ahora</button>
    </div>
    <details class="perfil" id="perfil"${completo ? '' : ' open'}>
      <summary>${icono('lapiz')}Mi perfil${completo ? '' : ' <span class="perfil-falta">· complétalo</span>'}</summary>
      ${completo ? '' : '<p class="pequeno">Faltan datos de tu perfil. El alias es el nombre que aparece en la cabecera de la app.</p>'}
      <form id="form-perfil" class="nube-form">
        ${camposPerfilHtml('perfil', perfil)}
        <button type="submit" class="boton-secundario" id="perfil-guardar">${icono('check')}Guardar perfil</button>
        <p class="nube-error" id="perfil-error" hidden></p>
        <p class="pequeno perfil-ok" id="perfil-ok" hidden>Perfil guardado.</p>
      </form>
    </details>
    <p class="pequeno nube-salir"><button type="button" class="enlace" id="nube-salir">Cerrar sesión</button> (podrás elegir si borrar los datos de este dispositivo)</p>
    <p class="pequeno nube-salir"><button type="button" class="enlace enlace-peligro" id="nube-borrar-cuenta">Borrar mi cuenta</button></p>`;
  $('#nube-sync').addEventListener('click', () => { estadoNube = { clase: 'trabajando', texto: 'Sincronizando…' }; pintarNube(); sincronizarYAvisar(); });
  $('#form-perfil').addEventListener('submit', async e => {
    e.preventDefault();
    const error = $('#perfil-error'), ok = $('#perfil-ok'), boton = $('#perfil-guardar');
    error.hidden = true; ok.hidden = true;
    try {
      const datos = leerCamposPerfil('perfil');
      boton.disabled = true;
      await guardarPerfilNube(datos);
      pintarAlias();
      await pintarNube();
      $('#perfil-ok').hidden = false;
      $('#perfil').open = true;
    } catch (err) {
      error.textContent = err.message; error.hidden = false;
      boton.disabled = false;
    }
  });
  $('#nube-borrar-cuenta').addEventListener('click', async () => {
    if (!confirm('¿Borrar tu cuenta y todos tus datos de la nube? No se puede deshacer.\n\nLo que hay en este dispositivo se queda aquí; si también quieres borrarlo, usa "Borrar todo el histórico" más abajo.')) return;
    const texto = prompt('Para confirmar, escribe BORRAR');
    if (texto === null) return;
    if (texto.trim().toUpperCase() !== 'BORRAR') { alert('No has escrito BORRAR. No se ha borrado nada.'); return; }
    try {
      await borrarCuentaNube();
      pintarAlias();
      estadoNube = { clase: '', texto: '' };
      pintarNube();
      alert('Tu cuenta y tus datos de la nube se han borrado.');
    } catch (e) {
      alert('No se pudo borrar la cuenta: ' + e.message);
    }
  });
  $('#nube-salir').addEventListener('click', async () => {
    if (!await cerrarSesionPreguntando()) return;
    location.reload(); // repintar todo (los datos pueden haberse borrado)
  });
}

alTerminarSincronizacion = (resultado, error) => {
  if (error) estadoNube = { clase: 'error', texto: 'No se pudo sincronizar: ' + error.message };
  else if (resultado?.estado === 'ok') estadoNube = { clase: 'ok', texto: `Sincronizado ${horaCorta(localStorage.getItem(NUBE_CLAVES.ultimaSync))}` };
  else estadoNube = { clase: '', texto: '' };
  if (resultado?.cambiosLocales) {
    // han llegado datos de otro dispositivo: repintar lo que se ve
    pintarFase();
    $('#fecha-competicion').value = localStorage.getItem(CLAVE_COMPETICION) || '';
    mostrarCompeticion();
    if (!$('#vista-historico').hidden) pintarHistorico();
    if ($('#formulario-dia').hidden) cargarDia(diaElegido()); // no pisar lo que estás rellenando
    pintarEstadoHoy();
  }
  pintarNube();
};

/* ---------- Sugerencias ---------- */

/* Con sesión iniciada se guardan en la nube; sin ella, se abre el correo con el texto. */
function prepararSugerencias() {
  const caja = $('#sugerencia'), boton = $('#enviar-sugerencia'), aviso = $('#sugerencia-aviso');
  const contacto = (typeof NUBE_CONFIG !== 'undefined' && NUBE_CONFIG.contacto) || '';
  caja.addEventListener('input', () => { boton.disabled = caja.value.trim().length < 3; aviso.hidden = true; });
  boton.addEventListener('click', async () => {
    const texto = caja.value.trim();
    if (texto.length < 3) return;
    boton.disabled = true;
    const usuario = nubeConfigurada() ? await usuarioNube() : null;
    if (!usuario) {
      if (!contacto) { aviso.textContent = 'Inicia sesión para poder enviar sugerencias.'; aviso.hidden = false; boton.disabled = false; return; }
      location.href = `mailto:${contacto}?subject=${encodeURIComponent('Sugerencia para ComplexTraining')}&body=${encodeURIComponent(texto)}`;
      aviso.textContent = 'Se ha abierto tu correo con la sugerencia: solo falta enviarlo. (Con la sesión iniciada se envía directamente desde aquí.)';
      aviso.hidden = false; boton.disabled = false;
      return;
    }
    try {
      await enviarSugerenciaNube(texto);
      caja.value = '';
      aviso.textContent = '¡Gracias! Hemos recibido tu sugerencia.';
    } catch (e) {
      aviso.textContent = 'No se pudo enviar: ' + e.message + (contacto ? ` También puedes escribir a ${contacto}.` : '');
      boton.disabled = false;
    }
    aviso.hidden = false;
  });
}

/* ---------- Copia de seguridad ---------- */

async function exportar() {
  const copia = {
    app: 'ComplexTraining',
    version: 2,
    exportado: new Date().toISOString(),
    competicion: localStorage.getItem(CLAVE_COMPETICION) || null,
    fase: faseActual(),
    registros: leerRegistros()
  };
  const nombre = `complex-copia-${hoyISO()}.json`;
  const texto = JSON.stringify(copia, null, 2);
  // En el móvil: compartir el archivo (Drive, correo, WhatsApp…) con un toque.
  const archivo = typeof File === 'function' ? new File([texto], nombre, { type: 'application/json' }) : null;
  if (archivo && navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: 'Copia de ComplexTraining' });
    } catch (e) {
      if (e && e.name === 'AbortError') return; // cancelado: no cuenta como copia
      descargar(nombre, texto, 'application/json');
    }
  } else {
    descargar(nombre, texto, 'application/json');
  }
  localStorage.setItem(CLAVE_ULTIMA_COPIA, hoyISO());
  pintarUltimaCopia();
  pintarAvisoCopia();
}

/* Acepta la copia nueva ({ registros, competicion }) y la antigua (solo la lista). */
function importar(archivo) {
  const lector = new FileReader();
  lector.onload = () => {
    let datos;
    try { datos = JSON.parse(lector.result); } catch {
      alert('No se pudo leer el archivo. ¿Es una copia de esta app?');
      return;
    }
    const lista = Array.isArray(datos) ? datos : Array.isArray(datos?.registros) ? datos.registros : null;
    if (!lista) { alert('El archivo no parece una copia de esta app.'); return; }
    const hoy = hoyISO();
    const validos = lista.filter(r => r && fechaValida(r.fecha) && r.fecha <= hoy &&
      PREDISPOSICIONES.some(p => p.valor === r.predisposicion) &&
      MEJORAS.some(m => m.valor === r.mejora));
    const descartados = lista.length - validos.length;
    const comp = !Array.isArray(datos) && fechaValida(datos?.competicion) ? datos.competicion : null;
    if (!validos.length && !comp) { alert('No hay registros válidos en el archivo.'); return; }

    const porFecha = new Map(leerRegistros().map(r => [r.fecha, r]));
    validos.forEach(r => porFecha.set(r.fecha, {
      fecha: r.fecha,
      predisposicion: r.predisposicion,
      mejora: r.mejora,
      sensaciones: [1, 2, 3, 4, 5].includes(r.sensaciones) ? r.sensaciones : null,
      nota: typeof r.nota === 'string' ? r.nota.slice(0, 1000) : '',
      hecho: NOMBRE_CORTO[familia(r.hecho)] ? familia(r.hecho) : null,
      minutos: Number.isInteger(r.minutos) && r.minutos > 0 && r.minutos <= 900 ? r.minutos : null,
      rpe: Number.isInteger(r.rpe) && r.rpe >= 1 && r.rpe <= 10 ? r.rpe : null,
      series: seriesValidas(r.series, r.hecho),
      ...sesion2Valida(r),
      fase: FASES[r.fase] ? r.fase : null,
      ...camposProgramado(programadosDeRegistro(r))
    }));
    escribirRegistros([...porFecha.values()]);
    if (comp) localStorage.setItem(CLAVE_COMPETICION, comp);
    if (!Array.isArray(datos) && FASES[datos?.fase]) { localStorage.setItem(CLAVE_FASE, datos.fase); pintarFase(); }
    if (comp || (!Array.isArray(datos) && FASES[datos?.fase])) marcarAjustes();
    pintarHistorico();
    cargarDia(diaElegido());
    pintarEstadoHoy();
    alert(`Importado${validos.length === 1 ? '' : 's'} ${validos.length} registro${validos.length === 1 ? '' : 's'}${comp ? ' y la fecha de competición' : ''}.` +
      (descartados ? ` Se descartaron ${descartados} con datos no válidos o con fecha futura.` : ''));
  };
  lector.readAsText(archivo);
}

/* ---------- Empezar de cero ---------- */

async function borrarTodo() {
  const conCuenta = nubeConfigurada() && await usuarioNube();
  const n = leerRegistros().length;
  if (!confirm(`¿Borrar TODO el histórico${n ? ` (${n} días en este dispositivo)` : ''}` +
    `${conCuenta ? ', también en tu cuenta de la nube y en tus otros dispositivos' : ''}?\n\n` +
    'La fase se mantiene. No se puede deshacer. Si quieres guardarlo, cancela y pulsa antes "Hacer copia".')) return;
  const texto = prompt('Para confirmar, escribe BORRAR');
  if (texto === null) return;
  if (texto.trim().toUpperCase() !== 'BORRAR') { alert('No has escrito BORRAR. No se ha borrado nada.'); return; }
  const boton = $('#borrar-todo');
  boton.disabled = true;
  try {
    if (conCuenta) await sincronizarNube(); // traer también los días que solo estén en la nube
    escribirRegistros([]);                  // cada día queda marcado como borrado
    if (conCuenta) {
      clearTimeout(temporizadorNube);
      const r = await sincronizarYAvisar();
      if (!r) { alert('Borrado en este dispositivo, pero no se pudo avisar a la nube. Se intentará de nuevo al tener conexión.'); }
    }
    pintarHistorico();
    cargarDia(diaElegido());
    pintarEstadoHoy();
    alert(conCuenta ? 'Histórico borrado aquí y en la nube. Tus otros dispositivos se vaciarán al abrir la app.' : 'Histórico borrado en este dispositivo.');
  } catch (e) {
    alert('No se pudo completar el borrado: ' + e.message);
  } finally {
    boton.disabled = false;
  }
}

function diasSinCopia() {
  const ultima = localStorage.getItem(CLAVE_ULTIMA_COPIA);
  const registros = leerRegistros();
  if (!registros.length) return null;
  const desde = fechaValida(ultima) ? ultima : registros[registros.length - 1].fecha;
  return diasEntre(desde, hoyISO());
}

function pintarUltimaCopia() {
  const ultima = localStorage.getItem(CLAVE_ULTIMA_COPIA);
  $('#ultima-copia').textContent = fechaValida(ultima)
    ? `Última copia: ${fechaBonita(ultima)}.`
    : 'Todavía no has hecho ninguna copia.';
}

function pintarAvisoCopia() {
  const banda = $('#aviso-copia');
  const dias = diasSinCopia();
  if (dias === null || dias < DIAS_AVISO_COPIA) { banda.hidden = true; return; }
  const ultima = localStorage.getItem(CLAVE_ULTIMA_COPIA);
  banda.innerHTML = `${icono('escudo')}
    <span>${ultima ? `Hace ${dias} días de tu última copia.` : `Llevas ${dias} días sin hacer copia.`} Tus datos solo están en este dispositivo.</span>
    <button class="boton-mini">Hacer copia</button>`;
  banda.querySelector('button').addEventListener('click', exportar);
  banda.hidden = false;
}

/* ---------- Recordatorio diario (abre Google Calendar con el evento ya relleno) ---------- */

function crearRecordatorio() {
  const hora = /^\d{2}:\d{2}$/.test($('#hora-recordatorio').value) ? $('#hora-recordatorio').value : '08:00';
  localStorage.setItem(CLAVE_HORA_RECORDATORIO, hora);
  const [h, m] = hora.split(':').map(Number);
  const dia = hoyISO().replace(/-/g, '');
  const fin = h * 60 + m + 5; // dura 5 minutos
  const hhmm = min => String(Math.floor(min / 60) % 24).padStart(2, '0') + String(min % 60).padStart(2, '0') + '00';
  const parametros = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'ComplexTraining · ¿Cómo de preparado estás hoy?',
    dates: `${dia}T${hhmm(h * 60 + m)}/${dia}T${hhmm(Math.min(fin, 23 * 60 + 59))}`,
    details: 'Abre la app y apunta tu readiness antes de entrenar: ' + new URL('app.html', location.href).href,
    recur: 'RRULE:FREQ=DAILY',
    ctz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid'
  });
  window.open('https://calendar.google.com/calendar/render?' + parametros.toString(), '_blank', 'noopener');
}

/* ---------- Entrenos ---------- */

function pintarEntrenos() {
  const cuadrantesDe = t => Object.keys(CUADRANTES).filter(c => CUADRANTES[c].entreno === t);
  const alternativaEn = t => Object.keys(CUADRANTES).filter(c => (CUADRANTES[c].alternativas || []).includes(t));
  const lista = ORDEN_INTENSIDAD.map((t, i) => [t, i]);
  $('#lista-entrenos').innerHTML = lista.map(([t, i]) => {
    const e = ENTRENOS[t], cs = cuadrantesDe(familia(t));
    return `<article class="entreno tipo-${t}">
      <div class="entreno-cabeza">
        <span class="rec-icono">${icono(t)}</span>
        <div><span class="entreno-nivel">${'●'.repeat(i + 1)}<i>${'●'.repeat(4 - i)}</i></span><h3>${tituloSalida(t)}</h3><span class="entreno-zona">${tieneSalida(t) ? e.titulo + ' · ' : ''}${e.zona}</span></div>
      </div>
      ${tieneSalida(t) ? '' : `<p class="entreno-objetivo">${e.objetivo}</p>`}
      <p class="entreno-detalle">${resumenSalida(t)}</p>
      ${pintarGrupeta(t)}
      <p class="entreno-cuando"><b>Cuándo:</b> ${cs.length ? 'cuadrante' + (cs.length > 1 ? 's ' : ' ') + cs.join(', ') + ' — ' + cs.map(c => CUADRANTES[c].nombre.toLowerCase()).join('; ') : 'como tope en días flojos'}.${alternativaEn(familia(t)).length ? ` <b>También como opción:</b> cuadrante${alternativaEn(familia(t)).length > 1 ? 's' : ''} ${alternativaEn(familia(t)).join(', ')}.` : ''}</p>
    </article>`;
  }).join('') + `<article class="entreno tipo-caminar">
      <div class="entreno-cabeza">
        <span class="rec-icono">${icono('caminar')}</span>
        <div><span class="entreno-nivel">Adaptativo · fase Base o días Flojito</span><h3>${tituloSalida('caminar')}</h3><span class="entreno-zona">${ENTRENOS.caminar.titulo} · ${ENTRENOS.caminar.zona}</span></div>
      </div>
      <p class="entreno-detalle">${resumenSalida('caminar')}</p>
      ${pintarGrupeta('caminar')}
      <p class="entreno-cuando"><b>Beneficios:</b> base aeróbica con muy poca fatiga, más uso de las grasas como energía, huesos y tendones más fuertes (la bici no tiene impacto), trabajo de la musculatura que el pedaleo apenas usa, mejor recuperación y menos estrés mental.</p>
      <p class="entreno-cuando"><b>Cuándo:</b> en fase Base, como opción en los días de recuperación o de fondo, y en cualquier fase los días que te levantas Flojito. Ritmo cómodo, en el que puedas hablar; si hay cuestas, sin ahogarte.</p>
      <p class="entreno-cuando"><b>Carga:</b> minutos × dureza (1–10) que valoras unos 30 min después de acabar, igual que en la bici.</p>
    </article>` + TIPOS_FUERZA.map(t => {
    const e = ENTRENOS[t];
    return `<article class="entreno tipo-${t}">
      <div class="entreno-cabeza">
        <span class="rec-icono">${icono(t)}</span>
        <div><span class="entreno-nivel">Complemento</span><h3>${tituloSalida(t)}</h3><span class="entreno-zona">${tieneSalida(t) ? e.titulo + ' · ' : ''}${e.zona}</span></div>
      </div>
      ${tieneSalida(t) ? '' : `<p class="entreno-objetivo">${e.objetivo}</p>`}
      <p class="entreno-detalle">${resumenSalida(t)}</p>
      ${pintarGrupeta(t)}
      <p class="entreno-cuando"><b>Cuándo:</b> sesiones de fuerza por semana: Base ${FUERZA_SEMANA.base}, Específica ${FUERZA_SEMANA.especifica}, Competición ${FUERZA_SEMANA.competicion}. ${t === 'fuerza_inf' ? 'Solo en días suaves (fondo o recuperación), nunca a 3 días o menos de competir; al día siguiente, nada de intensidad como principal.' : 'En días de intensidad o cerca de una carrera, porque no carga las piernas.'}</p>
      <p class="entreno-cuando"><b>Carga:</b> minutos × dureza (1–10) que valoras unos 30 min después de acabar, igual que en la bici.</p>
    </article>`;
  }).join('');

  const filas = [['mejorando', 'Mejorando'], ['estable', 'Estable'], ['sin_mejora', 'Empeorando']];
  $('#tabla-cuadrantes').innerHTML = `<div class="tabla-cuadrantes">
    <span></span><span class="tc-col">Bajo</span><span class="tc-col">Normal</span><span class="tc-col">Alto</span>
    ${filas.map(([m, nombre]) => `<span class="tc-fila">${nombre}</span>` + ['bajo', 'normal', 'alto'].map(n => {
      const c = calcularCuadrante(m, n), t = CUADRANTES[c].entreno;
      const alts = (CUADRANTES[c].alternativas || []).map(a => `<i class="tipo-${a}" title="${ENTRENOS[a].titulo}">${icono(a)}</i>`).join('');
      return `<div class="tc-celda tipo-${t}"><span class="tc-num">${c}</span>${icono(t)}<b>${ENTRENOS[t].titulo.split(' ')[0]}</b><small>${CUADRANTES[c].nombre}</small><span class="tc-alts">${alts}</span></div>`;
    }).join('')).join('')}
  </div>`;

  const topes = [['fatal', 'recuperacion'], ['flojito', 'fondo'], ['normal', 'series'], ['bien', 'series'], ['a_tope', 'series']];
  $('#lista-topes').innerHTML = topes.map(([p, t]) => {
    const d = PREDISPOSICIONES.find(x => x.valor === p);
    return `<div class="tope" style="--color: var(--n${d.nivel})"><span class="dibujo">${iconoIndicador(d.nivel)}</span><b>${d.texto}</b><span class="tope-flecha">${icono('chevron')}</span><span class="tope-max">${t === 'series' ? 'Lo que toque' : 'Como mucho ' + ENTRENOS[t].titulo.toLowerCase()}</span></div>`;
  }).join('');
}

/* ---------- Navegación ---------- */

function cambiarVista(nombre) {
  document.querySelectorAll('.pestana').forEach(p => {
    const activa = p.dataset.vista === nombre;
    p.classList.toggle('activa', activa);
    p.setAttribute('aria-selected', activa ? 'true' : 'false');
  });
  document.querySelector('.pestanas').dataset.activa = nombre;
  $('#vista-hoy').hidden = nombre !== 'hoy';
  $('#vista-historico').hidden = nombre !== 'historico';
  $('#vista-entrenos').hidden = nombre !== 'entrenos';
  if (nombre === 'historico') { pintarHistorico(); pintarNube(); }
  if (nombre === 'entrenos') { pintarEntrenos(); pintarFasesEntrenos(); }
  const vista = $('#vista-' + nombre);
  vista.classList.remove('entrando');
  void vista.offsetWidth;
  vista.classList.add('entrando');
  window.scrollTo(0, 0);
}

/* ---------- Tema: automático (según el móvil), claro u oscuro ---------- */

const TEMAS = { auto: ['auto', 'automático'], claro: ['sol', 'claro'], oscuro: ['luna', 'oscuro'] };

function aplicarTema() {
  let tema = localStorage.getItem(CLAVE_TEMA);
  if (!TEMAS[tema]) tema = 'auto';
  if (tema === 'auto') delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = tema;
  const boton = $('#cambiar-tema');
  boton.innerHTML = icono(TEMAS[tema][0]);
  boton.setAttribute('aria-label', `Tema: ${TEMAS[tema][1]}. Pulsa para cambiar`);
  boton.title = `Tema ${TEMAS[tema][1]}`;
  const oscuro = tema === 'oscuro' || (tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]').content = oscuro ? '#0d1322' : '#f4f6fb';
}

/* ---------- Arranque ---------- */

function iniciar() {
  insertarDefsIconos();
  ponerIconos();
  aplicarTema();
  $('#cambiar-tema').addEventListener('click', () => {
    const orden = ['auto', 'claro', 'oscuro'];
    const actual = localStorage.getItem(CLAVE_TEMA) || 'auto';
    localStorage.setItem(CLAVE_TEMA, orden[(orden.indexOf(actual) + 1) % orden.length]);
    aplicarTema();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', aplicarTema);
  prepararAyudas();
  pintarRpe();
  pintarRpe($('#opciones-rpe2'), 'rpe2');
  prepararSeries('');
  prepararSeries('2');
  pintarFase();
  pintarOpciones($('#opciones-predisposicion'), PREDISPOSICIONES, 'predisposicion');
  pintarOpciones($('#opciones-mejora'), MEJORAS, 'mejora');
  pintarOpciones($('#opciones-sensaciones'), SENSACIONES, 'sensaciones', { opcional: true });
  pintarOpciones($('#opciones-hecho'), HECHOS, 'hecho', { opcional: true });
  pintarOpciones($('#opciones-hecho2'), HECHOS_2(), 'hecho2', { opcional: true });
  $('#minutos').addEventListener('input', marcarSeleccion);
  $('#minutos2').addEventListener('input', marcarSeleccion);
  $('#anadir-sesion-2').addEventListener('click', () => {
    $('#sesion-2').hidden = false;
    marcarSeleccion();
    $('#sesion-2').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('#quitar-sesion-2').addEventListener('click', () => {
    seleccion.hecho2 = null;
    seleccion.rpe2 = null;
    seleccion.series2 = [];
    $('#minutos2').value = '';
    $('#sesion-2').hidden = true;
    marcarSeleccion();
  });
  $('#nota').addEventListener('input', contarNota);

  const inputFecha = $('#fecha');
  inputFecha.value = hoyISO();
  inputFecha.max = hoyISO();
  inputFecha.addEventListener('change', () => {
    const hoy = hoyISO();
    inputFecha.max = hoy;
    // sin fecha, fecha imposible o futura: se vuelve a hoy
    if (!fechaValida(inputFecha.value) || inputFecha.value > hoy) inputFecha.value = hoy;
    cargarDia(inputFecha.value);
  });

  $('#guardar').addEventListener('click', () => {
    const fecha = diaElegido();
    if (fecha > hoyISO()) { alert('No se pueden guardar días futuros.'); return; }
    const registro = {
      fecha,
      predisposicion: seleccion.predisposicion,
      mejora: seleccion.mejora,
      sensaciones: seleccion.sensaciones,
      nota: $('#nota').value.trim().slice(0, 1000),
      ...sesionesDelFormulario(),
      fase: fecha === hoyISO() ? faseActual() : (leerRegistros().find(r => r.fecha === fecha)?.fase ?? faseActual()),
      ...camposProgramado(programadosDe(leerRegistros().find(r => r.fecha === fecha) || { fecha }))
    };
    guardarRegistro(registro);
    $('#guardar').textContent = 'Actualizar el día';
    plegar(true, registro);
    const resumen = $('#resumen-dia');
    resumen.insertAdjacentHTML('afterbegin', `<p class="aviso guardado-ok" role="status">${icono('check')}<span>Guardado</span></p>`);
    mostrarRecomendacion(registro);
    pintarAvisoCopia();
    pintarEstadoHoy();
    $('#recomendacion').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  document.querySelectorAll('.pestana').forEach(p =>
    p.addEventListener('click', () => cambiarVista(p.dataset.vista)));
  $('#exportar').addEventListener('click', exportar);
  $('#borrar-todo').addEventListener('click', borrarTodo);
  $('#importar').addEventListener('change', e => {
    if (e.target.files[0]) importar(e.target.files[0]);
    e.target.value = '';
  });
  document.querySelector('label.boton-secundario[tabindex]').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#importar').click(); }
  });

  $('#fecha-competicion').addEventListener('change', e => {
    if (fechaValida(e.target.value)) localStorage.setItem(CLAVE_COMPETICION, e.target.value);
    else localStorage.removeItem(CLAVE_COMPETICION);
    marcarAjustes();
    mostrarCompeticion();
    pintarEstadoHoy();
  });

  const horaGuardada = localStorage.getItem(CLAVE_HORA_RECORDATORIO);
  if (horaGuardada) $('#hora-recordatorio').value = horaGuardada;
  $('#crear-recordatorio').addEventListener('click', crearRecordatorio);

  cargarDia(inputFecha.value);
  pintarAvisoCopia();
  pintarEstadoHoy();
  prepararSugerencias();
  pintarAlias();
  pintarNube();
  if (nubeConfigurada()) {
    sincronizarYAvisar();
    // al volver a la app (p. ej. desde otra pestaña o el móvil en segundo plano)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) avisarCambioNube(); });
  }

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

iniciar();
