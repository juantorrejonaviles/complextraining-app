/*
 * MÉTRICAS DE READINESS
 * Cada registro cuenta como un día de la serie, por eso conviene apuntar
 * todos los días.
 *
 *   Readiness percibido  -> A tope 5, Bien 4, Normal 3, Flojito 2, Fatal 1
 *   Agudo (7 días)       -> media de los últimos 7 registros (incluido hoy)
 *   Basal (90 días)      -> media de los últimos 90 registros (incluido hoy)
 *   Diferencia           -> agudo - basal   (+ = mejor que tu normal)
 *   Delta diario         -> diferencia de hoy - diferencia de ayer
 *   Delta semanal        -> media de la diferencia de los últimos 7 registros
 *                           - media de la diferencia de los 7 anteriores
 */

const VALOR_PREDISPOSICION = { a_tope: 5, bien: 4, normal: 3, flojito: 2, fatal: 1 };

function media(lista) {
  return lista.reduce((s, x) => s + x, 0) / lista.length;
}

/* Devuelve una fila por registro, ordenadas de la más antigua a la más reciente. */
function calcularMetricas(registros) {
  const asc = [...registros].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const valores = asc.map(r => VALOR_PREDISPOSICION[r.predisposicion]);

  const filas = asc.map((r, i) => {
    const agudo = media(valores.slice(Math.max(0, i - 6), i + 1));
    const basal = media(valores.slice(Math.max(0, i - 89), i + 1));
    return { fecha: r.fecha, valor: valores[i], agudo, basal, diferencia: agudo - basal };
  });

  filas.forEach((f, i) => {
    f.deltaDiario = i >= 1 ? f.diferencia - filas[i - 1].diferencia : null;
    f.deltaSemanal = i >= 13
      ? media(filas.slice(i - 6, i + 1).map(x => x.diferencia)) -
        media(filas.slice(i - 13, i - 6).map(x => x.diferencia))
      : null;
  });
  return filas;
}

/*
 * TENDENCIA:
 * combina dónde estás respecto a tu basal (agudo − basal) con hacia dónde vas
 * (delta semanal; si aún no hay, el delta diario).
 */
function tendenciaReadiness(m) {
  if (!m || m.deltaDiario === null) return null;
  const delta = m.deltaSemanal !== null ? m.deltaSemanal : m.deltaDiario;
  if (m.diferencia < 0) {
    return delta > 0
      ? { clase: 'recuperando', titulo: 'Con fatiga, pero recuperándote', texto: 'Estás por debajo de tu normal, pero vas a mejor: lo que haces te está dejando recuperar.' }
      : { clase: 'fatigando', titulo: 'Acumulando fatiga', texto: 'Estás por debajo de tu normal y sigues bajando. Si además te cuesta más mover los mismos vatios, baja la carga ya.' };
  }
  return delta >= 0
    ? { clase: 'fresco', titulo: 'Recuperado y cada vez más fresco', texto: 'Estás por encima de tu normal y subiendo: tienes margen para meter carga.' }
    : { clase: 'aviso', titulo: 'Recuperado, pero empezando a fatigarte', texto: 'Sigues por encima de tu normal, pero vas bajando. Vigila los próximos días.' };
}

/*
 * AVISO TEMPRANO: el readiness es cómo te sientes antes de entrenar y las
 * sensaciones cómo te has sentido durante el entreno. Suelen ir parejos; si
 * varias veces las sensaciones salen claramente peor que el readiness, es un
 * indicador temprano de fatiga. (Regla concreta propuesta por Claude: 2 o más
 * de los últimos 7 registros con sensaciones 2 puntos o más por debajo.)
 */
function alertaSensaciones(registros) {
  const recientes = [...registros]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, 7)
    .filter(r => r.sensaciones);
  const desajustes = recientes.filter(r => r.sensaciones <= VALOR_PREDISPOSICION[r.predisposicion] - 2).length;
  return desajustes >= 2
    ? `En ${desajustes} de tus últimos entrenos las sensaciones han sido bastante peores que cómo te levantaste. Puede ser fatiga que aún no se ve en el readiness.`
    : null;
}

if (typeof module !== 'undefined') module.exports = { calcularMetricas, VALOR_PREDISPOSICION, tendenciaReadiness, alertaSensaciones };
