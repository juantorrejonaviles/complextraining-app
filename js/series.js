/*
 * SERIES DE LA CURVA DE POTENCIA (calculadora.html): lectura, guardado y fusión con la nube.
 *
 * Hay una serie por duración: { t (segundos), tipo, w (vatios), rpe, actualizado }.
 * Las quitadas se recuerdan en "borradas" ({ t: hora }) para que no vuelvan desde la nube.
 * Las de ejemplo llevan ejemplo: true y no se suben nunca.
 */

const SERIES_CLAVE = 'conplex.series.v1';
const SERIES_CLAVE_ANTIGUA = 'conplex.calculadora.v1';   // hasta la v55 iban aquí, en "enCurva"
const TIPOS_SERIE = ['Fondo', 'Tempo', 'Umbral', 'VO₂máx', 'Anaeróbica', 'Sprint', 'Otra'];
const SERIES_T_MIN = 5, SERIES_T_MAX = 36000, SERIES_W_MAX = 2500, SERIES_MAX = 300;
const SERIES_HORA_ANTIGUA = '2000-01-01T00:00:00.000Z';
const EJEMPLO_SERIES = [
  { tipo: 'VO₂máx', t: 180, w: 500, rpe: 9 }, { tipo: 'Umbral', t: 600, w: 430, rpe: 7 },
  { tipo: 'Tempo', t: 1200, w: 380, rpe: 6 }, { tipo: 'Fondo', t: 5400, w: 290, rpe: 3 }
];

const horaSerie = x => Date.parse(x) || 0;

/* Devuelve la serie limpia, o null si algún dato no vale (los mismos límites que la base de datos). */
function limpiarSerie(q) {
  if (!q || !TIPOS_SERIE.includes(q.tipo)) return null;
  const t = Math.round(q.t), w = Math.round(q.w), rpe = Math.round(q.rpe);
  if (!(t >= SERIES_T_MIN && t <= SERIES_T_MAX && w >= 1 && w <= SERIES_W_MAX && rpe >= 1 && rpe <= 10)) return null;
  const s = { t, tipo: q.tipo, w, rpe, actualizado: horaSerie(q.actualizado) ? q.actualizado : SERIES_HORA_ANTIGUA };
  if (q.ejemplo) s.ejemplo = true;
  return s;
}

/* Una serie por duración: las nuevas sustituyen a las que ya había de ese mismo tiempo. */
function unirSeries(actuales, nuevas) {
  const porTiempo = new Map(actuales.map(q => [q.t, q]));
  nuevas.forEach(q => porTiempo.set(q.t, q));
  return [...porTiempo.values()].sort((a, b) => a.t - b.t).slice(0, SERIES_MAX);
}

function leerSeriesLocales() {
  let datos = null;
  try { datos = JSON.parse(localStorage.getItem(SERIES_CLAVE) || 'null'); } catch { /* roto: se empieza de cero */ }
  const series = unirSeries([], (Array.isArray(datos?.series) ? datos.series : []).map(limpiarSerie).filter(Boolean));
  const borradas = {};
  Object.entries(datos?.borradas || {}).forEach(([t, hora]) => { if (Number(t) > 0 && horaSerie(hora)) borradas[t] = hora; });
  return { series, borradas };
}

function guardarSeriesLocales({ series, borradas }) {
  try { localStorage.setItem(SERIES_CLAVE, JSON.stringify({ series, borradas })); } catch { /* sin almacenamiento */ }
}

/* Pasa a su sitio nuevo las series guardadas por la v53–v55. No hace nada si ya se pasaron. */
function migrarSeriesAntiguas() {
  let viejo;
  try { viejo = JSON.parse(localStorage.getItem(SERIES_CLAVE_ANTIGUA) || 'null'); } catch { return; }
  if (!Array.isArray(viejo?.enCurva)) return;
  const esEjemplo = q => EJEMPLO_SERIES.some(x => x.tipo === q.tipo && x.t === q.t && x.w === q.w && x.rpe === q.rpe);
  const antiguas = viejo.enCurva.map(q => limpiarSerie(q && { ...q, actualizado: null, ejemplo: esEjemplo(q) })).filter(Boolean).sort((a, b) => a.w - b.w);
  const { series, borradas } = leerSeriesLocales();
  guardarSeriesLocales({ series: unirSeries(antiguas, series), borradas });
  delete viejo.enCurva;
  localStorage.setItem(SERIES_CLAVE_ANTIGUA, JSON.stringify(viejo));
}

/* Añade o sustituye series. Las de ejemplo desaparecen en cuanto se apunta una de verdad. */
function apuntarSeries(nuevas, ahora = new Date().toISOString()) {
  const { series, borradas } = leerSeriesLocales();
  const limpias = nuevas.map(q => limpiarSerie({ ...q, actualizado: ahora })).filter(Boolean);
  limpias.forEach(q => { delete borradas[q.t]; });
  const base = limpias.some(q => !q.ejemplo) ? series.filter(q => !q.ejemplo) : series;
  guardarSeriesLocales({ series: unirSeries(base, limpias), borradas });
}

/* Quita las series de esas duraciones y devuelve las quitadas (para poder deshacerlo). */
function quitarSeries(tiempos, ahora = new Date().toISOString()) {
  const { series, borradas } = leerSeriesLocales();
  const quitadas = series.filter(q => tiempos.includes(q.t));
  quitadas.forEach(q => { if (!q.ejemplo) borradas[q.t] = ahora; });
  guardarSeriesLocales({ series: series.filter(q => !tiempos.includes(q.t)), borradas });
  return quitadas;
}

/*
 * Fusión (pura, sin red): en cada duración gana el cambio más reciente, sea una serie o su borrado.
 * remotas: filas de la nube. Devuelve lo que queda en el dispositivo y las filas que hay que subir.
 */
function fusionarSeries({ series, borradas }, remotas) {
  const locales = new Map(series.filter(q => !q.ejemplo).map(q => [q.t, { ...q, borrado: false }]));
  Object.entries(borradas).forEach(([t, hora]) => {
    const q = locales.get(Number(t));
    if (!q || horaSerie(q.actualizado) < horaSerie(hora)) locales.set(Number(t), { t: Number(t), borrado: true, actualizado: hora });
  });
  const nube = new Map(remotas.map(q => [q.t, q]));
  const final = [], subir = [];
  new Set([...locales.keys(), ...nube.keys()]).forEach(t => {
    const local = locales.get(t), remota = nube.get(t);
    const ganaLocal = local && (!remota || horaSerie(local.actualizado) > horaSerie(remota.actualizado));
    if (ganaLocal && (remota || !local.borrado)) subir.push(local);
    const gana = ganaLocal ? local : remota;
    const limpia = gana.borrado ? null : limpiarSerie(gana);
    if (limpia) final.push(limpia);
  });
  const ejemplos = series.filter(q => q.ejemplo);
  return { final: final.length ? unirSeries([], final) : ejemplos, subir };
}

if (typeof module !== 'undefined') module.exports = { limpiarSerie, unirSeries, fusionarSeries };
